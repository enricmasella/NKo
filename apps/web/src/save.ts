import { z } from "zod";

/**
 * Forma mínima de una mascota guardada. Se comprueba al rehidratar y al importar un archivo:
 * una partida manipulada no puede meter tipos raros que rompan la interfaz o la economía.
 * Es "loose" para no perder campos que añadan versiones nuevas.
 */
const num = z.number().finite();
const stat = num.min(0).max(100);

export const PetSave = z.looseObject({
  id: z.string().min(1).max(40),
  name: z.string().min(1).max(20),
  species: z.enum(["bear", "hamster", "otter", "monkey", "axolotl"]),
  coat: z.string().max(40),
  bornAt: num,
  level: num.int().min(1).max(999),
  xp: num.min(0),
  care: z.looseObject({
    stats: z.looseObject({ hunger: stat, energy: stat, mood: stat, hygiene: stat }),
    sleeping: z.boolean(),
    away: z.boolean(),
    lastUpdate: num,
  }),
  wallet: z.looseObject({ credits: num.min(0).max(1e9), scrap: num.min(0).max(1e9), blueprints: num.min(0).max(1e9) }),
  inventory: z.record(z.string().max(60), num.int().min(0).max(1e6)),
  build: z.looseObject({
    attributes: z.record(z.string(), num.int().min(0).max(30)),
    attributePoints: num.int().min(0),
    perkPoints: num.int().min(0),
    perks: z.array(z.string().max(60)).max(200),
  }),
  story: z.looseObject({ chapter: z.string().max(60), node: z.string().max(60), flags: z.array(z.string().max(60)), completed: z.array(z.string().max(60)) }),
  stats: z.looseObject({ battlesWon: num.int().min(0), battlesLost: num.int().min(0) }),
});

export const isValidPet = (p: unknown) => PetSave.safeParse(p).success;

/* Elementos de listas guardadas: los que no cuadran se descartan uno a uno (no se pierde todo). */
const str = (max: number) => z.string().max(max);
export const ITEM_SCHEMAS = {
  tasks: z.looseObject({ id: str(40), title: str(140), done: z.boolean(), priority: z.union([z.literal(0), z.literal(1), z.literal(2)]), due: str(10).nullable(), pomos: num.int().min(0), repeat: z.enum(["daily", "weekdays", "weekly"]).nullish(), next: str(40).nullish() }),
  notes: z.looseObject({ id: str(40), title: str(80), body: str(20000), label: str(40), updatedAt: num }),
  reminders: z.looseObject({ id: str(40), text: str(120), at: num, notified: z.boolean() }),
  habits: z.looseObject({ id: str(40), name: str(40), icon: str(4), log: z.array(str(10)).max(4000) }),
  sessions: z.looseObject({ id: str(40), label: str(40), start: num, minutes: num.min(0).max(600) }),
  cards: z.looseObject({ id: str(40), deck: str(40), front: str(300), back: str(600), box: num.int().min(1).max(5), due: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), reviews: num.int().min(0), lapses: num.int().min(0) }),
  blocks: z.looseObject({ id: str(40), day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), start: z.number().int().min(0).max(1439), mins: z.number().int().min(5).max(600), title: str(60), kind: z.enum(["estudio", "trabajo", "descanso", "personal"]), done: z.boolean() }),
  sleepLog: z.looseObject({ day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), hours: z.number().min(0).max(16), feel: z.union([z.literal(1), z.literal(2), z.literal(3)]) }),
  goals: z.object({ label: z.string().trim().min(1).max(40), minutes: num.int().min(15).max(4800) }),
  countdowns: z.looseObject({ id: str(40), title: str(60), day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) }),
  journal: z.looseObject({ day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), mood: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5)]), text: str(280) }),
} as const;
export function cleanList<K extends keyof typeof ITEM_SCHEMAS>(k: K, v: unknown): unknown[] {
  if (!Array.isArray(v)) return [];
  return v.filter((x) => ITEM_SCHEMAS[k].safeParse(x).success);
}

/* ---------- "Llévatela": paquete compacto para pasar la mascota a otro dispositivo ---------- */
export const HANDOFF_PREFIX = "NKOGO1.";
export const HANDOFF_KEYS = ["pet", "look", "tasks", "habits", "notes", "reminders", "focusSettings", "wellbeing", "sessions", "rivals", "cards", "journal", "countdowns", "blocks", "night", "sleepLog", "goals", "outfits"] as const;
const MAX_CODE = 200_000;

const b64url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const unb64url = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

/** Pasa por el (des)compresor cortando en `max`: un paquete pequeño no puede hincharse hasta llenar la memoria. */
async function pipe(bytes: Uint8Array, stream: CompressionStream | DecompressionStream, max = Infinity) {
  const reader = (new Blob([bytes as BlobPart]).stream().pipeThrough(stream) as ReadableStream<Uint8Array>).getReader(), parts: Uint8Array[] = []; let n = 0;
  for (;;) {
    const { done, value } = await reader.read(); if (done) break;
    n += value.length; if (n > max) { void reader.cancel().catch(() => {}); throw new Error("paquete demasiado grande"); }
    parts.push(value);
  }
  const out = new Uint8Array(n); let at = 0; for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}

export interface HandoffMeta { id: string; sentAt: number }
const META_RE = /^[a-z0-9]{8,32}$/;

export async function encodeHandoff(state: Record<string, unknown>): Promise<string> {
  const meta: HandoffMeta = { id: crypto.getRandomValues(new Uint32Array(3)).reduce((a, n) => a + n.toString(36), "").slice(0, 20).padEnd(8, "0"), sentAt: Date.now() };
  const json = new TextEncoder().encode(JSON.stringify({ ...state, _meta: meta }));
  return HANDOFF_PREFIX + b64url(await pipe(json, new CompressionStream("deflate-raw")));
}

export type Decoded = { state: Record<string, unknown>; meta: HandoffMeta | null };

/** Devuelve el estado o null si el código no es válido. Nunca confía en el contenido: lo valida. */
export async function decodeHandoff(code: string): Promise<Decoded | null> {
  const c = code.trim();
  if (!c.startsWith(HANDOFF_PREFIX) || c.length > MAX_CODE) return null;
  try {
    const raw = await pipe(unb64url(c.slice(HANDOFF_PREFIX.length)), new DecompressionStream("deflate-raw"), 4_000_000);
    const st = JSON.parse(new TextDecoder().decode(raw)) as Record<string, unknown>;
    if (!st || typeof st !== "object" || !isValidPet(st.pet)) return null;
    const m = st._meta as Partial<HandoffMeta> | undefined;
    const meta = m && typeof m.id === "string" && META_RE.test(m.id) && typeof m.sentAt === "number" && Number.isFinite(m.sentAt) ? { id: m.id, sentAt: m.sentAt } : null;
    // Solo pasan las claves que viajan; el resto del paquete se ignora.
    return { state: Object.fromEntries(HANDOFF_KEYS.filter((k) => k in st).map((k) => [k, st[k]])), meta };
  } catch { return null; }
}

/**
 * Antirrepetición: qué riesgos tiene aplicar este paquete aquí.
 * - ya usado: el mismo paquete no se aplica dos veces (lista de los últimos 50 ids).
 * - más viejo: la mascota de aquí tiene progreso más reciente que la del paquete (sobrescribiría).
 * - caducado: el paquete tiene más de 24 h, o viene "del futuro" (reloj manipulado).
 */
export function handoffRisks(d: Decoded, local: { id: string; level: number; xp: number } | null, used: string[], now = Date.now()) {
  const pet = d.state.pet as { id: string; level: number; xp: number };
  const progress = (p: { level: number; xp: number }) => p.level * 1e7 + p.xp;
  return {
    reused: !!d.meta && used.includes(d.meta.id),
    older: !!local && local.id === pet.id && progress(local) > progress(pet),
    stale: !d.meta || now - d.meta.sentAt > 24 * 3_600_000 || d.meta.sentAt - now > 10 * 60_000,
  };
}
