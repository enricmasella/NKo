import { z } from "zod";
import { capacity, deckSize, SLOT_COUNTS, usedCapacity, type BuildState } from "./build";
import type { FighterInput } from "./combat";
import type { PetState } from "./pet";
import { AttributeId, SlotId, SpeciesId, type ContentBundle } from "./schemas";

/**
 * "Fantasma": copia de la build de una mascota para que otros la reten (PvP asíncrono).
 * Viene de fuera (archivo, enlace, servidor), así que se valida y se sanea siempre.
 */
export const GhostCard = z.object({
  v: z.literal(1),
  name: z.string().min(1).max(20),
  species: SpeciesId,
  coat: z.string().max(20),
  level: z.number().int().min(1).max(60),
  attributes: z.record(AttributeId, z.number().int().min(3).max(20)),
  perks: z.array(z.string().max(40)).max(40),
  implants: z.partialRecord(SlotId, z.array(z.string().max(40)).max(3)),
  deck: z.array(z.string().max(40)).max(8),
});
export type GhostCard = z.infer<typeof GhostCard>;

export function toGhost(pet: PetState): GhostCard {
  return { v: 1, name: pet.name, species: pet.species, coat: pet.coat, level: pet.level, attributes: pet.build.attributes, perks: pet.build.perks, implants: pet.build.implants, deck: pet.build.deck };
}

export type GhostResult = { ok: true; fighter: FighterInput; card: GhostCard } | { ok: false; error: string };

/** Valida forma + reglas del juego (ids existentes, puntos posibles para su nivel, ranuras, deck). */
export function parseGhost(raw: unknown, content: ContentBundle): GhostResult {
  const p = GhostCard.safeParse(raw);
  if (!p.success) return { ok: false, error: "formato no válido" };
  const g = p.data;
  const attrTotal = Object.values(g.attributes).reduce((a, b) => a + b, 0);
  // 15 base + 7 iniciales + 1 por nivel subido.
  if (attrTotal > 15 + 7 + (g.level - 1)) return { ok: false, error: "atributos imposibles para su nivel" };
  if (g.perks.length > 1 + (g.level - 1)) return { ok: false, error: "demasiados perks" };
  for (const id of g.perks) {
    const perk = content.perks.find((x) => x.id === id);
    const role = perk && content.roles.find((r) => r.id === perk.role);
    if (!perk || !role || g.attributes[role.attribute] < perk.requires) return { ok: false, error: `perk no válido: ${id}` };
  }
  const implants: BuildState["implants"] = {};
  for (const [slot, ids] of Object.entries(g.implants) as [keyof typeof SLOT_COUNTS, string[]][]) {
    if ((ids?.length ?? 0) > SLOT_COUNTS[slot]) return { ok: false, error: "ranura sobrecargada" };
    for (const id of ids ?? []) {
      const imp = content.implants.find((i) => i.id === id);
      if (!imp || imp.slot !== slot) return { ok: false, error: `implante no válido: ${id}` };
    }
    implants[slot] = [...new Set(ids)];
  }
  const build: BuildState = { attributes: g.attributes, attributePoints: 0, perkPoints: 0, perks: [...new Set(g.perks)], implants, deck: [] };
  const size = deckSize(build, content);
  const deck = [...new Set(g.deck)];
  if (deck.length > size) return { ok: false, error: "deck demasiado grande" };
  if (deck.some((id) => !content.hacks.some((h) => h.id === id))) return { ok: false, error: "hack no válido" };
  build.deck = deck;
  if (usedCapacity(build, content) > capacity(build, g.level, content) + 10) return { ok: false, error: "cyberware imposible" };
  const safeName = g.name.replace(/[\u0000-\u001f<>]/g, "").trim() || "fantasma";
  return { ok: true, card: { ...g, name: safeName }, fighter: { id: `ghost-${safeName}`, name: safeName, species: g.species, level: g.level, build, strategy: deck.length > 2 ? "hacker" : "balanced" } };
}

/** Codifica/decodifica un fantasma en texto compartible (base64url de JSON). */
export function encodeGhost(card: GhostCard): string {
  const bytes = new TextEncoder().encode(JSON.stringify(card));
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return "NKO1." + btoa(bin).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}

export function decodeGhost(text: string): unknown {
  const t = text.trim();
  if (!t.startsWith("NKO1.") || t.length > 8000) return null;
  try {
    const b64 = t.slice(5).replaceAll("-", "+").replaceAll("_", "/");
    const bin = atob(b64 + "===".slice((b64.length + 3) % 4));
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    return null;
  }
}
