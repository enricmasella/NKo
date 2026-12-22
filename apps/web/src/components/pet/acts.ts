/** Gestos: en qué postura están brazos, piernas y cuerpo a los `t` ms de empezar. Los muelles de Pet.tsx hacen el camino entre una y otra. */
import type { SpeciesId } from "@nko/core";
import type { Mien } from "./Face";
import { BODY } from "./anatomy";

export type Act = "walk" | "wave" | "cheer" | "punch" | "kick" | "guard" | "cast" | "talk" | "point" | "eat" | "down";
/** Brazos y piernas en grados hacia fuera (positivo = se levanta por fuera, en los dos lados). x, y en unidades de la caja de 200. */
export interface Pose { aL: number; aR: number; lL: number; lR: number; x: number; y: number; roll: number; head: number }
const REST: Pose = { aL: 0, aR: 0, lL: 0, lR: 0, x: 0, y: 0, roll: 0, head: 0 };

/** `dir`: hacia dónde actúa (1 derecha, −1 izquierda). Al golpear usa el brazo o la pierna de ese lado. */
export function poseOf(act: Act | null | undefined, t: number, sp: SpeciesId, dir: 1 | -1, still = false): Pose {
  if (!act) return REST;
  const up = BODY[sp].raise, s = still ? 1 : Math.sin(t / 110), side = (near: number, far: number, leg = 0) => (dir > 0 ? { aR: near, aL: far, lR: leg, lL: 0 } : { aL: near, aR: far, lL: leg, lR: 0 });
  switch (act) {
    case "walk": { const w = still ? 1 : Math.sin(t / 118); return { ...REST, aL: 10 + w * 12, aR: 10 - w * 12, lL: -w * 13, lR: w * 13, y: -Math.abs(Math.cos(t / 118)) * 3, roll: w * 2.6, head: -w * 2 }; }
    case "wave": return { ...REST, ...side(up * 0.86 + s * 15, 4), head: dir * 5, roll: dir * -1.5 };
    case "cheer": return { ...REST, aL: up * 0.94 + s * 8, aR: up * 0.94 - s * 8, y: still ? -5 : -Math.abs(Math.sin(t / 150)) * 11, head: s * 3 };
    // Carga hacia atrás, golpe largo y vuelta.
    case "punch": { const k = still ? 1 : t < 130 ? -0.4 : t < 330 ? 1 : 0.1; return { ...REST, ...side(k > 0 ? 88 * k : 24, k > 0 ? 24 : 40), x: dir * 13 * k, roll: dir * 9 * k, head: dir * -4 * k }; }
    case "kick": { const k = still ? 1 : t < 150 ? -0.35 : t < 400 ? 1 : 0.05; return { ...REST, ...side(k > 0 ? 40 : 14, k > 0 ? 62 : 20, k > 0 ? 25 * k : -8), x: dir * 9 * k, y: k > 0 ? -6 : 0, roll: dir * -17 * k, head: dir * 9 * k }; }
    case "guard": return { ...REST, aL: 30, aR: 30, x: dir * -4, y: 2, roll: dir * -4, head: dir * 4 };
    case "cast": return { ...REST, ...side(98 + s * 4, 58 - s * 4), y: -3 + s * 1.2, roll: dir * 3, head: dir * -5 };
    case "talk": return { ...REST, aL: 12 + s * 7, aR: 18 + Math.sin(t / 260) * 14, head: Math.sin(t / 330) * 3 };
    case "point": return { ...REST, ...side(84, 6), head: dir * 5 };
    case "eat": return { ...REST, aL: BODY[sp].toMouth * 0.5 + s * 5, aR: BODY[sp].toMouth * 0.5 - s * 5, head: s * 2 };
    case "down": return { ...REST, aL: 46, aR: 46, lL: 14, lR: 14, x: dir * -10, y: 8, roll: dir * -15, head: dir * -9 };
  }
}
/** Gestos que alargan el brazo. */
export const REACH: ReadonlySet<Act> = new Set<Act>(["wave", "cheer", "punch", "kick", "cast", "point", "down"]);
export const mienOfAct: Record<Act, Mien | null> = { walk: null, wave: "joy", cheer: "bliss", punch: "fierce", kick: "fierce", guard: "stern", cast: "stern", talk: "talk", point: "stern", eat: "yum", down: "hurt" };
