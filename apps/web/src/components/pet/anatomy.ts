/**
 * Anatomía de cada especie, en las unidades de su calco (unos 800 × 1200). La ropa, el cyberware y la cara se dibujan con estas medidas,
 * así cada pieza sigue la forma de ese animal en vez de ir pegada encima. Los anchos de cabeza y tronco los mide scripts/trace-pets/rig.py.
 */
import type { SpeciesId } from "@nko/core";
import SHAPE from "./shape.json";

export type PartId = "tail" | "torso" | "legL" | "legR" | "armL" | "armR" | "prop" | "head" | "earL" | "earR";
/** k "d": es la sombra del relleno (se recolorea con la tela o el metal). */
export interface Layer { f: string; d: string; k?: "d" }
/** s: silueta (color de línea) · i: relleno · l: colores de encima */
export interface Part { s: string; f: string; i: string; l: Layer[] }
export interface Eye { x: number; y: number; rx: number; ry: number; lid: string }
export interface Sprite { w: number; h: number; top: number; bot: number; neck: number; line: string; fur: string; eyes: Eye[]; parts: Partial<Record<PartId, Part>> }

export type Pt = readonly [number, number];
/** a: hombro · b: codo · c: muñeca · h: mano · w: medio ancho en cada una */
export interface Arm { a: Pt; b: Pt; c: Pt; h: Pt; w: readonly [number, number, number] }
/** a: cadera · k: rodilla · f: pie */
export interface Leg { a: Pt; k: Pt; f: Pt; w: number }
export interface Mouth { kind: "w" | "smile"; x: number; y: number; w: number; dip: number; /** de dónde baja la línea de la nariz */ from: number | null }

export interface Body {
  w: number; h: number; axis: number;
  /** Curva de la barbilla, de lado a lado: por ahí asoman bufandas y collares. */
  chin: readonly Pt[];
  /** Altura de la frente donde se apoyan cintas y gorros (en los lados; en el centro sube `rise`). */
  band: number; rise: number;
  /** Lo más alto del cráneo sin contar flequillo, y hasta dónde llega el pelo. */
  crown: number; tuft: number;
  mouth: Mouth;
  whiskers?: readonly string[];
  arm: Arm; armR: Arm; leg: Leg; legR: Leg;
  /** Línea central de la cola y su medio grosor (si la especie no enseña cola, null). */
  tail: { path: readonly Pt[]; w: number } | null;
  /** Por dónde sale una cola mecánica si no hay. */
  rump: Pt;
  /** Bajo de chaquetas; ancho que ganan por delante. */
  hem: number;
  /** Centro de los auriculares (lado izquierdo; el otro es el reflejo). */
  cup: Pt; cupR: number;
  /** Dónde va el módulo de comunicaciones (lado izquierdo de la cabeza). */
  port: Pt;
  /** Grados para levantar los brazos por fuera, y para llevarlos a la boca. */
  raise: number; toMouth: number;
}

const flip = (x: number, p: Pt): Pt => [2 * x - p[0], p[1]];
const flipArm = (x: number, m: Arm): Arm => ({ a: flip(x, m.a), b: flip(x, m.b), c: flip(x, m.c), h: flip(x, m.h), w: m.w });
const flipLeg = (x: number, m: Leg): Leg => ({ a: flip(x, m.a), k: flip(x, m.k), f: flip(x, m.f), w: m.w });

const make = (b: Omit<Body, "armR" | "legR" | "w" | "h"> & { armR?: Arm; legR?: Leg }, sp: SpeciesId): Body => ({ ...b, w: SHAPE[sp].w, h: SHAPE[sp].h, armR: b.armR ?? flipArm(b.axis, b.arm), legR: b.legR ?? flipLeg(b.axis, b.leg) });

export const BODY: Record<SpeciesId, Body> = {
  bear: make({
    axis: 402.5, chin: [[150, 578], [185, 598], [240, 611], [295, 621], [402, 634], [510, 621], [565, 611], [620, 598], [655, 578]],
    band: 258, rise: 26, crown: 62, tuft: 58, mouth: { kind: "w", x: 402, y: 482, w: 66, dip: 20, from: 444 },
    arm: { a: [172, 676], b: [118, 796], c: [102, 872], h: [112, 924], w: [50, 50, 50] }, leg: { a: [262, 1006], k: [262, 1082], f: [268, 1160], w: 84 },
    tail: null, rump: [640, 985], hem: 985, cup: [78, 372], cupR: 62, port: [82, 330], raise: 138, toMouth: -34,
  }, "bear"),
  hamster: make({
    axis: 372, chin: [[60, 548], [100, 566], [165, 583], [260, 606], [372, 618], [484, 606], [579, 583], [644, 566], [684, 548]],
    band: 236, rise: 26, crown: 92, tuft: 36, mouth: { kind: "w", x: 372, y: 456, w: 66, dip: 17, from: 416 },
    arm: { a: [138, 655], b: [182, 738], c: [228, 776], h: [262, 780], w: [48, 42, 34] }, leg: { a: [160, 930], k: [168, 990], f: [205, 1076], w: 88 },
    tail: null, rump: [668, 960], hem: 930, cup: [92, 318], cupR: 58, port: [66, 372], raise: 158, toMouth: -62,
  }, "hamster"),
  otter: make({
    axis: 399, chin: [[150, 578], [185, 596], [235, 606], [285, 616], [399, 632], [513, 616], [563, 606], [613, 596], [650, 578]],
    band: 246, rise: 28, crown: 72, tuft: 22, mouth: { kind: "w", x: 400, y: 484, w: 122, dip: 28, from: 450 },
    whiskers: ["M204 446Q244 433 288 437", "M192 498Q226 479 268 467", "M234 536Q254 510 284 493"],
    arm: { a: [206, 672], b: [178, 786], c: [262, 822], h: [312, 812], w: [56, 52, 42] }, leg: { a: [262, 1034], k: [258, 1092], f: [262, 1160], w: 88 },
    tail: { path: [[610, 1062], [680, 1062], [750, 1078], [846, 1092]], w: 62 }, rump: [632, 1050], hem: 1012, cup: [84, 330], cupR: 58, port: [86, 330], raise: 140, toMouth: -30,
  }, "otter"),
  monkey: make({
    axis: 411.5, chin: [[200, 560], [243, 584], [290, 596], [335, 604], [411, 613], [488, 604], [533, 596], [580, 584], [623, 560]],
    band: 214, rise: 30, crown: 100, tuft: 20, mouth: { kind: "w", x: 411, y: 492, w: 72, dip: 14, from: 466 },
    arm: { a: [230, 668], b: [190, 768], c: [174, 824], h: [184, 884], w: [42, 40, 42] }, armR: { a: [593, 668], b: [634, 768], c: [650, 826], h: [642, 882], w: [42, 40, 42] },
    leg: { a: [306, 1000], k: [306, 1036], f: [296, 1108], w: 56 },
    tail: { path: [[584, 972], [650, 978], [708, 968], [746, 934], [764, 884], [766, 830], [750, 765], [722, 704], [704, 650], [708, 606], [736, 575], [780, 561], [826, 580], [851, 626], [846, 672], [812, 698], [776, 684]], w: 30 },
    rump: [580, 975], hem: 962, cup: [122, 372], cupR: 64, port: [118, 372], raise: 146, toMouth: -30,
  }, "monkey"),
  axolotl: make({
    axis: 421, chin: [[230, 456], [258, 476], [300, 487], [342, 496], [421, 507], [500, 496], [542, 487], [584, 476], [612, 456]],
    band: 226, rise: 24, crown: 108, tuft: 104, mouth: { kind: "smile", x: 421, y: 368, w: 86, dip: 30, from: null },
    arm: { a: [270, 545], b: [226, 612], c: [204, 652], h: [198, 678], w: [36, 36, 38] }, leg: { a: [305, 826], k: [305, 876], f: [304, 926], w: 54 },
    tail: { path: [[580, 852], [660, 850], [730, 836], [800, 806]], w: 66 }, rump: [580, 850], hem: 806, cup: [206, 330], cupR: 50, port: [206, 300], raise: 128, toMouth: -30,
  }, "axolotl"),
};

type Row = readonly number[];
function widthAt(rows: readonly Row[], y: number): [number, number] {
  const first = rows[0]!, last = rows[rows.length - 1]!;
  if (y <= first[0]!) return [first[1]!, first[2]!];
  if (y >= last[0]!) return [last[1]!, last[2]!];
  let i = 0; while (rows[i + 1]![0]! < y) i++;
  const a = rows[i]!, b = rows[i + 1]!, t = (y - a[0]!) / (b[0]! - a[0]!);
  return [a[1]! + (b[1]! - a[1]!) * t, a[2]! + (b[2]! - a[2]!) * t];
}
/** Bordes izquierdo y derecho del cráneo (sin orejas) a esa altura. */
export const skull = (sp: SpeciesId, y: number) => widthAt(SHAPE[sp].skull, y);
/** Bordes del tronco (sin brazos) a esa altura. */
export const trunk = (sp: SpeciesId, y: number) => widthAt(SHAPE[sp].trunk, y);

export const n1 = (v: number) => Math.round(v * 10) / 10;
export const at = (p: Pt) => `${n1(p[0])} ${n1(p[1])}`;
/** Curva suave que pasa por los puntos (Catmull-Rom → Bézier). */
export function through(pts: readonly Pt[], close = false): string {
  const n = pts.length, g = (i: number): Pt => (close ? pts[(i + n) % n]! : pts[Math.max(0, Math.min(n - 1, i))]!); let d = `M${at(pts[0]!)}`;
  for (let i = 0; i < (close ? n : n - 1); i++) { const a = g(i - 1), b = g(i), c = g(i + 1), e = g(i + 2); d += `C${n1(b[0] + (c[0] - a[0]) / 6)} ${n1(b[1] + (c[1] - a[1]) / 6)} ${n1(c[0] - (e[0] - b[0]) / 6)} ${n1(c[1] - (e[1] - b[1]) / 6)} ${at(c)}`; }
  return close ? d + "Z" : d;
}
/** Punto de la cinta de la frente: t va de −1 (izquierda) a 1 (derecha); en el centro sube `rise`. */
export function onBand(sp: SpeciesId, t: number, dy = 0, y = BODY[sp].band, rise = BODY[sp].rise): Pt {
  const [l, r] = skull(sp, y), cx = (l + r) / 2; return [cx + ((r - l) / 2) * t, y - rise * (1 - t * t) + dy];
}
/** Banda que rodea la frente de lado a lado, con grosor de `up` por arriba y `down` por abajo. */
export function bandPath(sp: SpeciesId, up: number, down: number, out = 0, y?: number, rise?: number): string {
  const k = [-1, -0.66, -0.33, 0, 0.33, 0.66, 1], push = (t: number): number => (t === -1 ? -out : t === 1 ? out : 0);
  const top = k.map((t): Pt => { const p = onBand(sp, t, -up, y, rise); return [p[0] + push(t), p[1]]; }), bot = [...k].reverse().map((t): Pt => { const p = onBand(sp, t, down, y, rise); return [p[0] + push(t), p[1]]; });
  return `${through(top)}L${at(bot[0]!)}${through(bot).slice(through(bot).indexOf("C"))}Z`;
}
/** Punto de la barbilla a la fracción t (0 izquierda, 1 derecha). */
export function onChin(sp: SpeciesId, t: number, dy = 0): Pt {
  const c = BODY[sp].chin, x = c[0]![0] + (c[c.length - 1]![0] - c[0]![0]) * t; let i = 0; while (i < c.length - 2 && c[i + 1]![0] < x) i++;
  const a = c[i]!, b = c[i + 1]!, k = (x - a[0]) / (b[0] - a[0]); return [x, a[1] + (b[1] - a[1]) * k + dy];
}

/** Medio plano como polígono: lo que queda detrás de `p` mirando hacia `dir` (para cortar una manga en la muñeca). */
export function behind(p: Pt, from: Pt, far = 900, slack = 0): string {
  const dx = p[0] - from[0], dy = p[1] - from[1], l = Math.hypot(dx, dy) || 1, ux = dx / l, uy = dy / l, px = p[0] + ux * slack, py = p[1] + uy * slack;
  return `M${n1(px - uy * far)} ${n1(py + ux * far)}L${n1(px + uy * far)} ${n1(py - ux * far)}L${n1(px + uy * far - ux * far)} ${n1(py - ux * far - uy * far)}L${n1(px - uy * far - ux * far)} ${n1(py + ux * far - uy * far)}Z`;
}
/** Tira que cruza un miembro en `p`, perpendicular a su eje. */
export function across(p: Pt, from: Pt, half: number, thick: number, bow = 0): string {
  const dx = p[0] - from[0], dy = p[1] - from[1], l = Math.hypot(dx, dy) || 1, ux = dx / l, uy = dy / l, nx = -uy, ny = ux, t = thick / 2;
  const q = (s: number, k: number): Pt => [p[0] + nx * half * s + ux * k, p[1] + ny * half * s + uy * k];
  return `M${at(q(-1, -t))}Q${at(q(0, -t + bow))} ${at(q(1, -t))}L${at(q(1, t))}Q${at(q(0, t + bow))} ${at(q(-1, t))}Z`;
}
export const lerpPt = (a: Pt, b: Pt, t: number): Pt => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
