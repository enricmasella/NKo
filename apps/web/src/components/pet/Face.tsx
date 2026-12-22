/** La cara: ojos, cejas, boca, bigotes, rubor y marcas. Va aparte del cuerpo para poder parpadear, mirar, hablar y cambiar de expresión. */
import type { Ref } from "react";
import type { Mood } from "@nko/core";
import { IRIS, type Look, type Mark } from "../../look";
import { luminance, mix, shade } from "../color";
import { n1, type Body, type Eye, type Pt } from "./anatomy";

export type Eyes = "open" | "happy" | "closed" | "hurt" | "wide" | "half";
export type Lips = "smile" | "open" | "o" | "sad" | "flat" | "grit" | "lick";
export type Brows = "none" | "angry" | "sad" | "up";
export interface Expression { eyes: Eyes; lips: Lips; brows: Brows }

export const EXPRESSIONS = {
  calm: { eyes: "open", lips: "smile", brows: "none" }, joy: { eyes: "open", lips: "open", brows: "none" }, bliss: { eyes: "happy", lips: "open", brows: "none" }, soft: { eyes: "happy", lips: "smile", brows: "none" },
  sleep: { eyes: "closed", lips: "flat", brows: "none" }, sleepy: { eyes: "half", lips: "flat", brows: "none" }, sad: { eyes: "open", lips: "sad", brows: "sad" }, hungry: { eyes: "open", lips: "o", brows: "sad" },
  yum: { eyes: "happy", lips: "lick", brows: "none" }, fierce: { eyes: "open", lips: "grit", brows: "angry" }, stern: { eyes: "open", lips: "flat", brows: "angry" }, hurt: { eyes: "hurt", lips: "o", brows: "none" },
  shock: { eyes: "wide", lips: "o", brows: "up" }, bored: { eyes: "half", lips: "sad", brows: "none" }, talk: { eyes: "open", lips: "open", brows: "none" },
} as const satisfies Record<string, Expression>;
export type Mien = keyof typeof EXPRESSIONS;

export const mienOf = (m: Mood): Mien => (m === "sleeping" ? "sleep" : m === "sleepy" ? "sleepy" : m === "sad" ? "sad" : m === "hungry" ? "hungry" : m === "dirty" ? "bored" : "calm");

export function Face({ body, eyes, line, look, mien, eyeL, eyeR, jaw, cheeks, uid, busyR }: { /** el lado derecho lo ocupa un implante: la marca va al otro */ busyR?: boolean; body: Body; eyes: Eye[]; line: string; look: Look; mien: Mien; eyeL: Ref<SVGGElement>; eyeR: Ref<SVGGElement>; jaw: Ref<SVGGElement>; cheeks: Ref<SVGGElement>; uid: string }) {
  const ex = EXPRESSIONS[mien];
  return (
    <g>
      {body.whiskers && <path d={body.whiskers.map((d) => d + mirrorPath(d, body.axis)).join("")} fill="none" stroke={line} strokeWidth="9" strokeLinecap="round" />}
      <g ref={cheeks}>
        {look.blush && eyes.map((e, i) => <ellipse key={i} cx={e.x + (i ? 40 : -40)} cy={e.y + e.ry * 2.05} rx="42" ry="22" fill={luminance(e.lid) < 0.3 ? "#c8636a" : "#f08c8c"} opacity="0.42" />)}
      </g>
      {look.mark && eyes[0] && eyes[1] && <CheekMark swap={busyR} id={look.mark} l={[eyes[0].x - 32, eyes[0].y + eyes[0].ry * 2.05]} r={[eyes[1].x + 32, eyes[1].y + eyes[1].ry * 2.05]} dark={luminance(eyes[0].lid) < 0.3} />}
      {eyes.map((e, i) => <g key={i} transform={`translate(${e.x} ${e.y})`}><g ref={i ? eyeR : eyeL}><EyeShape e={e} side={i ? 1 : -1} kind={ex.eyes} line={line} look={look} /></g></g>)}
      {ex.brows !== "none" && eyes.map((e, i) => <BrowLine key={i} e={e} side={i ? 1 : -1} kind={ex.brows} line={line} />)}
      <Lip body={body} kind={ex.lips} line={line} jaw={jaw} uid={uid} />
    </g>
  );
}

/** Refleja un trazo «M x y Q x y x y» respecto al eje. */
const mirrorPath = (d: string, ax: number) => { let k = 0; return d.replace(/-?[\d.]+/g, (v) => (k++ % 2 === 0 ? String(n1(2 * ax - Number(v))) : v)); };

function EyeShape({ e, side, kind, line, look }: { e: Eye; side: -1 | 1; kind: Eyes; line: string; look: Look }) {
  const { rx, ry } = e, lid = luminance(e.lid), ring = Math.abs(lid - luminance(line)) < 0.17, big = look.eyeShape === "sparkle";
  const st = { fill: "none", stroke: ring ? mix(e.lid, "#ffffff", 0.5) : line, strokeWidth: 14, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  if (kind === "closed") return <path d={`M${-rx} ${-ry * 0.05}Q0 ${ry * 0.62} ${rx} ${-ry * 0.05}`} {...st} />;
  if (kind === "happy") return <path d={`M${-rx * 1.04} ${ry * 0.28}Q0 ${-ry * 0.95} ${rx * 1.04} ${ry * 0.28}`} {...st} />;
  if (kind === "hurt") return <path d={side < 0 ? `M${-rx * 0.85} ${-ry * 0.55}L${rx * 0.7} 0L${-rx * 0.85} ${ry * 0.55}` : `M${rx * 0.85} ${-ry * 0.55}L${-rx * 0.7} 0L${rx * 0.85} ${ry * 0.55}`} {...st} />;
  if (kind === "wide") return <g><ellipse rx={rx * 1.3} ry={ry * 1.24} fill="#fffaf2" stroke={line} strokeWidth="12" /><circle r={rx * 0.42} fill={line} /><circle cx={-rx * 0.14} cy={-rx * 0.16} r={rx * 0.14} fill="#fffaf2" /></g>;
  return (
    <g>
      {ring && <ellipse rx={rx + 7} ry={ry + 7} fill={mix(e.lid, "#ffffff", 0.3)} />}
      <ellipse rx={rx} ry={ry} fill={line} />
      {look.iris && <g className="pet-iris"><ellipse cy={ry * 0.1} rx={rx * 0.8} ry={ry * 0.8} fill={shade(IRIS[look.iris], -0.3)} /><ellipse cy={ry * 0.2} rx={rx * 0.72} ry={ry * 0.66} fill={IRIS[look.iris]} /><ellipse rx={rx * 0.46} ry={ry * 0.52} fill={line} /></g>}
      <g fill="#fffaf2">
        <circle cx={-rx * 0.3} cy={-ry * 0.36} r={rx * (big ? 0.4 : 0.32)} /><circle cx={rx * 0.32} cy={ry * 0.34} r={rx * (big ? 0.2 : 0.14)} opacity="0.85" />
        {big && <path d={`M${rx * 0.34} ${-ry * 0.62}l${rx * 0.09} ${rx * 0.16}l${rx * 0.16} ${rx * 0.09}l${-rx * 0.16} ${rx * 0.09}l${-rx * 0.09} ${rx * 0.16}l${-rx * 0.09} ${-rx * 0.16}l${-rx * 0.16} ${-rx * 0.09}l${rx * 0.16} ${-rx * 0.09}Z`} />}
      </g>
      {(kind === "half" || look.eyeShape === "sleepy") && <g><path d={`M${-rx - 9} ${-ry - 10}H${rx + 9}V${kind === "half" ? ry * 0.05 : -ry * 0.28}Q0 ${kind === "half" ? ry * 0.24 : -ry * 0.12} ${-rx - 9} ${kind === "half" ? ry * 0.05 : -ry * 0.28}Z`} fill={e.lid} /><path d={`M${-rx - 3} ${kind === "half" ? ry * 0.06 : -ry * 0.27}Q0 ${kind === "half" ? ry * 0.24 : -ry * 0.12} ${rx + 3} ${kind === "half" ? ry * 0.06 : -ry * 0.27}`} {...st} strokeWidth="12" /></g>}
    </g>
  );
}

function BrowLine({ e, side, kind, line }: { e: Eye; side: -1 | 1; kind: Brows; line: string }) {
  const c = Math.abs(luminance(e.lid) - luminance(line)) < 0.17 ? mix(e.lid, "#ffffff", 0.5) : line, { rx, ry } = e, inn = -side; // hacia el centro de la cara
  const d = kind === "angry" ? `M${e.x - inn * rx * 1.15} ${e.y - ry * 1.95}L${e.x + inn * rx * 0.95} ${e.y - ry * 1.32}`
    : kind === "sad" ? `M${e.x - inn * rx * 1.1} ${e.y - ry * 1.38}Q${e.x} ${e.y - ry * 1.95} ${e.x + inn * rx * 0.8} ${e.y - ry * 2.05}`
    : `M${e.x - rx * 0.9} ${e.y - ry * 1.95}Q${e.x} ${e.y - ry * 2.5} ${e.x + rx * 0.9} ${e.y - ry * 1.95}`;
  return <path d={d} fill="none" stroke={c} strokeWidth="14" strokeLinecap="round" />;
}

const GUM = "#6d2a2a", TONGUE = "#e58a84";
function Lip({ body, kind, line, jaw, uid }: { body: Body; kind: Lips; line: string; jaw: Ref<SVGGElement>; uid: string }) {
  const { x, y, w, dip, from, kind: shape } = body.mouth, st = { fill: "none", stroke: line, strokeWidth: 15, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  const stem = from === null ? "" : `M${x} ${from}V${y + 3}`;
  const upper = shape === "w" ? `M${x - w} ${y}C${n1(x - w * 0.86)} ${n1(y + dip * 1.3)} ${n1(x - w * 0.22)} ${n1(y + dip * 1.4)} ${x} ${y + 3}C${n1(x + w * 0.22)} ${n1(y + dip * 1.4)} ${n1(x + w * 0.86)} ${n1(y + dip * 1.3)} ${x + w} ${y}` : `M${x - w} ${y}Q${x} ${y + dip * 2} ${x + w} ${y}`;
  if (kind === "open" || kind === "lick") {
    const m = Math.min(w, 84), top = shape === "w" ? y + dip * 0.72 : y + 8, h = m * 0.92;
    const hole = shape === "w" ? `M${n1(x - m * 0.66)} ${n1(top)}Q${x} ${n1(top - dip * 0.55)} ${n1(x + m * 0.66)} ${n1(top)}C${n1(x + m * 0.62)} ${n1(top + h)} ${n1(x - m * 0.62)} ${n1(top + h)} ${n1(x - m * 0.66)} ${n1(top)}Z` : `M${n1(x - m * 0.8)} ${n1(top)}Q${x} ${n1(top + dip * 1.1)} ${n1(x + m * 0.8)} ${n1(top)}C${n1(x + m * 0.72)} ${n1(top + h * 1.05)} ${n1(x - m * 0.72)} ${n1(top + h * 1.05)} ${n1(x - m * 0.8)} ${n1(top)}Z`;
    if (kind === "lick") return <g><path d={`M${n1(x + w * 0.3)} ${n1(y + dip * 0.9)}q4 ${n1(m * 0.5)} ${n1(m * 0.26)} ${n1(m * 0.42)}q${n1(m * 0.26)} ${n1(-m * 0.08)} ${n1(m * 0.16)} ${n1(-m * 0.52)}Z`} fill={TONGUE} stroke={line} strokeWidth="11" strokeLinejoin="round" /><path d={stem + upper} {...st} /></g>;
    return (
      <g>
        <clipPath id={`${uid}-jaw`}><path d={hole} /></clipPath>
        <g ref={jaw} style={{ transformOrigin: `${x}px ${n1(top)}px` }}>
          <path d={hole} fill={GUM} /><ellipse cx={x} cy={n1(top + h * 0.72)} rx={n1(m * 0.42)} ry={n1(h * 0.32)} fill={TONGUE} clipPath={`url(#${uid}-jaw)`} /><path d={hole} {...st} strokeWidth="13" />
        </g>
        <path d={stem + upper} {...st} />
      </g>
    );
  }
  if (kind === "o") return <g>{stem && <path d={stem} {...st} />}<ellipse cx={x} cy={y + dip + 6} rx="19" ry="23" fill={GUM} stroke={line} strokeWidth="13" /></g>;
  if (kind === "sad") return <path d={`${stem}M${n1(x - Math.min(w, 80) * 0.56)} ${y + dip + 10}Q${x} ${y - 8} ${n1(x + Math.min(w, 80) * 0.56)} ${y + dip + 10}`} {...st} />;
  if (kind === "flat") return <path d={`${stem}M${n1(x - Math.min(w, 80) * 0.42)} ${y + 8}Q${x} ${y + 14} ${n1(x + Math.min(w, 80) * 0.42)} ${y + 8}`} {...st} />;
  if (kind === "grit") { const m = Math.min(w, 80) * 0.66; return <g>{stem && <path d={stem} {...st} />}<path d={`M${x - m} ${y + 2}Q${x} ${y + 12} ${x + m} ${y + 2}Q${x + m + 6} ${y + 30} ${x + m * 0.7} ${y + 36}Q${x} ${y + 42} ${x - m * 0.7} ${y + 36}Q${x - m - 6} ${y + 30} ${x - m} ${y + 2}Z`} fill="#fffaf2" stroke={line} strokeWidth="13" strokeLinejoin="round" /><path d={`M${x - m} ${y + 20}Q${x} ${y + 26} ${x + m} ${y + 20}M${x - m * 0.4} ${y + 8}V${y + 36}M${x + m * 0.4} ${y + 8}V${y + 36}M${x} ${y + 8}V${y + 38}`} fill="none" stroke={line} strokeWidth="6" /></g>; }
  return <path d={stem + upper} {...st} />;
}

/** Marca en las mejillas, pintada como el resto: plano y con contorno suave. */
function CheekMark({ id, l, r: right, dark, swap }: { id: Mark; l: Pt; r: Pt; dark: boolean; swap?: boolean }) {
  const r = swap && (id === "corazon" || id === "estrella") ? l : right;
  const ink = dark ? "#e9d6bd" : "#6a4433";
  if (id === "pecas") return <g className="worn" fill={ink} opacity="0.62">{[l, r].map((p, i) => <g key={i}><circle cx={p[0] - 30} cy={p[1] - 6} r="7.5" /><circle cx={p[0]} cy={p[1] + 10} r="7.500" /><circle cx={p[0] + 30} cy={p[1] - 8} r="7.500" /></g>)}</g>;
  if (id === "rayas") return <g className="worn" stroke="#c8553d" strokeWidth="13" strokeLinecap="round">{[l, r].map((p, i) => <path key={i} d={`M${p[0] - 34} ${p[1] - 14}q34 8 68 0M${p[0] - 28} ${p[1] + 14}q28 7 56 0`} fill="none" />)}</g>;
  if (id === "corazon") return <path className="worn" transform={`translate(${r[0]} ${r[1]}) rotate(8) scale(5.600)`} d="M0 6C-9 0 -7 -6.500 -3 -6C-1 -5.800 0 -4 0 -3C0 -4 1 -5.800 3 -6C7 -6.500 9 0 0 6Z" fill="#c8553d" stroke="#8f3a27" strokeWidth="1.500" strokeLinejoin="round" />;
  if (id === "estrella") return <path className="worn" transform={`translate(${r[0]} ${r[1]}) rotate(-8) scale(5.600)`} d="M0 -7L2 -2.300L7 -2.100L3 1.100L4.400 6L0 3.200L-4.400 6L-3 1.100L-7 -2.100L-2 -2.300Z" fill="#e2b34a" stroke="#8a6217" strokeWidth="1.500" strokeLinejoin="round" />;
  return <g className="worn" transform={`translate(${l[0]} ${l[1]}) rotate(-22) scale(5.600)`}><rect x="-9" y="-3.600" width="18" height="7.200" rx="3.600" fill="#ecc9a4" stroke="#a87b56" strokeWidth="1.500" /><rect x="-3" y="-3.600" width="6" height="7.200" fill="#f8e6cf" /><path d="M-1 -1h.1M1 1h.1M-1 1h.1M1 -1h.1" stroke="#a87b56" strokeWidth="1.200" strokeLinecap="round" /></g>;
}
