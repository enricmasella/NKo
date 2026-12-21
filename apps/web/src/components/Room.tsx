import { useWeather } from "../weather";
import { lazy, Suspense, useEffect, useRef, useState, type KeyboardEvent as RKE, type ReactNode } from "react";
import type { Module } from "../store";
import { prefersReducedMotion } from "../hooks/spring";
import { DEFAULT_ROOM, FIELDS, type Look, type RoomLook } from "../look";

/**
 * La habitación ES la interfaz: cada objeto abre un módulo.
 * Dos composiciones (apaisada y vertical) con los mismos objetos; la física de cuerdas
 * (farolillo y saco) responde al puntero.
 */

const PAPER = "#f8f2e6", WALL_D = "#e3d8c4", WOOD = "#b8916a", WOOD_D = "#8a6649", WOOD_L = "#d4b48f";
const INK = "#2b2521", SEAL = "#c8553d", LEAF = "#7f9466", TATAMI = "#ddd6b4", TATAMI_D = "#bfb48c", METAL = "#a7a39b", CRT = "#2f3a34";

type P = { x: number; y: number };
interface Layout {
  vb: [number, number];
  floor: number;
  shoji: P & { w: number; h: number };
  scroll: P;
  lantern: P & { len: number };
  bag: P & { len: number };
  desk: P;
  phone: P;
  tansu: P;
  mirror: P;
  bowl: P;
  furin: P & { len: number };
  books: P;
  labels: Record<Module, { a: P; t: P; side?: "l" | "r" }>;
}

const WIDE: Layout = {
  vb: [1600, 1000], floor: 742,
  shoji: { x: 880, y: 140, w: 320, h: 380 },
  scroll: { x: 560, y: 160 },
  lantern: { x: 330, y: 0, len: 230 },
  bag: { x: 1390, y: 0, len: 330 },
  desk: { x: 230, y: 742 },
  phone: { x: 1090, y: 742 },
  tansu: { x: 1300, y: 742 },
  mirror: { x: 480, y: 742 },
  bowl: { x: 970, y: 885 },
  furin: { x: 770, y: 0, len: 150 },
  books: { x: 640, y: 742 },
  labels: {
    care: { a: { x: 970, y: 878 }, t: { x: 1040, y: 940 } },
    focus: { a: { x: 330, y: 280 }, t: { x: 250, y: 380 }, side: "l" },
    deck: { a: { x: 230, y: 600 }, t: { x: 300, y: 470 } },
    battle: { a: { x: 1390, y: 430 }, t: { x: 1440, y: 300 } },
    story: { a: { x: 1120, y: 230 }, t: { x: 1250, y: 160 } },
    shop: { a: { x: 1330, y: 610 }, t: { x: 1440, y: 520 } },
    style: { a: { x: 480, y: 600 }, t: { x: 560, y: 470 } },
    net: { a: { x: 1090, y: 690 }, t: { x: 1120, y: 600 } },
  },
};

const TALL: Layout = {
  vb: [900, 1500], floor: 1130,
  shoji: { x: 430, y: 220, w: 220, h: 300 },
  scroll: { x: 160, y: 560 },
  lantern: { x: 335, y: 0, len: 250 },
  bag: { x: 735, y: 0, len: 600 },
  desk: { x: 230, y: 1130 },
  phone: { x: 655, y: 1010 },
  tansu: { x: 700, y: 1130 },
  mirror: { x: 170, y: 1440 },
  bowl: { x: 640, y: 1300 },
  furin: { x: 560, y: 0, len: 170 },
  books: { x: 70, y: 1130 },
  labels: {
    care: { a: { x: 640, y: 1294 }, t: { x: 690, y: 1390 }, side: "l" },
    focus: { a: { x: 335, y: 290 }, t: { x: 207, y: 444 } },
    deck: { a: { x: 230, y: 990 }, t: { x: 119, y: 835 } },
    battle: { a: { x: 735, y: 660 }, t: { x: 620, y: 730 }, side: "l" },
    story: { a: { x: 540, y: 500 }, t: { x: 421, y: 565 } },
    shop: { a: { x: 730, y: 1060 }, t: { x: 690, y: 1200 }, side: "l" },
    style: { a: { x: 170, y: 1350 }, t: { x: 216, y: 1422 } },
    net: { a: { x: 655, y: 960 }, t: { x: 700, y: 835 }, side: "l" },
  },
};

export const MODULE_NAMES: Record<Module, string> = { care: "cuidado", focus: "enfoque", deck: "cyberdeck", battle: "combate", story: "historia", shop: "tienda", style: "estilo", net: "red" };
export const MODULE_ORDER: Module[] = ["care", "focus", "deck", "battle", "story", "shop", "style", "net"];

/** Péndulo con muelle: la cuerda se tensa y se curva con la inercia. */
class Pendulum {
  a = 0; w = 0;
  constructor(public k: number, public c: number) {}
  step(dt: number) { const acc = -this.k * this.a - this.c * this.w; this.w += acc * dt; this.a += this.w * dt; }
}

export function Room({ active, onOpen, night, focusing, alert, deco = DEFAULT_ROOM, field = "kinari", children, still = false }: { active: Module | null; onOpen: (m: Module) => void; night: boolean; focusing: boolean; alert: Partial<Record<Module, boolean>>; deco?: RoomLook; field?: Look["field"]; children?: ReactNode; still?: boolean; /** solo la 3D: bienvenida */ arrival?: "wait" | "open" }) {
  const [tall, setTall] = useState(() => typeof window !== "undefined" && window.innerHeight > window.innerWidth * 1.1);
  const svg = useRef<SVGSVGElement>(null);
  const lanternG = useRef<SVGGElement>(null), lanternRope = useRef<SVGPathElement>(null);
  const bagG = useRef<SVGGElement>(null), bagRope = useRef<SVGPathElement>(null);
  const furinG = useRef<SVGGElement>(null), furinRope = useRef<SVGPathElement>(null), furinTongue = useRef<SVGGElement>(null);
  const back = useRef<SVGGElement>(null), front = useRef<SVGGElement>(null);
  const potosG = useRef<SVGGElement>(null);
  const L = tall ? TALL : WIDE;

  useEffect(() => {
    const on = () => setTall(window.innerHeight > window.innerWidth * 1.1);
    window.addEventListener("resize", on);
    return () => window.removeEventListener("resize", on);
  }, []);

  const pend = useRef({ lp: new Pendulum(9, 1.1), bp: new Pendulum(6, 0.9), fp: new Pendulum(14, 0.5), tp: new Pendulum(30, 0.7), pp: new Pendulum(5, 0.8) });
  // Al abrir el saco o el farolillo, reciben un empujón.
  useEffect(() => {
    if (active === "battle") pend.current.bp.w += 1.6;
    if (active === "focus") pend.current.lp.w += 0.9;
  }, [active]);

  useEffect(() => {
    const reduce = prefersReducedMotion();
    const { lp, bp, fp, tp, pp } = pend.current;
    const potos = { x: L.shoji.x + L.shoji.w - 34, y: L.shoji.y - 14 };
    let px = 0, py = 0, lastPx = 0, lastT = performance.now(), raf = 0, mx = 0, my = 0, tmx = 0, tmy = 0;
    const toSvg = (cx: number, cy: number) => {
      const el = svg.current, m = el?.getScreenCTM();
      if (!el || !m) return { x: 0, y: 0 };
      const pt = el.createSVGPoint(); pt.x = cx; pt.y = cy;
      const r = pt.matrixTransform(m.inverse());
      return { x: r.x, y: r.y };
    };
    const onMove = (e: PointerEvent) => {
      const p = toSvg(e.clientX, e.clientY);
      const vx = p.x - lastPx; lastPx = p.x; px = p.x; py = p.y;
      // El puntero empuja la cuerda que roza (impulso proporcional a su velocidad).
      const push = (pend: Pendulum, ax: number, len: number) => {
        const ex = ax + Math.sin(pend.a) * len, ey = Math.cos(pend.a) * len;
        if (Math.abs(px - ex) < 70 && py > ey - 80 && py < ey + 70) pend.w += Math.max(-1.2, Math.min(1.2, vx * 0.012));
      };
      push(lp, L.lantern.x, L.lantern.len); push(bp, L.bag.x, L.bag.len); push(fp, L.furin.x, L.furin.len);
      // El potos: las hojas se apartan al rozarlas (es más pesado abajo, así que tarda en volver).
      if (Math.abs(px - potos.x) < 50 && py > potos.y + 90 && py < potos.y + 220) pp.w += Math.max(-0.8, Math.min(0.8, vx * 0.008));
      tmx = e.clientX / window.innerWidth - 0.5; tmy = e.clientY / window.innerHeight - 0.5;
    };
    const rope = (ax: number, len: number, p: Pendulum) => {
      const ex = ax + Math.sin(p.a) * len, ey = Math.cos(p.a) * len;
      // Curva de la cuerda: se arquea en sentido contrario a la velocidad (inercia).
      const cx = ax + Math.sin(p.a) * len * 0.5 - p.w * len * 0.06, cy = ey * 0.5;
      return { d: `M${ax} 0 Q${cx.toFixed(1)} ${cy.toFixed(1)} ${ex.toFixed(1)} ${ey.toFixed(1)}`, ex, ey };
    };
    const frame = (t: number) => {
      const dt = Math.min(0.033, (t - lastT) / 1000); lastT = t;
      // Corriente de aire muy suave para que nunca esté del todo quieto.
      lp.w += Math.sin(t / 2300) * 0.004; bp.w += Math.sin(t / 3100 + 1) * 0.003;
      // El furin es ligero: la brisa lo mueve más y su badajo va con retraso (otro péndulo acoplado).
      fp.w += Math.sin(t / 1700) * 0.008 + Math.sin(t / 530) * 0.003;
      pp.w += Math.sin(t / 2900 + 2) * 0.002;
      for (let i = 0; i < 4; i++) { pp.step(dt / 4); lp.step(dt / 4); bp.step(dt / 4); fp.step(dt / 4); tp.w += (fp.a - tp.a) * 0.02 - fp.w * 0.01; tp.step(dt / 4); }
      const r1 = rope(L.lantern.x, L.lantern.len, lp), r2 = rope(L.bag.x, L.bag.len, bp);
      lanternRope.current?.setAttribute("d", r1.d);
      lanternG.current?.setAttribute("transform", `translate(${r1.ex.toFixed(1)} ${r1.ey.toFixed(1)}) rotate(${(-lp.a * 57.3).toFixed(2)})`);
      const r3 = rope(L.furin.x, L.furin.len, fp);
      furinRope.current?.setAttribute("d", r3.d);
      furinG.current?.setAttribute("transform", `translate(${r3.ex.toFixed(1)} ${r3.ey.toFixed(1)}) rotate(${(-fp.a * 57.3).toFixed(2)})`);
      furinTongue.current?.setAttribute("transform", `rotate(${(-(tp.a - fp.a) * 57.3 * 2.2).toFixed(2)})`);
      potosG.current?.setAttribute("transform", `rotate(${(-pp.a * 57.3).toFixed(2)})`);
      bagRope.current?.setAttribute("d", r2.d);
      bagG.current?.setAttribute("transform", `translate(${r2.ex.toFixed(1)} ${r2.ey.toFixed(1)}) rotate(${(-bp.a * 57.3).toFixed(2)})`);
      mx += (tmx - mx) * 0.06; my += (tmy - my) * 0.06;
      back.current?.setAttribute("transform", `translate(${(-mx * 10).toFixed(2)} ${(-my * 5).toFixed(2)})`);
      front.current?.setAttribute("transform", `translate(${(-mx * 22).toFixed(2)} ${(-my * 8).toFixed(2)})`);
      raf = requestAnimationFrame(frame);
    };
    const still = () => {
      const r1 = rope(L.lantern.x, L.lantern.len, lp), r2 = rope(L.bag.x, L.bag.len, bp);
      lanternRope.current?.setAttribute("d", r1.d); lanternG.current?.setAttribute("transform", `translate(${r1.ex} ${r1.ey})`);
      bagRope.current?.setAttribute("d", r2.d); bagG.current?.setAttribute("transform", `translate(${r2.ex} ${r2.ey})`);
      const r3 = rope(L.furin.x, L.furin.len, fp); furinRope.current?.setAttribute("d", r3.d); furinG.current?.setAttribute("transform", `translate(${r3.ex} ${r3.ey})`);
    };
    if (reduce) { still(); return; }
    window.addEventListener("pointermove", onMove, { passive: true });
    raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("pointermove", onMove); };
  }, [tall]);

  const [W, H] = L.vb;
  const obj = (m: Module, node: ReactNode) => (
    still ? <g>{node}</g> : <g className="obj" data-on={active === m ? "1" : undefined} role="button" data-mod={m} tabIndex={m === (active ?? "care") ? 0 : -1} aria-label={`${MODULE_NAMES[m]} (${MODULE_ORDER.indexOf(m) + 1})`}
      onClick={() => onOpen(m)} onKeyDown={(e: RKE) => {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onOpen(m); return; }
        // Barra de herramientas: un solo Tab entra en la habitación y las flechas recorren los objetos en orden 1-8.
        const step = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : e.key === "Home" ? -99 : e.key === "End" ? 99 : 0;
        if (!step) return;
        e.preventDefault();
        const i = MODULE_ORDER.indexOf(m), n = MODULE_ORDER.length;
        const next = MODULE_ORDER[Math.abs(step) > 1 ? (step < 0 ? 0 : n - 1) : (i + step + n) % n]!;
        const el = svg.current?.querySelector<SVGGElement>(`[data-mod="${next}"]`);
        svg.current?.querySelectorAll<SVGGElement>(".obj").forEach((g) => g.setAttribute("tabindex", g === el ? "0" : "-1"));
        el?.focus();
      }}>
      {node}
    </g>
  );
  // La pared toma el color elegido en Estilo, aclarado; de noche se apaga un poco.
  const wall = mix(FIELDS[field], night ? "#c9b89c" : "#fbf7ef", night ? 0.35 : 0.45);
  const LANTERN = { papel: [PAPER, "#f7dca0"], bermellon: ["#e07a5f", "#f29a6b"], anil: ["#5b6f8a", "#8fa3c4"] }[deco.lantern];
  const props = new Set(deco.props ?? []);
  const lit = focusing || night || active === "focus";
  const t = new Date();
  const sky = skyAt(t.getHours() + t.getMinutes() / 60);
  const weather = useWeather();

  return (
    <div className="room">
      <svg ref={svg} className="room-svg" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMax slice" role={still ? "img" : "toolbar"} aria-label={still ? "habitación de la mascota" : "objetos de la habitación: usa las flechas para elegir, Intro para abrir"}>
        <defs>
          <filter id="grain" x="0" y="0" width="100%" height="100%">
            <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="4" />
            <feColorMatrix values="0 0 0 0 0.23  0 0 0 0 0.18  0 0 0 0 0.14  0 0 0 0.06 0" />
          </filter>
          <radialGradient id="glow"><stop offset="0" stopColor="#f6c879" stopOpacity="0.55" /><stop offset="1" stopColor="#f6c879" stopOpacity="0" /></radialGradient>
          <clipPath id="shoji-clip"><rect width={L.shoji.w} height={L.shoji.h} /></clipPath>
          <pattern id="planks" width="220" height="34" patternUnits="userSpaceOnUse"><rect width="220" height="34" fill="#d2b48f" /><path d="M0 33.5 H220 M140 0 V34" stroke="#a9865f" strokeWidth="1.5" /><path d="M20 12 q30 -4 60 0 M150 22 q25 3 50 0" stroke="#c29f78" strokeWidth="1" fill="none" /></pattern>
          <pattern id="tatami" width="14" height="14" patternUnits="userSpaceOnUse"><rect width="14" height="14" fill={TATAMI} /><path d="M0 7 H14" stroke={TATAMI_D} strokeWidth="1" opacity="0.45" /></pattern>
        </defs>

        <g ref={back}>
          {/* Pared con zócalo */}
          <rect x="-60" y="-60" width={W + 120} height={L.floor + 60} fill={wall} />
          <rect x="-60" y={L.floor - 46} width={W + 120} height="46" fill={WALL_D} />
          <path d={`M-60 ${L.floor - 46} H${W + 60}`} stroke={WOOD} strokeWidth="4" />
          {/* Cable reparado que cruza la pared (de la terminal al teléfono) */}
          <path d={`M${L.desk.x + 60} ${L.floor - 150} C${L.desk.x + 200} ${L.floor - 230} ${L.phone.x - 300} ${L.floor - 60} ${L.phone.x - 30} ${L.floor - 120}`} stroke={INK} strokeWidth="3" fill="none" opacity="0.55" />
          <rect x={(L.desk.x + L.phone.x) / 2 - 10} y={L.floor - 150} width="22" height="9" rx="2" fill="#d9c27a" transform={`rotate(-12 ${(L.desk.x + L.phone.x) / 2} ${L.floor - 146})`} />

          {/* 05 · Shoji: el mundo de fuera (historia) */}
          {obj("story", (
            <g transform={`translate(${L.shoji.x} ${L.shoji.y})`}>
              <rect x="-10" y="-10" width={L.shoji.w + 20} height={L.shoji.h + 20} rx="3" fill={WOOD_D} />
              <rect className="shoji-paper" width={L.shoji.w} height={L.shoji.h} fill={sky.paper} />
              {night && <rect width={L.shoji.w} height={L.shoji.h} fill="url(#glow)" />}
              <g clipPath="url(#shoji-clip)"><Weather kind={weather} w={L.shoji.w} h={L.shoji.h} /></g>
              <ShojiView view={deco.view} w={L.shoji.w} h={L.shoji.h} night={night} />
              <g stroke={WOOD} strokeWidth="4">
                {[1, 2, 3].map((i) => <path key={`v${i}`} d={`M${(L.shoji.w / 4) * i} 0 V${L.shoji.h}`} />)}
                {[1, 2, 3, 4].map((i) => <path key={`h${i}`} d={`M0 ${(L.shoji.h / 5) * i} H${L.shoji.w}`} />)}
              </g>
              {/* Parche de papel: alguien lo reparó */}
              <rect x={L.shoji.w * 0.27} y={L.shoji.h * 0.42} width={L.shoji.w * 0.2} height={L.shoji.h * 0.16} fill="#fbf7ee" stroke={WOOD_L} strokeWidth="1.5" strokeDasharray="4 3" />
            </g>
          ))}

          {/* Kakejiku con ensō y sello (decorativo) */}
          <g transform={`translate(${L.scroll.x} ${L.scroll.y})`}>
            <path d="M0 -30 L-30 0 M0 -30 L30 0" stroke={INK} strokeWidth="1.5" opacity="0.6" />
            <rect x="-42" y="-2" width="84" height="9" rx="2" fill={WOOD_D} />
            <rect x="-34" y="7" width="68" height="150" fill={PAPER} stroke={WALL_D} strokeWidth="2" />
            <ScrollArt kind={deco.scroll} />
            <rect x="14" y="126" width="10" height="10" fill={SEAL} />
            <rect x="-42" y="157" width="84" height="9" rx="2" fill={WOOD_D} />
          </g>
        </g>

        {/* Suelo de tatami con bordes de tela */}
        <rect x="-60" y={L.floor} width={W + 120} height={H - L.floor + 60} fill={deco.floor === "tatami" ? "url(#tatami)" : "url(#planks)"} />
        <path d={`M-60 ${L.floor} H${W + 60}`} stroke={WOOD_D} strokeWidth="8" />
        <path d={`M-60 ${L.floor + (H - L.floor) * 0.55} H${W + 60} M${W * 0.36} ${L.floor} V${L.floor + (H - L.floor) * 0.55}`} stroke={WOOD_D} strokeWidth="7" opacity="0.5" />
        <rect x="-60" y="-60" width={W + 120} height={H + 120} filter="url(#grain)" pointerEvents="none" />
        <rect className="daylight" x="-60" y="-60" width={W + 120} height={H + 120} fill={sky.tint} opacity={sky.amount} pointerEvents="none" />
        {lit && <ellipse cx={L.lantern.x} cy={L.lantern.len + 40} rx="260" ry="200" fill="url(#glow)" pointerEvents="none" opacity={focusing ? 1 : 0.6} />}

        <g ref={front}>
          {props.has("furin") && <Furin rope={furinRope} g={furinG} tongue={furinTongue} />}
          {props.has("libros") && <Books x={L.books.x} y={L.books.y} />}
          {props.has("potos") && <Pothos x={L.shoji.x + L.shoji.w - 34} y={L.shoji.y - 14} g={potosG} />}
          {props.has("cintas") && <Tapes x={L.phone.x - (tall ? 0 : 96)} y={tall ? L.phone.y - 62 : L.phone.y} />}
          {props.has("radiador") && !tall && <Heater x={1500} y={L.floor} />}
          {/* 03 · Mesa baja con terminal CRT (cyberdeck) */}
          {obj("deck", (
            <g transform={`translate(${L.desk.x} ${L.desk.y})`}>
              <rect x="-110" y="-62" width="220" height="16" rx="3" fill={WOOD} />
              {props.has("bonsai") && <Bonsai x={90} y={-62} />}
              <rect x="-100" y="-46" width="14" height="46" fill={WOOD_D} /><rect x="86" y="-46" width="14" height="46" fill={WOOD_D} />
              <rect x="-74" y="-178" width="148" height="116" rx="12" fill="#d9d1c2" stroke={INK} strokeWidth="3" />
              <rect className="crt" x="-60" y="-166" width="104" height="84" rx="8" fill={CRT} />
              <g fontFamily="Departure Mono, monospace" fontSize="11" fill="#9fd9c3" opacity="0.9">
                <text x="-52" y="-146">&gt; build</text>
                <text x="-52" y="-130">  ref ████░</text>
                <text x="-52" y="-114">  int ██░░░</text>
                <text x="-52" y="-98">_<animate attributeName="opacity" values="1;0;1" dur="1.1s" repeatCount="indefinite" /></text>
              </g>
              <circle cx="58" cy="-120" r="5" fill={SEAL} /><rect x="52" y="-104" width="12" height="4" fill={INK} opacity="0.5" />
              <path d="M-40 -46 Q-90 -10 -150 -6" stroke={INK} strokeWidth="3" fill="none" opacity="0.6" />
              {props.has("tetera") && <Teapot x={-88} y={-62} />}
            </g>
          ))}

          {/* 07 · Espejo de pie (estilo) */}
          {obj("style", (
            <g transform={`translate(${L.mirror.x} ${L.mirror.y})`}>
              <rect x="-6" y="-120" width="12" height="120" fill={WOOD_D} />
              <path d="M-40 0 H40" stroke={WOOD_D} strokeWidth="10" strokeLinecap="round" />
              <ellipse cx="0" cy="-160" rx="46" ry="62" fill={WOOD} />
              <ellipse cx="0" cy="-160" rx="37" ry="53" fill="#e9eef0" />
              <path className="glint" d="M-20 -190 L8 -205 M-24 -172 L18 -194" stroke="#fff" strokeWidth="5" strokeLinecap="round" opacity="0.8" />
            </g>
          ))}

          {/* 08 · Radio-teléfono con antena (red) */}
          {obj("net", (
            <g transform={`translate(${L.phone.x} ${L.phone.y})`}>
              <rect x="-46" y="-62" width="92" height="62" rx="8" fill="#cbbfa9" stroke={INK} strokeWidth="3" />
              <circle cx="-14" cy="-31" r="17" fill="none" stroke={INK} strokeWidth="2.5" />
              <circle cx="-14" cy="-31" r="5" fill={INK} />
              <rect x="12" y="-46" width="22" height="10" rx="2" fill={CRT} /><circle cx="23" cy="-20" r="5" fill={alert.net ? SEAL : METAL} />
              <g className="antenna"><path d="M30 -62 L52 -128" stroke={INK} strokeWidth="3" strokeLinecap="round" /><circle cx="53" cy="-131" r="5" fill={SEAL} /></g>
              <g className="waves" fill="none" stroke={SEAL} strokeWidth="2.5" strokeLinecap="round"><path d="M62 -140 q8 9 0 18" /><path d="M70 -146 q13 15 0 30" /></g>
            </g>
          ))}

          {/* 06 · Tansu escalonado (tienda) */}
          {obj("shop", (
            <g transform={`translate(${L.tansu.x} ${L.tansu.y})`}>
              <path d="M-90 0 V-120 H0 V-200 H90 V0 Z" fill={WOOD} stroke={WOOD_D} strokeWidth="4" strokeLinejoin="round" />
              {[[-82, -112, 74, 52], [-82, -56, 74, 48], [8, -192, 74, 58], [8, -128, 74, 58], [8, -64, 74, 56]].map(([x, y, w, h], i) => (
                <g key={i} className={i === 2 ? "drawer" : undefined}><rect x={x} y={y} width={w} height={h} rx="2" fill={WOOD_L} stroke={WOOD_D} strokeWidth="2" /><rect x={x! + w! / 2 - 9} y={y! + h! / 2 - 3} width="18" height="6" rx="2" fill={INK} opacity="0.75" /></g>
              ))}
              {/* Pegatina vieja en el lateral */}
              <rect x="30" y="-196" width="26" height="12" fill={SEAL} opacity="0.75" transform="rotate(6 43 -190)" />
              {props.has("maneki") && <Maneki x={tall ? 62 : -46} y={tall ? -200 : -120} />}
            </g>
          ))}

          {/* 04 · Saco de entrenamiento colgado (combate) */}
          <path ref={bagRope} stroke={INK} strokeWidth="3" fill="none" />
          {obj("battle", (
            <g ref={bagG}>
              <rect x="-6" y="-4" width="12" height="12" rx="2" fill={METAL} />
              <path d="M-34 8 Q-40 70 -32 130 Q0 146 32 130 Q40 70 34 8 Z" fill="#cdbb98" stroke={INK} strokeWidth="3" strokeLinejoin="round" />
              <path d="M-36 40 Q0 50 36 40 M-36 100 Q0 110 36 100" stroke={WOOD_D} strokeWidth="4" fill="none" />
              <rect x="-14" y="58" width="30" height="14" fill="#e7dcc6" stroke={INK} strokeWidth="1.5" transform="rotate(-8 0 65)" />
              {alert.battle && <circle cx="30" cy="16" r="8" fill={SEAL} />}
            </g>
          ))}

          {/* 02 · Farolillo de papel colgado (enfoque); se enciende al concentrarse */}
          <path ref={lanternRope} stroke={INK} strokeWidth="2.5" fill="none" />
          {obj("focus", (
            <g ref={lanternG}>
              <rect x="-16" y="-2" width="32" height="10" rx="3" fill={INK} />
              <ellipse cx="0" cy="46" rx="38" ry="40" fill={lit ? LANTERN[1] : LANTERN[0]} stroke={WOOD_D} strokeWidth="2.5" />
              <g stroke={WOOD_D} strokeWidth="1.6" fill="none" opacity="0.8">{[-24, -10, 4, 18, 30].map((dy) => <path key={dy} d={`M${-36 + Math.abs(dy) * 0.3} ${46 + dy} Q0 ${51 + dy} ${36 - Math.abs(dy) * 0.3} ${46 + dy}`} />)}</g>
              <rect x="-14" y="84" width="28" height="8" rx="3" fill={INK} />
              <path d="M0 92 V112" stroke={SEAL} strokeWidth="3" />
            </g>
          ))}

          {/* 01 · Cojín y cuenco (cuidado), delante de la mascota */}
          {obj("care", (
            <g transform={`translate(${L.bowl.x} ${L.bowl.y})`}>
              <path d="M-46 -6 Q-44 24 0 26 Q44 24 46 -6 Z" fill={SEAL} stroke={INK} strokeWidth="3" strokeLinejoin="round" />
              <ellipse cx="0" cy="-6" rx="46" ry="10" fill="#f3ead8" stroke={INK} strokeWidth="3" />
              <g className="steam" stroke={WOOD_D} strokeWidth="3" fill="none" strokeLinecap="round"><path d="M-14 -22 q8 -10 0 -20 q-8 -10 0 -20" /><path d="M10 -24 q8 -10 0 -20 q-8 -10 0 -20" /></g>
              <path d="M-18 -10 Q-4 -18 10 -10 M-2 -9 Q8 -16 20 -9" stroke={WOOD} strokeWidth="5" strokeLinecap="round" fill="none" />
              <path d="M28 -30 L58 -60 M36 -28 L66 -56" stroke={WOOD_D} strokeWidth="3" strokeLinecap="round" />
            </g>
          ))}
          {/* Llamadas de manual técnico: número + nombre, con guía */}
          {!still && <g className="callouts" aria-hidden>
            {MODULE_ORDER.map((m, i) => {
              const c = L.labels[m]; const left = c.side === "l";
              return (
                <g key={m} className="callout" data-on={active === m ? "1" : undefined}>
                  <circle cx={c.a.x} cy={c.a.y} r="4" fill={INK} />
                  <path d={`M${c.a.x} ${c.a.y} L${c.t.x} ${c.t.y} H${c.t.x + (left ? -14 : 14)}`} stroke={INK} strokeWidth="1.5" fill="none" />
                  <text x={c.t.x + (left ? -20 : 20)} y={c.t.y + 6} textAnchor={left ? "end" : "start"} className="callout-t">
                    <tspan className="callout-n">{String(i + 1).padStart(2, "0")}</tspan> {MODULE_NAMES[m]}
                  </text>
                </g>
              );
            })}
          </g>}
        </g>

      </svg>
      {children}
    </div>
  );
}

/** Mezcla dos colores hex (t = peso del segundo). */
function mix(a: string, b: string, t: number) {
  const p = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const [x, y] = [p(a), p(b)];
  return "#" + x.map((v, i) => Math.round(v + (y[i]! - v) * t).toString(16).padStart(2, "0")).join("");
}

/** Lo que se ve a contraluz por el shoji. */
function ShojiView({ view, w, h, night }: { view: RoomLook["view"]; w: number; h: number; night: boolean }) {
  const o = night ? 0.22 : 0.1;
  if (view === "bambu") return (
    <g stroke={INK} opacity={o + 0.04} strokeLinecap="round" fill="none">
      {[0.18, 0.42, 0.7, 0.86].map((x, i) => <g key={i}><path d={`M${w * x} ${h} V0`} strokeWidth={9 - i} />{[0.25, 0.5, 0.75].map((y) => <path key={y} d={`M${w * x - 6} ${h * y + i * 9} h12`} strokeWidth="2" />)}</g>)}
      <path d={`M${w * 0.42} ${h * 0.3} q30 -10 52 -2 M${w * 0.7} ${h * 0.55} q-28 -14 -50 -6`} strokeWidth="5" />
    </g>
  );
  if (view === "luna") return (
    <g>
      <circle cx={w * 0.66} cy={h * 0.34} r={Math.min(w, h) * 0.2} fill={night ? "#fff4d6" : "#f1e6cc"} opacity={night ? 0.95 : 0.8} />
      <path d={`M0 ${h} V${h * 0.78} Q${w * 0.3} ${h * 0.6} ${w * 0.55} ${h * 0.76} T${w} ${h * 0.7} V${h} Z`} fill={INK} opacity={o} />
    </g>
  );
  return (
    <g fill={INK} opacity={o}>
      <path d={`M0 ${h} V${h * 0.62} H${w * 0.16} V${h * 0.48} H${w * 0.3} V${h * 0.7} H${w * 0.44} V${h * 0.36} H${w * 0.52} V${h * 0.2} H${w * 0.54} V${h * 0.36} H${w * 0.62} V${h * 0.56} H${w * 0.8} V${h * 0.44} H${w} V${h} Z`} />
    </g>
  );
}

/** Dibujo del kakejiku: ensō, monte o ola, a pincel. */
function ScrollArt({ kind }: { kind: RoomLook["scroll"] }) {
  if (kind === "monte") return <path d="M-22 92 L-4 50 L6 66 L14 56 L26 92" stroke={INK} strokeWidth="4" fill="none" strokeLinejoin="round" strokeLinecap="round" opacity="0.85" />;
  if (kind === "ola") return <path d="M-24 86 Q-14 60 4 64 Q18 68 10 80 Q4 86 -2 78 M-24 96 Q0 90 24 96" stroke={INK} strokeWidth="4" fill="none" strokeLinecap="round" opacity="0.85" />;
  if (kind === "luna") return <g opacity="0.85"><circle cx="8" cy="48" r="14" fill="none" stroke={INK} strokeWidth="4" /><path d="M-22 104 q6 -20 4 -34 M-14 104 q2 -14 10 -24 M-6 104 q-2 -12 -8 -18 M18 104 q-4 -16 4 -26" stroke={INK} strokeWidth="3" fill="none" strokeLinecap="round" /></g>;
  return <path d="M10 47 A22 22 0 1 0 22 60" stroke={INK} strokeWidth="5.5" fill="none" strokeLinecap="round" opacity="0.85" />;
}

/** Luz del día: color del papel del shoji y tinte de la habitación según la hora (continuo). */
function skyAt(h: number) {
  const k = (a: number, b: number, x: number) => Math.min(1, Math.max(0, (x - a) / (b - a)));
  const dusk = k(17.5, 20, h) * (1 - k(21, 23, h));         // atardecer: naranja suave
  const dawn = k(5.5, 7, h) * (1 - k(7.5, 9, h));            // amanecer: rosado
  const night = Math.max(k(20, 22, h), 1 - k(5.5, 7.5, h));  // noche: azul tinta
  if (night > 0.5) return { paper: "#f2d8a6", tint: "#5d6a8a", amount: 0.16 * night };
  if (dusk > 0) return { paper: "#f6dcb0", tint: "#e9a46f", amount: 0.16 * dusk };
  if (dawn > 0) return { paper: "#f8e4d6", tint: "#e8b6b0", amount: 0.1 * dawn };
  return { paper: PAPER, tint: "#ffffff", amount: 0 };
}

export type WeatherKind = "despejado" | "lluvia" | "nieve" | "niebla";
/** El tiempo de hoy: determinista por fecha (igual en todos tus dispositivos), nieve solo en invierno. */
export function weatherOf(d: Date): WeatherKind {
  const seed = d.getFullYear() * 400 + d.getMonth() * 32 + d.getDate();
  const r = ((Math.sin(seed * 12.9898) * 43758.5453) % 1 + 1) % 1;
  const winter = d.getMonth() === 11 || d.getMonth() <= 1;
  if (r < 0.22) return winter ? "nieve" : "lluvia";
  if (r < 0.34) return "niebla";
  if (r < 0.46) return "lluvia";
  return "despejado";
}

/** Lluvia, nieve o niebla vistas a través del papel del shoji. */
function Weather({ kind, w, h }: { kind: WeatherKind; w: number; h: number }) {
  if (kind === "despejado") return null;
  if (kind === "niebla") return <rect width={w} height={h} fill="#ffffff" opacity="0.35" className="fog" />;
  const n = kind === "lluvia" ? 26 : 22;
  const drops = Array.from({ length: n }, (_, i) => ({ x: ((i * 53) % 97) / 97 * w, y: ((i * 37) % 89) / 89 * h, d: 0.6 + ((i * 7) % 10) / 14 }));
  return (
    <g className={kind === "lluvia" ? "rain" : "snow"} opacity={kind === "lluvia" ? 0.35 : 0.8}>
      {drops.map((p, i) => kind === "lluvia"
        ? <path key={i} d={`M${p.x} ${p.y} l-5 16`} stroke={INK} strokeWidth="1.6" strokeLinecap="round" style={{ animationDelay: `${-p.d}s` }} />
        : <circle key={i} cx={p.x} cy={p.y} r={2 + (i % 3)} fill="#ffffff" style={{ animationDelay: `${-p.d * 3}s`, animationDuration: `${4 + (i % 4)}s` }} />)}
    </g>
  );
}

/* ---------- Muebles y objetos extra (se activan en Estilo › Habitación) ---------- */
function Furin({ rope, g, tongue }: { rope: React.RefObject<SVGPathElement | null>; g: React.RefObject<SVGGElement | null>; tongue: React.RefObject<SVGGElement | null> }) {
  return (
    <g aria-hidden>
      <path ref={rope} stroke={INK} strokeWidth="1.6" fill="none" />
      <g ref={g}>
        <path d="M-15 0 Q-17 -26 0 -28 Q17 -26 15 0 Z" fill="#eef3f1" stroke={INK} strokeWidth="2.5" strokeLinejoin="round" opacity="0.95" />
        <path d="M-9 -12 q4 -6 9 -2" stroke={SEAL} strokeWidth="2.5" fill="none" strokeLinecap="round" />
        <g ref={tongue}>
          <path d="M0 -6 V30" stroke={INK} strokeWidth="1.4" />
          <rect x="-7" y="30" width="14" height="34" rx="1" fill={PAPER} stroke={INK} strokeWidth="1.8" />
          <path d="M-3 38 h6 M-3 44 h6 M-3 50 h4" stroke={SEAL} strokeWidth="1.4" />
        </g>
      </g>
    </g>
  );
}

function Bonsai({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`} aria-hidden>
      <path d="M-20 0 L-16 -14 H16 L20 0 Z" fill={SEAL} stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M0 -14 C-2 -26 8 -30 4 -42 M3 -32 C10 -36 14 -40 18 -40" stroke="#6a4a35" strokeWidth="4" fill="none" strokeLinecap="round" />
      <ellipse cx="-2" cy="-48" rx="16" ry="9" fill="#7d8f5e" stroke={INK} strokeWidth="2.5" />
      <ellipse cx="18" cy="-42" rx="10" ry="6" fill="#8ea06b" stroke={INK} strokeWidth="2.5" />
    </g>
  );
}

function Books({ x, y }: { x: number; y: number }) {
  const b: [number, number, string][] = [[-34, 12, "#5b6f8a"], [-30, 10, WOOD_L], [-38, 14, SEAL], [-28, 10, "#7d8f5e"]];
  let top = 0;
  return (
    <g transform={`translate(${x} ${y})`} aria-hidden>
      {b.map(([w, h, c], i) => { top -= h; return <rect key={i} x={w + (i % 2) * 4} y={top} width={-w * 2} height={h} rx="1.5" fill={c} stroke={INK} strokeWidth="2" />; })}
      <path d={`M-6 ${top} q2 -16 14 -20`} stroke={INK} strokeWidth="2" fill="none" />
      <rect x="6" y={top - 26} width="14" height="10" rx="2" fill={PAPER} stroke={INK} strokeWidth="1.8" transform={`rotate(14 13 ${top - 21})`} />
    </g>
  );
}

function Maneki({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`} aria-hidden>
      <path d="M-14 0 Q-16 -24 0 -26 Q16 -24 14 0 Z" fill={PAPER} stroke={INK} strokeWidth="2.5" />
      <circle cx="0" cy="-34" r="12" fill={PAPER} stroke={INK} strokeWidth="2.5" />
      <path d="M-10 -42 l2 -9 6 6 M10 -42 l-2 -9 -6 6" fill={PAPER} stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
      <path d="M-5 -35 h3 M2 -35 h3" stroke={INK} strokeWidth="2" strokeLinecap="round" />
      <g className="maneki-paw"><path d="M10 -18 q8 -6 6 -18" stroke={INK} strokeWidth="2.5" fill="none" strokeLinecap="round" /><circle cx="16" cy="-38" r="4" fill={PAPER} stroke={INK} strokeWidth="2" /></g>
      <path d="M-10 -20 h20" stroke={SEAL} strokeWidth="3" />
      <circle cx="0" cy="-17" r="2.6" fill="#d9c27a" stroke={INK} strokeWidth="1.2" />
    </g>
  );
}

/** Radiador viejo reparado con cinta, con un calcetín secándose. High tech, low life. */
function Heater({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`} aria-hidden>
      {[0, 1, 2, 3, 4].map((i) => <rect key={i} x={-50 + i * 20} y="-78" width="16" height="70" rx="7" fill="#d6cdbd" stroke={INK} strokeWidth="2.2" />)}
      <path d="M-54 -18 H54 M-54 -66 H54" stroke={INK} strokeWidth="2" opacity="0.6" />
      <rect x="-30" y="-50" width="22" height="9" fill="#d9c27a" transform="rotate(-8 -19 -46)" />
      <path d="M26 -80 v20 q0 8 8 8 h6 v-8 h-4 v-20 Z" fill="#5b6f8a" stroke={INK} strokeWidth="2" strokeLinejoin="round" />
      <path className="heat" d="M-30 -90 q4 -8 0 -16 M0 -92 q4 -8 0 -16" stroke={WOOD_D} strokeWidth="2" fill="none" strokeLinecap="round" opacity="0.5" />
    </g>
  );
}

/** Tetera de hierro y una taza humeando sobre la mesa baja. */
function Teapot({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`} aria-hidden>
      <path d="M-12 0 Q-16 -18 0 -20 Q16 -18 12 0 Z" fill="#4a4440" stroke={INK} strokeWidth="2.2" />
      <path d="M12 -10 q8 -2 10 -10" stroke={INK} strokeWidth="3" fill="none" strokeLinecap="round" />
      <path d="M-8 -20 Q0 -32 8 -20" stroke={INK} strokeWidth="2" fill="none" />
      <circle cx="0" cy="-21" r="2.4" fill={INK} />
      <path d="M-4 -10 h8" stroke="#6b625a" strokeWidth="1.4" opacity="0.7" />
      <path d="M-28 0 L-26 -9 H-17 L-15 0 Z" fill={PAPER} stroke={INK} strokeWidth="1.8" strokeLinejoin="round" />
      <path className="tea-steam" d="M-22 -14 q3 -5 0 -10 q-3 -5 0 -10" stroke={WOOD_D} strokeWidth="1.8" fill="none" strokeLinecap="round" opacity="0.5" />
    </g>
  );
}

/** Potos colgando de una cuerda delante del shoji: se mece un poco. */
function Pothos({ x, y, g }: { x: number; y: number; g: React.RefObject<SVGGElement | null> }) {
  const leaf = (lx: number, ly: number, a: number) => <path key={`${lx}-${ly}`} d="M0 0 Q6 -6 0 -14 Q-6 -6 0 0 Z" transform={`translate(${lx} ${ly}) rotate(${a})`} fill="#7d8f5e" stroke={INK} strokeWidth="1.6" />;
  return (
    <g transform={`translate(${x} ${y})`} aria-hidden>
      <g ref={g}>
        <path d="M0 0 V60 M0 60 L-16 92 M0 60 L16 92 M0 60 V92" stroke={INK} strokeWidth="1.4" fill="none" opacity="0.7" />
        <path d="M-20 92 H20 L16 118 Q0 124 -16 118 Z" fill="#c9a27a" stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
        <path d="M-14 116 Q-26 150 -18 184 M8 118 Q20 160 10 210 M-2 120 Q-6 140 2 160" stroke="#5f7048" strokeWidth="2" fill="none" strokeLinecap="round" />
        {[[-18, 100, -40], [16, 100, 40], [-22, 130, -70], [-20, 160, 60], [-18, 184, -30], [18, 140, 70], [14, 176, -60], [10, 208, 20], [2, 158, 90]].map(([a, b, c]) => leaf(a!, b!, c!))}
      </g>
    </g>
  );
}

/** Cintas de casete apiladas junto a la radio, una con la etiqueta escrita a mano. */
function Tapes({ x, y }: { x: number; y: number }) {
  const c = ["#5b6f8a", "#d9c27a", SEAL];
  return (
    <g transform={`translate(${x} ${y})`} aria-hidden>
      {c.map((col, i) => (
        <g key={i} transform={`translate(${(i % 2) * 4 - 2} ${-10 - i * 11}) rotate(${i === 1 ? -4 : 2})`}>
          <rect x="-24" y="0" width="48" height="10" rx="1.5" fill={col} stroke={INK} strokeWidth="1.8" />
          <rect x="-14" y="2.5" width="28" height="5" fill={PAPER} opacity="0.9" />
        </g>
      ))}
      <path d="M-8 -28 h12" stroke={INK} strokeWidth="1" opacity="0.6" />
    </g>
  );
}

// three.js solo se descarga si se va a usar.
const Room3D = lazy(() => import("./Room3D").then((m) => ({ default: m.Room3D })));
function webglOk(): boolean {
  try { const c = document.createElement("canvas"); return !!(c.getContext("webgl2") || c.getContext("webgl")); } catch { return false; }
}

/** Habitación en 3D si hay WebGL; si no (o si falla), la de SVG de siempre. */
export function RoomStage(props: Parameters<typeof Room>[0]) {
  const [three, setThree] = useState(() => typeof window !== "undefined" && webglOk() && !/jsdom/i.test(navigator.userAgent));
  if (!three) return <Room {...props} />;
  return (
    <Suspense fallback={<div className="room room3d">{props.children}</div>}>
      <Room3D {...props} deco={props.deco ?? DEFAULT_ROOM} field={props.field ?? "kinari"} onFail={() => setThree(false)} />
    </Suspense>
  );
}
