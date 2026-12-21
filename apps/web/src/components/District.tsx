import { useMemo, type ReactNode } from "react";

/**
 * Plano general de cada distrito de Nekópolis: cielo, bruma, tres profundidades y un primer término a contraluz.
 * Las capas derivan a distinta velocidad (solo transform), como un travelling muy lento.
 */
const W = 470, H = 200;
type Tone = { sky: [string, string, string]; far: string; mid: string; near: string; glow: string; spot: [number, number] };
const TONES: Record<string, Tone> = {
  cap1: { sky: ["#2b2a3a", "#8a5a4c", "#f0b074"], far: "#7d5a50", mid: "#4a3431", near: "#1d1513", glow: "#ffc987", spot: [300, 150] },
  cap2: { sky: ["#141c2c", "#3b4a5e", "#a9a49a"], far: "#46505c", mid: "#29313c", near: "#11151b", glow: "#e6ecdf", spot: [236, 60] },
  cap3: { sky: ["#0e1513", "#1b2d28", "#2f5247"], far: "#234038", mid: "#162a25", near: "#090e0d", glow: "#8fe3c4", spot: [236, 96] },
};
const rng = (s: number) => () => (s = (s * 16807) % 2147483647) / 2147483647;

export function District({ id, kind }: { id: string; kind: string }) {
  const key = TONES[id] ? id : "cap1", t = TONES[key]!;
  const [far, mid, near] = useMemo(() => layers(key, t), [key]);
  return (
    <div className="district" data-kind={kind}>
      <svg viewBox="35 0 400 170" preserveAspectRatio="xMidYMid slice" role="img" aria-label="vista del distrito">
        <defs>
          <linearGradient id="ds" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={t.sky[0]} /><stop offset="0.55" stopColor={t.sky[1]} /><stop offset="0.9" stopColor={t.sky[2]} /></linearGradient>
          <linearGradient id="df" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={t.sky[2]} stopOpacity="0" /><stop offset="1" stopColor={t.sky[2]} stopOpacity="0.55" /></linearGradient>
          <radialGradient id="dg"><stop offset="0" stopColor={t.glow} stopOpacity="0.75" /><stop offset="0.35" stopColor={t.glow} stopOpacity="0.22" /><stop offset="1" stopColor={t.glow} stopOpacity="0" /></radialGradient>
          <radialGradient id="dv" cx="0.5" cy="0.45" r="0.75"><stop offset="0.5" stopColor={t.near} stopOpacity="0" /><stop offset="1" stopColor={t.near} stopOpacity="0.72" /></radialGradient>
        </defs>
        <rect width={W} height={H} fill="url(#ds)" />
        <circle cx={t.spot[0]} cy={t.spot[1]} r="130" fill="url(#dg)" />
        <g className="d-far">{far}</g><rect y="60" width={W} height="110" fill="url(#df)" />
        <g className="d-mid">{mid}</g><rect y="90" width={W} height="80" fill="url(#df)" opacity="0.5" />
        <g className="d-near">{near}</g>
        <rect width={W} height={H} fill="url(#dv)" />
      </svg>
    </div>
  );
}

function layers(id: string, t: Tone): ReactNode[] {
  const r = rng(id === "cap1" ? 71 : id === "cap2" ? 29 : 13);
  const lamp = (x: number, y: number, s = 1) => (
    <g key={`l${x}-${y}`}>
      <circle cx={x} cy={y} r={16 * s} fill="url(#dg)" />
      <ellipse cx={x} cy={y} rx={3.4 * s} ry={4.2 * s} fill={t.glow} />
      <path d={`M${x - 1.6 * s} ${y - 4.6 * s}h${3.2 * s}M${x - 1.6 * s} ${y + 4.6 * s}h${3.2 * s}`} stroke={t.near} strokeWidth={1.1 * s} />
    </g>
  );
  /** Hilera de edificios con ventanas encendidas al azar. */
  const block = (n: number, base: number, min: number, max: number, fill: string, win: number) => {
    const out: ReactNode[] = []; let x = -40, k = 0;
    while (x < W + 40 && k < n) {
      const w = 18 + r() * 34, h = min + r() * (max - min), y = base - h;
      out.push(<rect key={`b${k}`} x={x} y={y} width={w} height={h + 60} fill={fill} />);
      if (r() > 0.5) out.push(<path key={`a${k}`} d={`M${x + w * 0.4} ${y}v${-6 - r() * 14}`} stroke={fill} strokeWidth="1.2" />);
      for (let wy = y + 6; wy < base; wy += 8) for (let wx = x + 5; wx < x + w - 5; wx += 7) if (r() < win) out.push(<rect key={`w${k}-${wx}-${wy}`} x={wx} y={wy} width="3" height="3.6" fill={t.glow} opacity={0.35 + r() * 0.55} />);
      x += w + (r() > 0.7 ? 6 : 0); k++;
    }
    return out;
  };

  if (id === "cap1") {
    const stall = (x: number, w: number, y: number, s: number) => (
      <g key={x}>
        <rect x={x + 3} y={y} width={w - 6} height={70} fill={t.near} />
        <rect x={x + 7} y={y + 7 * s} width={w - 14} height={15 * s} fill={t.glow} opacity="0.82" />
        <path d={`M${x} ${y} l${w * 0.08} ${-13 * s} h${w * 0.84} l${w * 0.08} ${13 * s} Z`} fill="#8e3f31" />
        <path d={Array.from({ length: 6 }, (_, i) => `M${x + (w / 6) * i} ${y}v${6 * s}h${w / 6 - 1.5}v${-6 * s}`).join("")} fill="#a8513f" />
        <path d={`M${x + 7} ${y + 22 * s}h${w - 14}v5h${14 - w}z`} fill="#5b3c2c" />
      </g>
    );
    const person = (x: number, y: number, s: number) => <path key={`p${x}`} d={`M${x} ${y}c${-6 * s} 0 ${-7 * s} ${-14 * s} ${-3.6 * s} ${-19 * s}c${-3 * s} ${-3 * s} ${-2 * s} ${-9 * s} ${3.6 * s} ${-9 * s}s${6.6 * s} ${6 * s} ${3.6 * s} ${9 * s}c${3.4 * s} ${5 * s} ${2.4 * s} ${19 * s} ${-3.6 * s} ${19 * s}z`} fill={t.near} />;
    return [
      <>{block(30, 140, 24, 84, t.far, 0.07)}</>,
      <>{block(20, 152, 20, 40, t.mid, 0.05)}{stall(70, 62, 124, 1)}{stall(148, 54, 128, 0.9)}{stall(262, 72, 122, 1.1)}{stall(352, 56, 128, 0.9)}<path d="M-20 74Q120 104 230 78T490 82" stroke={t.near} strokeWidth="0.9" fill="none" />{[58, 96, 136, 176, 262, 304, 348, 394].map((x, i) => lamp(x, 90 + Math.sin(i * 1.7) * 5, 0.9))}</>,
      <>
        <path d={`M-40 158H${W + 40}V200H-40Z`} fill="#2a1d18" />
        {[96, 176, 300, 372].map((x) => <path key={x} d={`M${x - 9} 160h18l14 40h-46z`} fill={t.glow} opacity="0.13" />)}
        {person(208, 170, 0.9)}{person(222, 172, 0.72)}{person(330, 172, 1)}
        <path d="M-40 0H48V200H-40Z" fill={t.near} /><path d="M48 26h34v44h-34z" fill="#7c3528" /><path d="M56 34h18M56 42h18M56 50h12" stroke={t.glow} strokeWidth="2.4" opacity="0.8" />
        <path d="M404 0h110v200h-98V44h-12z" fill={t.near} />{lamp(392, 58, 1.7)}<path d="M392 34v16" stroke={t.near} strokeWidth="1.4" />
      </>,
    ];
  }
  if (id === "cap2") {
    const towers = [[60, 52, 24], [142, 40, 10], [212, 48, 0], [286, 44, 16], [356, 56, 30]] as const;
    return [
      <>{block(30, 150, 60, 128, t.far, 0.1)}</>,
      <>
        {towers.map(([x, w, y]) => (
          <g key={x}>
            <path d={`M${x} 200V${y + 12}L${x + w * 0.3} ${y}H${x + w}V200Z`} fill={t.mid} /><path d={`M${x + w * 0.3} ${y}V200`} stroke={t.far} strokeWidth="1" opacity="0.6" />
            {Array.from({ length: 22 }, (_, k) => r() > 0.35 && <rect key={k} x={x + w * 0.38} y={y + 10 + k * 7} width={w * (0.2 + r() * 0.35)} height="2.2" fill={t.glow} opacity={0.2 + r() * 0.5} />)}
          </g>
        ))}
        <path d="M112 92L212 84M260 70l26 -4" stroke={t.near} strokeWidth="3" />
      </>,
      <>
        <path d="M-40 176L150 158H330L510 178V200H-40Z" fill={t.near} /><path d="M150 158H330" stroke={t.glow} strokeWidth="0.8" opacity="0.4" />
        <path d="M-40 0H52V200H-40Z" fill={t.near} /><path d="M424 0h90v200h-90z" fill={t.near} />
        {[90, 210, 362].map((x, i) => <g key={x}><path d={`M${x} ${40 + i * 14}l12 2l-12 2z`} fill={t.near} /><circle cx={x + 13} cy={42 + i * 14} r="1.4" fill="#e8735b" /></g>)}
        <path d="M236 166c-4 0-5-9-2.4-12.6c-2-2-1.4-6 2.4-6s4.4 4 2.4 6c2.300 3.600 1.600 12.600-2.400 12.600z" fill="#070a0e" />
      </>,
    ];
  }
  const rack = (x: number, w: number, h: number, y: number, fill: string, s: number) => (
    <g key={x}>
      <rect x={x} y={y} width={w} height={h} fill={fill} />
      {Array.from({ length: Math.floor(h / (9 * s)) }, (_, k) => (
        <g key={k}>
          <path d={`M${x + 3} ${y + 5 + k * 9 * s}h${w - 6}`} stroke={t.near} strokeWidth={5 * s} opacity="0.5" />
          {Array.from({ length: 3 }, (_, j) => r() > 0.45 && <circle key={j} cx={x + w - 6 - j * 5 * s} cy={y + 5 + k * 9 * s} r={1.1 * s} fill={r() > 0.8 ? "#e8735b" : t.glow} className="rack-led" style={{ animationDelay: `${Math.round(r() * 2400)}ms` }} />)}
        </g>
      ))}
    </g>
  );
  return [
    <>{[190, 212, 246, 268].map((x) => rack(x, 14, 60, 62, t.far, 0.6))}</>,
    <>{([[118, 30], [154, 24], [292, 24], [322, 30]] as const).map(([x, w]) => rack(x, w, 118, 36, t.mid, 0.9))}<path d="M-30 18Q120 46 236 30T500 22M-30 8Q160 34 300 20T500 8" stroke={t.near} strokeWidth="2.4" fill="none" /></>,
    <>
      <path d="M-40 210L180 124H292L510 210Z" fill="#0d1715" /><path d="M210 124L150 200M262 124L322 200M236 124V200" stroke={t.glow} strokeWidth="0.7" opacity="0.28" />
      <path d="M-40 0H34V200H-40ZM440 0h70v200h-70z" fill={t.near} />{rack(34, 58, 200, 0, t.near, 1.5)}{rack(380, 60, 200, 0, t.near, 1.5)}
      <path d="M236 158c-5 0-6-11-3-15.500c-2.500-2.500-1.700-7.500 3-7.500s5.500 5 3 7.500c3 4.500 2 15.500-3 15.500z" fill="#050807" />
    </>,
  ];
}
