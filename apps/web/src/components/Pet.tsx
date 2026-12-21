import { Children, cloneElement, isValidElement, createContext, useContext, useEffect, useId, useRef, useState, type CSSProperties, type ReactNode, type ReactElement } from "react";
import type { Mood, SlotId, SpeciesId } from "@nko/core";
import { Spring, prefersReducedMotion, nextFrame } from "../hooks/spring";
import { DYES, IRIS, type Dye, type Mark, type Look } from "../look";
import { luminance, mix, shade, dyeColor } from "./color";

export interface PetProps {
  species: SpeciesId;
  fur: string;
  belly: string;
  accent: string;
  coatId: string;
  mood: Mood;
  look: Look;
  /** Ranuras con cyberware equipado (para dibujarlo). */
  cyber: Partial<Record<SlotId, boolean>>;
  /** Cambia para provocar una reacción (clic, comer…). */
  poke?: number;
  /** "eat" hincha mofletes, "pet" cierra los ojos de gusto, "hit" encoge. */
  reaction?: "eat" | "pet" | "hit" | "jump" | "notice" | null;
  size?: number;
  className?: string;
  style?: CSSProperties;
  /** Desactiva seguir el cursor (miniaturas). */
  still?: boolean;
  /** Retrato: se pinta una vez y no se anima. Para listas con muchas mascotas. */
  frozen?: boolean;
  title?: string;
  /** Color del entorno: tiñe sombras y luz de borde para que la mascota viva en la escena. */
  ambient?: string;
  /** De dónde viene la luz de la escena: -1 izquierda, 1 derecha (la sombra cel cae al lado contrario). */
  light?: -1 | 1;
  /** Cuánto se tiñe el pelaje con el color del entorno (0-0.3): la mascota recibe la luz de la escena. */
  grade?: number;
  /** En modo foco lleva una hachimaki (cinta de estudiar). */
  focusing?: boolean;
}

const Light = createContext<-1 | 1>(-1);

/** Mascota calcada de las hojas de referencia (docs/art/ref) por capas de color. Generada por scripts/trace-pets. */
interface Sprite { w: number; h: number; top: number; bot: number; neck: number; line: string; eyes: { x: number; y: number; rx: number; ry: number; lid: string }[]; layers: { f: string; d: string }[] }
const SPRITES = import.meta.glob<Sprite>("../pets/*.json", { import: "default" });
const spriteCache = new Map<string, Sprite>();
function useSprite(species: string, coat: string): Sprite | undefined {
  const key = `../pets/${species}-${coat}.json`;
  const [, force] = useState(0);
  useEffect(() => {
    if (spriteCache.has(key) || !SPRITES[key]) return;
    let live = true;
    SPRITES[key]!().then((d) => { spriteCache.set(key, d); if (live) force((n) => n + 1); });
    return () => { live = false; };
  }, [key]);
  return spriteCache.get(key);
}

/** Monta sus hijos unos fotogramas después: una rejilla de mascotas entra de una en una y no bloquea la puerta ni la cámara. */
export function Stagger({ i, children }: { i: number; children: ReactNode }) {
  const [on, setOn] = useState(false);
  useEffect(() => { let n = 14 + i * 3, id = 0; const f = () => { if (n-- > 0) id = requestAnimationFrame(f); else setOn(true); }; id = requestAnimationFrame(f); return () => cancelAnimationFrame(id); }, []);
  return on ? <>{children}</> : null;
}

const GILLS: Record<string, string> = { leucistico: "#ee8fa1", salvaje: "#9c7a55", dorado: "#f3a37e", melanico: "#6a5b78", cobre: "#d77f6a" };
const INK = "#1d1b1e";

/** Mascota vectorial paramétrica con física de muelles (mirada, respiración, squash & stretch, parpadeo). */
export function Pet(p: PetProps) {
  const root = useRef<SVGGElement>(null);
  const head = useRef<SVGGElement>(null);
  const eyes = useRef<SVGGElement>(null);
  const lids = useRef<SVGGElement>(null);
  const shadow = useRef<SVGEllipseElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const uid = useId().replace(/:/g, "");
  const tail = useRef<SVGGElement>(null);
  const cheeks = useRef<SVGGElement>(null);
  const spr = useSprite(p.species, p.coatId);
  const pivot = useRef(104);
  // En las mascotas calcadas la cabeza es un recorte: se inclina menos para que no se note la unión.
  const tiltK = useRef(1);
  const state = useRef({ reaction: p.reaction, mood: p.mood, temper: p.look?.temper ?? "tranquila" });
  state.current.reaction = p.reaction;
  state.current.mood = p.mood;
  state.current.temper = p.look?.temper ?? "tranquila";

  const springs = useRef({
    gx: new Spring(0, 120, 16), gy: new Spring(0, 120, 16),
    sq: new Spring(1, 260, 14), hop: new Spring(0, 200, 16), tilt: new Spring(0, 90, 12),
    cheek: new Spring(1, 220, 12), tail: new Spring(0, 40, 4),
    // La cabeza sigue a los ojos con retraso (los ojos se adelantan, como en la animación tradicional).
    hx: new Spring(0, 45, 11), hy: new Spring(0, 45, 11),
  });

  // Reacción al "poke".
  useEffect(() => {
    if (!p.poke) return;
    const s = springs.current;
    const r = state.current.reaction;
    if (r === "notice") { s.sq.kick(-1.2); s.cheek.kick(3); s.tilt.kick(28); }
    else if (r === "hit") { s.sq.kick(-3); s.tilt.kick(-80); }
    else if (r === "eat") { s.cheek.kick(9); s.sq.kick(-1.5); }
    else { s.sq.kick(-4.5); s.hop.kick(-260); s.tilt.kick(40 * (Math.random() > 0.5 ? 1 : -1)); }
  }, [p.poke]);

  useEffect(() => {
    if (p.frozen) return;
    const reduce = prefersReducedMotion();
    const s = springs.current;
    // Fuera de cuadro (la cámara está en otro objeto) no se repinta.
    let seen = true; const io = typeof IntersectionObserver === "undefined" ? null : new IntersectionObserver(([e]) => { seen = e!.isIntersecting; }); if (svg.current) io?.observe(svg.current);
    let stop: () => void = () => {};
    let last = performance.now();
    let nextBlink = last + 1500 + Math.random() * 3000;
    let blinkUntil = 0;
    let lastPointer = last;
    let wander = { x: 0, y: 0, until: 0 };
    let nextHop = last + 4000;
    let nextIdle = last + 9000 + Math.random() * 8000;
    let blinkStart = -1, blinkK = 1;
    const tailSeed = Math.random() * 1000;
    let px = 0, py = 0;

    const onMove = (e: PointerEvent) => {
      if (p.still || !svg.current) return;
      const r = svg.current.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height * 0.38;
      const dx = e.clientX - cx, dy = e.clientY - cy;
      const d = Math.hypot(dx, dy) || 1;
      const k = Math.min(1, d / (state.current.temper === "curiosa" ? 170 : 260));
      px = (dx / d) * k;
      py = (dy / d) * k;
      lastPointer = performance.now();
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    // En el escritorio, Electron manda la posición del cursor aunque la ventana no reciba el ratón.
    const onCursor = (e: Event) => { const c = (e as CustomEvent<{ x: number; y: number }>).detail; onMove({ clientX: c.x, clientY: c.y } as PointerEvent); };
    window.addEventListener("nko:cursor", onCursor);
    // Mirada dirigida: al abrir un objeto de la habitación, la mascota lo mira un momento.
    let glance = { x: 0, y: 0, until: 0 };
    const onLook = (e: Event) => {
      const d = (e as CustomEvent<{ x: number; y: number }>).detail;
      if (p.still || !svg.current || !d) return;
      const r = svg.current.getBoundingClientRect();
      const dx = d.x - (r.left + r.width / 2), dy = d.y - (r.top + r.height * 0.38), n = Math.hypot(dx, dy) || 1;
      glance = { x: dx / n, y: (dy / n) * 0.7, until: performance.now() + 1400 };
      s.tilt.kick(Math.sign(dx) * 40);
    };
    window.addEventListener("nko:look", onLook);

    const frame = (t: number) => {
      const dt = Math.min(0.033, (t - last) / 1000);
      last = t;
      if (!seen) { stop = nextFrame(frame); return; }
      const mood = state.current.mood;
      const sleeping = mood === "sleeping";

      // Mirada: cursor, o vagabundeo si llevas rato sin moverlo.
      let tx = px, ty = py;
      if (p.still || t - lastPointer > 3500) {
        if (t > wander.until) wander = { x: (Math.random() * 2 - 1) * 0.8, y: (Math.random() * 2 - 1) * 0.4, until: t + 1200 + Math.random() * 2600 };
        tx = wander.x; ty = wander.y;
      }
      if (t < glance.until) { tx = glance.x; ty = glance.y; }
      if (sleeping) { tx = 0; ty = 0.3; }
      s.gx.target = tx; s.gy.target = ty;
      s.tilt.target = sleeping ? 6 : tx * 7;

      // Saltitos de alegría.
      const temper = state.current.temper;
      if (!reduce && (mood === "happy" || (temper === "inquieta" && mood !== "sleeping" && mood !== "sad")) && t > nextHop) { s.hop.kick(temper === "inquieta" ? -170 : -140); s.sq.kick(-2); nextHop = t + (temper === "inquieta" ? 2600 : 5000) + Math.random() * 6000; }

      s.hx.target = s.gx.value; s.hy.target = s.gy.value;

      // Gestos sueltos cuando está tranquila: mirar alrededor, estirarse o sacudirse.
      if (!reduce && !sleeping && t > nextIdle && t - lastPointer > 2000) {
        const g = Math.random();
        // Carácter: la dormilona bosteza (cierra los ojos despacio y se hunde un poco); la curiosa mira más alrededor.
        if (temper === "dormilona" && g < 0.5) { blinkStart = t; blinkK = 7; s.sq.kick(1.2); nextIdle = t + 16000 + Math.random() * 16000; }
        else if (temper === "curiosa" && g < 0.6) { wander = { x: (Math.random() < 0.5 ? -1 : 1), y: -0.4, until: t + 1100 }; s.tilt.kick(Math.sign(wander.x) * 80); nextIdle = t + 6000 + Math.random() * 6000; }
        else {
        if (g < 0.4) { wander = { x: -0.9, y: 0.1, until: t + 700 }; setTimeout(() => { wander = { x: 0.9, y: 0.1, until: performance.now() + 800 }; }, 700); }
        else if (g < 0.7) { s.sq.kick(1.6); s.hop.kick(-40); }
        else { s.tilt.kick(70); setTimeout(() => s.tilt.kick(-110), 120); setTimeout(() => s.tilt.kick(60), 240); }
        nextIdle = t + (temper === "inquieta" ? 6000 : 12000) + Math.random() * (temper === "inquieta" ? 6000 : 14000);
        }
      }

      for (const sp of Object.values(s)) sp.step(dt);

      // Respiración asimétrica: inspira más rápido de lo que espira.
      const bp = (t / (sleeping ? 5600 : 3300)) % 1;
      const bw = bp < 0.4 ? Math.sin((bp / 0.4) * Math.PI / 2) : Math.cos(((bp - 0.4) / 0.6) * Math.PI / 2);
      const breath = reduce ? 0 : (bw - 0.5) * 2 * (sleeping ? 0.025 : 0.014);
      const sq = s.sq.value;
      const sy = sq + breath;
      const sx = 1 + (1 - sq) * 0.6 - breath * 0.5;
      const hop = Math.min(0, s.hop.value * 0.1);
      root.current?.setAttribute("transform", `translate(100 ${190 + hop}) scale(${sx.toFixed(4)} ${sy.toFixed(4)}) translate(-100 -190)`);
      head.current?.setAttribute("transform", `rotate(${(s.tilt.value * tiltK.current).toFixed(2)} 100 ${pivot.current.toFixed(1)}) translate(${(s.hx.value * 3 * tiltK.current).toFixed(2)} ${(s.hy.value * 2 * tiltK.current).toFixed(2)})`);
      // Parpadeo con cierre rápido y apertura más lenta (no un corte seco).
      let lid = 1;
      if (blinkStart >= 0) {
        const e = t - blinkStart;
        const k = blinkK;
        lid = e < 55 * k ? 1 - e / (55 * k) : e < 75 * k ? 0 : e < 175 * k ? (e - 75 * k) / (100 * k) : 1;
        if (e >= 175 * k) { blinkStart = -1; blinkK = 1; }
      }
      const ly = Math.max(0.08, lid);
      lids.current?.style.setProperty("--lid", (1 - lid).toFixed(3));
      eyes.current?.setAttribute("transform", `translate(${(s.gx.value * 5).toFixed(2)} ${(s.gy.value * 4).toFixed(2)}) translate(0 62) scale(1 ${ly.toFixed(3)}) translate(0 -62)`);
      const sh = 1 + hop / 60;
      shadow.current?.setAttribute("transform", `translate(100 196) scale(${(sx * sh).toFixed(3)} ${sh.toFixed(3)}) translate(-100 -196)`);
      cheeks.current?.setAttribute("transform", `translate(100 80) scale(${s.cheek.value.toFixed(3)}) translate(-100 -80)`);
      if (tail.current && !reduce) {
        // Dos ondas que no se repiten igual + amplitud según el ánimo: la cola no parece un metrónomo.
        const amp = sleeping ? 1.5 : mood === "happy" ? 9 : mood === "sad" ? 2.5 : 5;
        const tt = t + tailSeed;
        const wave = Math.sin(tt / 640) * 0.7 + Math.sin(tt / 1730 + 1.3) * 0.3;
        tail.current.setAttribute("transform", `rotate(${(wave * amp + s.tail.value).toFixed(2)} 140 170)`);
      }

      // Campanilla del collar: péndulo que responde a saltos e inclinaciones de cabeza.
      if (!reduce) { const bell = svg.current?.querySelector(".suzu-bell"); if (bell) bell.setAttribute("transform", `rotate(${(-s.tilt.value * 1.4 + s.hop.value * 0.12).toFixed(2)} 100 128)`); }
      // Parpadeo (a veces doble).
      if (!sleeping && t > nextBlink) { blinkStart = t; blinkUntil = t + 75; nextBlink = t + (Math.random() < 0.2 ? 260 : 2200 + Math.random() * 4200); }
      const closed = sleeping || state.current.reaction === "pet";
      lids.current?.setAttribute("data-closed", closed ? "1" : "0");

      stop = nextFrame(frame);
    };
    stop = nextFrame(frame);
    return () => { stop(); io?.disconnect(); window.removeEventListener("pointermove", onMove); window.removeEventListener("nko:look", onLook); window.removeEventListener("nko:cursor", onCursor); };
  }, [p.still, p.frozen, !spr]);

  const { species, look, mood, cyber } = p;
  const fur = p.grade ? mix(p.fur, p.ambient ?? p.fur, p.grade) : p.fur;
  const belly = p.grade ? mix(p.belly, p.ambient ?? p.belly, p.grade * 0.8) : p.belly;
  const coat = p.coatId;
  const sleeping = mood === "sleeping";
  const dirty = mood === "dirty";
  const darkFur = luminance(fur) < 0.3;
  const amb = p.ambient ?? "#a9d4c1";
  // Estilo de las referencias: colores planos, una sombra dura (cel) abajo a la derecha y contorno oscuro uniforme del propio pelaje.
  const line = mix(shade(fur, darkFur ? -0.55 : -0.66), "#1a1416", 0.35);
  const furSh = mix(shade(fur, darkFur ? 0.1 : -0.16), amb, 0.06);
  const bellySh = mix(shade(belly, -0.13), amb, 0.05);
  const eyeColor = "#17131a";
  const led = look.led;
  const metal = "#9aa3a8";
  const metalSh = "#6f787e";
  const panda = coat === "panda" && species === "bear";
  const limb = panda ? belly : fur, limbSh = panda ? shade(belly, 0.12) : furSh;
  const patch = panda ? belly : null;
  const crescent = species === "bear" && (coat === "negro" || coat === "malayo");

  const tint = (c: string) => (p.grade ? mix(c, amb, p.grade) : c);
  const showCw = look.showCyberware;
  if (spr) {
    const k = Math.min(184 / (spr.bot - spr.top), 214 / spr.w);
    const tx = 100 - (spr.w * k) / 2, ty = 191 - spr.bot * k;
    const mx = (x: number) => tx + x * k, my = (y: number) => ty + y * k;
    const whole = species === "hamster";
    const neckY = my(spr.neck);
    pivot.current = whole ? 191 : 191 - (191 - neckY) * 0.93;
    tiltK.current = whole ? 0.3 : 0.35;
    const ex = spr.eyes.map((e) => ({ x: mx(e.x), y: my(e.y), rx: e.rx * k, ry: e.ry * k, lid: tint(e.lid) }));
    const sEyeX = ex.length === 2 ? (ex[1]!.x - ex[0]!.x) / 2 : 18;
    const sEyeY = ex.length ? (ex[0]!.y + ex[ex.length - 1]!.y) / 2 : neckY - 30;
    const bodyW = spr.w * k * 0.32;
    const layers = (clip?: string) => (
      <g clipPath={clip}>
        <g transform={`translate(${tx.toFixed(2)} ${ty.toFixed(2)}) scale(${k.toFixed(5)})`}>
          {spr.layers.map((l, i) => <path key={i} d={l.d} fill={tint(l.f)} fillRule="evenodd" stroke={i ? tint(l.f) : undefined} strokeWidth={i ? 2.4 : undefined} />)}
        </g>
      </g>
    );
    const sline = tint(spr.line);
    // Más rechonchas que la hoja: cuerpo más ancho y bajo, cabeza algo mayor y apoyada en el cuerpo encogido.
    const BX = whole ? 1.1 : 1.12, BY = whole ? 0.95 : 0.93;
    const bodyT = `translate(100 191) scale(${BX} ${BY}) translate(-100 -191)`;
    const headT = bodyT;
    return (
      <Light.Provider value={p.light ?? -1}>
        <svg key="sprite" ref={svg} viewBox="-10 -10 220 220" width={p.size ?? 220} height={p.size ?? 220} className={p.className} style={p.style} role="img" aria-label={p.title ?? "mascota"}>
          <defs>
            <radialGradient id={`${uid}-led`} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#fff" />
              <stop offset="45%" stopColor={led} />
              <stop offset="100%" stopColor={led} stopOpacity="0" />
            </radialGradient>
            <filter id={`${uid}-soft`} x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3" /></filter>
            <clipPath id={`${uid}-ch`}><path d={`M-10 -10 H210 V${neckY - 18} L${100 + spr.w * k * 0.2} ${neckY + 2} H${100 - spr.w * k * 0.2} L-10 ${neckY - 18} Z`} /></clipPath>
            <clipPath id={`${uid}-cb`}><rect x="-10" y={neckY - 22} width="220" height={232 - neckY} /></clipPath>
          </defs>
          <ellipse ref={shadow} className="pet-shadow" cx={100 - (p.light ?? -1) * 4} cy="192" rx={Math.min(66, spr.w * k * 0.48)} ry="7" fill={mix("#000000", amb, 0.3)} opacity="0.34" filter={`url(#${uid}-soft)`} />
          <g ref={root}>
            <g transform={bodyT}>
            {!whole && layers(p.frozen ? undefined : `url(#${uid}-cb)`)}
            {showCw && !whole && <SpriteCyber cyber={cyber} bodyW={bodyW} neckY={neckY} led={led} metal={metal} line={sline} uid={uid} />}
            {look.body === "chaqueta-reflectante" && (
              <Worn dye={look.dye?.body} led={led}>
              <g transform={`translate(100 ${neckY + 4}) scale(${(bodyW / 40).toFixed(3)}) translate(-100 -120)`}>
                <path d="M62 128 Q100 112 138 128 L142 170 Q100 184 58 170 Z" fill="#2c3236" stroke="#15181a" strokeWidth="2.5" strokeLinejoin="round" />
                <path d="M100 116 L100 180" stroke="#15181a" strokeWidth="2" />
                <path d="M61 152 Q100 166 139 152" stroke="#d9e0e3" strokeWidth="4" fill="none" opacity="0.9" />
              </g>
              </Worn>
            )}
            {look.body === "hanten" && (
              <Worn dye={look.dye?.body} led={led}>
              <g transform={`translate(100 ${neckY + 4}) scale(${(bodyW / 40).toFixed(3)}) translate(-100 -120)`}>
                <path d="M60 126 Q100 112 140 126 L144 172 Q100 186 56 172 Z" fill="#5b6f8a" stroke="#2f3b4c" strokeWidth="2.5" strokeLinejoin="round" />
                <path d="M84 118 L100 150 L116 118" fill="none" stroke="#2b2521" strokeWidth="7" strokeLinejoin="round" />
                <path d="M66 140 l6 4 M70 158 l6 4 M128 140 l-6 4 M124 158 l-6 4" stroke="#c9d3df" strokeWidth="2" strokeLinecap="round" />
              </g>
              </Worn>
            )}
            {look.neck === "cable-reparado" && (
              <Worn dye={look.dye?.neck} led={led}>
              <g transform={`translate(100 ${neckY}) scale(${(bodyW / 40).toFixed(3)}) translate(-100 -126)`}>
                <path d="M62 118 Q100 140 138 118" stroke="#2b2521" strokeWidth="6" fill="none" strokeLinecap="round" />
                <path d="M62 118 Q100 140 138 118" stroke="#4a4440" strokeWidth="3" fill="none" strokeLinecap="round" />
                <rect x="80" y="124" width="12" height="9" fill="#d9c27a" transform="rotate(14 86 128)" />
                <rect x="96" y="128" width="10" height="14" rx="2" fill="#c9c2b6" stroke="#2b2521" strokeWidth="2" />
                <circle cx="101" cy="136" r="2" fill={led} />
              </g>
              </Worn>
            )}
            {look.neck === "suzu" && (
              <Worn dye={look.dye?.neck} led={led}>
              <g transform={`translate(100 ${neckY}) scale(${(bodyW / 40).toFixed(3)}) translate(-100 -126)`}>
                <path d="M64 118 Q100 134 136 118" stroke="#c8553d" strokeWidth="4" fill="none" strokeLinecap="round" />
                <g className="suzu-bell"><circle cx="100" cy="136" r="8" fill="#e2c46a" stroke="#6b5420" strokeWidth="2" /><path d="M93 135 H107 M100 138 V143" stroke="#6b5420" strokeWidth="1.8" strokeLinecap="round" /><path d="M96 131 q2 -2 4 -1" stroke="#fff6d5" strokeWidth="1.6" fill="none" strokeLinecap="round" /></g>
              </g>
              </Worn>
            )}
            {look.neck === "furoshiki" && (
              <Worn dye={look.dye?.neck} led={led}>
              <g transform={`translate(100 ${neckY}) scale(${(bodyW / 40).toFixed(3)}) translate(-100 -126)`}>
                <path d="M64 120 Q100 134 136 120 L100 150 Z" fill="#3f6b7a" stroke="#22414b" strokeWidth="2.5" strokeLinejoin="round" />
                <path d="M78 126 q6 -5 12 0 t12 0 t12 0" stroke="#e9f0ee" strokeWidth="2" fill="none" strokeLinecap="round" />
                <circle cx="100" cy="124" r="5" fill="#3f6b7a" stroke="#22414b" strokeWidth="2" />
              </g>
              </Worn>
            )}
            {look.neck === "bufanda-neon" && (
              <Worn dye={look.dye?.neck} led={led}>
              <g transform={`translate(100 ${neckY}) scale(${(bodyW / 40).toFixed(3)}) translate(-100 -126)`}>
                <path d="M62 120 Q100 136 138 120 L136 132 Q100 148 64 132 Z" fill="#c25b5b" stroke="#7c3434" strokeWidth="2.5" strokeLinejoin="round" />
                <path d="M118 132 L124 160 L134 156 L128 128" fill="#c25b5b" stroke="#7c3434" strokeWidth="2.5" strokeLinejoin="round" />
                <path d="M68 128 Q100 142 132 128" stroke={led} strokeWidth="1.5" fill="none" opacity="0.9" />
              </g>
              </Worn>
            )}
            </g>
            <g ref={head}>
              <g transform={headT}>
              {(whole || !p.frozen) && layers(whole ? undefined : `url(#${uid}-ch)`)}
              {showCw && whole && <SpriteCyber cyber={cyber} bodyW={bodyW} neckY={neckY} led={led} metal={metal} line={sline} uid={uid} />}
              <g ref={cheeks}>
                {look.blush && ex.map((e, i) => <ellipse key={i} cx={e.x + (i ? 6 : -6)} cy={e.y + e.ry * 2.1} rx="6.5" ry="3.6" fill="#f08c8c" opacity="0.42" />)}
              </g>
              {look.mark && ex[0] && <CheekMark id={look.mark} l={{ x: ex[0].x - 5, y: ex[0].y + ex[0].ry * 2.1 }} r={{ x: ex[ex.length - 1]!.x + 5, y: ex[ex.length - 1]!.y + ex[ex.length - 1]!.ry * 2.1 }} dark={darkFur} />}
              {/* Brillo de los ojos en vector: el calcado de una hoja pequeña lo dejaba en un par de píxeles grises. */}
              {look.iris && ex.map((e, i) => (
                <g key={i} className="pet-iris">
                  <ellipse cx={e.x} cy={e.y} rx={e.rx * 0.86} ry={e.ry * 0.86} fill={shade(IRIS[look.iris!], -0.35)} />
                  <ellipse cx={e.x} cy={e.y + e.ry * 0.12} rx={e.rx * 0.74} ry={e.ry * 0.7} fill={IRIS[look.iris!]} />
                  <ellipse cx={e.x} cy={e.y} rx={e.rx * 0.46} ry={e.ry * 0.52} fill="#17131a" />
                </g>
              ))}
              <g className="pet-glints" fill="#fffaf2">
                {ex.map((e, i) => <g key={i}><circle cx={e.x - e.rx * 0.28} cy={e.y - e.ry * 0.34} r={Math.max(1.2, e.rx * 0.3)} /><circle cx={e.x + e.rx * 0.3} cy={e.y + e.ry * 0.3} r={Math.max(0.6, e.rx * 0.13)} opacity="0.8" /></g>)}
              </g>
              <g ref={lids} className="pet-lids" data-closed="0">
                {ex.map((e, i) => (
                  <g key={i}>
                    <ellipse className="lid" cx={e.x} cy={e.y} rx={e.rx + 0.6} ry={e.ry + 0.6} fill={e.lid} />
                    <path className="eye-closed" d={p.reaction === "pet" && !sleeping ? `M${e.x - e.rx} ${e.y + 1.5} Q${e.x} ${e.y - 4} ${e.x + e.rx} ${e.y + 1.5}` : `M${e.x - e.rx} ${e.y} Q${e.x} ${e.y + 3.5} ${e.x + e.rx} ${e.y}`} fill="none" stroke={sline} strokeWidth="2.2" strokeLinecap="round" />
                  </g>
                ))}
              </g>
              {dirty && <g fill={shade(p.fur, -0.55)} opacity="0.5"><circle cx={100 - sEyeX * 1.6} cy={sEyeY - 14} r="3" /><circle cx={100 + sEyeX * 1.4} cy={sEyeY + 22} r="2.5" /></g>}
              <HeadGear dy={sEyeY - 88} hw={sEyeX * 2.5} eyeX={sEyeX} look={look} cyber={cyber} showCw={showCw} uid={uid} led={led} metal={metal} line={sline} focusing={p.focusing} />
              </g>
            </g>
          </g>
          {sleeping && (
            <g className="zzz" fill="none" stroke={sline} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M150 22 h10 l-10 10 h10" />
              <path d="M166 6 h7 l-7 7 h7" opacity="0.7" />
            </g>
          )}
        </svg>
      </Light.Provider>
    );
  }

  tiltK.current = 1;
  pivot.current = 104;
  // Proporciones por especie (en una caja de 200; suelo en y=191).
  const G = {
    bear:    { hw: 58, hh: 45, hy: 60, bw: 42, by: 96,  eyeX: 23, eyeY: 62 },
    hamster: { hw: 54, hh: 42, hy: 66, bw: 54, by: 92,  eyeX: 22, eyeY: 62 },
    otter:   { hw: 48, hh: 46, hy: 60, bw: 36, by: 96,  eyeX: 18, eyeY: 58 },
    monkey:  { hw: 50, hh: 44, hy: 60, bw: 38, by: 96,  eyeX: 16, eyeY: 60 },
    axolotl: { hw: 62, hh: 40, hy: 62, bw: 36, by: 96,  eyeX: 30, eyeY: 62 },
  }[species];
  const { hw, hh, hy, bw, by, eyeX, eyeY } = G;

  const headD = species === "hamster"
    ? `M100 ${hy - hh} C${100 + hw * 0.75} ${hy - hh} ${100 + hw} ${hy - hh * 0.4} ${100 + hw} ${hy + hh * 0.2} C${100 + hw} ${hy + hh} ${100 + hw * 0.6} ${hy + hh * 1.15} 100 ${hy + hh * 1.15} C${100 - hw * 0.6} ${hy + hh * 1.15} ${100 - hw} ${hy + hh} ${100 - hw} ${hy + hh * 0.2} C${100 - hw} ${hy - hh * 0.4} ${100 - hw * 0.75} ${hy - hh} 100 ${hy - hh} Z`
    : species === "otter"
    ? `M100 ${hy - hh} C${100 + hw * 0.8} ${hy - hh} ${100 + hw} ${hy - hh * 0.5} ${100 + hw} ${hy + hh * 0.05} C${100 + hw} ${hy + hh * 0.75} ${100 + hw * 0.6} ${hy + hh} 100 ${hy + hh} C${100 - hw * 0.6} ${hy + hh} ${100 - hw} ${hy + hh * 0.75} ${100 - hw} ${hy + hh * 0.05} C${100 - hw} ${hy - hh * 0.5} ${100 - hw * 0.8} ${hy - hh} 100 ${hy - hh} Z`
    : `M100 ${hy - hh} C${100 + hw * 0.72} ${hy - hh} ${100 + hw} ${hy - hh * 0.62} ${100 + hw} ${hy - hh * 0.05} C${100 + hw} ${hy + hh * 0.66} ${100 + hw * 0.6} ${hy + hh} 100 ${hy + hh} C${100 - hw * 0.6} ${hy + hh} ${100 - hw} ${hy + hh * 0.66} ${100 - hw} ${hy - hh * 0.05} C${100 - hw} ${hy - hh * 0.62} ${100 - hw * 0.72} ${hy - hh} 100 ${hy - hh} Z`;
  const bodyD = `M100 ${by} C${100 + bw * 0.7} ${by} ${100 + bw} ${by + 26} ${100 + bw} ${by + 50} C${100 + bw} ${by + 72} ${100 + bw * 0.62} ${by + 80} 100 ${by + 80} C${100 - bw * 0.62} ${by + 80} ${100 - bw} ${by + 72} ${100 - bw} ${by + 50} C${100 - bw} ${by + 26} ${100 - bw * 0.7} ${by} 100 ${by} Z`;
  const armD = (side: -1 | 1) => {
    const x = 100 + side * (bw - 3), y = by + 12;
    return `M${x} ${y} C${x + side * 9} ${y + 3} ${x + side * 13} ${y + 28} ${x + side * 11} ${y + 42} C${x + side * 9} ${y + 52} ${x - side * 3} ${y + 51} ${x - side * 4} ${y + 40} C${x - side * 5} ${y + 26} ${x - side * 5} ${y + 6} ${x} ${y} Z`;
  };
  const legD = (side: -1 | 1) => {
    const x = 100 + side * 18;
    return `M${x - 14} 166 C${x - 14} 158 ${x + 14} 158 ${x + 14} 166 L${x + 14} 183 C${x + 14} 193 ${x - 14} 193 ${x - 14} 183 Z`;
  };

  return (
    <Light.Provider value={p.light ?? -1}>
    <svg ref={svg} viewBox="-10 -10 220 220" width={p.size ?? 220} height={p.size ?? 220} className={p.className} style={p.style} role="img" aria-label={p.title ?? "mascota"}>
      <defs>
        <radialGradient id={`${uid}-led`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#fff" />
          <stop offset="45%" stopColor={led} />
          <stop offset="100%" stopColor={led} stopOpacity="0" />
        </radialGradient>
        <filter id={`${uid}-soft`} x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3" /></filter>
      </defs>
      {/* Sombra de contacto: núcleo oscuro + halo, teñida con el color del suelo */}
      <ellipse ref={shadow} className="pet-shadow" cx={100 - (p.light ?? -1) * 4} cy="192" rx="50" ry="7" fill={mix("#000000", amb, 0.3)} opacity="0.32" filter={`url(#${uid}-soft)`} />
      <g ref={root}>
        {/* Cola (detrás) */}
        <g ref={tail}>
          {species === "monkey" && <path d="M128 172 C164 176 182 146 168 126 C158 112 140 122 150 136" fill="none" stroke={line} strokeWidth="10" strokeLinecap="round" />}
          {species === "monkey" && <path d="M128 172 C164 176 182 146 168 126 C158 112 140 122 150 136" fill="none" stroke={fur} strokeWidth="6" strokeLinecap="round" />}
          {species === "otter" && <Cel id={`${uid}-t`} d="M126 170 C156 182 182 178 192 160 C176 168 152 166 132 158 Z" fill={fur} sh={furSh} line={line} />}
          {species === "axolotl" && <Cel id={`${uid}-t`} d="M128 168 C158 178 184 170 192 148 C174 160 154 160 134 154 Z" fill={fur} sh={furSh} line={line} />}
                              {cyber.tail && showCw && (
            <g>
              <path d="M146 162 L172 134" stroke={metal} strokeWidth="3" strokeLinecap="round" />
              <circle cx="174" cy="131" r="4" fill={metal} stroke={line} strokeWidth="1.5" />
              <circle cx="174" cy="131" r="6" fill={`url(#${uid}-led)`} className="led-pulse" />
            </g>
          )}
        </g>

        {/* Piernas */}
        {([-1, 1] as const).map((sd) => (
          <g key={sd}>
            <Cel id={`${uid}-leg${sd}`} d={legD(sd)} fill={cyber.legs && showCw ? metal : limb} sh={cyber.legs && showCw ? metalSh : limbSh} line={line} />
            {cyber.legs && showCw && <circle cx={100 + sd * 17} cy="176" r="2" fill={led} />}
          </g>
        ))}

        {/* Cuerpo */}
        <Cel id={`${uid}-body`} d={bodyD} fill={fur} sh={furSh} line={line}>
          {/* Barriga / pecho */}
          {crescent
            ? <path d={`M${100 - 20} ${by + 20} Q100 ${by + 36} ${100 + 20} ${by + 20} Q100 ${by + 28} ${100 - 20} ${by + 20} Z`} fill={belly} />
            : !panda && <ellipse cx="100" cy={by + 46} rx={bw * (species === "hamster" ? 0.72 : 0.6)} ry={species === "hamster" ? 32 : 26} fill={belly} />}
          {species === "bear" && !crescent && !panda && <path d={`M${100 - 20} ${by + 24} Q100 ${by + 32} ${100 + 20} ${by + 24} Q100 ${by + 40} ${100 - 20} ${by + 24} Z`} fill={shade(belly, 0.25)} />}
          {/* Sombra dura bajo la barbilla */}
          <path d={`M${100 - bw} ${by} H${100 + bw} V${by + 9} Q100 ${by + 18} ${100 - bw} ${by + 9} Z`} fill={furSh} />
        </Cel>
        {cyber.integumentary && showCw && <path d={`M${100 - bw + 10} ${by + 40} l7 -3 M${100 + bw - 10} ${by + 40} l-7 -3 M96 ${by + 74} h8`} stroke={line} strokeWidth="1.5" strokeLinecap="round" opacity="0.7" />}
        {look.body === "chaqueta-reflectante" && (
          <Worn dye={look.dye?.body} led={led}>
          <g transform={`translate(0 ${by - 128})`}>
            <path d="M62 138 Q100 120 138 138 L142 176 Q100 190 58 176 Z" fill="#2c3236" stroke="#15181a" strokeWidth="2.5" strokeLinejoin="round" />
            <path d="M100 126 L100 186" stroke="#15181a" strokeWidth="2" />
            <path d="M61 160 Q100 174 139 160" stroke="#d9e0e3" strokeWidth="4" fill="none" opacity="0.9" />
          </g>
          </Worn>
        )}

        {/* Brazos */}
        <Cel id={`${uid}-armL`} d={armD(-1)} fill={limb} sh={limbSh} line={line} />
        {cyber.arms && showCw ? (
          <g>
            <Cel id={`${uid}-armR`} d={armD(1)} fill={metal} sh={metalSh} line={line} />
            <path d={`M${100 + bw - 2} ${by + 30} h12`} stroke={metalSh} strokeWidth="1.5" />
            <circle cx={100 + bw + 3} cy={by + 22} r="2.2" fill={led} />
          </g>
        ) : <Cel id={`${uid}-armR`} d={armD(1)} fill={limb} sh={limbSh} line={line} />}
        {species === "otter" && (
          <g>
            <Cel id={`${uid}-peb`} d={E(100, by + 38, 11, 14)} fill="#8f969c" sh="#737a80" line={shade("#8f969c", -0.55)} />
            {([-1, 1] as const).map((sd) => <Cel key={sd} id={`${uid}-paw${sd}`} d={E(100 + sd * 11, by + 38, 7, 6)} fill={fur} sh={furSh} line={line} />)}
          </g>
        )}

        {look.neck === "bufanda-neon" && (
          <Worn dye={look.dye?.neck} led={led}>
          <g transform={`translate(0 ${by - 122})`}>
            <path d="M62 120 Q100 136 138 120 L136 132 Q100 148 64 132 Z" fill="#c25b5b" stroke="#7c3434" strokeWidth="2.5" strokeLinejoin="round" />
            <path d="M118 132 L124 160 L134 156 L128 128" fill="#c25b5b" stroke="#7c3434" strokeWidth="2.5" strokeLinejoin="round" />
            <path d="M68 128 Q100 142 132 128" stroke={led} strokeWidth="1.5" fill="none" opacity="0.9" />
          </g>
          </Worn>
        )}

        {/* Cabeza */}
        <g ref={head}>
          {/* Orejas */}
          {species === "bear" && ([-1, 1] as const).map((sd) => <g key={sd}><Cel id={`${uid}-ear${sd}`} d={E(100 + sd * (hw - 8), hy - hh + 8, 16, 16)} fill={patch ?? fur} sh={patch ? shade(patch, 0.12) : furSh} line={line} /><circle cx={100 + sd * (hw - 11)} cy={hy - hh + 11} r="8" fill={patch ? shade(patch, 0.25) : belly} /></g>)}
          {species === "hamster" && ([-1, 1] as const).map((sd) => <g key={sd}><Cel id={`${uid}-ear${sd}`} d={E(100 + sd * (hw - 12), hy - hh + 4, 12, 15)} fill={fur} sh={furSh} line={line} /><ellipse cx={100 + sd * (hw - 13)} cy={hy - hh + 6} rx="6.5" ry="9" fill="#f0aaa6" /></g>)}
          {species === "otter" && ([-1, 1] as const).map((sd) => <Cel key={sd} id={`${uid}-ear${sd}`} d={E(100 + sd * (hw - 4), hy - hh + 14, 8, 8)} fill={fur} sh={furSh} line={line} />)}
          {species === "monkey" && ([-1, 1] as const).map((sd) => <g key={sd}><Cel id={`${uid}-ear${sd}`} d={E(100 + sd * (hw + 6), hy + 4, 15, 17)} fill={fur} sh={furSh} line={line} /><ellipse cx={100 + sd * (hw + 6)} cy={hy + 4} rx="8" ry="10" fill={belly} /></g>)}
          {species === "axolotl" && ([-1, 1] as const).map((sd) => (
            <g key={sd} stroke={line} strokeWidth="2.2" strokeLinejoin="round" fill={GILLS[coat] ?? "#ee8fa1"}>
              {([[-14, -30], [-2, -36], [10, -32]] as [number, number][]).map(([dy, ang], i) => (
                <path key={i} transform={`rotate(${sd * ang} ${100 + sd * (hw - 8)} ${hy + dy})`} d={`M${100 + sd * (hw - 10)} ${hy + dy} q${sd * 14} -6 ${sd * 26} -2 q${sd * -4} 4 0 7 q${sd * -4} 3 0 7 q${sd * -14} 2 ${sd * -26} -4 Z`} />
              ))}
            </g>
          ))}

          <Cel id={`${uid}-head`} d={headD} fill={fur} sh={furSh} line={line}>
            {/* Máscaras faciales */}
            {species === "monkey" && <path d={`M100 ${hy - 6} C92 ${hy - 22} 66 ${hy - 20} 68 ${hy + 4} C70 ${hy + 28} 88 ${hy + 38} 100 ${hy + 38} C112 ${hy + 38} 130 ${hy + 28} 132 ${hy + 4} C134 ${hy - 20} 108 ${hy - 22} 100 ${hy - 6} Z`} fill={belly} />}
            {species === "otter" && <ellipse cx="100" cy={hy + 24} rx="27" ry="18" fill={belly} />}
            {species === "otter" && ([-1, 1] as const).map((sd) => <ellipse key={sd} cx={100 + sd * 14} cy={hy - 14} rx="3.5" ry="2.5" fill={belly} />)}
            {species === "hamster" && <path d={`M${100 - hw} ${hy + 14} C${100 - 30} ${hy + 4} ${100 - 10} ${hy + 10} 100 ${hy + 16} C${100 + 10} ${hy + 10} ${100 + 30} ${hy + 4} ${100 + hw} ${hy + 14} V${hy + 60} H${100 - hw} Z`} fill={belly} />}
            {species === "bear" && <ellipse cx="100" cy={hy + 22} rx="22" ry="15.5" fill={panda ? shade(fur, -0.02) : belly} />}
            {patch && ([-1, 1] as const).map((sd) => <ellipse key={sd} cx={100 + sd * eyeX} cy={eyeY + 1} rx="9" ry="11" transform={`rotate(${sd * -22} ${100 + sd * eyeX} ${eyeY})`} fill={patch} />)}
            {/* Sombra dura en la parte baja de la cara */}
            <path d={`M${100 - hw} ${hy + hh * 0.55} Q100 ${hy + hh * 1.25} ${100 + hw} ${hy + hh * 0.55} V${hy + hh * 1.3} H${100 - hw} Z`} fill={shade(species === "hamster" ? belly : fur, -0.12)} opacity="0.55" />
          </Cel>
          {species === "hamster" && <path d={`M96 ${hy - hh + 2} q4 -8 6 -1 q3 -6 4 2`} fill="none" stroke={line} strokeWidth="2" strokeLinecap="round" />}
          {species === "monkey" && <path d={`M96 ${hy - hh + 1} q2 -9 7 -3 q2 -5 4 1`} fill={fur} stroke={line} strokeWidth="2" strokeLinejoin="round" />}

          {/* Rubor */}
          <g ref={cheeks}>
            {look.blush && ([-1, 1] as const).map((sd) => <ellipse key={sd} cx={100 + sd * (eyeX + 9)} cy={eyeY + 13} rx="7" ry="4" fill="#f08c8c" opacity={darkFur ? 0.5 : 0.38} />)}
          </g>

          {/* Ojos */}
          <g ref={eyes}>
            <g ref={lids} className="pet-eyes">
              {([-1, 1] as const).map((sd) => {
                const x = 100 + sd * eyeX;
                const sleepy = look.eyeShape === "sleepy";
                return (
                  <g key={sd} className="eye-open">
                    <ellipse cx={x} cy={eyeY} rx="5.4" ry={sleepy ? 4.2 : 6.6} fill={patch ? "#0e0c10" : eyeColor} />
                    <circle cx={x + 1.9} cy={eyeY - (sleepy ? 1.2 : 2.4)} r="2" fill="#fff" />
                    {look.eyeShape === "sparkle" && <circle cx={x - 1.6} cy={eyeY + 2.4} r="0.9" fill="#fff" />}
                    {sleepy && <path d={`M${x - 6} ${eyeY - 3.6} L${x + 6} ${eyeY - 3.6}`} stroke={line} strokeWidth="2" strokeLinecap="round" />}
                  </g>
                );
              })}
              {([-1, 1] as const).map((sd) => {
                const x = 100 + sd * eyeX;
                return <path key={sd} className="eye-closed" d={p.reaction === "pet" && !sleeping ? `M${x - 5} ${eyeY + 2} Q${x} ${eyeY - 4} ${x + 5} ${eyeY + 2}` : `M${x - 5} ${eyeY} Q${x} ${eyeY + 4} ${x + 5} ${eyeY}`} fill="none" stroke={patch ? "#f4f1ea" : eyeColor} strokeWidth="2.4" strokeLinecap="round" />;
              })}
            </g>
          </g>

          {/* Nariz, bigotes y boca */}
          {species === "bear" && <ellipse cx="100" cy={hy + 15} rx="6.6" ry="4.6" fill={eyeColor} />}
          {species === "otter" && <ellipse cx="100" cy={hy + 14} rx="6.4" ry="4.6" fill={eyeColor} />}
          {species === "hamster" && <path d={`M97 ${hy + 13} h6 l-3 3.4 Z`} fill="#e48d8d" stroke="#b86464" strokeWidth="1" strokeLinejoin="round" />}
          {species === "monkey" && <g fill={line}><circle cx="97.5" cy={hy + 14} r="1.3" /><circle cx="102.5" cy={hy + 14} r="1.3" /></g>}
          {species !== "axolotl" && species !== "monkey" && <ellipse cx="98.2" cy={hy + (species === "otter" ? 12.6 : species === "bear" ? 13.4 : 12)} rx="1.6" ry="0.9" fill="#fff" opacity="0.5" />}
          {species === "otter" && <g stroke={line} strokeWidth="1.1" strokeLinecap="round" opacity="0.8">{([-1, 1] as const).map((sd) => <g key={sd}><path d={`M${100 + sd * 16} ${hy + 20} L${100 + sd * 36} ${hy + 16}`} /><path d={`M${100 + sd * 16} ${hy + 24} L${100 + sd * 37} ${hy + 25}`} /></g>)}</g>}
          <Mouth mood={mood} species={species} color={eyeColor} eating={p.reaction === "eat"} y={species === "axolotl" ? hy + 14 : species === "bear" ? hy + 23 : hy + 20} />

          {dirty && <g fill={shade(fur, -0.55)} opacity="0.5"><circle cx="74" cy={hy - 20} r="3" /><circle cx="128" cy={hy + 26} r="2.5" /><circle cx="118" cy={hy - 24} r="1.8" /></g>}

          <HeadGear dy={hy - 86} hw={hw} eyeX={eyeX} look={look} cyber={cyber} showCw={showCw} uid={uid} led={led} metal={metal} line={line} focusing={p.focusing} />
        </g>
      </g>
      {sleeping && (
        <g className="zzz" fill="none" stroke={line} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M150 22 h10 l-10 10 h10" />
          <path d="M166 6 h7 l-7 7 h7" opacity="0.7" />
        </g>
      )}
    </svg>
    </Light.Provider>
  );
}

/** Elipse como path (para recortes y sombras cel). */
const E = (cx: number, cy: number, rx: number, ry: number) => `M${cx - rx} ${cy} a${rx} ${ry} 0 1 0 ${rx * 2} 0 a${rx} ${ry} 0 1 0 ${-rx * 2} 0 Z`;

/** Forma con sombra dura: base en sombra, luz desplazada arriba-izquierda recortada a la forma, contorno encima. */
function Cel({ id, d, fill, sh, line, children }: { id: string; d: string; fill: string; sh: string; line: string; children?: ReactNode }) {
  const lx = useContext(Light);
  return (
    <g>
      <clipPath id={id}><path d={d} /></clipPath>
      <path d={d} fill={sh} />
      <g clipPath={`url(#${id})`}>
        <path d={d} fill={fill} transform={`translate(${lx * 3.2} -3.6)`} />
        {children}
      </g>
      <path d={d} fill="none" stroke={line} strokeWidth="2.6" strokeLinejoin="round" />
    </g>
  );
}

function Mouth({ mood, species, color, eating, y }: { mood: Mood; species: SpeciesId; color: string; eating: boolean; y: number }) {
  if (eating) return <ellipse cx="100" cy={y + 3} rx="4.5" ry="3.6" fill={color} />;
  if (mood === "hungry") return <ellipse cx="100" cy={y + 3} rx="3.4" ry="4.4" fill={color} />;
  if (mood === "sad" || mood === "dirty") return <path d={`M93 ${y + 5} Q100 ${y} 107 ${y + 5}`} fill="none" stroke={color} strokeWidth="2.2" strokeLinecap="round" />;
  if (mood === "sleepy" || mood === "sleeping") return <path d={`M96 ${y + 2} H104`} stroke={color} strokeWidth="2.2" strokeLinecap="round" />;
  if (species === "axolotl") return <path d={`M86 ${y} Q100 ${y + 10} 114 ${y}`} fill="none" stroke={color} strokeWidth="2.4" strokeLinecap="round" />;
  return <path d={`M100 ${y - 4} V${y - 1} M92 ${y - 1} Q96 ${y + 4} 100 ${y - 1} Q104 ${y + 4} 108 ${y - 1}`} fill="none" stroke={color} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />;
}

/** Cyberware y accesorios de cabeza (diseñados para una cabeza centrada en y=86; dy la mueve a su sitio). */
function HeadGear({ dy, hw, eyeX, look, cyber, showCw, uid, led, metal, line, focusing }: { dy: number; hw: number; eyeX: number; look: Look; cyber: Partial<Record<SlotId, boolean>>; showCw: boolean; uid: string; led: string; metal: string; line: string; focusing?: boolean }) {
  return (
<g transform={`translate(0 ${dy})`}>
            {((focusing && !look.hat) || look.hat === "hachimaki") && (
              <Worn dye={look.dye?.hat} led={led}>
              <g className="hachimaki">
                <path d={`M${100 - hw * 0.98} 70 Q100 58 ${100 + hw * 0.98} 70 L${100 + hw * 0.96} 80 Q100 68 ${100 - hw * 0.96} 80 Z`} fill="#fbf7ee" stroke={line} strokeWidth="2" strokeLinejoin="round" />
                <rect x="93" y="64" width="14" height="10" rx="1.5" fill="#c8553d" />
                <g className="hachimaki-tails" style={{ transformOrigin: `${100 + hw * 0.97}px 75px` }}>
                  <circle cx={100 + hw * 0.97} cy="75" r="4" fill="#fbf7ee" stroke={line} strokeWidth="2" />
                  <path d={`M${100 + hw * 0.97 + 3} 74 q12 -2 20 6 l-4 5 q-8 -6 -16 -6 Z M${100 + hw * 0.97 + 3} 77 q10 4 14 14 l-6 2 q-3 -9 -9 -12 Z`} fill="#fbf7ee" stroke={line} strokeWidth="1.8" strokeLinejoin="round" />
                </g>
              </g>
              </Worn>
            )}
            {showCw && cyber.os && (
              <g>
                <rect x={100 + hw - 16} y="70" width="12" height="16" rx="3" fill={metal} stroke={line} strokeWidth="1.8" />
                <circle cx={100 + hw - 10} cy="78" r="5" fill={`url(#${uid}-led)`} className="led-pulse" />
              </g>
            )}
            {showCw && cyber.ocular && (
              <g>
                <circle cx={100 + eyeX} cy="88" r="10" fill="none" stroke={metal} strokeWidth="3" />
                <circle cx={100 + eyeX} cy="88" r="10" fill={led} opacity="0.18" />
                <path d={`M${110 + eyeX} 88 L${122 + eyeX} 88`} stroke={metal} strokeWidth="2.5" />
              </g>
            )}
            {showCw && cyber.cortex && <path d="M88 48 L88 56 M100 46 L100 55 M112 48 L112 56" stroke={line} strokeWidth="2" strokeLinecap="round" />}
            {look.ears === "auriculares-gato" && (
              <Worn dye={look.dye?.ears} led={led}>
              <g>
                <path d="M52 80 Q100 22 148 80" fill="none" stroke="#2c3236" strokeWidth="6" strokeLinecap="round" />
                {[52, 148].map((x) => <rect key={x} x={x - 9} y="74" width="18" height="24" rx="7" fill="#2c3236" stroke="#15181a" strokeWidth="2" />)}
                {[52, 148].map((x) => <circle key={x} cx={x} cy="86" r="3" fill={led} />)}
              </g>
              </Worn>
            )}
            {look.hat === "mascara-kitsune" && (
              <Worn dye={look.dye?.hat} led={led}>
              <g transform={`translate(${100 + hw * 0.62} 58) rotate(18)`}>
                <path d="M-22 -4 L-16 -28 L-6 -12 L6 -12 L16 -28 L22 -4 Q22 22 0 30 Q-22 22 -22 -4 Z" fill="#fbf7ee" stroke={line} strokeWidth="2.2" strokeLinejoin="round" />
                <path d="M-15 -22 L-11 -10 M15 -22 L11 -10" stroke="#c8553d" strokeWidth="3" strokeLinecap="round" />
                <path d="M-14 2 Q-9 -2 -5 3 M14 2 Q9 -2 5 3" stroke={line} strokeWidth="2.2" fill="none" strokeLinecap="round" />
                <path d="M-4 14 Q0 17 4 14" stroke="#c8553d" strokeWidth="2" fill="none" strokeLinecap="round" />
                <path d="M-12 9 l-6 2 M12 9 l6 2" stroke="#c8553d" strokeWidth="2" strokeLinecap="round" />
              </g>
              </Worn>
            )}
            {look.ears === "kanzashi" && (
              <Worn dye={look.dye?.ears} led={led}>
              <g transform={`translate(${100 - hw * 0.72} 56)`}>
                <path d="M4 4 L18 22" stroke="#8a6649" strokeWidth="2.5" strokeLinecap="round" />
                {[0, 72, 144, 216, 288].map((a) => <ellipse key={a} cx="0" cy="-7" rx="5" ry="7.5" fill="#f2b6c0" stroke="#b3646f" strokeWidth="1.6" transform={`rotate(${a})`} />)}
                <circle r="3.2" fill="#f1d27a" stroke="#b3646f" strokeWidth="1.2" />
                <path d="M14 18 l-2 10 M18 22 l2 10" stroke="#c8553d" strokeWidth="1.6" strokeLinecap="round" />
              </g>
              </Worn>
            )}
            {look.hat === "gorro-led" && (
              <Worn dye={look.dye?.hat} led={led}>
              <g>
                <path d="M54 62 Q100 0 146 62 Z" fill="#3a4a55" stroke="#1f2a31" strokeWidth="2.5" strokeLinejoin="round" />
                <rect x="50" y="56" width="100" height="12" rx="5" fill="#2b3840" stroke="#1f2a31" strokeWidth="2.5" />
                {[64, 82, 100, 118, 136].map((x) => <circle key={x} cx={x} cy="62" r="2" fill={led} className="led-pulse" />)}
              </g>
              </Worn>
            )}
            {look.eyes === "gafas-redondas" && (
              <Worn dye={look.dye?.eyes} led={led}>
              <g fill="none" stroke="#6a4a35" strokeWidth="2.6" transform="translate(0 26)">
                <circle cx={100 - eyeX} cy="62" r="12" /><circle cx={100 + eyeX} cy="62" r="12" />
                <path d={`M${100 - eyeX + 12} 60 Q100 55 ${100 + eyeX - 12} 60 M${100 - eyeX - 12} 60 L${100 - hw * 0.92} 56 M${100 + eyeX + 12} 60 L${100 + hw * 0.92} 56`} strokeLinecap="round" />
                <path d={`M${100 - eyeX - 6} 56 l5 -3 M${100 + eyeX - 6} 56 l5 -3`} stroke="#ffffff" strokeWidth="2" strokeLinecap="round" opacity="0.8" />
              </g>
              </Worn>
            )}
            {look.eyes === "parche-optico" && (
              <Worn dye={look.dye?.eyes} led={led}>
              <g>
                <path d={`M${100 - hw * 0.8} 74 L${100 + eyeX - 12} 82 M${100 + eyeX + 12} 86 L${100 + hw * 0.82} 89`} stroke="#2f2a27" strokeWidth="3" strokeLinecap="round" />
                <rect x={100 + eyeX - 13} y="77" width="26" height="22" rx="7" fill="#3a3330" stroke="#1f1b19" strokeWidth="2" />
                <path d={`M${100 + eyeX - 8} 88 H${100 + eyeX + 8}`} stroke="#5a514b" strokeWidth="1.5" />
                <circle className="parche-led" cx={100 + eyeX + 7} cy="82" r="2.2" fill="#e07a5f" />
              </g>
              </Worn>
            )}
            {look.hat === "boina" && (
              <Worn dye={look.dye?.hat} led={led}>
              <g>
                <path d="M50 40 Q60 6 110 8 Q152 12 150 38 Q126 50 50 40 Z" fill="#6d3b33" stroke="#3d201b" strokeWidth="2.5" strokeLinejoin="round" />
                <path d="M104 8 q2 -8 8 -9" stroke="#3d201b" strokeWidth="3" fill="none" strokeLinecap="round" />
                <path d="M64 34 Q100 40 140 33" stroke="#8a4d43" strokeWidth="2" fill="none" opacity="0.8" />
              </g>
              </Worn>
            )}
            {look.eyes === "gafas-soldador" && (
              <Worn dye={look.dye?.eyes} led={led}>
              <g>
                <path d={`M${100 - hw * 0.95} 66 Q100 54 ${100 + hw * 0.95} 66`} stroke="#3a3330" strokeWidth="4" fill="none" />
                {[-1, 1].map((sd) => <g key={sd}><circle cx={100 + sd * 14} cy="62" r="11" fill="#5d4a3a" stroke="#2b2521" strokeWidth="3" /><circle cx={100 + sd * 14} cy="62" r="6.5" fill="#3d6b62" /><path d={`M${100 + sd * 14 - 3} 58 l4 -2`} stroke="#fff" strokeWidth="1.8" strokeLinecap="round" opacity="0.8" /></g>)}
                <rect x="96" y="58" width="8" height="6" fill="#3a3330" />
              </g>
              </Worn>
            )}
            {look.eyes === "gafas-visor" && (
              <Worn dye={look.dye?.eyes} led={led}>
              <g>
                <rect x={100 - eyeX - 12} y="80" width={eyeX * 2 + 24} height="16" rx="7" fill={led} opacity="0.35" stroke="#2c3236" strokeWidth="3" />
                <path d={`M${100 - eyeX - 6} 84 L${100 - eyeX + 6} 84`} stroke="#fff" strokeWidth="2" strokeLinecap="round" opacity="0.8" />
              </g>
              </Worn>
            )}
          </g>
  );
}

/**
 * Cyberware sobre la mascota calcada: piezas grandes y legibles a tamaño pequeño,
 * metal gastado con remaches y un LED del color de la build.
 */
function SpriteCyber({ cyber, bodyW, neckY, led, metal, line, uid }: { cyber: Partial<Record<SlotId, boolean>>; bodyW: number; neckY: number; led: string; metal: string; line: string; uid: string }) {
  const R = 100 + bodyW * 0.86, L = 100 - bodyW * 0.86;
  return (
    <g className="cyber">
      {cyber.integumentary && (
        <g className="subdermal" stroke={led} strokeWidth="1.8" fill="none" strokeLinecap="round" opacity="0.85">
          <path d={`M${100 - bodyW * 0.5} ${neckY + 30} h8 l6 8 v12 M${100 + bodyW * 0.5} ${neckY + 34} h-9 l-5 7 v10`} />
          <circle cx={100 - bodyW * 0.5 + 14} cy={neckY + 50} r="1.8" fill={led} /><circle cx={100 + bodyW * 0.5 - 14} cy={neckY + 51} r="1.8" fill={led} />
        </g>
      )}
      {cyber.circulatory && <circle cx={100 - bodyW * 0.22} cy={neckY + 22} r="4.5" fill={`url(#${uid}-led)`} className="led-pulse heart" />}
      {cyber.nervous && [0, 1, 2].map((i) => <circle key={i} cx={100 + bodyW * 0.1} cy={neckY + 6 + i * 6} r="1.7" fill={led} opacity={0.9 - i * 0.2} />)}
      {cyber.skeleton && ([L - 2, R + 2] as const).map((x, i) => (
        <g key={i}><circle cx={x} cy={neckY + 10} r="5" fill={metal} stroke={line} strokeWidth="1.6" /><path d={`M${x - 2.5} ${neckY + 10} h5`} stroke={line} strokeWidth="1.4" /></g>
      ))}
      {cyber.arms && (
        <g>
          <path d={`M${R - 4} ${neckY + 18} q14 2 15 16 l-2 18 q-8 4 -15 0 Z`} fill={metal} stroke={line} strokeWidth="2" strokeLinejoin="round" />
          <path d={`M${R - 2} ${neckY + 34} h12`} stroke={line} strokeWidth="1.4" opacity="0.7" />
          <circle cx={R + 3} cy={neckY + 24} r="1.3" fill={line} /><circle cx={R + 8} cy={neckY + 44} r="2.2" fill={led} />
        </g>
      )}
      {cyber.hands && <rect x={L - 9} y={neckY + 46} width="14" height="8" rx="3" fill={metal} stroke={line} strokeWidth="1.6" />}
      {cyber.legs && ([-1, 1] as const).map((sd) => (
        <g key={sd}>
          <path d={`M${100 + sd * bodyW * 0.48 - 9} 168 q9 -7 18 0 l-2 10 q-7 3 -14 0 Z`} fill={metal} stroke={line} strokeWidth="1.8" strokeLinejoin="round" />
          <circle cx={100 + sd * bodyW * 0.48} cy="173" r="2" fill={led} />
        </g>
      ))}
      {cyber.tail && (
        <g>
          {[0, 1, 2, 3].map((i) => <rect key={i} x={R + 6 + i * 6} y={neckY + 52 - i * 9} width="9" height="7" rx="2" fill={metal} stroke={line} strokeWidth="1.5" transform={`rotate(${-30 - i * 8} ${R + 10 + i * 6} ${neckY + 55 - i * 9})`} />)}
          <circle cx={R + 32} cy={neckY + 18} r="6" fill={`url(#${uid}-led)`} className="led-pulse" />
        </g>
      )}
    </g>
  );
}

/** Prenda puesta: entra con un gesto corto y, si está teñida, cambia sus colores (no los LED ni los contornos oscuros). */
function Worn({ dye, led, children }: { dye?: Dye; led: string; children: ReactElement }) {
  return <g className="worn" key={dye ?? "o"}>{dye ? tinted(children, DYES[dye], led) : children}</g>;
}
function tinted(node: ReactNode, d: { hue: number; sat: number; lum: number }, led: string): ReactNode {
  return Children.map(node, (c) => {
    if (!isValidElement<{ fill?: unknown; stroke?: unknown; children?: ReactNode }>(c)) return c;
    const p = c.props, next: Record<string, unknown> = {};
    for (const k of ["fill", "stroke"] as const) { const v = p[k]; if (typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v) && v !== led) next[k] = dyeColor(v, d); }
    return cloneElement(c, next, p.children === undefined ? undefined : tinted(p.children, d, led));
  });
}

/** Marca en las mejillas, pintada como el resto: plano y con contorno suave. */
function CheekMark({ id, l, r, dark }: { id: Mark; l: { x: number; y: number }; r: { x: number; y: number }; dark: boolean }) {
  const ink = dark ? "#e9d6bd" : "#6a4433";
  if (id === "pecas") return <g className="worn" fill={ink} opacity="0.6">{[l, r].map((p, i) => <g key={i}><circle cx={p.x - 5} cy={p.y - 1} r="1.3" /><circle cx={p.x} cy={p.y + 2} r="1.3" /><circle cx={p.x + 5} cy={p.y - 1.5} r="1.3" /></g>)}</g>;
  if (id === "rayas") return <g className="worn" stroke="#c8553d" strokeWidth="2.4" strokeLinecap="round">{[l, r].map((p, i) => <path key={i} d={`M${p.x - 6} ${p.y - 2.5}h12M${p.x - 5} ${p.y + 2.5}h10`} />)}</g>;
  if (id === "corazon") return <path className="worn" transform={`translate(${r.x} ${r.y}) rotate(8)`} d="M0 6C-9 0 -7 -6.500 -3 -6C-1 -5.800 0 -4 0 -3C0 -4 1 -5.800 3 -6C7 -6.500 9 0 0 6Z" fill="#c8553d" stroke="#8f3a27" strokeWidth="1.2" strokeLinejoin="round" />;
  if (id === "estrella") return <path className="worn" transform={`translate(${r.x} ${r.y}) rotate(-8)`} d="M0 -7L2 -2.300L7 -2.100L3 1.100L4.400 6L0 3.200L-4.400 6L-3 1.100L-7 -2.100L-2 -2.300Z" fill="#e2b34a" stroke="#8a6217" strokeWidth="1.2" strokeLinejoin="round" />;
  return <g className="worn" transform={`translate(${l.x} ${l.y}) rotate(-22)`}><rect x="-9" y="-3.600" width="18" height="7.200" rx="3.600" fill="#ecc9a4" stroke="#a87b56" strokeWidth="1.2" /><rect x="-3" y="-3.600" width="6" height="7.200" fill="#f8e6cf" /><path d="M-1 -1h.1M1 1h.1M-1 1h.1M1 -1h.1" stroke="#a87b56" strokeWidth="1.100" strokeLinecap="round" /></g>;
}
