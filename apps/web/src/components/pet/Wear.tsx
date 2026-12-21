/**
 * Ropa y accesorios. Cada prenda se dibuja con las medidas del animal (anatomy.ts) y, en las chaquetas, recoloreando su propia silueta:
 * por eso siguen la forma de cada uno. Se reparten por capas para que las orejas, los brazos y la barbilla queden donde toca:
 *   torso → brazos (con manga) → cuello → cabeza → gafas → gorro → orejas → lo que va por encima de las orejas
 */
import type { ReactNode } from "react";
import type { SpeciesId } from "@nko/core";
import { DYES, type Look, type Slot } from "../../look";
import { dyeColor, shade } from "../color";
import { across, at, bandPath, behind, lerpPt, n1, onBand, onChin, skull, through, trunk, type Arm, type Body, type Eye, type Part, type Pt, type Sprite } from "./anatomy";

export interface Ctx { sp: SpeciesId; b: Body; line: string; led: string; uid: string; parts: Sprite["parts"]; eyes: Eye[]; look: Look; focusing?: boolean }

const OUT = 20, IN = 12;
/** Color de tela: el suyo, o teñido si la prenda de ese hueco lleva tinte. */
const cloth = (c: Ctx, slot: Slot) => { const d = c.look.dye?.[slot]; return (hex: string) => (d ? dyeColor(hex, DYES[d]) : hex); };
const chinMid = (c: Ctx) => onChin(c.sp, 0.5)[1];
/** Muescas del cuello: donde la cabeza se junta con los hombros. */
export const nape = (c: Ctx): [Pt, Pt] => [c.b.chin[1]!, c.b.chin[c.b.chin.length - 2]!];
const Drop = ({ children, k }: { children: ReactNode; k?: string }) => <g className="worn" key={k}>{children}</g>;

/** Una pieza del cuerpo con otros colores: silueta un poco más ancha (la tela abulta), relleno liso y su misma sombra. */
export function Recolor({ part, line, fill, dark, out = 0 }: { part: Part; line: string; fill: string; dark: string; out?: number }) {
  return (
    <g strokeLinejoin="round">
      <path d={part.s} fill={line} fillRule="evenodd" stroke={line} strokeWidth={out || undefined} />
      <path d={part.i} fill={fill} fillRule="evenodd" stroke={fill} strokeWidth={out ? out * 0.45 : undefined} />
      {part.l.map((l, i) => l.k === "d" && <path key={i} d={l.d} fill={dark} fillRule="evenodd" />)}
    </g>
  );
}

/** Trozo [a, b] de una curva cuadrática (para que el bajo de la chaqueta acabe justo en el costado). */
function subQuad(p: Pt, q: Pt, r: Pt, a: number, b: number): [Pt, Pt, Pt] {
  const f = (t: number): Pt => [(1 - t) ** 2 * p[0] + 2 * (1 - t) * t * q[0] + t * t * r[0], (1 - t) ** 2 * p[1] + 2 * (1 - t) * t * q[1] + t * t * r[1]];
  const s = f(a), e = f(b), m = f((a + b) / 2); return [s, [2 * m[0] - (s[0] + e[0]) / 2, 2 * m[1] - (s[1] + e[1]) / 2], e];
}
/** Bajo de una prenda a la altura `y`: la curva y el recorte de lo que queda por encima. */
function hem(c: Ctx, y: number, sag = 30) {
  const [l, r] = trunk(c.sp, y), x0 = l - 60, x1 = r + 60, p: Pt = [x0, y - 8], q: Pt = [c.b.axis, y - 8 + sag * 2], e: Pt = [x1, y - 8], tl = (60 - 11) / (x1 - x0), [a, m, b] = subQuad(p, q, e, tl, 1 - tl);
  return { curve: `M${at(a)}Q${at(m)} ${at(b)}`, clip: `M${n1(x0)} -200V${n1(y - 8)}Q${at(q)} ${at(e)}V-200Z`, l, r };
}

// ---------- cuerpo ----------
export function WearTorso({ c }: { c: Ctx }) {
  const id = c.look.body, t = c.parts.torso; if (!t || !id) return null;
  const k = cloth(c, "body"), b = c.b, ax = b.axis, cy = chinMid(c), H = hem(c, b.hem), u = `${c.uid}-body`;
  if (id === "chaqueta-reflectante") {
    const f = k("#3b464d"), d = k("#2a3238"), band = (y: number) => { const [l, r] = trunk(c.sp, y); return `M${l - 20} ${y}Q${ax} ${y + 30} ${r + 20} ${y}`; }, y1 = b.hem - (b.hem - cy) * 0.36;
    return (
      <Drop k={id}>
        <clipPath id={u}><path d={H.clip} /></clipPath><clipPath id={`${u}i`}><path d={t.i} /></clipPath>
        <g clipPath={`url(#${u})`}>
          <Recolor part={t} line={c.line} fill={f} dark={d} out={22} />
          <g clipPath={`url(#${u}i)`} fill="none"><path d={band(y1)} stroke={d} strokeWidth="46" /><path d={band(y1)} stroke="#e4ebec" strokeWidth="30" /><path d={band(y1 - 6)} stroke="#ffffff" strokeWidth="7" opacity="0.8" /></g>
          <path d={`M${ax} ${cy - 20}V${b.hem + 30}`} stroke={c.line} strokeWidth="13" /><path d={`M${ax} ${cy + 10}V${b.hem}`} stroke={shade(f, 0.45)} strokeWidth="5" strokeDasharray="9 9" />
        </g>
        <path d={H.curve} fill="none" stroke={c.line} strokeWidth="34" strokeLinecap="round" /><path d={H.curve} fill="none" stroke={d} strokeWidth="14" strokeLinecap="round" />
      </Drop>
    );
  }
  if (id === "hanten") {
    const f = k("#5b6f8a"), d = k("#46586f"), g = Math.min(74, (H.r - H.l) * 0.16), open = `M${ax - g * 1.25} ${cy - 60}L${ax - g * 0.62} ${b.hem + 70}H${ax + g * 0.62}L${ax + g * 1.25} ${cy - 60}Z`;
    const eri = (s: 1 | -1) => `M${n1(ax - s * g * 1.42)} ${cy - 40}L${n1(ax - s * g * 0.72)} ${b.hem + 6}`;
    const sashiko: string[] = []; for (let y = cy + 90, r = 0; y < b.hem - 34; y += 46, r++) { const [l, q] = trunk(c.sp, y); for (let x = l + 26 + (r % 2) * 22; x < q - 18; x += 44) if (Math.abs(x - ax) > g * 1.5) sashiko.push(`M${n1(x - 8)} ${n1(y)}h16`); }
    return (
      <Drop k={id}>
        <clipPath id={u}><path d={H.clip + open} clipRule="evenodd" /></clipPath><clipPath id={`${u}h`}><path d={H.clip} /></clipPath>
        <g clipPath={`url(#${u})`}><Recolor part={t} line={c.line} fill={f} dark={d} out={26} /><path d={sashiko.join("")} stroke={shade(f, 0.55)} strokeWidth="6" strokeLinecap="round" opacity="0.8" /></g>
        <g clipPath={`url(#${u})`}><path d={H.curve} fill="none" stroke={c.line} strokeWidth="34" /><path d={H.curve} fill="none" stroke={k("#e9e2d2")} strokeWidth="15" /></g>
        <g clipPath={`url(#${u}h)`} fill="none">
          <path d={eri(1) + eri(-1)} stroke={c.line} strokeWidth="58" /><path d={eri(1) + eri(-1)} stroke={k("#39434f")} strokeWidth="36" />
          <path d={eri(1) + eri(-1)} stroke="#f3ead9" strokeWidth="9" strokeDasharray="17 21" strokeDashoffset="-70" opacity="0.85" />
        </g>
        <path d={`M${n1(ax - g * 0.95)} ${n1(cy + (b.hem - cy) * 0.6)}q${n1(g * 0.95)} 34 ${n1(g * 1.9)} 0`} fill="none" stroke={c.line} strokeWidth="17" strokeLinecap="round" /><path d={`M${n1(ax - g * 0.95)} ${n1(cy + (b.hem - cy) * 0.6)}q${n1(g * 0.95)} 34 ${n1(g * 1.9)} 0`} fill="none" stroke="#f3ead9" strokeWidth="7" strokeLinecap="round" />
      </Drop>
    );
  }
  return null;
}

/** Manga: va dentro del grupo del brazo, así se mueve con él. */
export function WearArm({ c, side }: { c: Ctx; side: "armL" | "armR" }) {
  const id = c.look.body, p = c.parts[side], a: Arm = side === "armL" ? c.b.arm : c.b.armR; if (!p || !id) return null;
  const k = cloth(c, "body"), u = `${c.uid}-${side}`;
  if (id === "chaqueta-reflectante") {
    const f = k("#3b464d"), d = k("#2a3238"), m = lerpPt(a.b, a.c, 0.1);
    return (
      <Drop k={id}>
        <clipPath id={u}><path d={behind(a.c, a.b)} /></clipPath><clipPath id={`${u}i`}><path d={p.i} /></clipPath>
        <g clipPath={`url(#${u})`}><Recolor part={p} line={c.line} fill={f} dark={d} out={18} /><g clipPath={`url(#${u}i)`}><path d={across(m, a.a, a.w[1] * 1.5, 42, 6)} fill={d} /><path d={across(m, a.a, a.w[1] * 1.5, 27, 6)} fill="#e4ebec" /></g></g>
        <path d={across(a.c, a.b, a.w[2] + 7, 30, 8)} fill={d} stroke={c.line} strokeWidth="15" strokeLinejoin="round" />
      </Drop>
    );
  }
  if (id === "hanten") {
    const f = k("#5b6f8a"), d = k("#46586f"), e = lerpPt(a.b, a.c, c.sp === "hamster" || c.sp === "otter" ? 0.55 : 0.35);
    return (
      <Drop k={id}>
        <clipPath id={u}><path d={behind(e, a.a)} /></clipPath>
        <g clipPath={`url(#${u})`}><Recolor part={p} line={c.line} fill={f} dark={d} out={32} /></g>
        <path d={across(e, a.a, a.w[1] + 15, 30, 10)} fill={k("#e9e2d2")} stroke={c.line} strokeWidth="16" strokeLinejoin="round" />
      </Drop>
    );
  }
  return null;
}

// ---------- cuello: por encima de hombros y brazos, por debajo de la barbilla ----------
/** Rodea el cuello siguiendo la barbilla: `up` queda escondido bajo la cabeza, `mid` y `end` es lo que asoma en el centro y en los lados. */
export function wrap(c: Ctx, up: number, mid: number, end: number, out = 8): string {
  const [l, r] = nape(c), w = c.b.chin[c.b.chin.length - 1]![0] - c.b.chin[0]![0], t0 = (l[0] - out - c.b.chin[0]![0]) / w, t1 = (r[0] + out - c.b.chin[0]![0]) / w, ks = [0, 0.16, 0.34, 0.5, 0.66, 0.84, 1];
  const bot = ks.map((k): Pt => { const p = onChin(c.sp, t0 + (t1 - t0) * k), e = Math.sin(k * Math.PI); return [p[0], p[1] + end + (mid - end) * e]; }), top = [...ks].reverse().map((k): Pt => onChin(c.sp, t0 + (t1 - t0) * k, -up));
  const a = through(bot), b = through(top); return `${a}L${at(top[0]!)}${b.slice(b.indexOf("C"))}Z`;
}
/** Línea paralela a la barbilla, `dy` por debajo. */
export function under(c: Ctx, mid: number, end: number, a = 0.02, z = 0.98): string {
  const [l, r] = nape(c), w = c.b.chin[c.b.chin.length - 1]![0] - c.b.chin[0]![0], t0 = (l[0] - c.b.chin[0]![0]) / w, t1 = (r[0] - c.b.chin[0]![0]) / w;
  return through([0, 0.2, 0.4, 0.6, 0.8, 1].map((q): Pt => { const k = a + (z - a) * q, p = onChin(c.sp, t0 + (t1 - t0) * k), e = Math.sin(k * Math.PI); return [p[0], p[1] + end + (mid - end) * e]; }));
}

export function WearNeck({ c }: { c: Ctx }) {
  const id = c.look.neck, k = cloth(c, "neck"), ax = c.b.axis, y = chinMid(c), out = { stroke: c.line, strokeWidth: OUT, strokeLinejoin: "round" as const };
  const collar = c.look.body === "chaqueta-reflectante" ? (() => {
    const j = cloth(c, "body"), [l, r] = nape(c), f = j("#3b464d");
    return <g className="worn" key="collar">{([[l, -1], [r, 1]] as const).map(([p, s]) => <path key={s} d={`M${n1(p[0] + s * 6)} ${p[1] - 26}L${n1(p[0] + s * 12)} ${p[1] + 34}Q${n1(ax + s * 120)} ${y + 78} ${ax + s * 10} ${y + 66}L${ax + s * 20} ${y - 40}Z`} fill={f} stroke={c.line} strokeWidth="17" strokeLinejoin="round" />)}</g>;
  })() : null;
  if (!id) return collar;
  if (id === "bufanda-neon") {
    const f = k("#c25b5b"), d = k("#98413f"), x = ax + 84, len = Math.min(190, (c.b.hem - y) * 0.6);
    return (
      <>{collar}<Drop k={id}>
        <g className="scarf-tail" style={{ transformOrigin: `${x}px ${y + 40}px` }}>
          <path d={`M${x - 40} ${y + 30}L${x - 30} ${y + 46 + len}L${x + 54} ${y + 38 + len}L${x + 44} ${y + 24}Z`} fill={f} {...out} />
          <path d={`M${x - 26} ${y + len}L${x + 48} ${y - 8 + len}`} stroke={c.led} strokeWidth="9" /><path d={`M${x - 30} ${y + 22 + len}L${x + 51} ${y + 14 + len}`} stroke={d} strokeWidth="12" />
          <path d={`M${x - 22} ${y + 50 + len}v22M${x + 4} ${y + 48 + len}v22M${x + 30} ${y + 45 + len}v22M${x + 50} ${y + 42 + len}v20`} stroke={c.line} strokeWidth="13" strokeLinecap="round" />
        </g>
        <path d={wrap(c, 40, 78, 48, 12)} fill={f} {...out} />
        <path d={under(c, 62, 40, 0.06, 0.9)} fill="none" stroke={d} strokeWidth="13" strokeLinecap="round" />
        <path d={under(c, 36, 24)} fill="none" stroke={c.led} strokeWidth="20" opacity="0.28" /><path d={under(c, 36, 24)} fill="none" stroke={c.led} strokeWidth="8" />
      </Drop></>
    );
  }
  if (id === "furoshiki") {
    const f = k("#3f6b7a"), [l, r] = nape(c), tip = y + Math.min(158, (c.b.hem - y) * 0.5), shape = `M${l[0] + 4} ${l[1] - 24}L${l[0] - 12} ${l[1] + 30}Q${ax - 120} ${y + 74} ${ax} ${tip}Q${ax + 120} ${y + 74} ${r[0] + 12} ${r[1] + 30}L${r[0] - 4} ${r[1] - 24}Z`, waves: string[] = [];
    for (let j = 0; j < 5; j++) for (let x = ax - 260 + (j % 2) * 26; x < ax + 270; x += 52) waves.push(`M${n1(x - 24)} ${n1(y + 8 + j * 30)}a24 24 0 0 1 48 0M${n1(x - 11)} ${n1(y + 8 + j * 30)}a11 11 0 0 1 22 0`);
    return (
      <>{collar}<Drop k={id}>
        <clipPath id={`${c.uid}-furo`}><path d={shape} /></clipPath>
        <path d={shape} fill={f} {...out} /><g clipPath={`url(#${c.uid}-furo)`}><path d={waves.join("")} fill="none" stroke={shade(f, 0.62)} strokeWidth="6" opacity="0.75" /><path d={shape} fill="none" stroke={k("#e9dfc8")} strokeWidth="46" opacity="0.92" /><path d={shape} fill="none" stroke={c.line} strokeWidth={OUT} strokeLinejoin="round" /></g>
      </Drop></>
    );
  }
  if (id === "suzu") return (
    <>{collar}<Drop k={id}>
      <path d={wrap(c, 30, 34, 24, 6)} fill={k("#c8553d")} {...out} strokeWidth="16" /><path d={under(c, 20, 12)} fill="none" stroke={k("#e58a6d")} strokeWidth="6" opacity="0.8" />
      <g className="suzu-bell" style={{ transformOrigin: `${ax}px ${y + 22}px` }}>
        <circle cx={ax} cy={y + 60} r="38" fill={k("#e6c25c")} stroke={c.line} strokeWidth="15" /><path d={`M${ax - 36} ${y + 56}Q${ax} ${y + 68} ${ax + 36} ${y + 56}`} fill="none" stroke={c.line} strokeWidth="9" /><circle cx={ax} cy={y + 74} r="8" fill={c.line} /><path d={`M${ax} ${y + 76}v20`} stroke={c.line} strokeWidth="8" /><path d={`M${ax - 20} ${y + 42}q8 -12 20 -10`} fill="none" stroke="#fff6d5" strokeWidth="8" strokeLinecap="round" />
      </g>
    </Drop></>
  );
  if (id === "cable-reparado") return (
    <>{collar}<Drop k={id}>
      <path d={under(c, 30, 18, -0.02, 1.02)} fill="none" stroke={c.line} strokeWidth="36" strokeLinecap="round" /><path d={under(c, 30, 18, -0.02, 1.02)} fill="none" stroke={k("#5b534e")} strokeWidth="17" strokeLinecap="round" /><path d={under(c, 25, 13)} fill="none" stroke={k("#857b74")} strokeWidth="4" strokeLinecap="round" />
      {(() => { const p = onChin(c.sp, 0.36, 28); return <g transform={`translate(${at(p)}) rotate(12)`}><rect x="-27" y="-25" width="54" height="50" rx="5" fill={k("#e0c67c")} stroke={c.line} strokeWidth="12" /><path d="M-10 -22v44M9 -22v44" stroke={k("#b99a4c")} strokeWidth="5" /></g>; })()}
      <g transform={`translate(${ax + 34} ${y + 30})`}><path d="M0 0v28" stroke={c.line} strokeWidth="26" /><rect x="-25" y="24" width="50" height="58" rx="10" fill={k("#d8d2c6")} stroke={c.line} strokeWidth="14" /><path d="M-10 84v18M10 84v18" stroke={c.line} strokeWidth="9" strokeLinecap="round" /><circle cy="52" r="17" fill={c.led} opacity="0.35" /><circle cy="52" r="9" fill={c.led} className="led-pulse" /></g>
    </Drop></>
  );
  return collar;
}

// ---------- ojos ----------
export function WearEyes({ c }: { c: Ctx }) {
  const id = c.look.eyes, k = cloth(c, "eyes"), [a, b] = c.eyes; if (!id || !a || !b) return null;
  const ey = (a.y + b.y) / 2, ry = (a.ry + b.ry) / 2, rx = (a.rx + b.rx) / 2, mid = (a.x + b.x) / 2, [l, r] = skull(c.sp, ey);
  if (id === "gafas-redondas") {
    const R = Math.max(rx, ry) * 1.44, f = k("#8a6243"), g = `M${n1(a.x + R)} ${n1(ey - 8)}Q${n1(mid)} ${n1(ey - 30)} ${n1(b.x - R)} ${n1(ey - 8)}`, [tl, tr] = skull(c.sp, ey - 40), arms = `M${n1(a.x - R)} ${n1(ey - 12)}Q${n1((a.x - R + tl) / 2)} ${n1(ey - 34)} ${n1(tl + 12)} ${n1(ey - 38)}M${n1(b.x + R)} ${n1(ey - 12)}Q${n1((b.x + R + tr) / 2)} ${n1(ey - 34)} ${n1(tr - 12)} ${n1(ey - 38)}`;
    return <Drop k={id}><g fill="none" strokeLinecap="round">{[a, b].map((e, i) => <circle key={i} cx={e.x} cy={ey} r={R} fill="#fffaf2" fillOpacity="0.2" />)}<path d={g + arms} stroke={c.line} strokeWidth="19" />{[a, b].map((e, i) => <circle key={i} cx={e.x} cy={ey} r={R} stroke={c.line} strokeWidth="21" />)}<path d={g + arms} stroke={f} strokeWidth="8" />{[a, b].map((e, i) => <circle key={i} cx={e.x} cy={ey} r={R} stroke={f} strokeWidth="9" />)}{[a, b].map((e, i) => <path key={i} d={`M${n1(e.x - R * 0.62)} ${n1(ey - R * 0.3)}Q${n1(e.x - R * 0.5)} ${n1(ey - R * 0.62)} ${n1(e.x - R * 0.2)} ${n1(ey - R * 0.7)}`} stroke="#ffffff" strokeWidth="9" opacity="0.75" />)}</g></Drop>;
  }
  if (id === "gafas-visor") {
    const x0 = l + 20, x1 = r - 20, t = ey - ry * 1.42, d = ey + ry * 0.86, n = Math.min(46, (b.x - a.x) * 0.17), shape = `M${n1(x0)} ${n1(t + 10)}Q${n1(mid)} ${n1(t - 26)} ${n1(x1)} ${n1(t + 10)}L${n1(x1 - 6)} ${n1(d)}Q${n1(mid + n * 2.6)} ${n1(d + 34)} ${n1(mid + n)} ${n1(d + 10)}Q${n1(mid)} ${n1(d - 34)} ${n1(mid - n)} ${n1(d + 10)}Q${n1(mid - n * 2.6)} ${n1(d + 34)} ${n1(x0 + 6)} ${n1(d)}Z`, h = d - t;
    return (
      <Drop k={id}>
        <clipPath id={`${c.uid}-vis`}><path d={shape} /></clipPath>
        <path d={shape} fill={c.led} opacity="0.5" /><g clipPath={`url(#${c.uid}-vis)`}><path d={`M${n1(x0 + 60)} ${n1(t - 40)}l${n1(-h * 0.5)} ${n1(h + 90)}h46l${n1(h * 0.5)} ${n1(-h - 90)}ZM${n1(x0 + 126)} ${n1(t - 40)}l${n1(-h * 0.5)} ${n1(h + 90)}h16l${n1(h * 0.5)} ${n1(-h - 90)}Z`} fill="#ffffff" opacity="0.45" /><path d={`M${n1(x0)} ${n1(t + 26)}Q${n1(mid)} ${n1(t - 8)} ${n1(x1)} ${n1(t + 26)}`} fill="none" stroke="#ffffff" strokeWidth="6" opacity="0.6" /></g>
        <path d={shape} fill="none" stroke={c.line} strokeWidth="17" strokeLinejoin="round" />
        {([x0, x1] as const).map((x, i) => <g key={i} transform={`translate(${n1(x)} ${n1(ey - ry * 0.25)})`}><rect x="-24" y={n1(-h * 0.46)} width="48" height={n1(h * 0.92)} rx="16" fill={k("#6c777e")} stroke={c.line} strokeWidth="15" /><path d={`M-8 ${n1(-h * 0.22)}h16M-8 ${n1(-h * 0.08)}h16`} stroke={c.line} strokeWidth="6" strokeLinecap="round" /><circle cy={n1(h * 0.2)} r="8" fill={c.led} className="led-pulse" /></g>)}
      </Drop>
    );
  }
  if (id === "parche-optico") {
    const s = rx / 37, [bl] = skull(c.sp, c.b.band), [, br] = skull(c.sp, ey + 30), p = `M${n1(bl + 6)} ${c.b.band - 16}Q${n1((bl + b.x) / 2)} ${n1(ey - ry * 2.6)} ${n1(b.x - 46 * s)} ${n1(ey - 34 * s)}M${n1(b.x + 50 * s)} ${n1(ey + 6)}Q${n1((b.x + br) / 2 + 20)} ${n1(ey + 26)} ${n1(br - 8)} ${n1(ey + 30)}`;
    return (
      <Drop k={id}>
        <g fill="none" strokeLinecap="round"><path d={p} stroke={c.line} strokeWidth="26" /><path d={p} stroke={k("#6a5f58")} strokeWidth="9" /></g>
        <g transform={`translate(${b.x} ${n1(ey)}) scale(${n1(s * 1.12)})`}><path d="M-62 -48Q0 -66 62 -46Q72 12 42 52Q0 72 -42 52Q-72 12 -62 -48Z" fill={k("#4a423d")} stroke={c.line} strokeWidth="17" strokeLinejoin="round" /><path d="M-40 -24Q0 -36 40 -22M-34 32Q0 44 34 32" fill="none" stroke={k("#6f645c")} strokeWidth="6" strokeLinecap="round" /><circle r="24" fill={k("#2c2725")} /><circle r="19" fill="#e07a5f" opacity="0.3" /><circle className="parche-led" r="10" fill="#f0785a" /></g>
      </Drop>
    );
  }
  if (id === "gafas-soldador") {
    const y = c.b.band - c.b.rise, R = 47;
    return (
      <Drop k={id}>
        <path d={bandPath(c.sp, 17, 15, 3)} fill={k("#5a4b41")} stroke={c.line} strokeWidth="16" strokeLinejoin="round" />
        <path d={`M${c.b.axis - 30} ${y}h60`} stroke={c.line} strokeWidth="30" />{([-1, 1] as const).map((s) => <g key={s} transform={`translate(${c.b.axis + s * (R + 15)} ${y + 2})`}><circle r={R} fill={k("#a5794a")} stroke={c.line} strokeWidth="17" /><circle r={R * 0.66} fill="#33594f" stroke={c.line} strokeWidth="8" /><path d={`M${-R * 0.36} ${-R * 0.12}q6 -16 22 -18`} fill="none" stroke="#cfeee2" strokeWidth="8" strokeLinecap="round" /></g>)}
      </Drop>
    );
  }
  return null;
}

// ---------- cabeza, por detrás de las orejas ----------
export function WearHat({ c }: { c: Ctx }) {
  const id = c.look.hat, k = cloth(c, "hat"), b = c.b, band = c.focusing && !id ? "hachimaki" : id;
  const phones = c.look.ears === "auriculares-gato" ? <PhoneBand c={c} /> : null;
  let hat: ReactNode = null;
  if (band === "hachimaki") {
    const [, r] = skull(c.sp, b.band), dot = onBand(c.sp, 0, -2);
    hat = (
      <g className="hachimaki" key="hachimaki">
        <g className="hachimaki-tails" style={{ transformOrigin: `${n1(r)}px ${b.band}px` }}>
          <path d={`M${n1(r - 6)} ${b.band - 10}q60 -30 108 16l-24 26q-40 -34 -84 -14ZM${n1(r - 6)} ${b.band}q54 26 66 88l-34 8q-10 -46 -44 -66Z`} fill={k("#f3eadb")} stroke={c.line} strokeWidth="16" strokeLinejoin="round" />
        </g>
        <path d={bandPath(c.sp, 31, 26, 7)} fill={k("#fbf7ee")} stroke={c.line} strokeWidth="18" strokeLinejoin="round" />
        <path d={`M${at(onBand(c.sp, -0.94, 4))}Q${at(onBand(c.sp, -0.7, -2))} ${at(onBand(c.sp, -0.44, 6))}M${at(onBand(c.sp, 0.94, 6))}Q${at(onBand(c.sp, 0.7, 2))} ${at(onBand(c.sp, 0.5, -10))}`} fill="none" stroke={k("#d9ccb4")} strokeWidth="8" strokeLinecap="round" />
        <circle cx={n1(dot[0])} cy={n1(dot[1])} r="21" fill={k("#c8553d")} /><circle cx={n1(r + 3)} cy={b.band - 3} r="20" fill={k("#fbf7ee")} stroke={c.line} strokeWidth="15" />
      </g>
    );
  } else if (id === "gorro-led") {
    const [l, r] = skull(c.sp, b.band), m = (l + r) / 2, y = b.band + 2, top = Math.min(b.crown - 34, b.tuft - 18), w = r - l, f = k("#455a68"), d = k("#33444f"), rib = (t: number) => { const p = onBand(c.sp, t, -34); return `M${n1(m + t * 34)} ${n1(top + 16)}Q${n1(m + (p[0] - m) * 1.05)} ${n1(top + (y - top) * 0.3)} ${at(p)}`; };
    hat = (
      <Drop k={id}>
        <path d={`M${n1(l - 9)} ${y}C${n1(l - 12)} ${n1(y - (y - top) * 0.62)} ${n1(l + w * 0.2)} ${n1(top)} ${n1(m)} ${n1(top)}C${n1(r - w * 0.2)} ${n1(top)} ${n1(r + 12)} ${n1(y - (y - top) * 0.62)} ${n1(r + 9)} ${y}Z`} fill={f} stroke={c.line} strokeWidth={OUT} strokeLinejoin="round" />
        <path d={[-0.72, -0.38, 0, 0.38, 0.72].map(rib).join("")} fill="none" stroke={d} strokeWidth="9" strokeLinecap="round" /><path d={`M${n1(l + w * 0.13)} ${n1(y - (y - top) * 0.46)}Q${n1(l + w * 0.2)} ${n1(top + (y - top) * 0.22)} ${n1(l + w * 0.34)} ${n1(top + 34)}`} fill="none" stroke={shade(f, 0.3)} strokeWidth="13" strokeLinecap="round" />
        <path d={bandPath(c.sp, 40, 34, 14)} fill={d} stroke={c.line} strokeWidth={OUT} strokeLinejoin="round" />
        {[-0.76, -0.4, 0, 0.4, 0.76].map((t) => { const p = onBand(c.sp, t, -3); return <g key={t}><circle cx={n1(p[0])} cy={n1(p[1])} r="25" fill={c.led} opacity="0.25" /><circle cx={n1(p[0])} cy={n1(p[1])} r="11" fill={c.led} className="led-pulse" /></g>; })}
      </Drop>
    );
  } else if (id === "boina") {
    const y = b.crown + (b.band - b.crown) * 0.46, rise = b.rise + 14, [l, r] = skull(c.sp, y), m = (l + r) / 2, top = Math.min(b.crown - 58, b.tuft - 26), f = k("#8a4038"), d = k("#6b2f29");
    hat = (
      <Drop k={id}>
        <path d={`M${n1(m + 26)} ${n1(top + 8)}q-10 -34 16 -48`} fill="none" stroke={c.line} strokeWidth="25" strokeLinecap="round" /><path d={`M${n1(m + 26)} ${n1(top + 8)}q-10 -34 16 -48`} fill="none" stroke={f} strokeWidth="7" strokeLinecap="round" />
        <path d={`M${n1(l + 12)} ${n1(y + 4)}C${n1(l - 74)} ${n1(y - 34)} ${n1(l - 20)} ${n1(top + 40)} ${n1(m - 60)} ${n1(top + 6)}C${n1(m + 80)} ${n1(top - 22)} ${n1(r + 78)} ${n1(top + 26)} ${n1(r + 84)} ${n1(y - 40)}C${n1(r + 88)} ${n1(y + 6)} ${n1(r + 34)} ${n1(y + 26)} ${n1(r - 12)} ${n1(y + 2)}Q${n1(m)} ${n1(y - rise * 2)} ${n1(l + 12)} ${n1(y + 4)}Z`} fill={f} stroke={c.line} strokeWidth={OUT} strokeLinejoin="round" />
        <path d={`M${n1(m + 60)} ${n1(y - rise * 1.2)}Q${n1(r + 10)} ${n1(y - rise * 0.9)} ${n1(r + 58)} ${n1(y - 34)}M${n1(l + 6)} ${n1(y - 22)}Q${n1(m - 120)} ${n1(y - rise * 1.7)} ${n1(m - 40)} ${n1(y - rise * 1.7)}`} fill="none" stroke={d} strokeWidth="12" strokeLinecap="round" /><path d={`M${n1(l + 28)} ${n1(y - 70)}Q${n1(l + 60)} ${n1(top + 46)} ${n1(m - 60)} ${n1(top + 34)}`} fill="none" stroke={shade(f, 0.28)} strokeWidth="13" strokeLinecap="round" />
        <path d={bandPath(c.sp, 2, 20, 2, y, rise)} fill={d} stroke={c.line} strokeWidth="15" strokeLinejoin="round" />
      </Drop>
    );
  } else if (id === "mascara-kitsune") hat = <g className="worn" key={id}><path d={bandPath(c.sp, 7, 7, 0, b.band - 26)} fill={k("#c8553d")} stroke={c.line} strokeWidth="11" strokeLinejoin="round" /></g>;
  return <>{hat}{phones}</>;
}

/** Diadema de los auriculares: abraza el cráneo por detrás de las orejas y lleva sus propias orejitas. */
function PhoneBand({ c }: { c: Ctx }) {
  const k = cloth(c, "ears"), b = c.b, m = b.axis, side = [0.86, 0.62, 0.4, 0.2].map((t) => b.crown + (b.cup[1] - b.crown) * t), left = side.map((y): Pt => [skull(c.sp, y)[0] - 6, y]), right = [...side].reverse().map((y): Pt => [skull(c.sp, y)[1] + 6, y]);
  const d = through([...left, [m - 120, b.crown - 2], [m, b.crown - 14], [m + 120, b.crown - 2], ...right]), f = k("#3d484f"), ear = (s: 1 | -1) => `M${m + s * 146} ${b.crown + 8}L${m + s * 128} ${b.crown - 74}Q${m + s * 118} ${b.crown - 88} ${m + s * 104} ${b.crown - 74}L${m + s * 52} ${b.crown - 12}Z`;
  return <g className="worn" key="phones"><path d={ear(1) + ear(-1)} fill={f} stroke={c.line} strokeWidth="18" strokeLinejoin="round" />{([1, -1] as const).map((s) => <path key={s} d={`M${m + s * 124} ${b.crown - 14}L${m + s * 116} ${b.crown - 52}L${m + s * 86} ${b.crown - 14}Z`} fill={c.led} opacity="0.85" />)}<path d={d} fill="none" stroke={c.line} strokeWidth="50" strokeLinecap="round" /><path d={d} fill="none" stroke={f} strokeWidth="29" strokeLinecap="round" /><path d={d} fill="none" stroke={shade(f, 0.32)} strokeWidth="6" strokeLinecap="round" opacity="0.8" /></g>;
}

// ---------- por encima de las orejas ----------
export function WearOver({ c }: { c: Ctx }) {
  const b = c.b, out: ReactNode[] = [];
  if (c.look.ears === "auriculares-gato") {
    const k = cloth(c, "ears"), f = k("#3d484f"), R = b.cupR;
    out.push(<g className="worn" key="cups">{([[b.cup[0], 1], [2 * b.axis - b.cup[0], -1]] as const).map(([x, s]) => <g key={s} transform={`translate(${x} ${b.cup[1]}) scale(${s} 1)`}><rect x={-R * 0.5} y={-R} width={R * 1.02} height={R * 2} rx={R * 0.5} fill={f} stroke={c.line} strokeWidth="18" /><rect x={R * 0.24} y={-R * 0.84} width={R * 0.42} height={R * 1.68} rx={R * 0.2} fill={shade(f, -0.3)} stroke={c.line} strokeWidth="12" /><circle cx={-R * 0.08} r={R * 0.34} fill={c.led} opacity="0.3" /><circle cx={-R * 0.08} r={R * 0.2} fill={c.led} className="led-pulse" /></g>)}</g>);
  }
  if (c.look.ears === "kanzashi") {
    const k = cloth(c, "ears"), y = b.band - 58, x = skull(c.sp, y)[0] + 34, petal = k("#f2b6c0"), deep = k("#c96f7e");
    out.push(
      <g className="worn" key="kanzashi" transform={`translate(${n1(x)} ${n1(y)})`}>
        <path d="M-4 0L66 62" stroke={c.line} strokeWidth="22" strokeLinecap="round" /><path d="M-4 0L66 62" stroke={k("#a87f58")} strokeWidth="9" strokeLinecap="round" />
        <g className="kanzashi-drops">{[-34, -14, 6].map((dx, i) => <g key={dx}><path d={`M${dx} 24v${64 + i * 20}`} stroke={c.line} strokeWidth="6" />{[0, 1, 2].slice(0, 2 + (i > 0 ? 1 : 0)).map((j) => <ellipse key={j} cx={dx} cy={48 + j * 28 + i * 6} rx="11" ry="13" fill={j % 2 ? k("#fbe3e6") : petal} stroke={c.line} strokeWidth="7" />)}</g>)}</g>
        {[0, 72, 144, 216, 288].map((a) => <path key={a} d="M0 0C-34 -22 -30 -62 -7 -62L0 -54L7 -62C30 -62 34 -22 0 0Z" fill={petal} stroke={c.line} strokeWidth="12" strokeLinejoin="round" transform={`rotate(${a})`} />)}
        {[0, 72, 144, 216, 288].map((a) => <path key={a} d="M0 -12V-34" stroke={deep} strokeWidth="7" strokeLinecap="round" transform={`rotate(${a})`} />)}<circle r="13" fill={k("#f1d27a")} stroke={c.line} strokeWidth="8" />
      </g>,
    );
  }
  if (c.look.hat === "mascara-kitsune") {
    const y = b.band - 78, x = skull(c.sp, y)[1] - 22, k = cloth(c, "hat"), red = k("#c8553d");
    out.push(
      <g className="worn" key="kitsune" transform={`translate(${n1(x)} ${n1(y)}) rotate(20) scale(1.04)`}>
        <path d="M-80 -18L-70 -112Q-64 -128 -50 -114L-22 -66Q0 -74 22 -66L50 -114Q64 -128 70 -112L80 -18Q88 44 42 84Q0 114 -42 84Q-88 44 -80 -18Z" fill={k("#fbf7ee")} stroke={c.line} strokeWidth="18" strokeLinejoin="round" />
        <path d="M-60 -90L-54 -44L-34 -62ZM60 -90L54 -44L34 -62Z" fill={red} /><path d="M-52 2Q-34 -18 -16 6M52 2Q34 -18 16 6" fill="none" stroke={c.line} strokeWidth="11" strokeLinecap="round" /><path d="M-58 -8l-14 -10M58 -8l14 -10M0 -52v26M-12 -46l6 18M12 -46l-6 18" stroke={red} strokeWidth="8" strokeLinecap="round" />
        <path d="M-9 34Q0 28 9 34Q6 46 0 46Q-6 46 -9 34Z" fill={c.line} /><path d="M-18 62Q0 74 18 62" fill="none" stroke={red} strokeWidth="9" strokeLinecap="round" /><path d="M-40 36l-28 -6M-40 50l-26 4M40 36l28 -6M40 50l26 4" stroke={red} strokeWidth="7" strokeLinecap="round" />
      </g>,
    );
  }
  return <>{out}</>;
}

/** Con algo al cuello, la barbilla necesita su línea (en el dibujo original se funde con el pecho). */
export const needsChin = (l: Look) => !!l.neck || l.body === "chaqueta-reflectante";
export const chinLine = (sp: SpeciesId) => through([0.12, 0.26, 0.42, 0.58, 0.74, 0.88].map((t) => onChin(sp, t, 2)));
export { IN as INNER_LINE, OUT as OUTER_LINE };
