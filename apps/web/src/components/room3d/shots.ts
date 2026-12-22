/**
 * Planos de cámara. Cada sección tiene el suyo: a qué mira, desde qué lado y cuánto encuadra (medio alto y medio ancho, en metros).
 * El de casa es bajo, casi a la altura del tatami, como en el cine de Ozu.
 */
import type { Module } from "../../store";

export type Shot = { t: [number, number, number]; yaw: number; pitch: number; h: number; w: number };
export const HOME: Shot = { t: [-0.02, 1.13, -0.3], yaw: 0.27, pitch: 0.12, h: 1.5, w: 2.45 };
export const HOME_TALL: Shot = { t: [-0.05, 0.86, -0.1], yaw: 0.16, pitch: 0.17, h: 1.7, w: 1.18 };
/** Caja recién llegada: plano cerrado, con la habitación en penumbra detrás. */
export const ARRIVAL: Shot = { t: [0, 0.62, -0.1], yaw: 0.2, pitch: 0.1, h: 0.8, w: 0.95 };
/** Mientras decoras: cabe la habitación entera en el hueco que deja el panel. */
export const ROOM_WIDE: Shot = { t: [-0.1, 1.15, -0.6], yaw: 0.2, pitch: 0.1, h: 1.35, w: 1.95 };
export const SHOTS: Record<Module, Shot> = {
  care: { t: [0.22, 0.42, 0], yaw: 0.34, pitch: 0.17, h: 0.64, w: 0.82 },
  focus: { t: [-0.5, 1.28, -0.25], yaw: 0.2, pitch: -0.02, h: 1.18, w: 0.95 },
  deck: { t: [-1.32, 0.72, -0.72], yaw: 0.42, pitch: 0.16, h: 0.62, w: 0.8 },
  battle: { t: [-1.6, 1.22, 0.3], yaw: 0.5, pitch: 0.02, h: 0.98, w: 0.85 },
  story: { t: [0.82, 1.28, -1.7], yaw: 0.16, pitch: -0.01, h: 0.84, w: 0.92 },
  shop: { t: [1.68, 0.72, -1.2], yaw: 0.06, pitch: 0.12, h: 0.86, w: 0.9 },
  style: { t: [-0.2, 0.66, -0.3], yaw: 0.1, pitch: 0.06, h: 0.76, w: 0.72 },
  net: { t: [0.17, 0.5, -1.4], yaw: 0.52, pitch: 0.1, h: 0.56, w: 0.62 },
};
