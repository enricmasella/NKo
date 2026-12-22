/**
 * Cyberware. Sigue las láminas de referencia (docs/art/ref/21-25): no son pegatinas sobre el pelaje, son miembros y placas que ocupan
 * el sitio del cuerpo. Brazos, manos, piernas y cola recolorean su propia silueta en metal; el resto se ancla a la anatomía de cada especie.
 * El tono del metal lo da la rareza del implante.
 */
import type { Ref } from "react";
import type { Rarity, SlotId } from "@nko/core";
import { shade } from "../color";
import { across, at, behind, lerpPt, n1, onChin, skull, through, trunk, type Pt } from "./anatomy";
import { Recolor, nape, under, wrap, type Ctx } from "./Wear";

export type CyberSet = Partial<Record<SlotId, boolean | Rarity>>;
interface Metal { base: string; dark: string; deep: string; light: string }
const METAL: Record<Rarity, Metal> = {
  common: { base: "#a3adb2", dark: "#78848a", deep: "#525c62", light: "#d3dbdd" }, rare: { base: "#8ba3b8", dark: "#64798d", deep: "#44525f", light: "#c3d5e2" }, epic: { base: "#a297b8", dark: "#776c8e", deep: "#51496a", light: "#d6cfe3" },
  legendary: { base: "#d0ae69", dark: "#a08045", deep: "#6b5330", light: "#f2dfae" }, prototype: { base: "#5b666d", dark: "#424b51", deep: "#2b3237", light: "#93a1a8" },
};
const metal = (v: boolean | Rarity | undefined): Metal => METAL[typeof v === "string" ? v : "common"];
const ORDER: Rarity[] = ["common", "rare", "epic", "legendary", "prototype"];
/** De una lista de implantes a lo que se ve: por ranura, el de mayor rareza. */
export function cyberSet(list: { slot: SlotId; rarity: Rarity }[]): CyberSet {
  const out: CyberSet = {}; for (const i of list) { const had = out[i.slot]; if (typeof had !== "string" || ORDER.indexOf(i.rarity) > ORDER.indexOf(had)) out[i.slot] = i.rarity; } return out;
}

interface P { c: Ctx; cy: CyberSet }
const chinMid = (c: Ctx) => onChin(c.sp, 0.5)[1];
const Led = ({ x, y, r, c }: { x: number; y: number; r: number; c: Ctx }) => <g><circle cx={n1(x)} cy={n1(y)} r={n1(r * 2.1)} fill={c.led} opacity="0.26" /><circle cx={n1(x)} cy={n1(y)} r={r} fill={c.led} className="led-pulse" /></g>;
const Bolt = ({ x, y, m, line, r = 8 }: { x: number; y: number; m: Metal; line: string; r?: number }) => <circle cx={n1(x)} cy={n1(y)} r={r} fill={m.light} stroke={line} strokeWidth="6" />;

/** Corazón del reactor y cadera del filtro, por especie: donde no lo tapan los brazos. */
const HEART: Record<Ctx["sp"], Pt> = { bear: [480, 768], hamster: [372, 738], otter: [462, 676], monkey: [462, 722], axolotl: [472, 622] };
const HIP: Record<Ctx["sp"], Pt> = { bear: [232, 926], hamster: [122, 880], otter: [214, 962], monkey: [290, 930], axolotl: [312, 764] };

// ---------- detrás del cuerpo ----------
/** Cola mecánica para quien no enseña la suya: vértebras y pinza, como la de la lámina del mono. */
export function CyberBack({ c, cy }: P) {
  if (!cy.tail || c.b.tail) return null;
  const m = metal(cy.tail), [x, y] = c.b.rump, d = through([[x - 60, y + 26], [x + 60, y + 44], [x + 156, y + 18], [x + 218, y - 56], [x + 222, y - 140], [x + 176, y - 192]]);
  return (
    <g>
      <path d={d} fill="none" stroke={c.line} strokeWidth="60" strokeLinecap="round" /><path d={d} fill="none" stroke={m.base} strokeWidth="35" strokeLinecap="round" /><path d={d} fill="none" stroke={m.light} strokeWidth="8" strokeLinecap="round" opacity="0.7" transform="translate(-6 -8)" /><path d={d} fill="none" stroke={c.line} strokeWidth="35" strokeDasharray="7 31" />
      <g transform={`translate(${x + 172} ${y - 196}) rotate(-52)`}><path d="M-8 -30Q44 -52 74 -16L48 -8Q30 -22 4 -8ZM-8 30Q44 52 74 16L48 8Q30 22 4 8Z" fill={m.dark} stroke={c.line} strokeWidth="14" strokeLinejoin="round" /><circle r="29" fill={m.base} stroke={c.line} strokeWidth="15" /></g><Led x={x + 172} y={y - 196} r={10} c={c} />
    </g>
  );
}

/** Cola de verdad hecha metal: segmentos a lo largo de su línea central. Va dentro del grupo de la cola. */
export function CyberTail({ c, cy }: P) {
  const p = c.parts.tail, t = c.b.tail; if (!cy.tail || !t || !p) return null;
  const m = metal(cy.tail), u = `${c.uid}-tail`, cuts: string[] = [], step = c.sp === "monkey" ? 36 : 46; let left = step * 0.6, prev: Pt = t.path[0]!;
  // Puntos cada `step` a lo largo de la línea central
  for (let i = 1; i < t.path.length; i++) { const e = t.path[i]!, len = Math.hypot(e[0] - prev[0], e[1] - prev[1]); let s = left; while (s < len) { const q = lerpPt(prev, e, s / len), dx = (e[0] - prev[0]) / len, dy = (e[1] - prev[1]) / len, w = t.w * 1.5; cuts.push(`M${n1(q[0] - dy * w)} ${n1(q[1] + dx * w)}Q${n1(q[0] - dx * 14)} ${n1(q[1] - dy * 14)} ${n1(q[0] + dy * w)} ${n1(q[1] - dx * w)}`); s += step; } left = s - len; prev = e; }
  const end = t.path[t.path.length - 1]!;
  return (
    <g>
      <clipPath id={u}><path d={p.i} /></clipPath><Recolor part={p} line={c.line} fill={m.base} dark={m.dark} />
      <g clipPath={`url(#${u})`} fill="none"><path d={through(t.path)} stroke={m.light} strokeWidth={n1(t.w * 0.36)} opacity="0.55" strokeLinecap="round" /><path d={cuts.join("")} stroke={c.line} strokeWidth="9" /></g>
      {c.sp === "axolotl" && <g transform={`translate(${end[0] + 26} ${end[1] - 6})`}><g className="prop-spin">{[0, 120, 240].map((a) => <path key={a} d="M0 -6Q26 -30 14 -74Q-16 -66 -8 -10Z" fill={m.light} stroke={c.line} strokeWidth="11" strokeLinejoin="round" transform={`rotate(${a})`} />)}</g><circle r="15" fill={m.base} stroke={c.line} strokeWidth="11" /></g>}
      {c.sp === "monkey" && <g transform={`translate(${end[0] + 10} ${end[1] - 6}) rotate(-70)`}><path d="M-6 -20Q26 -36 46 -10L28 -4Q16 -14 2 -4ZM-6 20Q26 36 46 10L28 4Q16 14 2 4Z" fill={m.dark} stroke={c.line} strokeWidth="10" strokeLinejoin="round" /></g>}
      <Led x={c.sp === "axolotl" ? end[0] + 26 : end[0] - (c.sp === "otter" ? 34 : 0)} y={end[1] - (c.sp === "axolotl" ? 6 : 4)} r={8} c={c} />
    </g>
  );
}

// ---------- torso ----------
export function CyberTorso({ c, cy }: P) {
  const t = c.parts.torso; if (!t) return null;
  const { b, sp, line } = c, ax = b.axis, y0 = chinMid(c), u = `${c.uid}-ct`, out = [];
  if (cy.integumentary) {
    const m = metal(cy.integumentary), R = (b.hem - y0) * 0.155, cx = ax, my = y0 + (b.hem - y0) * 0.56, hx: string[] = [], lit: string[] = [], hex = (x: number, y: number, r: number) => `M${[0, 1, 2, 3, 4, 5].map((i) => `${n1(x + r * Math.cos((i * Math.PI) / 3 + Math.PI / 6))} ${n1(y + r * Math.sin((i * Math.PI) / 3 + Math.PI / 6))}`).join("L")}Z`;
    for (let q = -3; q <= 3; q++) for (let s = -3; s <= 3; s++) { const x = cx + R * 1.732 * (q + s / 2), y = my + R * 1.5 * s; if (Math.hypot((x - cx) / ((trunk(sp, my)[1] - trunk(sp, my)[0]) * 0.44), (y - my) / ((b.hem - y0) * 0.5)) < 1) { hx.push(hex(x, y, R)); if ((q * 7 + s * 3 + 21) % 5 === 0) lit.push(hex(x, y, R * 0.86)); } }
    out.push(<g key="skin" clipPath={`url(#${u})`}><path d={hx.join("")} fill={m.light} opacity="0.26" /><path d={lit.join("")} fill={c.led} opacity="0.3" /><path d={hx.join("")} fill="none" stroke={c.led} strokeWidth="17" opacity="0.2" /><path d={hx.join("")} fill="none" stroke={c.led} strokeWidth="6.5" strokeLinejoin="round" opacity="0.95" className="subdermal" /></g>);
  }
  if (cy.legs && sp === "hamster") {
    const m = metal(cy.legs), d = (s: 1 | -1) => `M${ax - s * 380} 868Q${ax - s * 214} 846 ${ax - s * 138} 934Q${ax - s * 82} 1000 ${ax - s * 84} 1090L${ax - s * 380} 1090Z`;
    out.push(<g key="haunch"><clipPath id={`${u}h`}><path d={d(1) + d(-1)} /></clipPath><g clipPath={`url(#${u}h)`}><Recolor part={t} line={line} fill={m.base} dark={m.dark} /></g><g clipPath={`url(#${u}s)`} fill="none"><path d={d(1) + d(-1)} stroke={line} strokeWidth="20" /><path d={`M${ax - 262} 906q-30 40 -20 92M${ax + 262} 906q30 40 20 92`} stroke={m.light} strokeWidth="14" strokeLinecap="round" /></g>{([1, -1] as const).map((s) => <g key={s}><circle cx={ax - s * 208} cy={962} r="31" fill={m.dark} stroke={line} strokeWidth="13" /><Led x={ax - s * 208} y={962} r={10} c={c} /></g>)}</g>);
  }
  if (cy.skeleton) {
    const m = metal(cy.skeleton), yb = y0 + (b.hem - y0) * 0.5, [ln, rn] = nape(c), mid = trunk(sp, (y0 + yb) / 2), low = trunk(sp, yb);
    const plate = `M${ln[0] + 6} ${ln[1] - 16}Q${n1(mid[0] - 8)} ${n1((y0 + yb) / 2 - 20)} ${n1(low[0] + 4)} ${n1(yb - 22)}Q${n1(ax - (ax - low[0]) * 0.5)} ${n1(yb + 16)} ${ax} ${n1(yb + 4)}Q${n1(ax + (low[1] - ax) * 0.5)} ${n1(yb + 16)} ${n1(low[1] - 4)} ${n1(yb - 22)}Q${n1(mid[1] + 8)} ${n1((y0 + yb) / 2 - 20)} ${rn[0] - 6} ${rn[1] - 16}Q${ax} ${y0 - 10} ${ln[0] + 6} ${ln[1] - 16}Z`, w = low[1] - low[0];
    out.push(
      <g key="bones">
        <clipPath id={`${u}p`}><path d={plate} /></clipPath>
        <path d={plate} fill={m.base} stroke={line} strokeWidth="20" strokeLinejoin="round" />
        <g clipPath={`url(#${u}p)`} fill="none"><path d={`M${low[0] - 20} ${n1(yb - 30)}Q${ax} ${n1(yb + 30)} ${low[1] + 20} ${n1(yb - 30)}V${n1(yb + 60)}H${low[0] - 20}Z`} fill={m.dark} /><path d={`M${n1(ax - w * 0.34)} ${n1(y0 + 34)}Q${n1(ax - w * 0.42)} ${n1(y0 + 70)} ${n1(ax - w * 0.36)} ${n1(yb - 60)}`} stroke={m.light} strokeWidth="15" strokeLinecap="round" />
          <path d={`M${ax} ${y0}V${n1(yb + 20)}M${ax} ${n1(yb - 34)}Q${n1(ax - w * 0.3)} ${n1(yb - 26)} ${n1(ax - w * 0.52)} ${n1(yb - 74)}M${ax} ${n1(yb - 34)}Q${n1(ax + w * 0.3)} ${n1(yb - 26)} ${n1(ax + w * 0.52)} ${n1(yb - 74)}`} stroke={line} strokeWidth="11" strokeLinecap="round" /></g>
        <path d={`M${n1(ax - w * 0.25)} ${n1(y0 + 62)}l${n1(w * 0.13)} 16M${n1(ax + w * 0.25)} ${n1(y0 + 62)}l${n1(-w * 0.13)} 16`} stroke={line} strokeWidth="21" strokeLinecap="round" /><path d={`M${n1(ax - w * 0.25)} ${n1(y0 + 62)}l${n1(w * 0.13)} 16M${n1(ax + w * 0.25)} ${n1(y0 + 62)}l${n1(-w * 0.13)} 16`} stroke={c.led} strokeWidth="9" strokeLinecap="round" className="led-pulse" />
        <Bolt x={ax - w * 0.3} y={yb - 22} m={m} line={line} /><Bolt x={ax + w * 0.3} y={yb - 22} m={m} line={line} />
      </g>,
    );
  }
  if (cy.circulatory) {
    const m = metal(cy.circulatory), [x, y] = HEART[sp];
    out.push(
      <g key="heart">
        <path d={`M${x - 24} ${y + 26}q-30 40 -70 34M${x + 26} ${y + 24}q24 34 52 24`} fill="none" stroke={line} strokeWidth="21" strokeLinecap="round" /><path d={`M${x - 24} ${y + 26}q-30 40 -70 34M${x + 26} ${y + 24}q24 34 52 24`} fill="none" stroke={m.dark} strokeWidth="8" strokeLinecap="round" />
        <circle cx={x} cy={y} r="68" fill={c.led} opacity="0.16" /><circle cx={x} cy={y} r="42" fill={m.base} stroke={line} strokeWidth="15" /><circle cx={x} cy={y} r="26" fill={m.deep} stroke={line} strokeWidth="8" />{[0, 60, 120].map((a) => <path key={a} d={`M${x} ${y - 34}V${y + 34}`} stroke={line} strokeWidth="5" transform={`rotate(${a} ${x} ${y})`} />)}
        <circle cx={x} cy={y} r="22" fill={c.led} className="led-pulse heart" /><circle cx={x} cy={y} r="10" fill="#ffffff" opacity="0.9" />
      </g>,
    );
  }
  if (cy.immune) {
    const m = metal(cy.immune), [x, y] = HIP[sp], [l, r] = trunk(sp, y);
    out.push(
      <g key="immune">
        <g clipPath={`url(#${u}s)`} fill="none"><path d={`M${l - 10} ${y - 12}Q${ax} ${y + 26} ${r + 10} ${y - 12}`} stroke={line} strokeWidth="32" /><path d={`M${l - 10} ${y - 12}Q${ax} ${y + 26} ${r + 10} ${y - 12}`} stroke={m.deep} strokeWidth="13" /></g>
        <g transform={`translate(${x} ${y}) rotate(-5)`}><rect x="-36" y="-58" width="72" height="116" rx="20" fill={m.base} stroke={line} strokeWidth="16" /><rect x="-18" y="-36" width="36" height="70" rx="14" fill="#fffaf2" stroke={line} strokeWidth="9" /><path d="M-14 -4Q0 -12 14 -4V20Q14 30 0 30Q-14 30 -14 20Z" fill={c.led} /><circle cx="-4" cy="14" r="4" fill="#fff" opacity="0.8" /><circle cx="6" cy="4" r="3" fill="#fff" opacity="0.8" /><path d="M-14 -72h28" stroke={line} strokeWidth="19" strokeLinecap="round" /><path d="M-12 -72h24" stroke={m.dark} strokeWidth="7" strokeLinecap="round" /></g>
      </g>,
    );
  }
  return out.length ? <g><clipPath id={u}><path d={t.i} /></clipPath><clipPath id={`${u}s`}><path d={t.s} /></clipPath>{out}</g> : null;
}

// ---------- brazos y piernas (dentro de su grupo: se mueven con ellos) ----------
export function CyberArm({ c, cy, side }: P & { side: "armL" | "armR" }) {
  const p = c.parts[side], a = side === "armL" ? c.b.arm : c.b.armR; if (!p || (!cy.arms && !cy.hands && !cy.skeleton)) return null;
  const u = `${c.uid}-c${side}`, { line } = c, [w0, w1, w2] = a.w, out = [];
  if (cy.arms) {
    const m = metal(cy.arms), s = side === "armL" ? -1 : 1, hi = (t: number, from: Pt, to: Pt, w: number): Pt => { const q = lerpPt(from, to, t); return [q[0] + s * w * 0.5, q[1]]; };
    out.push(
      <g key="arm">
        {!cy.hands && <clipPath id={u}><path d={behind(a.c, a.b)} /></clipPath>}<clipPath id={`${u}i`}><path d={p.i} /></clipPath>
        <g clipPath={cy.hands ? undefined : `url(#${u})`}>
          <Recolor part={p} line={line} fill={m.base} dark={m.dark} />
          <g clipPath={`url(#${u}i)`} fill="none"><path d={`M${at(hi(0.3, a.a, a.b, w0))}L${at(hi(0.85, a.a, a.b, w1))}`} stroke={m.light} strokeWidth="13" strokeLinecap="round" /><path d={across(lerpPt(a.a, a.b, 0.52), a.a, w0 * 1.5, 1, 8)} stroke={line} strokeWidth="8" /><path d={across(lerpPt(a.b, a.c, 0.96), a.b, w2 * 1.5, 1, 6)} stroke={line} strokeWidth="9" /></g>
          <g clipPath={`url(#${u}i)`}><path d={across(a.b, a.a, w1 * 1.5, 34, 8)} fill={m.deep} stroke={line} strokeWidth="10" /></g>
          <path d={`M${at(lerpPt(a.b, a.c, 0.36))}L${at(lerpPt(a.b, a.c, 0.76))}`} stroke={line} strokeWidth="23" strokeLinecap="round" /><path d={`M${at(lerpPt(a.b, a.c, 0.36))}L${at(lerpPt(a.b, a.c, 0.76))}`} stroke={c.led} strokeWidth="10" strokeLinecap="round" className="led-pulse" />
        </g>
        <circle cx={a.b[0]} cy={a.b[1]} r="14" fill={m.light} stroke={line} strokeWidth="9" />
        <circle cx={a.a[0]} cy={a.a[1] - 4} r={w0 + 4} fill={m.base} stroke={line} strokeWidth="17" /><path d={`M${n1(a.a[0] - w0 * 0.62)} ${n1(a.a[1] - w0 * 0.32)}Q${n1(a.a[0] - w0 * 0.4)} ${n1(a.a[1] - w0 * 0.78)} ${n1(a.a[0] + w0 * 0.1)} ${n1(a.a[1] - w0 * 0.82)}`} fill="none" stroke={m.light} strokeWidth="11" strokeLinecap="round" /><circle cx={a.a[0]} cy={a.a[1] - 4} r={n1(w0 * 0.44)} fill={m.deep} stroke={line} strokeWidth="10" /><Bolt x={a.a[0]} y={a.a[1] - 4} m={m} line={line} r={7} />
      </g>,
    );
  }
  if (cy.hands) {
    const m = metal(cy.hands), back: Pt = [2 * a.c[0] - a.b[0], 2 * a.c[1] - a.b[1]];
    out.push(
      <g key="hand">
        <clipPath id={`${u}r`}><circle cx={a.h[0]} cy={a.h[1]} r={w2 * 1.9} /></clipPath><clipPath id={`${u}h`} clipPath={`url(#${u}r)`}><path d={behind(a.c, back)} /></clipPath>
        <g clipPath={`url(#${u}h)`}><Recolor part={p} line={line} fill={m.base} dark={m.dark} /></g>
        {[-1, 0, 1].map((k) => <circle key={k} cx={n1(a.h[0] + k * w2 * 0.44)} cy={n1(a.h[1] - 14 + Math.abs(k) * 4)} r="7" fill={m.deep} stroke={line} strokeWidth="5" />)}
        <path d={across(a.c, a.b, w2 + 12, 36, 8)} fill={m.dark} stroke={line} strokeWidth="16" strokeLinejoin="round" /><path d={across(a.c, a.b, w2 - 6, 2, 8)} stroke={c.led} strokeWidth="7" className="led-pulse" />
      </g>,
    );
  }
  if (cy.skeleton) {
    const m = metal(cy.skeleton), [x, y] = a.a, w = w0 + 10, s = side === "armL" ? 1 : -1;
    out.push(<g key="pad"><path d={`M${n1(x - w - 6)} ${n1(y + 26)}Q${n1(x - w - 12)} ${n1(y - 56)} ${n1(x + s * 8)} ${n1(y - 66)}Q${n1(x + w + 12)} ${n1(y - 54)} ${n1(x + w + 6)} ${n1(y + 26)}Q${x} ${n1(y + 52)} ${n1(x - w - 6)} ${n1(y + 26)}Z`} fill={m.base} stroke={line} strokeWidth="18" strokeLinejoin="round" /><path d={`M${n1(x - w + 2)} ${n1(y + 4)}Q${x} ${n1(y + 28)} ${n1(x + w - 2)} ${n1(y + 4)}`} fill="none" stroke={line} strokeWidth="9" /><path d={`M${n1(x - w * 0.6)} ${n1(y - 26)}Q${n1(x - w * 0.3)} ${n1(y - 48)} ${n1(x + w * 0.1)} ${n1(y - 48)}`} fill="none" stroke={m.light} strokeWidth="12" strokeLinecap="round" /><Led x={x} y={y - 12} r={7} c={c} /></g>);
  }
  return <>{out}</>;
}

export function CyberLeg({ c, cy, side }: P & { side: "legL" | "legR" }) {
  const p = c.parts[side], g = side === "legL" ? c.b.leg : c.b.legR; if (!p || !cy.legs) return null;
  const m = metal(cy.legs), { line } = c, w = g.w, [kx, ky] = g.k, top = c.sp !== "hamster";
  return (
    <g>
      <clipPath id={`${c.uid}-${side}`}><path d={p.i} /></clipPath><Recolor part={p} line={line} fill={m.base} dark={m.dark} />
      <g clipPath={`url(#${c.uid}-${side})`} fill="none"><path d={`M${n1(kx - w)} ${n1((ky + g.f[1]) / 2 + 12)}Q${kx} ${n1((ky + g.f[1]) / 2 + 26)} ${n1(kx + w)} ${n1((ky + g.f[1]) / 2 + 12)}`} stroke={line} strokeWidth="9" /></g>
      {top && <><path d={`M${n1(g.a[0] - w - 2)} ${n1(g.a[1] + 20)}Q${g.a[0]} ${n1(g.a[1] - 30)} ${n1(g.a[0] + w + 2)} ${n1(g.a[1] + 20)}`} fill="none" stroke={line} strokeWidth="40" strokeLinecap="round" /><path d={`M${n1(g.a[0] - w - 2)} ${n1(g.a[1] + 20)}Q${g.a[0]} ${n1(g.a[1] - 30)} ${n1(g.a[0] + w + 2)} ${n1(g.a[1] + 20)}`} fill="none" stroke={m.deep} strokeWidth="18" strokeLinecap="round" />
        <path d={`M${n1(kx - w * 0.5)} ${ky - 16}Q${kx} ${ky - 36} ${n1(kx + w * 0.5)} ${ky - 16}L${n1(kx + w * 0.42)} ${ky + 22}Q${kx} ${ky + 44} ${n1(kx - w * 0.42)} ${ky + 22}Z`} fill={m.light} stroke={line} strokeWidth="13" strokeLinejoin="round" /><Led x={kx} y={ky + 4} r={8} c={c} /></>}
    </g>
  );
}

// ---------- cuello ----------
export function CyberNeck({ c, cy }: P) {
  if (!cy.nervous) return null;
  const m = metal(cy.nervous), { line } = c, [, r] = nape(c), y = c.b.port[1] + 70, [, sr] = skull(c.sp, y), tube = `M${r[0] - 4} ${r[1] + 22}C${n1(r[0] + 96)} ${r[1] + 26} ${n1(sr + 84)} ${n1(y + 96)} ${n1(sr - 10)} ${n1(y)}`;
  return (
    <g>
      <path d={tube} fill="none" stroke={line} strokeWidth="38" strokeLinecap="round" /><path d={tube} fill="none" stroke={m.dark} strokeWidth="18" strokeLinecap="round" /><path d={tube} fill="none" stroke={line} strokeWidth="18" strokeDasharray="5 17" />
      <path d={wrap(c, 28, 50, 34, 9)} fill={m.base} stroke={line} strokeWidth="18" strokeLinejoin="round" /><path d={under(c, 14, 8, 0.05, 0.95)} fill="none" stroke={m.light} strokeWidth="7" opacity="0.8" />
      {[0.14, 0.3, 0.7, 0.86].map((t) => { const p = onChin(c.sp, t, 4); return <path key={t} d={`M${n1(p[0])} ${n1(p[1])}v44`} stroke={line} strokeWidth="8" />; })}
      {(() => { const p = onChin(c.sp, 0.5, 28); return <g><rect x={n1(p[0] - 44)} y={n1(p[1] - 20)} width="88" height="42" rx="14" fill={m.deep} stroke={line} strokeWidth="12" />{[-22, 0, 22].map((d) => <circle key={d} cx={n1(p[0] + d)} cy={n1(p[1] + 1)} r="7" fill={c.led} className="led-pulse" />)}</g>; })()}
    </g>
  );
}

// ---------- cabeza ----------
export function CyberHead({ c, cy, lens }: P & { lens: Ref<SVGGElement> }) {
  const { b, sp, line } = c, h = c.parts.head, e = c.eyes[1], out = [];
  if (cy.cortex && h) {
    const m = metal(cy.cortex), [l] = skull(sp, b.band), ax = b.axis, edge = `M${ax - 20} ${b.crown - 90}L${ax - 24} ${n1(b.crown + 46)}Q${ax - 34} ${n1(b.band - 92)} ${ax - 104} ${n1(b.band - 74)}Q${n1((ax + l) / 2 - 40)} ${n1(b.band - 60)} ${n1(l + 64)} ${n1(b.band - 8)}Q${n1(l + 30)} ${n1(b.band + 26)} ${n1(l - 50)} ${n1(b.band + 26)}`, u = `${c.uid}-cx`;
    const q: Pt[] = [[ax - 58, b.crown + 40], [(ax + l) / 2 - 6, b.band - 92], [l + 66, b.band - 44]];
    out.push(
      <g key="cortex">
        <clipPath id={u}><path d={`${edge}L-200 ${b.band + 26}V-200H${ax - 20}Z`} /></clipPath><clipPath id={`${u}h`}><path d={h.s} /></clipPath>
        <g clipPath={`url(#${u})`}><Recolor part={h} line={line} fill={m.base} dark={m.dark} /><path d={`M${n1(l + 52)} ${n1(b.band - 70)}Q${n1(l + 96)} ${n1(b.crown + 60)} ${ax - 96} ${n1(b.crown + 34)}`} fill="none" stroke={m.light} strokeWidth="14" strokeLinecap="round" /></g>
        <g clipPath={`url(#${u}h)`} fill="none"><path d={edge} stroke={line} strokeWidth="16" /></g>
        <path d={`M${at(lerpPt(q[0]!, q[1]!, 0.12))}L${at(lerpPt(q[0]!, q[1]!, 0.88))}M${at(lerpPt(q[1]!, q[2]!, 0.12))}L${at(lerpPt(q[1]!, q[2]!, 0.88))}`} stroke={line} strokeWidth="17" strokeLinecap="round" /><path d={`M${at(lerpPt(q[0]!, q[1]!, 0.12))}L${at(lerpPt(q[0]!, q[1]!, 0.88))}M${at(lerpPt(q[1]!, q[2]!, 0.12))}L${at(lerpPt(q[1]!, q[2]!, 0.88))}`} stroke={c.led} strokeWidth="7" strokeLinecap="round" className="led-pulse" />
        {q.map((p, i) => <Bolt key={i} x={p[0]} y={p[1]} m={m} line={line} r={9} />)}
      </g>,
    );
  }
  if (cy.ocular && e) {
    const m = metal(cy.ocular), { x, y, rx, ry } = e, [, r] = skull(sp, y), R = Math.max(rx, ry) * 1.32, far = r - 4;
    out.push(
      <g key="eye" strokeLinejoin="round">
        <path d={`M${n1(x - R * 0.5)} ${n1(y - R * 1.22)}L${n1(x + R * 0.9)} ${n1(y - R * 1.42)}L${n1(far - 14)} ${n1(y - R * 1.02)}L${n1(far)} ${n1(y + R * 0.3)}L${n1(x + R * 1.18)} ${n1(y + R * 1.06)}L${n1(x - R * 0.2)} ${n1(y + R * 1.26)}Z`} fill={m.base} stroke={line} strokeWidth="17" />
        <path d={`M${n1(x + R * 1.2)} ${n1(y - R * 0.98)}L${n1(far - 26)} ${n1(y - R * 0.72)}M${n1(x + R * 1.32)} ${n1(y + R * 0.02)}L${n1(far - 14)} ${n1(y - R * 0.12)}`} stroke={line} strokeWidth="8" strokeLinecap="round" /><path d={`M${n1(x - R * 0.2)} ${n1(y - R * 1.02)}L${n1(x + R * 0.7)} ${n1(y - R * 1.16)}`} stroke={m.light} strokeWidth="9" strokeLinecap="round" />
        <circle cx={x} cy={y} r={n1(R)} fill={m.dark} stroke={line} strokeWidth="16" /><circle cx={x} cy={y} r={n1(R * 0.7)} fill={shade(m.deep, -0.35)} stroke={line} strokeWidth="9" />
        <g ref={lens} opacity={c.asleep ? 0.3 : 1}><circle cx={x} cy={y} r={n1(R * 0.62)} fill={c.led} opacity="0.22" /><circle cx={x} cy={y} r={n1(R * 0.38)} fill={c.led} className="led-pulse" /><circle cx={x} cy={y} r={n1(R * 0.17)} fill={shade(m.deep, -0.5)} /></g>
        <path d={`M${n1(x - R * 0.44)} ${n1(y - R * 0.2)}Q${n1(x - R * 0.36)} ${n1(y - R * 0.46)} ${n1(x - R * 0.08)} ${n1(y - R * 0.5)}`} fill="none" stroke="#ffffff" strokeWidth="9" strokeLinecap="round" opacity="0.9" /><Bolt x={x + R * 0.2} y={y + R * 1.02} m={m} line={line} r={6} /><Bolt x={far - 24} y={y + R * 0.1} m={m} line={line} r={6} />
      </g>,
    );
  }
  return out.length ? <>{out}</> : null;
}

/** Módulo de comunicaciones: por encima de la oreja, en el lado izquierdo. */
export function CyberOver({ c, cy }: P) {
  if (!cy.os || c.sp === "axolotl") return null; // en el ajolote, el sistema vive en las branquias (gillsLit)
  const m = metal(cy.os), phones = c.look.ears === "auriculares-gato", [x, y] = phones ? [c.b.cup[0] - 4, c.b.cup[1] - 8] as const : c.b.port, { line } = c;
  return (
    <g transform={`translate(${x} ${y})`} strokeLinejoin="round">
      <path d="M-14 -44L-40 -152" stroke={line} strokeWidth="25" strokeLinecap="round" /><path d="M-14 -44L-40 -152" stroke={m.dark} strokeWidth="9" strokeLinecap="round" />
      {!phones && <><path d="M-34 -52H22Q36 -52 38 -38L42 40Q42 56 26 56H-26Q-40 56 -41 42L-46 -38Q-46 -52 -34 -52Z" fill={m.base} stroke={line} strokeWidth="17" /><path d="M-28 -34H6" stroke={m.light} strokeWidth="10" strokeLinecap="round" />
      <rect x="-28" y="-14" width="52" height="30" rx="8" fill={m.deep} stroke={line} strokeWidth="8" /><path d="M-18 2h12l6 -8l8 14l5 -6h4" fill="none" stroke={c.led} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" /><path d="M-22 34h30" stroke={line} strokeWidth="7" strokeLinecap="round" /></>}
      <Led x={-41} y={-158} r={11} c={c} />
    </g>
  );
}
/** Branquias con el borde encendido. */
export const gillsLit = (c: Ctx, cy: CyberSet) => c.sp === "axolotl" && !!cy.os;
