/** Personalización visual de la mascota (no afecta al combate). */
export interface Look {
  hat: string | null;
  neck: string | null;
  eyes: string | null;
  body: string | null;
  ears: string | null;
  eyeShape: "round" | "sleepy" | "sparkle";
  blush: boolean;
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

export type Temper = "tranquila" | "inquieta" | "dormilona" | "curiosa";
export const TEMPERS: { id: Temper; name: string; hint: string }[] = [
  { id: "tranquila", name: "tranquila", hint: "gestos suaves, a su ritmo" },
  { id: "inquieta", name: "inquieta", hint: "salta y pasea más, habla más" },
  { id: "dormilona", name: "dormilona", hint: "bosteza, pasea poco y despacio" },
  { id: "curiosa", name: "curiosa", hint: "te sigue con la mirada y se asoma más" },
];

export const ROOM_PROPS = ["furin", "bonsai", "libros", "maneki", "radiador", "tetera", "potos", "cintas"] as const;
export type RoomProp = (typeof ROOM_PROPS)[number];
export interface RoomLook { view: "ciudad" | "bambu" | "luna"; lantern: "papel" | "bermellon" | "anil"; floor: "tatami" | "madera"; scroll: "enso" | "monte" | "ola" | "luna"; cushion: "ninguno" | "anil" | "bermellon" | "matcha"; props: RoomProp[] }
export const DEFAULT_ROOM: RoomLook = { view: "ciudad", lantern: "papel", floor: "tatami", scroll: "enso", cushion: "anil", props: ["furin"] };

export const DEFAULT_LOOK: Look = {
  hat: null, neck: null, eyes: null, body: null, ears: null,
  eyeShape: "round", blush: true, led: "#7fe0c8", showCyberware: true, scene: "room", field: "kinari", size: 1, temper: "tranquila", room: DEFAULT_ROOM,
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
} as const satisfies { [K in Exclude<keyof RoomLook, "props">]: readonly RoomLook[K][] };

export function cleanRoom(r: unknown): RoomLook {
  const o = (r && typeof r === "object" ? r : {}) as Record<string, unknown>;
  const pick = <K extends keyof typeof ROOM_CHOICES>(k: K): RoomLook[K] =>
    ((ROOM_CHOICES[k] as readonly string[]).includes(o[k] as string) ? o[k] : DEFAULT_ROOM[k]) as RoomLook[K];
  const props = Array.isArray(o.props) ? ROOM_PROPS.filter((x) => (o.props as unknown[]).includes(x)) : DEFAULT_ROOM.props;
  return { view: pick("view"), lantern: pick("lantern"), floor: pick("floor"), scroll: pick("scroll"), cushion: pick("cushion"), props };
}
