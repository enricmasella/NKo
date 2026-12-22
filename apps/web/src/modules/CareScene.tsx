/** Cuidarla con las manos, a pantalla completa: darle de comer en la mesa, bañarla frotando y jugar en el patio. */
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { dayKey, tasteOf, type Taste } from "@nko/core";
import { useStore, type CareMode } from "../store";
import { content, coatOf } from "../content";
import { installed, wareOf } from "../ware";
import { ItemArt } from "../components/ItemArt";
import { Pet, type Act, type Mien } from "../components/Pet";
import { prefersReducedMotion } from "../hooks/spring";
import { Set as Stage, preloadScene, type Camera } from "../stage/Set";
import { sfx } from "../stage/sfx";
import { useCover } from "../stage/cover";

const SCENE = { eat: "mesa", bath: "bano", play: "patio" } as const;
const AMB = { eat: "#c08a56", bath: "#c9d6cf", play: "#d8c79a" } as const;
const TITLE = { eat: "A la mesa", bath: "Hora del baño", play: "Al patio" } as const;
interface Pose { act: Act | null; mien: Mien | null; key: number; dir: 1 | -1 }

export default function CareScene() {
  const mode = useStore((s) => s.careMode)!, close = useStore((s) => s.closeCare), cam = useRef<Camera>(null), box = useRef<HTMLElement>(null), [ready, setReady] = useState(false);
  useCover(true);
  useEffect(() => { let on = true; void preloadScene(SCENE[mode]).then(() => { if (on) { setReady(true); cam.current?.to(0, -0.02, 1.1, true); requestAnimationFrame(() => cam.current?.to(0, 0, 1)); } }); box.current?.focus({ preventScroll: true }); return () => { on = false; }; }, [mode]);
  useEffect(() => { const f = (e: KeyboardEvent) => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(); } else if (/^[1-8]$/.test(e.key)) e.stopPropagation(); }; window.addEventListener("keydown", f, true); return () => window.removeEventListener("keydown", f, true); }, []);
  const View = mode === "eat" ? Eat : mode === "bath" ? Bath : Play;
  return createPortal(
    <section ref={box} tabIndex={-1} className="caring" role="dialog" aria-modal aria-label={TITLE[mode]} data-mode={mode} data-ready={ready || undefined}>
      <View cam={cam} />
      <button className="btn sm caring-x" onClick={close}>salir</button>
    </section>, document.body);
}

function useMe() { const pet = useStore((s) => s.pet)!, look = useStore((s) => s.look), c = coatOf(pet.species, pet.coat), ware = useMemo(() => wareOf(installed(pet.build)), [pet.build]), mine = useMemo(() => ({ ...look, temper: "tranquila" as const }), [look]); return { pet, look: mine, c, ware }; }
function usePose(): [Pose, (act: Act | null, mien?: Mien | null, dir?: 1 | -1) => void] { const [p, set] = useState<Pose>({ act: null, mien: null, key: 0, dir: 1 }); return [p, useCallback((act, mien = null, dir) => set((x) => (x.act === act && x.mien === mien && (dir ?? x.dir) === x.dir && act === "walk" ? x : { act, mien, key: x.key + 1, dir: dir ?? x.dir })), [])]; }
const pause = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

// ---------- comer ----------
const VERDICT: Record<Taste, string[]> = { love: ["¡Es lo que más me gusta del MUNDO!", "¿Queda más? ¿Queda mucho más?", "Podría vivir solo de esto."], like: ["Mmm. Rico.", "Gracias. Lo necesitaba.", "¡A la barriga!"], meh: ["Me lo como porque me lo das tú.", "Sabe a… esfuerzo.", "Bueno. Comida es."] };
const pickOne = (l: string[]) => l[Math.floor(Math.random() * l.length)]!;

function Eat({ cam }: { cam: React.RefObject<Camera | null> }) {
  const { pet, look, c, ware } = useMe(), dispatch = useStore((s) => s.dispatch), learn = useStore((s) => s.learnTaste), tasted = useStore((s) => s.tasted), openShop = useStore((s) => s.setModule), close = useStore((s) => s.closeCare);
  const [pose, setPose] = usePose(), [say, setSay] = useState("¿Qué hay para comer?"), [busy, setBusy] = useState(false), [held, setHeld] = useState<{ id: string; x: number; y: number; near: boolean } | null>(null), [bite, setBite] = useState<{ id: string; n: number } | null>(null), body = useRef<HTMLDivElement>(null), live = useRef(true);
  useEffect(() => { live.current = true; return () => { live.current = false; }; }, []);
  const food = content.shop.filter((i) => (i.kind === "food" || i.kind === "treat") && (pet.inventory[i.id] ?? 0) > 0);
  const mouth = () => { const r = body.current!.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height * 0.43, r: r.width * 0.24 }; };
  const feed = async (id: string) => {
    const it = content.shop.find((i) => i.id === id)!, t = tasteOf(pet.id, it, content), st = useStore.getState().pet!.care.stats; if (busy) return;
    if (st.hunger >= 97 && (it.effect.hunger ?? 0) > (it.effect.energy ?? 0)) { setPose("wave", "bored"); setSay("No me cabe ni un fideo."); sfx.miss(); await pause(1300); if (live.current) setPose(null); return; }
    setBusy(true); setSay(""); cam.current?.to(0, -0.05, 1.22);
    for (let n = 0; n < 4; n++) {
      setBite({ id, n }); setPose("eat", n === 0 ? "joy" : t === "meh" ? "bored" : "yum"); await pause(n === 0 ? 340 : 430); if (!live.current) return;
      const s = cam.current?.size(); if (n < 3 && s) { sfx.munch(); cam.current?.fx?.chips(s.w / 2, s.h * 0.83 - body.current!.offsetWidth * 0.5, 4, ["#e0a052", "#f6cf8c"], body.current!.offsetWidth * 0.022, 0, 560); }
    }
    setBite(null); if (!dispatch({ type: "use", itemId: id })) { setBusy(false); return; }
    learn(id); const s = cam.current?.size(), w = body.current!.offsetWidth;
    if (t === "love") { setPose("cheer", "bliss"); sfx.win(); if (s) cam.current?.fx?.hearts(s.w / 2, s.h * 0.83 - w * 0.6, w * 0.7); } else if (t === "meh") { setPose(null, "bored"); sfx.lose(); } else { setPose("wave", "soft"); sfx.tap(); }
    setSay(pickOne(VERDICT[t])); await pause(1700); if (!live.current) return; setPose(null); cam.current?.to(0, 0, 1); setBusy(false);
  };
  const down = (id: string) => (e: React.PointerEvent) => {
    if (busy || e.button) return; const x0 = e.clientX, y0 = e.clientY; let moved = false; const near = (x: number, y: number) => { const m = mouth(); return Math.hypot(x - m.x, y - m.y) < m.r * 1.5; };
    const move = (v: PointerEvent) => { if (!moved && Math.hypot(v.clientX - x0, v.clientY - y0) < 8) return; moved = true; const k = near(v.clientX, v.clientY); setHeld({ id, x: v.clientX, y: v.clientY, near: k }); setPose(null, k ? "talk" : "joy"); };
    const up = (v: PointerEvent) => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); window.removeEventListener("pointercancel", up); setHeld(null); if (!moved) return; block.current = true; setTimeout(() => { block.current = false; }, 60); if (v.type === "pointerup" && near(v.clientX, v.clientY)) void feed(id); else setPose(null); };
    window.addEventListener("pointermove", move); window.addEventListener("pointerup", up); window.addEventListener("pointercancel", up);
  };
  const block = useRef(false), full = Math.round(pet.care.stats.hunger);
  return <>
    <Stage id="mesa" cam={cam} className="caring-set">
      <div ref={body} className="cared"><Pet stage species={pet.species} fur={c.fur} belly={c.belly} accent={c.accent} coatId={c.id} mood="ok" look={look} cyber={ware} size={100} still={!!held} act={pose.act} actKey={pose.key} mien={pose.mien} ambient={AMB.eat} grade={0.12} title={pet.name} />
        {bite && <span className="bite" data-n={bite.n}><ItemArt id={bite.id} size="100%" /></span>}</div>
    </Stage>
    <Hud label="hambre" v={full} />
    {say && <p className="caring-say" key={say} aria-live="polite">{say}</p>}
    <div className="caring-dock">
      {food.length ? <><p className="caring-tip">Arrástrale la comida a la boca, o tócala.</p><div className="larder">{food.map((i) => { const k = tasted.includes(i.id) ? tasteOf(pet.id, i, content) : null; return <button key={i.id} className="dish" disabled={busy} data-held={held?.id === i.id || undefined} onPointerDown={down(i.id)} onClick={() => { if (!block.current) void feed(i.id); }}><ItemArt id={i.id} size={64} /><span>{i.name}</span><small>{k === "love" ? "le encanta" : k === "meh" ? "no le hace gracia" : k ? "le gusta" : "aún no la ha probado"}</small><b className="mono num">{pet.inventory[i.id]}</b></button>; })}</div></>
        : <div className="caring-empty"><p>La despensa está vacía.</p><button className="btn primary" onClick={() => { close(); openShop("shop"); }}>ir a la tienda</button></div>}
    </div>
    {held && <span className="held" data-near={held.near || undefined} style={{ transform: `translate(${held.x}px, ${held.y}px)` }} aria-hidden><ItemArt id={held.id} size={92} /></span>}
  </>;
}

// ---------- bañar ----------
const SPOTS: [number, number][] = [[0.36, 0.3], [0.65, 0.27], [0.5, 0.56], [0.36, 0.68], [0.64, 0.7], [0.5, 0.82]];
function Bath({ cam }: { cam: React.RefObject<Camera | null> }) {
  const { pet, look, c, ware } = useMe(), dispatch = useStore((s) => s.dispatch), close = useStore((s) => s.closeCare), body = useRef<HTMLDivElement>(null), cv = useRef<HTMLCanvasElement>(null);
  const count = useMemo(() => Math.max(3, Math.min(6, 3 + Math.round((100 - pet.care.stats.hygiene) / 28))), []), [left, setLeft] = useState<number[]>(() => Array.from({ length: count }, () => 1)), [step, setStep] = useState<"soap" | "rinse" | "done">("soap"), [soap, setSoap] = useState<string | null>(null), [pose, setPose] = usePose(), [say, setSay] = useState("Está calentita.");
  const foam = useRef<{ x: number; y: number; r: number; g: number; t: number; dy: number }[]>([]), raf = useRef(0), at = useRef<{ x: number; y: number } | null>(null), sponge = useRef<HTMLSpanElement>(null), rub = useRef(0), live = useRef(true), washing = useRef(false), dirt = useRef(left); dirt.current = left;
  const soaps = content.shop.filter((i) => i.kind === "soap" && (pet.inventory[i.id] ?? 0) > 0), tint = soap === "spa-nano" ? "#efe0f6" : soap ? "#dff5ee" : "#fdfdf8";

  const paint = useCallback(() => {
    const el = cv.current; raf.current = 0; if (!el) return; const d = Math.min(2, devicePixelRatio || 1), w = el.clientWidth, h = el.clientHeight; if (el.width !== Math.round(w * d)) { el.width = Math.round(w * d); el.height = Math.round(h * d); }
    const x = el.getContext("2d")!; x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, w, h); let busy = false; const now = performance.now();
    for (const b of foam.current) { if (b.g < 1) { b.g = Math.min(1, (now - b.t) / 260); busy = true; } if (washing.current) { b.dy += 5 + b.r * 0.12; busy = true; } }
    foam.current = foam.current.filter((b) => b.y + b.dy < h + b.r); const pop = (g: number) => 1 - (1 - g) ** 3;
    // Primero todos los contornos y luego los rellenos: la espuma se funde en una sola masa.
    x.fillStyle = "#8fb0a8"; for (const b of foam.current) { x.beginPath(); x.arc(b.x, b.y + b.dy, b.r * pop(b.g) + 2.5, 0, 7); x.fill(); }
    x.fillStyle = tint; for (const b of foam.current) { x.beginPath(); x.arc(b.x, b.y + b.dy, b.r * pop(b.g), 0, 7); x.fill(); }
    x.strokeStyle = "#c9dcd6"; x.lineWidth = 2; for (const b of foam.current) if (b.r > 13) { x.beginPath(); x.arc(b.x, b.y + b.dy, b.r * 0.62 * pop(b.g), 3.6, 4.9); x.stroke(); }
    if (busy) raf.current = requestAnimationFrame(paint);
  }, [tint]);
  const kick = () => { if (!raf.current) raf.current = requestAnimationFrame(paint); };
  useEffect(() => { live.current = true; return () => { live.current = false; cancelAnimationFrame(raf.current); raf.current = 0; }; }, []); useEffect(() => { kick(); }, [tint]);

  const scrub = (px: number, py: number, dist: number) => {
    if (step !== "soap") return; const w = body.current!.offsetWidth, el = cv.current!, off = (el.clientWidth - w) / 2;
    if (foam.current.length < 260) for (let k = 0; k < 2; k++) foam.current.push({ x: off + px * w + (Math.random() - 0.5) * w * 0.12, y: off + py * w + (Math.random() - 0.5) * w * 0.12, r: w * (0.022 + Math.random() * 0.036), g: 0, t: performance.now(), dy: 0 }); kick();
    rub.current += dist; if (rub.current > 0.35) { rub.current = 0; sfx.scrub(); }
    const next = dirt.current.map((v, i) => { const [sx, sy] = SPOTS[i]!, near = Math.hypot(px - sx, py - sy); return near < 0.17 ? Math.max(0, v - dist * 0.85) : v; });
    if (next.some((v, i) => v !== dirt.current[i])) { dirt.current = next; setLeft(next); setPose(null, "bliss"); if (next.every((v) => v <= 0.02)) { setStep("rinse"); setSay("¡Ya hay más espuma que mascota!"); setPose("cheer", "joy"); } }
  };
  const move = (e: React.PointerEvent) => {
    const r = body.current!.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height; if (sponge.current) { sponge.current.style.opacity = step === "soap" ? "1" : "0"; sponge.current.style.transform = `translate(${e.clientX}px, ${e.clientY}px) rotate(${Math.sin((x + y) * 22) * 13}deg)`; }
    const p = at.current; at.current = { x, y }; if (!p || (e.pointerType !== "mouse" && !(e.buttons & 1))) return; const d = Math.hypot(x - p.x, y - p.y); if (d > 0.012 && d < 0.6 && x > 0.12 && x < 0.88 && y > 0.05 && y < 0.95) scrub(x, y, d);
  };
  /** Frotar sin ratón: cada pulsación limpia un trozo de la mancha que quede. */
  const byKey = () => { const i = dirt.current.findIndex((v) => v > 0.02); if (i >= 0) { const [x, y] = SPOTS[i]!; for (let k = 0; k < 5; k++) scrub(x + (Math.random() - 0.5) * 0.12, y + (Math.random() - 0.5) * 0.12, 0.09); } };
  const rinse = async () => {
    if (step !== "rinse") return; setStep("done"); setSay(""); washing.current = true; const s = cam.current?.size(), w = body.current!.offsetWidth; sfx.water(); if (s) cam.current?.fx?.pour(s.w / 2, w * 0.9, s.h * 0.83); kick(); setPose("guard", "shock"); await pause(1250); if (!live.current) return;
    foam.current = []; kick(); setPose("cheer", "bliss"); sfx.win(); if (s) { cam.current?.shake(5); cam.current?.fx?.drops(s.w / 2, s.h * 0.5, w * 0.6); cam.current?.fx?.sparkle(s.w / 2, s.h * 0.83 - w * 0.45, w * 0.55); }
    if (soap) dispatch({ type: "use", itemId: soap }); dispatch({ type: "care", action: { type: "clean" } }); dispatch({ type: "care", action: { type: "pet" } }); dispatch({ type: "bond", way: "bath" }); setSay(soap === "spa-nano" ? "Me brillan hasta los puertos." : "Huelo a nuevo."); await pause(1500); if (live.current) setPose(null);
  };
  const done = 1 - left.reduce((a, v) => a + v, 0) / left.length;
  return <>
    <div className="bath-pad" onPointerMove={move} onPointerDown={move} onPointerLeave={() => { at.current = null; if (sponge.current) sponge.current.style.opacity = "0"; }} data-step={step}>
      <Stage id="bano" cam={cam} className="caring-set">
        <div ref={body} className="cared"><Pet stage species={pet.species} fur={c.fur} belly={c.belly} accent={c.accent} coatId={c.id} mood="ok" look={{ ...look, hat: null, neck: null, eyes: null, body: null, ears: null }} cyber={ware} size={100} still act={pose.act} actKey={pose.key} mien={pose.mien} ambient={AMB.bath} grade={0.1} title={pet.name} />
          <svg className="grime" viewBox="0 0 100 100" aria-hidden>{left.map((v, i) => v > 0.02 && <g key={i} transform={`translate(${SPOTS[i]![0] * 100} ${SPOTS[i]![1] * 100}) rotate(${i * 67})`} opacity={0.25 + v * 0.5} fill="#6d4f36"><path d="M-6 -1C-7 -5 -1 -6 2 -4C6 -5 8 0 5 3C4 6 -1 5 -3 4C-6 4 -7 1 -6 -1Z" /><circle cx="8" cy="-4" r="1.3" /><circle cx="-7" cy="5" r="1" /></g>)}</svg>
          <canvas ref={cv} className="foam" aria-hidden /></div>
      </Stage>
      <div className="bathsteam" aria-hidden><i /><i /><i /></div>
    </div>
    <Hud label={step === "soap" ? "espuma" : "higiene"} v={step === "soap" ? Math.round(done * 100) : step === "rinse" ? 100 : Math.round(pet.care.stats.hygiene)} />
    {say && <p className="caring-say" key={say} aria-live="polite">{say}</p>}
    <div className="caring-dock">
      {step === "soap" && <><p className="caring-tip">Frota las manchas hasta que no quede ninguna.</p><div className="row caring-row"><button className="btn primary" onClick={byKey}>frotar</button>{soaps.length > 0 && <button className="btn" aria-pressed={!soap} onClick={() => setSoap(null)}>jabón de siempre</button>}{soaps.map((i) => <button key={i.id} className="btn soap" aria-pressed={soap === i.id} onClick={() => setSoap(soap === i.id ? null : i.id)}><ItemArt id={i.id} size={26} />{i.name} <span className="mono num">{pet.inventory[i.id]}</span></button>)}</div></>}
      {step === "rinse" && <div className="row caring-row"><button className="btn primary big" onClick={rinse} autoFocus>aclarar</button></div>}
      {step === "done" && <div className="row caring-row"><button className="btn primary" onClick={close}>listo</button></div>}
    </div>
    <span ref={sponge} className="sponge" aria-hidden><svg viewBox="0 0 100 70" width="92" stroke="#3a2219" strokeWidth="4.5" strokeLinejoin="round"><path d="M10 26Q8 10 24 10H76Q92 10 90 26L88 50Q86 62 74 62H26Q14 62 12 50Z" fill="#f0c35c" /><path d="M12 44H88L87 52Q85 62 74 62H26Q14 62 12 50Z" fill="#d99f38" stroke="none" /><g fill="#d99f38" stroke="none"><circle cx="30" cy="26" r="5" /><circle cx="50" cy="20" r="3.5" /><circle cx="66" cy="29" r="5" /><circle cx="44" cy="35" r="3.5" /></g></svg></span>
  </>;
}

// ---------- jugar ----------
type Game = "ball" | "rain";
const RULE: Record<Game, { name: string; how: string }> = { ball: { name: "que no caiga", how: "Muévela debajo de la pelota. Tres pelotas." }, rain: { name: "lluvia de croquetas", how: "Atrapa la comida y esquiva los tornillos. 40 segundos." } };
interface Thing { id: number; art: string; x: number; y: number; v: number; r: number; w: number; good: number }

function Play({ cam }: { cam: React.RefObject<Camera | null> }) {
  const { pet, look, c, ware } = useMe(), best = useStore((s) => s.arcade.best), finish = useStore((s) => s.finishGame), close = useStore((s) => s.closeCare), tired = pet.care.stats.energy < 10;
  const [game, setGame] = useState<Game | null>(null), [over, setOver] = useState<{ game: Game; score: number; paid: number; record: boolean } | null>(null), [hud, setHud] = useState({ score: 0, lives: 3, time: 40 }), [pose, setPose] = usePose(), [things, setThings] = useState<Thing[]>([]), [count, setCount] = useState(0);
  const body = useRef<HTMLDivElement>(null), pad = useRef<HTMLDivElement>(null), ball = useRef<HTMLSpanElement>(null), els = useRef(new Map<number, HTMLSpanElement>()), g = useRef({ x: 0, to: 0, keys: 0, pet: 0 }), live = useRef(true);
  useEffect(() => { live.current = true; return () => { live.current = false; }; }, []);

  useEffect(() => {
    if (!game) return; let raf = 0, last = 0, on = true, score = 0, lives = 3, time = 40, spawn = 0.4, id = 0, hold = 0; const s = g.current, list: Thing[] = [], b = { x: 0, y: -0.2, vx: 0.12, vy: 0, r: 0, dead: 0.2 }; s.x = s.to = 0;
    const show = () => setHud({ score, lives, time: Math.ceil(time) }), end = () => { on = false; setThings([]); setGame(null); const r = finish(game, score); setOver({ game, score, ...r }); setPose(score > 4 ? "cheer" : "wave", score > 4 ? "bliss" : "soft"); if (r.record && score > 0) { sfx.win(); const z = cam.current?.size(); if (z) cam.current?.fx?.confetti(z.w, z.h); } else sfx.tap(); };
    const frame = (t: number) => {
      if (!on || !live.current) return; const z = cam.current?.size(); if (!z || !body.current) { raf = requestAnimationFrame(frame); return; } const dt = Math.min(0.034, last ? (t - last) / 1000 : 0.016); last = t;
      const w = z.w, h = z.h, size = body.current.offsetWidth, span = Math.min(0.46, 0.5 - (size * 0.3) / w), floor = h * 0.83, head = floor - size * 0.82;
      // La mascota va hacia donde apuntas, con velocidad limitada.
      if (s.keys) s.to = Math.max(-span, Math.min(span, s.to + s.keys * dt * 1.15)); const d = Math.max(-span, Math.min(span, s.to)) - s.x, mv = Math.sign(d) * Math.min(Math.abs(d), dt * 1.25 * Math.max(0.75, 700 / w)); s.x += mv; body.current.style.transform = `translateX(${(s.x * w).toFixed(1)}px)`;
      hold -= dt; if (hold <= 0) { if (Math.abs(mv) > 0.0012) setPose("walk", "joy", mv > 0 ? 1 : -1); else setPose(null, "joy"); }
      if (game === "ball") {
        const k = 1 + Math.min(0.7, score * 0.028), G = h * 1.75; if (b.dead > 0) { b.dead -= dt; b.x = s.x; b.y = h * 0.12; b.vy = 0; b.vx = (Math.random() - 0.5) * 0.2; }
        else { b.vy += G * dt * k * k; b.y += b.vy * dt; b.x += b.vx * dt * k; b.r += b.vx * dt * 500; if (Math.abs(b.x) > span + 0.04) { b.x = Math.sign(b.x) * (span + 0.04); b.vx *= -1; }
          if (b.vy > 0 && b.y > head - size * 0.06 && b.y < floor - size * 0.35 && Math.abs(b.x - s.x) * w < size * 0.4) { score++; b.y = head - size * 0.06; b.vy = -Math.sqrt(2 * G * (head - h * 0.1)) * k; b.vx = Math.max(-0.42, Math.min(0.42, (b.x - s.x) * 1.5 + (Math.random() - 0.5) * 0.36)); hold = 0.34; setPose("cheer", "bliss"); sfx.boing(); cam.current?.fx?.ring((0.5 + b.x) * w, b.y, size * 0.2, "#fff3d8", 320); show(); }
          else if (b.y > floor - size * 0.05) { lives--; sfx.miss(); cam.current?.fx?.dust((0.5 + b.x) * w, floor, size * 0.4); hold = 0.6; setPose(null, "shock"); b.dead = 0.9; show(); if (lives <= 0) return end(); } }
        if (ball.current) ball.current.style.transform = `translate(${((0.5 + b.x) * w).toFixed(1)}px, ${b.y.toFixed(1)}px) translate(-50%, -50%) rotate(${b.r.toFixed(0)}deg)`;
      } else {
        const was = Math.ceil(time); time -= dt; spawn -= dt; let dirty = false;
        if (spawn <= 0) { spawn = Math.max(0.3, 0.85 - (40 - time) * 0.013); const r = Math.random(), bad = r < 0.26; list.push({ id: ++id, art: bad ? "tornillo" : r < 0.36 ? "bento-cromado" : r < 0.7 ? "croqueta-neon" : "bateria-mochi", x: (Math.random() * 2 - 1) * span, y: -0.08, v: 0.36 + Math.random() * 0.18 + (40 - time) * 0.007, r: Math.random() * 360, w: (Math.random() - 0.5) * 260, good: bad ? -1 : r < 0.36 ? 3 : 1 }); dirty = true; }
        for (const q of [...list]) { q.y += q.v * dt; q.r += q.w * dt; const py = q.y * h; if (py > head + size * 0.08 && py < floor - size * 0.2 && Math.abs(q.x - s.x) * w < size * 0.36) { list.splice(list.indexOf(q), 1); dirty = true; hold = 0.3; if (q.good > 0) { score += q.good; setPose("eat", "yum"); sfx.munch(); cam.current?.fx?.chips((0.5 + q.x) * w, py, 4, ["#f6cf8c", "#e0a052"], size * 0.02, 0, 420); } else { lives--; setPose("down", "hurt"); hold = 0.5; sfx.hit(); cam.current?.shake(9); cam.current?.fx?.hit((0.5 + q.x) * w, py, size * 0.22, "#ff9c84", 0); } show(); if (lives <= 0) return end(); } else if (py > floor) { list.splice(list.indexOf(q), 1); dirty = true; } else { const el = els.current.get(q.id); if (el) el.style.transform = `translate(${((0.5 + q.x) * w).toFixed(1)}px, ${py.toFixed(1)}px) translate(-50%, -50%) rotate(${q.r.toFixed(0)}deg)`; } }
        if (dirty) setThings([...list]); if (Math.ceil(time) !== was) show(); if (time <= 0) return end();
      }
      raf = requestAnimationFrame(frame);
    };
    show(); raf = requestAnimationFrame(frame);
    const key = (e: KeyboardEvent) => { const k = e.key === "ArrowLeft" || e.key === "a" ? -1 : e.key === "ArrowRight" || e.key === "d" ? 1 : 0; if (!k) return; e.preventDefault(); s.keys = e.type === "keydown" ? k : s.keys === k ? 0 : s.keys; };
    window.addEventListener("keydown", key); window.addEventListener("keyup", key);
    return () => { on = false; s.keys = 0; cancelAnimationFrame(raf); window.removeEventListener("keydown", key); window.removeEventListener("keyup", key); };
  }, [game]);
  const aim = (e: React.PointerEvent) => { const r = pad.current!.getBoundingClientRect(); g.current.to = (e.clientX - r.left) / r.width - 0.5; };
  const start = async (k: Game) => { setOver(null); g.current.x = g.current.to = 0; for (let i = 3; i > 0; i--) { setCount(i); sfx.tap(); await pause(prefersReducedMotion() ? 260 : 480); if (!live.current) return; } setCount(0); setGame(k); };
  const thing = (t: Thing): ReactNode => <span key={t.id} className="falling" style={{ transform: `translate(-200px, -200px)` } as CSSProperties} ref={(el) => { if (el) els.current.set(t.id, el); else els.current.delete(t.id); }}><ItemArt id={t.art} size="100%" /></span>;
  return <>
    <div ref={pad} className="play-pad" data-on={!!game || undefined} onPointerMove={game ? aim : undefined} onPointerDown={game ? aim : undefined}>
      <Stage id="patio" cam={cam} className="caring-set">
        <div ref={body} className="cared"><Pet stage species={pet.species} fur={c.fur} belly={c.belly} accent={c.accent} coatId={c.id} mood="happy" look={look} cyber={ware} size={100} still={!!game} act={pose.act} actKey={pose.key} mien={pose.mien} dir={pose.dir} ambient={AMB.play} grade={0.08} title={pet.name} /></div>
        {game === "ball" && <span ref={ball} className="falling ball"><ItemArt id="pelota-holo" size="100%" /></span>}{things.map(thing)}
      </Stage>
    </div>
    {game ? <div className="score" aria-live="off"><strong className="num">{hud.score}</strong><span className="lives" role="img" aria-label={`${hud.lives} vidas`}>{[0, 1, 2].map((i) => <i key={i} data-on={i < hud.lives || undefined} />)}</span>{game === "rain" && <span className="mono num">{hud.time} s</span>}</div> : <Hud label="energía" v={Math.round(pet.care.stats.energy)} />}
    {count > 0 && <strong className="count321 num" key={count} aria-hidden>{count}</strong>}
    {!game && !count && <div className="caring-dock">
      {over && <div className="game-over"><h2 aria-live="polite">{over.score} {over.score === 1 ? "punto" : "puntos"}{over.record && over.score > 0 ? ". ¡Récord!" : "."}</h2><p>{over.paid ? `+${over.paid} créditos y más ánimo.` : "Más ánimo. Hoy ya has ganado todos los créditos de los juegos."}</p></div>}
      {tired ? <p className="caring-tip">Está agotada. Déjala dormir un rato antes de volver a jugar.</p> : <div className="games">{(["ball", "rain"] as const).map((k) => <button key={k} className="game" onClick={() => void start(k)}><ItemArt id={k === "ball" ? "pelota-holo" : "croqueta-neon"} size={56} /><span><strong>{RULE[k].name}</strong><small>{RULE[k].how}</small></span><b className="mono num">récord {best[k] ?? 0}</b></button>)}</div>}
      {over && <button className="linkish" onClick={close}>ya está bien por hoy</button>}
    </div>}
  </>;
}

function Hud({ label, v }: { label: string; v: number }) { return <div className="caring-hud"><span className="mono">{label}</span><div className="life" role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={v} style={{ ["--v" as string]: v / 100 }}><i /><b /></div></div>; }
export type { CareMode };
