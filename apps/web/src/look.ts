/** Personalización visual de la mascota (no afecta al combate). */
export interface Look {
  hat: string | null;
  neck: string | null;
  eyes: string | null;
  body: string | null;
  ears: string | null;
  eyeShape: "round" | "sleepy" | "sparkle";
  blush: boolean;
  /** Color del iris (null: el negro de siempre). */
  iris: Iris | null;
  /** Marca en la mejilla. */
  mark: Mark | null;
  /** Tinte de cada prenda (sin tinte: su color original). */
  dye: Partial<Record<Slot, Dye>>;
  /** Color de los LED del cyberware. */
  led: string;
  showCyberware: boolean;
  scene: "room" | "rooftop" | "lab";
  field: "kinari" | "sakura" | "matcha" | "hinoki";
  size: number;
  /** Carácter: cambia sus gestos, cuánto salta, cómo pasea por el escritorio y cuánto habla. */
  temper: Temper;
  /** Decoración de la habitación (la interfaz). */
  room: RoomLook;
}

export type Slot = "hat" | "neck" | "eyes" | "body" | "ears";
export const SLOTS: Slot[] = ["hat", "ears", "eyes", "neck", "body"];
export const IRIS = { miel: "#c98a3c", musgo: "#7d9a58", cielo: "#6f9cc4", ciruela: "#9a6fa8", ceniza: "#8f8a84" } as const;
export type Iris = keyof typeof IRIS;
export const MARKS = { pecas: "pecas", corazon: "corazón", estrella: "estrella", tirita: "tirita", rayas: "rayas" } as const;
export type Mark = keyof typeof MARKS;
/** Tintes de tela: matiz, fuerza del color y luz. */
export const DYES = {
  bermellon: { name: "bermellón", hue: 10, sat: 0.62, lum: 1, show: "#c8553d" }, mostaza: { name: "mostaza", hue: 42, sat: 0.62, lum: 1.06, show: "#d3a13f" },
  matcha: { name: "matcha", hue: 88, sat: 0.34, lum: 1, show: "#8a9c5e" }, anil: { name: "añil", hue: 218, sat: 0.42, lum: 0.95, show: "#4f6b9a" },
  ciruela: { name: "ciruela", hue: 318, sat: 0.32, lum: 0.92, show: "#8c5a7c" }, tinta: { name: "tinta", hue: 25, sat: 0.08, lum: 0.62, show: "#3a3430" },
} as const;
export type Dye = keyof typeof DYES;
/** Un conjunto guardado: qué lleva puesto y de qué color. */
export interface Outfit { id: string; name: string; hat: string | null; neck: string | null; eyes: string | null; body: string | null; ears: string | null; dye: Partial<Record<Slot, Dye>> }
export const MAX_OUTFITS = 8;

export type Temper = "tranquila" | "inquieta" | "dormilona" | "curiosa";
export const TEMPERS: { id: Temper; name: string; hint: string }[] = [
  { id: "tranquila", name: "tranquila", hint: "gestos suaves, a su ritmo" },
  { id: "inquieta", name: "inquieta", hint: "salta y pasea más, habla más" },
  { id: "dormilona", name: "dormilona", hint: "bosteza, pasea poco y despacio" },
  { id: "curiosa", name: "curiosa", hint: "te sigue con la mirada y se asoma más" },
];

export const ROOM_PROPS = ["furin", "bonsai", "libros", "maneki", "radiador", "tetera", "potos", "cintas"] as const;
export type RoomProp = (typeof ROOM_PROPS)[number];
export interface RoomLook { view: "ciudad" | "bambu" | "luna"; lantern: "papel" | "bermellon" | "anil"; floor: "tatami" | "madera"; scroll: "enso" | "monte" | "ola" | "luna"; cushion: "ninguno" | "anil" | "bermellon" | "matcha"; /** tono de la madera */ wood: "cedro" | "fresno" | "nogal" | "ebano"; /** hora de la luz: la real o una fija */ light: "real" | "manana" | "tarde" | "noche"; /** fósforo del monitor */ screen: "verde" | "ambar" | "azul"; props: RoomProp[] }
export const DEFAULT_ROOM: RoomLook = { view: "ciudad", lantern: "papel", floor: "tatami", scroll: "enso", cushion: "anil", wood: "cedro", light: "real", screen: "verde", props: ["furin"] };

export const DEFAULT_LOOK: Look = {
  hat: null, neck: null, eyes: null, body: null, ears: null,
  eyeShape: "round", blush: true, iris: null, mark: null, dye: {}, led: "#7fe0c8", showCyberware: true, scene: "room", field: "kinari", size: 1, temper: "tranquila", room: DEFAULT_ROOM,
};

/** Dónde va cada cosmético de la tienda. */
export const COSMETIC_SLOT: Record<string, keyof Pick<Look, "hat" | "neck" | "eyes" | "body" | "ears">> = {
  "gorro-led": "hat",
  "bufanda-neon": "neck",
  "gafas-visor": "eyes",
  "chaqueta-reflectante": "body",
  "auriculares-gato": "ears",
  kanzashi: "ears",
  "mascara-kitsune": "hat",
  furoshiki: "neck",
  "cable-reparado": "neck",
  "gafas-soldador": "eyes",
  hanten: "body",
  suzu: "neck",
  "gafas-redondas": "eyes",
  boina: "hat",
  hachimaki: "hat",
  "parche-optico": "eyes",
};

export const LED_COLORS = ["#7fe0c8", "#f2a3b3", "#9cc6ff", "#f1d27a", "#ffb38a", "#ffffff"];
/** Fondos de la pantalla, paleta crema y madera clara (inspirada en DOSI). */
export const FIELDS = { kinari: "#e9ddc9", sakura: "#ecd6cd", matcha: "#d8dcc3", hinoki: "#e2cba8" } as const;
export const FIELD_NAMES: Record<keyof typeof FIELDS, string> = { kinari: "crudo", sakura: "cerezo", matcha: "matcha", hinoki: "hinoki" };

/** Opciones válidas de la habitación: lo que llegue de una partida o un paquete se ajusta a ellas. */
export const ROOM_CHOICES = {
  view: ["ciudad", "bambu", "luna"],
  lantern: ["papel", "bermellon", "anil"],
  floor: ["tatami", "madera"],
  scroll: ["enso", "monte", "ola", "luna"],
  cushion: ["ninguno", "anil", "bermellon", "matcha"],
  wood: ["cedro", "fresno", "nogal", "ebano"],
  light: ["real", "manana", "tarde", "noche"],
  screen: ["verde", "ambar", "azul"],
} as const satisfies { [K in Exclude<keyof RoomLook, "props">]: readonly RoomLook[K][] };

export function cleanRoom(r: unknown): RoomLook {
  const o = (r && typeof r === "object" ? r : {}) as Record<string, unknown>;
  const pick = <K extends keyof typeof ROOM_CHOICES>(k: K): RoomLook[K] =>
    ((ROOM_CHOICES[k] as readonly string[]).includes(o[k] as string) ? o[k] : DEFAULT_ROOM[k]) as RoomLook[K];
  const props = Array.isArray(o.props) ? ROOM_PROPS.filter((x) => (o.props as unknown[]).includes(x)) : DEFAULT_ROOM.props;
  return { view: pick("view"), lantern: pick("lantern"), floor: pick("floor"), scroll: pick("scroll"), cushion: pick("cushion"), wood: pick("wood"), light: pick("light"), screen: pick("screen"), props };
}

/** ¿Es de noche en la habitación? Con la luz fija manda la elegida; si no, el reloj. */
export const isNight = (light: RoomLook["light"], hour: number) => (light === "real" ? hour >= 20 || hour < 7 : light === "noche");

const wornIn = (slot: Slot, v: unknown) => (typeof v === "string" && Object.hasOwn(COSMETIC_SLOT, v) && COSMETIC_SLOT[v] === slot ? v : null);
function cleanDye(v: unknown): Partial<Record<Slot, Dye>> {
  const o = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  return Object.fromEntries(SLOTS.filter((s) => typeof o[s] === "string" && Object.hasOwn(DYES, o[s] as string)).map((s) => [s, o[s]])) as Partial<Record<Slot, Dye>>;
}
/** Conjuntos guardados o recibidos: solo prendas que existen, en su sitio. */
export function cleanOutfits(v: unknown): Outfit[] {
  if (!Array.isArray(v)) return [];
  return v.filter((x): x is Record<string, unknown> => !!x && typeof x === "object" && typeof (x as Outfit).id === "string" && typeof (x as Outfit).name === "string").slice(0, MAX_OUTFITS)
    .map((x) => ({ id: String(x.id).slice(0, 40), name: String(x.name).slice(0, 24), hat: wornIn("hat", x.hat), neck: wornIn("neck", x.neck), eyes: wornIn("eyes", x.eyes), body: wornIn("body", x.body), ears: wornIn("ears", x.ears), dye: cleanDye(x.dye) }));
}

/** Ajusta una apariencia guardada o recibida en un paquete a lo que existe: nada de tamaños imposibles ni valores raros. */
export function cleanLook(l: unknown): Look {
  const o = (l && typeof l === "object" ? l : {}) as Partial<Record<keyof Look, unknown>>, d = DEFAULT_LOOK;
  const worn = (slot: Slot) => wornIn(slot, o[slot]);
  const one = <T extends string>(v: unknown, list: readonly T[], def: T): T => ((list as readonly string[]).includes(v as string) ? (v as T) : def);
  const flag = (v: unknown, def: boolean) => (typeof v === "boolean" ? v : def);
  return {
    hat: worn("hat"), neck: worn("neck"), eyes: worn("eyes"), body: worn("body"), ears: worn("ears"),
    eyeShape: one(o.eyeShape, ["round", "sleepy", "sparkle"] as const, d.eyeShape), blush: flag(o.blush, d.blush), iris: one<Iris | "">(o.iris, Object.keys(IRIS) as Iris[], "") || null, mark: one<Mark | "">(o.mark, Object.keys(MARKS) as Mark[], "") || null, dye: cleanDye(o.dye), showCyberware: flag(o.showCyberware, d.showCyberware),
    led: typeof o.led === "string" && /^#[0-9a-f]{6}$/i.test(o.led) ? o.led : d.led,
    scene: one(o.scene, ["room", "rooftop", "lab"] as const, d.scene), field: one(o.field, Object.keys(FIELDS) as Look["field"][], d.field),
    size: typeof o.size === "number" && Number.isFinite(o.size) ? Math.max(0.8, Math.min(1.25, o.size)) : d.size,
    temper: one(o.temper, TEMPERS.map((t) => t.id), d.temper), room: cleanRoom(o.room),
  };
}
