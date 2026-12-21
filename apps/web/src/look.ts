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
  /** Decoración de la habitación (la interfaz). */
  room: RoomLook;
}

export const ROOM_PROPS = ["furin", "bonsai", "libros", "maneki", "radiador"] as const;
export type RoomProp = (typeof ROOM_PROPS)[number];
export interface RoomLook { view: "ciudad" | "bambu" | "luna"; lantern: "papel" | "bermellon" | "anil"; floor: "tatami" | "madera"; scroll: "enso" | "monte" | "ola"; props: RoomProp[] }
export const DEFAULT_ROOM: RoomLook = { view: "ciudad", lantern: "papel", floor: "tatami", scroll: "enso", props: ["furin"] };

export const DEFAULT_LOOK: Look = {
  hat: null, neck: null, eyes: null, body: null, ears: null,
  eyeShape: "round", blush: true, led: "#7fe0c8", showCyberware: true, scene: "room", field: "kinari", size: 1, room: DEFAULT_ROOM,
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
};

export const LED_COLORS = ["#7fe0c8", "#f2a3b3", "#9cc6ff", "#f1d27a", "#ffb38a", "#ffffff"];
/** Fondos de la pantalla, paleta crema y madera clara (inspirada en DOSI). */
export const FIELDS = { kinari: "#e9ddc9", sakura: "#ecd6cd", matcha: "#d8dcc3", hinoki: "#e2cba8" } as const;
export const FIELD_NAMES: Record<keyof typeof FIELDS, string> = { kinari: "crudo", sakura: "cerezo", matcha: "matcha", hinoki: "hinoki" };
