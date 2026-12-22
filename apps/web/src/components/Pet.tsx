/**
 * La mascota: su dibujo por piezas (scripts/trace-pets), la cara (pet/Face), la ropa (pet/Wear) y el cyberware (pet/Cyber), movidos con muelles.
 * Todo va en las unidades del dibujo (unos 800 × 1200); el grupo exterior lo lleva a una caja de 200 con los pies en y = 191.
 */
import { memo, useCallback, useEffect, useId, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import type { Mood, SpeciesId } from "@nko/core";
import { Spring, power, prefersReducedMotion, nextFrame } from "../hooks/spring";
import type { Look } from "../look";
import { mix, shade } from "./color";
import { BODY, flipArmOf, freeArm, n1, skull, type Body, type Part, type PartId, type Pt, type Sprite } from "./pet/anatomy";
import { REACH, mienOfAct, poseOf, type Act } from "./pet/acts";
import { CyberArm, CyberBack, CyberHead, CyberLeg, CyberNeck, CyberOver, CyberTail, CyberTorso, gillsLit, type CyberSet } from "./pet/Cyber";
import { Face, mienOf, type Mien } from "./pet/Face";
import { WearArm, WearEyes, WearHat, WearNeck, WearOver, WearTorso, chinLine, needsChin, type Ctx } from "./pet/Wear";

export type { Act, Mien, CyberSet };
export interface PetProps {
  species: SpeciesId;
  fur: string;
  belly: string;
  accent: string;
  coatId: string;
  mood: Mood;
  look: Look;
  /** Ranuras con cyberware equipado; si se da la rareza, el metal toma su tono. */
  cyber: CyberSet;
  /** Cambia para provocar una reacción (clic, comer…). */
  poke?: number;
  reaction?: "eat" | "pet" | "hit" | "jump" | "notice" | null;
  /** Gesto en curso (peleas, historia, andar). `actKey` lo repite desde el principio aunque sea el mismo. */
  act?: Act | null;
  actKey?: number;
  /** Hacia dónde actúa: 1 derecha, −1 izquierda. */
  dir?: 1 | -1;
  /** Expresión forzada (diálogos, cinemáticas). */
  mien?: Mien | null;
  size?: number;
  className?: string;
  style?: CSSProperties;
  /** No sigue el cursor (miniaturas). */
  still?: boolean;
  /** Retrato: se pinta una vez y no se anima. Para listas con muchas mascotas. */
  frozen?: boolean;
  title?: string;
  /** Color del entorno: tiñe sombra y pelaje para que la mascota viva en la escena. */
  ambient?: string;
  /** De dónde viene la luz: -1 izquierda, 1 derecha. */
  light?: -1 | 1;
  /** Cuánto se tiñe el pelaje con el color del entorno (0-0.3). */
  grade?: number;
  /** Sale en una escena a pantalla completa (las de la habitación se paran mientras). */
  stage?: boolean;
  /** En modo foco lleva una hachimaki (cinta de estudiar). */
  focusing?: boolean;
}

const SPRITES = import.meta.glob<Sprite>("../pets/*.json", { import: "default" });
const cache = new Map<string, Sprite>();
function useSprite(species: string, coat: string): Sprite | undefined {
  const key = `../pets/${species}-${coat}.json`, [, force] = useState(0);
  useEffect(() => {
    if (cache.has(key) || !SPRITES[key]) return;
    let live = true;
    SPRITES[key]!().then((d) => { cache.set(key, d); if (live) force((n) => n + 1); });
    return () => { live = false; };
  }, [key]);
  return cache.get(key);
}

/** Monta sus hijos unos fotogramas después: una rejilla de mascotas entra de una en una y no bloquea la puerta ni la cámara. */
export function Stagger({ i, children }: { i: number; children: ReactNode }) {
  const [on, setOn] = useState(false);
  useEffect(() => { let n = 16 + i * 5, id = 0; const f = () => { if (n-- > 0) id = requestAnimationFrame(f); else setOn(true); }; id = requestAnimationFrame(f); return () => cancelAnimationFrame(id); }, []);
  return on ? <>{children}</> : null;
}

/** Cuerpo algo más ancho y bajo que la hoja de referencia: más rechoncho. */
const squat = (sp: SpeciesId) => (sp === "hamster" ? [1.1, 0.95] as const : [1.12, 0.93] as const);
const rot = (d: number, p: Pt) => `rotate(${d.toFixed(2)} ${p[0]} ${p[1]})`;
type Limb = "head" | "armL" | "armR" | "legL" | "legR" | "tail" | "earL" | "earR" | "eyeL" | "eyeR" | "jaw" | "cheeks" | "lens" | "prop" | "bell" | "scarf";

export const Pet = memo(function Pet(p: PetProps) {
  const svg = useRef<SVGSVGElement>(null), root = useRef<SVGGElement>(null), shadow = useRef<SVGEllipseElement>(null), g = useRef<Partial<Record<Limb, SVGGElement | null>>>({});
  const uid = useId().replace(/[^\w-]/g, ""), spr = useSprite(p.species, p.coatId), B = BODY[p.species];
  const refs = useRef<Partial<Record<Limb, (el: SVGGElement | null) => void>>>({}), ref = useCallback((k: Limb) => (refs.current[k] ??= (el) => { g.current[k] = el; }), []);
  const now = useRef({ ...p, at: 0 }), first = now.current.act !== p.act || now.current.actKey !== p.actKey;
  now.current = { ...p, at: first ? performance.now() : now.current.at };

  // Al terminar un gesto, el brazo suelto se queda hasta que baja del todo.
  const [loose, setLoose] = useState<Act | null>(null); useEffect(() => { if (p.act) { setLoose(p.act); return; } const t = setTimeout(() => setLoose(null), 520); return () => clearTimeout(t); }, [p.act]);

  const springs = useRef({
    gx: new Spring(0, 120, 16), gy: new Spring(0, 120, 16), hx: new Spring(0, 45, 11), hy: new Spring(0, 45, 11), // la cabeza sigue a los ojos con retraso
    sq: new Spring(1, 260, 14), hop: new Spring(0, 200, 16), tilt: new Spring(0, 90, 12), cheek: new Spring(1, 220, 12), ear: new Spring(0, 160, 9), lag: new Spring(0, 70, 7),
    aL: new Spring(0, 210, 17), aR: new Spring(0, 210, 17), lL: new Spring(0, 240, 20), lR: new Spring(0, 240, 20), x: new Spring(0, 230, 19), y: new Spring(0, 230, 18), roll: new Spring(0, 200, 17), nod: new Spring(0, 140, 14),
  });

  useEffect(() => {
    if (!p.poke) return;
    const s = springs.current, r = now.current.reaction;
    if (r === "notice") { s.sq.kick(-1.2); s.cheek.kick(3); s.tilt.kick(28); s.ear.kick(90); }
    else if (r === "hit") { s.sq.kick(-3); s.tilt.kick(-80); s.ear.kick(-160); s.aL.kick(420); s.aR.kick(420); }
    else if (r === "eat") { s.cheek.kick(9); s.sq.kick(-1.5); }
    else { s.sq.kick(-4.5); s.hop.kick(-260); s.tilt.kick(40 * (Math.random() > 0.5 ? 1 : -1)); s.ear.kick(120); s.aL.kick(260); s.aR.kick(260); }
  }, [p.poke]);

  useEffect(() => {
    if (!spr) return;
    const s = springs.current, sp = p.species, still = !!p.frozen, reduce = prefersReducedMotion(), earAt = ((): [Pt, Pt] => { const y = sp === "axolotl" ? 330 : B.crown + 50, [l, r] = skull(sp, y); return [[l + 24, y], [r - 24, y]]; })(), hipT: Pt = B.tail?.path[0] ?? B.rump, neck: Pt = [B.axis, B.chin[4]![1] - 26];

    const was = new WeakMap<Element, string>(); // solo se toca lo que ha cambiado: el navegador no repinta de más
    /** Lleva el valor de los muelles al dibujo. */
    const draw = (t: number, breath: number, wag: number, lid: number) => {
      const sq = s.sq.value, sy = sq + breath, sx = 1 + (1 - sq) * 0.6 - breath * 0.5, hop = Math.min(0, s.hop.value * 0.1) + s.y.value, set = (k: Limb, v: string) => { const el = g.current[k]; if (el && was.get(el) !== v) { was.set(el, v); el.setAttribute("transform", v); } };
      root.current?.setAttribute("transform", `translate(${(100 + s.x.value).toFixed(2)} ${(190 + hop).toFixed(2)}) rotate(${s.roll.value.toFixed(2)}) scale(${sx.toFixed(4)} ${sy.toFixed(4)}) translate(-100 -190)`);
      const sh = 1 + Math.min(0, hop) / 60; shadow.current?.setAttribute("transform", `translate(${(100 + s.x.value).toFixed(2)} 192) scale(${(sx * sh).toFixed(3)} ${sh.toFixed(3)}) translate(-100 -192)`);
      set("head", `translate(${(s.hx.value * 7).toFixed(1)} ${(s.hy.value * 6 - breath * 160).toFixed(1)}) ${rot(s.tilt.value * 0.5 + s.nod.value, neck)}`);
      // Los brazos respiran con el pecho y se quedan un poco atrás cuando el cuerpo se mueve.
      set("armL", rot(s.aL.value + breath * 90 - s.lag.value * 0.5, B.arm.a)); set("armR", rot(-(s.aR.value + breath * 90) - s.lag.value * 0.5, B.armR.a));
      set("legL", rot(s.lL.value, B.leg.a)); set("legR", rot(-s.lR.value, B.legR.a));
      set("tail", rot(wag - s.lag.value, hipT)); set("earL", rot(-s.ear.value * 0.12 - s.lag.value * 0.25 + (sp === "axolotl" ? wag * 0.35 : 0), earAt[0])); set("earR", rot(s.ear.value * 0.12 - s.lag.value * 0.25 - (sp === "axolotl" ? wag * 0.35 : 0), earAt[1]));
      const gx = s.gx.value * 9, gy = s.gy.value * 6.5, eye = `translate(${gx.toFixed(1)} ${gy.toFixed(1)}) scale(1 ${lid.toFixed(3)})`; set("eyeL", eye); set("eyeR", eye); set("lens", `translate(${(gx * 0.7).toFixed(1)} ${(gy * 0.7).toFixed(1)})`);
      const [a, b] = spr.eyes, cx = a && b ? (a.x + b.x) / 2 : B.axis, cy = a ? a.y + a.ry * 2 : 450; set("cheeks", `translate(${n1(cx)} ${n1(cy)}) scale(${s.cheek.value.toFixed(3)}) translate(${n1(-cx)} ${n1(-cy)})`);
      const { mien, act, reaction } = now.current, chew = reaction === "eat" || act === "eat", talk = act === "talk" || mien === "talk"; g.current.jaw?.setAttribute("transform", `scale(1 ${talk && !reduce && !still ? (0.4 + Math.abs(Math.sin(t / 74) * Math.sin(t / 193 + 1)) * 0.75).toFixed(2) : chew ? (0.5 + Math.abs(Math.sin(t / 90)) * 0.5).toFixed(2) : "1"})`);
      const bell = svg.current?.querySelector(".suzu-bell"); if (bell) bell.setAttribute("transform", `rotate(${(-s.tilt.value * 1.4 + s.hop.value * 0.12 - s.lag.value * 2).toFixed(2)})`);
      const tie = svg.current?.querySelector(".scarf-tail"); if (tie) tie.setAttribute("transform", `rotate(${(-s.lag.value * 1.6 + s.hop.value * 0.05 + (reduce || still ? 0 : Math.sin(t / 900) * 2)).toFixed(2)})`);
      if (g.current.prop) g.current.prop.style.opacity = Math.max(Math.abs(s.aL.value), Math.abs(s.aR.value)) > 26 ? "0" : "1";
    };
    const aim = (t: number) => { const c = now.current, q = poseOf(c.act, t - c.at, sp, c.dir ?? 1, still || reduce); s.aL.target = q.aL; s.aR.target = q.aR; s.lL.target = q.lL; s.lR.target = q.lR; s.x.target = q.x; s.y.target = q.y; s.roll.target = q.roll; s.nod.target = q.head; };
    if (still) { aim(performance.now()); for (const k of Object.values(s)) k.value = k.target; draw(0, 0, 0, 1); return; }

    // Fuera de cuadro (la cámara está en otro objeto) no se repinta.
    let seen = true; const io = typeof IntersectionObserver === "undefined" ? null : new IntersectionObserver(([e]) => { seen = e!.isIntersecting; }); if (svg.current) io?.observe(svg.current);
    let stop: () => void = () => {}, last = performance.now(), nextBlink = last + 1500 + Math.random() * 3000, lastPointer = last, nextHop = last + 4000, nextIdle = last + 9000 + Math.random() * 8000, nextEar = last + 3000 + Math.random() * 5000, blinkStart = -1, blinkK = 1, px = 0, py = 0, x0 = 0, calm = false;
    let wander = { x: 0, y: 0, until: 0 }, glance = { x: 0, y: 0, until: 0 }; const seed = Math.random() * 1000, later: number[] = [], then = (f: () => void, ms: number) => later.push(window.setTimeout(f, ms));

    const onMove = (e: { clientX: number; clientY: number }) => {
      if (p.still || !svg.current) return;
      const r = svg.current.getBoundingClientRect(), dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height * 0.38), d = Math.hypot(dx, dy) || 1, k = Math.min(1, d / (now.current.look.temper === "curiosa" ? 170 : 260));
      px = (dx / d) * k; py = (dy / d) * k; lastPointer = performance.now();
    };
    // En el escritorio, Electron manda la posición del cursor aunque la ventana no reciba el ratón.
    const onCursor = (e: Event) => { const c = (e as CustomEvent<{ x: number; y: number }>).detail; onMove({ clientX: c.x, clientY: c.y }); };
    // Mirada dirigida: al abrir un objeto de la habitación, la mascota lo mira un momento.
    const onLook = (e: Event) => {
      const d = (e as CustomEvent<{ x: number; y: number }>).detail; if (p.still || !svg.current || !d) return;
      const r = svg.current.getBoundingClientRect(), dx = d.x - (r.left + r.width / 2), dy = d.y - (r.top + r.height * 0.38), n = Math.hypot(dx, dy) || 1;
      glance = { x: dx / n, y: (dy / n) * 0.7, until: performance.now() + 1400 }; s.tilt.kick(Math.sign(dx) * 40);
    };
    window.addEventListener("pointermove", onMove, { passive: true }); window.addEventListener("nko:cursor", onCursor); window.addEventListener("nko:look", onLook);

    const frame = (t: number) => {
      // Quieta y respirando le bastan 30 fps; en cuanto algo se mueve de verdad, todos los fotogramas.
      if (calm && t - last < 30) { stop = nextFrame(frame); return; }
      const dt = Math.min(0.05, (t - last) / 1000); last = t;
      if (!seen || (power.covered && !now.current.stage)) { stop = nextFrame(frame); return; }
      const { mood, look, act, dir } = now.current, temper = look.temper ?? "tranquila", sleeping = mood === "sleeping", busy = !!act;
      // Mirada: al rival o por donde anda; si no, el cursor, o vagabundeo si lleva rato quieto.
      let tx = px, ty = py;
      if (p.still || t - lastPointer > 3500) { if (t > wander.until) wander = { x: (Math.random() * 2 - 1) * 0.8, y: (Math.random() * 2 - 1) * 0.4, until: t + 1200 + Math.random() * 2600 }; tx = wander.x; ty = wander.y; }
      if (t < glance.until) { tx = glance.x; ty = glance.y; }
      if (dir && busy) { tx = dir * 0.9; ty = 0; }
      if (sleeping) { tx = 0; ty = 0.3; }
      s.gx.target = tx; s.gy.target = ty; s.hx.target = s.gx.value; s.hy.target = s.gy.value; s.tilt.target = sleeping ? 7 : tx * 7; aim(t);

      if (!reduce && !busy && !sleeping) {
        // Saltitos de alegría.
        if ((mood === "happy" || (temper === "inquieta" && mood !== "sad")) && t > nextHop) { s.hop.kick(temper === "inquieta" ? -170 : -140); s.sq.kick(-2); s.aL.kick(150); s.aR.kick(150); nextHop = t + (temper === "inquieta" ? 2600 : 5000) + Math.random() * 6000; }
        if (t > nextEar) { s.ear.kick(Math.random() < 0.5 ? 170 : -150); nextEar = t + 3500 + Math.random() * 7000; }
        // Gestos sueltos: mirar alrededor, estirarse o sacudirse, según el carácter.
        if (t > nextIdle && t - lastPointer > 2000) {
          const k = Math.random(), quick = temper === "inquieta";
          if (temper === "dormilona" && k < 0.5) { blinkStart = t; blinkK = 7; s.sq.kick(1.2); nextIdle = t + 16000 + Math.random() * 16000; }
          else if (temper === "curiosa" && k < 0.6) { wander = { x: Math.random() < 0.5 ? -1 : 1, y: -0.4, until: t + 1100 }; s.tilt.kick(Math.sign(wander.x) * 80); nextIdle = t + 6000 + Math.random() * 6000; }
          else {
            if (k < 0.35) { wander = { x: -0.9, y: 0.1, until: t + 700 }; then(() => { wander = { x: 0.9, y: 0.1, until: performance.now() + 800 }; }, 700); }
            else if (k < 0.65) { s.sq.kick(1.6); s.hop.kick(-40); s.aL.kick(330); s.aR.kick(330); }
            else { s.tilt.kick(70); then(() => s.tilt.kick(-110), 120); then(() => s.tilt.kick(60), 240); }
            nextIdle = t + (quick ? 6000 : 12000) + Math.random() * (quick ? 6000 : 14000);
          }
        }
      }
      // Lo que cuelga (orejas, cola, bufanda) llega tarde: sigue al cuerpo con retraso.
      const vx = s.x.value + s.roll.value * 0.6; s.lag.kick((vx - x0) * 9); x0 = vx;
      for (const k of Object.values(s)) k.step(dt);

      // Respiración asimétrica: inspira más rápido de lo que espira.
      const bp = (t / (sleeping ? 5600 : 3300)) % 1, bw = bp < 0.4 ? Math.sin((bp / 0.4) * Math.PI / 2) : Math.cos(((bp - 0.4) / 0.6) * Math.PI / 2), breath = reduce ? 0 : (bw - 0.5) * 2 * (sleeping ? 0.025 : 0.014);
      // Parpadeo: cierre rápido, apertura más lenta, a veces doble.
      if (!sleeping && t > nextBlink) { blinkStart = t; nextBlink = t + (Math.random() < 0.2 ? 260 : 2200 + Math.random() * 4200); }
      let lid = 1; if (blinkStart >= 0) { const e = t - blinkStart, k = blinkK; lid = e < 55 * k ? 1 - e / (55 * k) : e < 75 * k ? 0 : e < 175 * k ? (e - 75 * k) / (100 * k) : 1; if (e >= 175 * k) { blinkStart = -1; blinkK = 1; } }
      // Dos ondas que no se repiten igual: la cola no parece un metrónomo.
      const tt = t + seed, wag = reduce ? 0 : (Math.sin(tt / 640) * 0.7 + Math.sin(tt / 1730 + 1.3) * 0.3) * (sleeping ? 1 : mood === "happy" ? 5 : mood === "sad" ? 1.5 : 3);
      calm = !busy && blinkStart < 0 && !now.current.reaction && now.current.mien !== "talk" && Object.values(s).every((k) => Math.abs(k.velocity) < 0.6);
      draw(t, breath, wag, sleeping ? 1 : Math.max(0.1, lid));
      stop = nextFrame(frame);
    };
    stop = nextFrame(frame);
    return () => { stop(); io?.disconnect(); later.forEach(clearTimeout); window.removeEventListener("pointermove", onMove); window.removeEventListener("nko:cursor", onCursor); window.removeEventListener("nko:look", onLook); };
  }, [spr, p.still, p.frozen, p.species, p.frozen && p.act, p.frozen && p.dir]);

  const mien: Mien = p.mien ?? (p.reaction === "eat" ? "yum" : p.reaction === "pet" ? "bliss" : p.reaction === "hit" ? "hurt" : p.reaction === "jump" ? "joy" : p.act && mienOfAct[p.act]) ?? mienOf(p.mood), on = p.act ?? loose, arms = !on ? "rest" : REACH.has(on) ? "reach" : "free";
  const amb = p.ambient ?? "#a9d4c1", size = p.size ?? 220, k = spr ? Math.min(184 / (spr.bot - spr.top), 214 / spr.w) : 0.15, [bx, by] = squat(p.species);
  return (
    <svg ref={svg} viewBox="-10 -10 220 220" width={size} height={size} className={p.className} style={p.style} role="img" aria-label={p.title ?? "mascota"}>
      <radialGradient id={`${uid}-sh`}><stop offset="0.35" stopColor={mix("#000000", amb, 0.3)} stopOpacity="0.4" /><stop offset="1" stopColor={mix("#000000", amb, 0.3)} stopOpacity="0" /></radialGradient>
      <ellipse ref={shadow} className="pet-shadow" cx={100 - (p.light ?? -1) * 4} cy="192" rx={Math.min(78, B.w * k * 0.58)} ry="10" fill={`url(#${uid}-sh)`} />
      {spr && <g ref={root}><g transform={`translate(100 191) scale(${bx} ${by}) translate(${n1(-spr.w * k / 2)} ${n1(-spr.bot * k)}) scale(${k.toFixed(5)})`}><Rig species={p.species} fur={p.fur} look={p.look} cyber={p.cyber} mood={p.mood} spr={spr} uid={uid} limb={ref} grade={p.grade} ambient={p.ambient} focusing={p.focusing} mien={mien} arms={arms} /></g></g>}
      {spr && p.mood === "sleeping" && <g className="zzz" fill="none" stroke={spr.line} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M150 22 h10 l-10 10 h10" /><path d="M166 6 h7 l-7 7 h7" opacity="0.7" /></g>}
    </svg>
  );
});

/** El dibujo, de atrás hacia delante. Cada grupo con `limb` lo mueve Pet; solo se vuelve a montar si cambia lo que se ve. */
const Rig = memo(function Rig({ spr, uid, limb, arms, mien, ...p }: Pick<PetProps, "species" | "fur" | "look" | "cyber" | "mood" | "grade" | "ambient" | "focusing"> & { spr: Sprite; uid: string; arms: "rest" | "free" | "reach"; mien: Mien; limb: (k: Limb) => (el: SVGGElement | null) => void }) {
  const sp = p.species, base = BODY[sp], b: Body = arms === "reach" && base.reach ? { ...base, arm: base.reach, armR: flipArmOf(base, base.reach) } : base, free = arms !== "rest", { look, mood } = p, tint = (c: string) => (p.grade ? mix(c, p.ambient ?? c, p.grade) : c), line = tint(spr.line), cy: CyberSet = look.showCyberware ? p.cyber : {};
  const parts = useMemo(() => { const { armL, armR } = spr.parts; return free && armL && armR ? { ...spr.parts, armL: freeArm(b.arm, armL, spr.line), armR: freeArm(b.armR, armR, spr.line) } : spr.parts; }, [spr, free, b]);
  const c: Ctx = { sp, b, line, led: look.led, uid, parts, eyes: spr.eyes, look, focusing: p.focusing, asleep: mood === "sleeping" };
  const part = (id: PartId) => { const q = parts[id]; return q ? <Shape q={q} line={line} tint={tint} /> : null; };
  const mud = shade(p.fur, -0.55), ears = (["earL", "earR"] as const).map((e) => <g key={e} ref={limb(e)}>{gillsLit(c, cy) && spr.parts[e] && <path d={spr.parts[e].s} fill={look.led} stroke={look.led} strokeWidth="26" strokeLinejoin="round" opacity="0.4" className="led-pulse" />}{part(e)}</g>);
  return (
    <>
      <g ref={limb("tail")}>{part("tail")}<CyberTail c={c} cy={cy} /><CyberBack c={c} cy={cy} /></g>
      {part("torso")}
      {(["legL", "legR"] as const).map((l) => <g key={l} ref={limb(l)}>{part(l)}<CyberLeg c={c} cy={cy} side={l} /></g>)}
      {mood === "dirty" && <g fill={mud} opacity="0.45"><ellipse cx={b.axis - 70} cy={b.hem - 60} rx="38" ry="20" /><ellipse cx={b.axis - 18} cy={b.hem - 36} rx="15" ry="10" /><ellipse cx={b.axis + 88} cy={b.hem - 150} rx="26" ry="15" /></g>}
      <CyberTorso c={c} cy={cy} /><WearTorso c={c} />
      {(["armL", "armR"] as const).map((a) => <g key={a} ref={limb(a)}>{part(a)}<WearArm c={c} side={a} /><CyberArm c={c} cy={cy} side={a} /></g>)}
      {free && !look.body && !cy.arms && !cy.skeleton && spr.parts.torso && <><clipPath id={`${uid}-t`}><path d={spr.parts.torso.i} /></clipPath><g clipPath={`url(#${uid}-t)`}>{([["armL", b.arm], ["armR", b.armR]] as const).map(([k, a]) => <circle key={k} cx={a.a[0]} cy={a.a[1]} r={a.w[0] * 1.1 + 3} fill={tint(spr.parts[k]?.f ?? spr.fur)} />)}</g></>}
      {spr.parts.prop && <g ref={limb("prop")} className="pet-prop">{part("prop")}</g>}
      <CyberNeck c={c} cy={cy} /><WearNeck c={c} />
      <g ref={limb("head")}>
        {part("head")}{(needsChin(look) || cy.nervous || cy.skeleton) && <path d={chinLine(sp)} fill="none" stroke={line} strokeWidth="15" strokeLinecap="round" />}
        {mood === "dirty" && <g fill={mud} opacity="0.45"><ellipse cx={b.axis - 150} cy={b.band + 10} rx="30" ry="17" /><ellipse cx={b.axis + 172} cy={b.mouth.y - 8} rx="22" ry="14" /><ellipse cx={b.axis + 134} cy={b.mouth.y + 22} rx="10" ry="8" /></g>}
        <Face body={b} eyes={spr.eyes} line={line} look={look} mien={mien} eyeL={limb("eyeL")} eyeR={limb("eyeR")} jaw={limb("jaw")} cheeks={limb("cheeks")} uid={uid} busyR={!!cy.ocular || look.eyes === "parche-optico"} />
        <CyberHead c={c} cy={cy} lens={limb("lens")} /><WearEyes c={c} /><WearHat c={c} />
        {ears}<CyberOver c={c} cy={cy} /><WearOver c={c} />
      </g>
    </>
  );
});

function Shape({ q, line, tint }: { q: Part; line: string; tint: (c: string) => string }) {
  const f = tint(q.f);
  return <><path d={q.s} fill={line} fillRule="evenodd" /><path d={q.i} fill={f} fillRule="evenodd" stroke={f} strokeWidth="2.4" />{q.l.map((l, i) => <path key={i} d={l.d} fill={tint(l.f)} fillRule="evenodd" stroke={tint(l.f)} strokeWidth="2.4" />)}</>;
}
