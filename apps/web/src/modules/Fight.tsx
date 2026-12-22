/**
 * La pelea, a pantalla completa. El motor (packages/core) resuelve la ronda entera; aquí se representa línea a línea:
 * postura, desplazamiento, cámara, efectos, sonido y vida, siempre a partir de `fx`, nunca del texto.
 */
import { useCallback, useEffect, useMemo, useRef, useState, type JSX, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { ACTIVE_ABILITIES, FINISHER, MAX_MOMENTUM, STATUS_LABEL, actionsThisRound, chooseActions, type Action, type Fighter, type LogEntry, type StatusId } from "@nko/core";
import { useStore } from "../store";
import { content, coatOf } from "../content";
import { installed, wareOf } from "../ware";
import { DEFAULT_LOOK, type Look } from "../look";
import { Pet, type Act, type Mien } from "../components/Pet";
import { power, prefersReducedMotion } from "../hooks/spring";
import { Set as Stage, preloadScene, sceneOf, type Camera } from "../stage/Set";
import { sfx } from "../stage/sfx";

type Side = 0 | 1;
type Tone = "good" | "bad" | "plain";
interface Pose { act: Act | null; key: number; mien: Mien | null }
interface View { hp: [number, number]; mom: [number, number]; pose: [Pose, Pose]; line: string; word: { text: string; side: Side; tone: Tone; n: number } | null; cut: Side | null; slot: number | null; /** cuántas líneas del registro se han visto ya */ at: number; /** la línea la dice el rival */ shout?: boolean; nums: { id: number; side: Side; text: string; big: boolean; heal: boolean }[] }
type Phase = "intro" | "pick" | "play" | "end";
const REST: Pose = { act: null, key: 0, mien: null };

const KIND: Record<string, string> = { recon: "#ffe08a", damage: "#ff9c84", control: "#b9a7ff", defense: "#8fe3ff", ultimate: "#ff7d9c" };
const HOW = { attack: "corta al cargado", heavy: "rompe la guardia", defend: "devuelve el rápido", finisher: "no se puede parar", ability: "una por combate" } as const;
const NAME = { attack: "golpe rápido", heavy: "golpe cargado", defend: "guardia", finisher: "remate", ability: "habilidad" } as const;
const ABILITY: Record<string, string> = { "kernel-panic": "kernel panic", overdrive: "overdrive", camo: "camuflaje", drone: "dron", repair: "autorreparación" };
const AMB: Record<string, string> = { dojo: "#c98a4c", mercado: "#b0603c", torre: "#4c5a86", servidores: "#3f7a69", azotea: "#d9a08a" };
const hackOf = (id: string) => content.hacks.find((h) => h.id === id);
const label = (a: Action) => (a.type === "hack" ? hackOf(a.hackId)?.name ?? "hack" : NAME[a.type]);
type Effect = (typeof content.hacks)[number]["effect"];
const effect = (e: Effect) => [e.damage ? `${e.damage} de daño` : "", e.status ? `${e.self ? "te da " : ""}${STATUS_LABEL[e.status]}` : ""].filter(Boolean).join(" y ") || "apoyo";

/** Cómo queda un cruce, para enseñarlo antes de jugarlo. */
function outcome(mine: Action | undefined, theirs: Action | undefined): { tone: Tone; text: string } | null {
  if (!mine || !theirs) return null;
  const a = mine.type, b = theirs.type, good = (text: string) => ({ tone: "good" as const, text }), bad = (text: string) => ({ tone: "bad" as const, text });
  if (a === "finisher") return good("no puede pararlo");
  if (b === "finisher") return bad("viene su remate");
  if (a === "attack" && b === "heavy") return good("le cortas el golpe");
  if (a === "heavy" && b === "attack") return bad("te corta el golpe");
  if (a === "heavy" && b === "defend") return good("le rompes la guardia");
  if (a === "defend" && b === "heavy") return bad("te rompe la guardia");
  if (a === "defend" && b === "attack") return good("lo paras y se lo devuelves");
  if (a === "attack" && b === "defend") return bad("lo para y te lo devuelve");
  if (a === "hack" && b === "defend") return good("la guardia no para hacks");
  if (a === "defend" && b === "hack") return bad("la guardia no para hacks");
  if (a === "defend" && b === "defend") return { tone: "plain", text: "os miráis" };
  return { tone: "plain", text: "os dais los dos" };
}

export default function Fight() {
  const b = useStore((s) => s.battle)!, pet = useStore((s) => s.pet)!, look = useStore((s) => s.look), round = useStore((s) => s.battleRound), auto = useStore((s) => s.battleAuto);
  const [me, foe] = b.state.fighters, enemy = content.enemies.find((e) => e.id === b.enemyId), scene = sceneOf(b.ghost ? "azotea" : enemy?.scene);
  const cam = useRef<Camera>(null), body = [useRef<HTMLDivElement>(null), useRef<HTMLDivElement>(null)] as const, dock = useRef<HTMLDivElement>(null);
  const [phase, setPhase] = useState<Phase>(b.state.log.length ? "pick" : "intro"), [plan, setPlan] = useState<Action[]>([]), [ready, setReady] = useState(false), [fast, setFast] = useState(() => localStorage.getItem("nko:fight-fast") === "1");
  const [v, setV] = useState<View>(() => ({ hp: [me.hp, foe.hp], mom: [me.momentum, foe.momentum], pose: [REST, REST], line: "", word: null, cut: null, slot: null, at: b.state.log.length, nums: [] }));
  const seen = useRef(b.state.log.length), skip = useRef(false), wake = useRef<(() => void) | null>(null), live = useRef(true), speed = useRef(1), n = useRef(0), half = useRef(false), boot = useRef(0), best = useRef({ low: me.hp / me.stats.hp, fin: false, hit: 0 });
  speed.current = fast ? 1.8 : 1;

  // ---- esperar, con velocidad y salto ----
  const wait = useCallback((ms: number) => (skip.current ? Promise.resolve() : new Promise<void>((r) => { const done = () => { clearTimeout(t); wake.current = null; r(); }, t = setTimeout(done, ms / speed.current); wake.current = done; })), []);
  const jump = () => { skip.current = true; wake.current?.(); };
  const pose = (side: Side, act: Act | null, mien: Mien | null = null) => setV((x) => { const p: View["pose"] = [...x.pose]; p[side] = { act, mien, key: ++n.current }; return { ...x, pose: p }; });
  const move = (side: Side, frames: Keyframe[], ms: number, easing = "cubic-bezier(.2,.8,.2,1)") => { if (!skip.current && !prefersReducedMotion()) body[side].current?.animate(frames, { duration: ms / speed.current, easing }); };
  const spot = (side: Side) => { const { h } = cam.current!.size(), r = body[side].current!, s = r.offsetWidth; return { x: r.offsetLeft, y: h * 0.83 - s * 0.42, foot: h * 0.83, s }; };

  const show = useCallback((e: LogEntry, side: Side, extra?: Partial<View>) => {
    const f = e.fx!, id = ++n.current, big = !!f.crit || !!f.tags?.some((t) => t === "finisher" || t === "break");
    setV((x) => ({ ...x, hp: f.hp, mom: f.momentum, line: e.text, ...extra, nums: f.dmg || f.heal ? [...x.nums.slice(-3), { id, side, text: f.heal ? `+${f.heal}` : String(f.dmg), big, heal: !!f.heal }] : x.nums }));
    best.current.low = Math.min(best.current.low, f.hp[0] / me.stats.hp);
    if (side === 1) best.current.hit = Math.max(best.current.hit, f.dmg ?? 0);
  }, []);

  /** Una línea del registro → una acción en escena. */
  const play = async (e: LogEntry) => {
    const f = e.fx, c = cam.current; if (!f || !c || e.kind === "info" || e.kind === "end") return;
    setV((x) => ({ ...x, slot: f.slot ?? null, at: b.state.log.indexOf(e) + 1 }));
    const a = e.actor, t = f.target ?? a, tags: readonly string[] = f.tags ?? [], has = (x: string) => tags.includes(x), d = a === 0 ? 1 : -1, A = spot(a), T = spot(t), led = (a === 0 ? look.led : enemy?.wear?.led) ?? "#7fe0c8";
    const say = (text: string, side: Side, tone: Tone) => ({ word: { text, side, tone, n: ++n.current } }), mine: Tone = a === 0 ? "good" : "bad", yours: Tone = a === 0 ? "bad" : "good", home = () => { pose(a, null); if (t !== a) pose(t, null); c.to(0, 0, 1); };

    if (has("finisher")) {
      if (a === 0) best.current.fin = true;
      setV((x) => ({ ...x, cut: a, line: e.text })); sfx.power(); pose(a, "guard", "fierce"); c.to(-0.1 * d, 0.05, 1.12); await wait(1150);
      setV((x) => ({ ...x, cut: null })); c.fx?.dash(A.x, T.x, A.y, A.s * 0.5, led); sfx.whoosh(); pose(a, "kick", "fierce");
      move(a, [{ transform: "none" }, { transform: `translate(${(T.x - A.x) * 0.78}px, -9%)`, offset: 0.3 }, { transform: `translate(${(T.x - A.x) * 0.72}px, 0)`, offset: 0.62 }, { transform: "none" }], 1000); await wait(270);
      c.fx?.hit(T.x, T.y, T.s * 0.62, "#ffb35c", d, true); c.fx?.ring(T.x, T.foot, T.s * 0.9, "#fff3d8", 700, true); c.shake(26); sfx.hit(true); sfx.shatter(); pose(t, "down", "hurt"); show(e, t); c.to(0.1 * d, 0.03, 1.2);
      move(t, [{ transform: "none" }, { transform: `translate(${d * 34}%, -16%) rotate(${d * 14}deg)`, offset: 0.25 }, { transform: `translate(${d * 26}%, 0) rotate(${d * 8}deg)`, offset: 0.6 }, { transform: "none" }], 1100); await wait(860);
      home(); await wait(260); return;
    }
    if (e.kind === "defend") { pose(a, "guard", "stern"); c.fx?.shield(A.x + d * A.s * 0.16, A.y, A.s * 0.4, "#8fe3c4"); sfx.guard(); show(e, a); await wait(420); return; }
    if (e.kind === "attack") {
      const back = has("counter"), heavy = has("heavy"), cut = has("interrupt"), parry = has("parry") && !back;
      if (!back) {
        if (heavy && !cut) { pose(a, "guard", "fierce"); c.fx?.ring(A.x, A.foot, A.s * 0.5, led, 420, true); c.to(-0.05 * d, 0.01, 1.06); await wait(300); }
        c.fx?.dash(A.x, T.x, A.y, A.s * 0.4, "#fff3d8"); sfx.whoosh(); pose(a, heavy ? "kick" : "punch", "fierce");
        move(a, [{ transform: "none" }, { transform: `translate(${-d * 6}%, 0)`, offset: 0.12 }, { transform: `translate(${(T.x - A.x) * 0.62}px, ${heavy ? "-5%" : "0"})`, offset: 0.36 }, { transform: `translate(${(T.x - A.x) * 0.58}px, 0)`, offset: 0.56 }, { transform: "none" }], heavy ? 760 : 620); await wait(heavy ? 250 : 200);
      }
      if (has("dodge")) { sfx.miss(); c.fx?.dust(T.x, T.foot, T.s * 0.5); pose(t, "walk", "joy"); show(e, t, say("esquiva", t, yours === "good" ? "good" : "bad")); move(t, [{ transform: "none" }, { transform: `translate(${d * 30}%, -14%) rotate(${d * 8}deg)`, offset: 0.4 }, { transform: "none" }], 520); await wait(520); home(); return; }
      const big = !!f.crit || (heavy && !cut), w = has("break") ? say("¡guardia rota!", a, mine) : cut ? say("¡cortado!", a, yours) : back ? say(has("parry") ? "¡parada!" : "¡contra!", a, mine) : f.crit ? say("¡crítico!", a, mine) : undefined;
      if (back) { pose(a, "punch", "fierce"); sfx.parry(); await wait(120); }
      if (parry) { c.fx?.shield(T.x - d * T.s * 0.16, T.y, T.s * 0.4, "#8fe3c4", 420); sfx.guard(); } else if (has("break")) { c.fx?.shatter(T.x - d * T.s * 0.15, T.y, T.s * 0.36, "#8fe3c4"); sfx.shatter(); }
      c.fx?.hit(T.x - d * T.s * 0.16, T.y, T.s * (big ? 0.46 : cut ? 0.2 : 0.3), t === 0 ? "#ff9c84" : "#ffc46b", d, big); sfx.hit(big); c.shake(big ? 15 : 7); if (big) c.to(0.06 * d, 0.02, 1.1);
      show(e, t, w); if (!parry) pose(t, "down", "hurt");
      move(t, [{ transform: "none" }, { transform: `translate(${d * (big ? 17 : 9)}%, ${big ? "-5%" : "0"}) rotate(${d * (big ? 7 : 3)}deg)`, offset: 0.3 }, { transform: "none" }], big ? 620 : 440); if (big) c.fx?.dust(T.x + d * T.s * 0.2, T.foot, T.s * 0.6);
      await wait(big ? 640 : 460); home(); await wait(110); return;
    }
    if (e.kind === "hack") {
      const h = f.hack ? hackOf(f.hack) : null, col = KIND[h?.kind ?? "damage"] ?? led;
      if (has("ice")) { c.fx?.glitch(T.x, T.y, T.s * 0.6, "#8fe3ff"); sfx.zap(); pose(t, "down", "hurt"); show(e, t, say("ICE", a, mine)); await wait(480); pose(t, null); return; }
      pose(a, "cast", "stern"); c.fx?.ring(A.x, A.foot, A.s * 0.55, col, 520, true); sfx.hack();
      if (t === a) { await wait(220); c.fx?.shield(A.x, A.y, A.s * 0.46, col, 900); show(e, a, say(h?.name ?? "", a, "plain")); await wait(620); pose(a, null); return; }
      c.to(0.03 * d, 0.01, 1.05); c.fx?.stream(A.x + d * A.s * 0.34, A.y, T.x, T.y, col, 560 / speed.current); setV((x) => ({ ...x, line: e.text, ...say(h?.name ?? "", a, "plain") })); await wait(430);
      if (has("blocked")) { c.fx?.shield(T.x, T.y, T.s * 0.44, "#8fe3ff", 520); sfx.parry(); show(e, t, say("firewall", t, yours)); await wait(520); home(); return; }
      c.fx?.glitch(T.x, T.y, T.s * 0.7, col); sfx.zap(); if (f.dmg) c.shake(f.crit ? 14 : 8); pose(t, "down", f.status === "stun" ? "shock" : "hurt"); show(e, t);
      if (!skip.current && !prefersReducedMotion()) body[t].current?.animate([{ filter: "none", transform: "none" }, { filter: "hue-rotate(140deg) saturate(2)", transform: "translateX(5px) skewX(6deg)" }, { filter: "none", transform: "translateX(-5px)" }, { filter: "hue-rotate(80deg)", transform: "skewX(-5deg)" }, { filter: "none", transform: "none" }], { duration: 420 / speed.current, easing: "steps(5)" });
      await wait(620); home(); await wait(100); return;
    }
    if (e.kind === "ability") {
      pose(a, "cheer", "fierce"); sfx.power(); c.to(-0.08 * d, 0.03, 1.14); c.fx?.ring(A.x, A.foot, A.s * 0.8, led, 760, true); c.fx?.burst(A.x, A.y, A.s * 0.5, led, 14); setV((x) => ({ ...x, line: e.text })); await wait(520);
      if (f.heal) c.fx?.heal(A.x, A.foot - 10, A.s * 0.8);
      if (t !== a) { c.fx?.stream(A.x, A.y - A.s * 0.4, T.x, T.y, led, 360); await wait(300); c.fx?.hit(T.x, T.y, T.s * 0.4, "#ffc46b", d, true); sfx.hit(true); c.shake(12); pose(t, "down", f.status === "stun" ? "shock" : "hurt"); }
      show(e, t); await wait(560); home(); return;
    }
    // Estados: quemaduras, pantalla azul, glitches.
    if (has("burn")) { c.fx?.embers(T.x, T.foot - T.s * 0.2, T.s * 0.7); sfx.miss(); } else { c.fx?.glitch(T.x, T.y, T.s * 0.6, "#8fb4ff"); sfx.zap(); }
    pose(t, null, has("burn") ? "hurt" : "shock"); show(e, t, e.kind === "glitch" ? say("glitch", t, "plain") : undefined); await wait(520); pose(t, null);
  };

  // ---- telón: tapa la habitación, la deja quieta y presenta a los dos ----
  useEffect(() => {
    live.current = true; const id = ++boot.current, here = () => live.current && boot.current === id; power.covered = true; const app = document.querySelector<HTMLElement>(".room-app"); if (app) app.inert = true; window.dispatchEvent(new CustomEvent("nko:visible", { detail: false }));
    void (async () => {
      await preloadScene(scene); if (!here()) return; setReady(true); await new Promise(requestAnimationFrame); if (phase !== "intro") return;
      // En la historia ya ha hablado: solo el cara a cara.
      if (b.storyNode) { cam.current?.to(0.24, -0.08, 1.42, true); pose(1, "guard", "fierce"); await wait(650); } else {cam.current?.to(0.24, -0.1, 1.5, true); pose(1, "talk", "talk"); setV((x) => ({ ...x, line: enemy?.lines?.intro && !b.ghost ? enemy.lines.intro : "¿Bailamos?" })); await wait(1800); }
      if (!here()) return;
      pose(1, null, "stern"); setV((x) => ({ ...x, line: "" })); cam.current?.to(-0.24, -0.09, 1.42); pose(0, "guard", "stern"); await wait(850); if (!here()) return;
      cam.current?.to(0, 0, 1); pose(0, null); pose(1, null); setV((x) => ({ ...x, word: { text: "¡a pelear!", side: 0, tone: "plain", n: ++n.current }, line: b.boon ?? "" })); sfx.power(); if (b.boon) cam.current?.fx?.ring(spot(0).x, spot(0).foot, spot(0).s * 0.6, "#ffc46b", 900, true); await wait(b.boon ? 1900 : 520); setV((x) => ({ ...x, line: "" })); skip.current = false; if (here()) setPhase("pick");
    })();
    return () => { live.current = false; wake.current?.(); power.covered = false; if (app) app.inert = false; window.dispatchEvent(new CustomEvent("nko:visible", { detail: true })); };
  }, []);

  // ---- cada ronda nueva se representa entera ----
  useEffect(() => {
    const fresh = b.state.log.slice(seen.current); seen.current = b.state.log.length; if (!fresh.length) return;
    setPhase("play"); skip.current = false;
    void (async () => {
      for (const e of fresh) {
        if (!live.current) return; await play(e); const hp = e.fx?.hp[1] ?? 0;
        // A media vida, el rival dice lo suyo.
        if (!half.current && enemy?.lines?.half && !b.ghost && hp > 0 && hp < foe.stats.hp / 2) { half.current = true; if (!skip.current) { cam.current?.to(0.2, -0.08, 1.45); pose(1, "cheer", "fierce"); sfx.power(); const s = spot(1); cam.current?.fx?.ring(s.x, s.foot, s.s * 0.8, enemy.wear?.led ?? "#ffb27a", 800, true); setV((x) => ({ ...x, line: enemy.lines!.half!, shout: true })); await wait(1700); setV((x) => ({ ...x, line: "", shout: false })); pose(1, null); cam.current?.to(0, 0, 1); await wait(200); } }
      }
      if (!live.current) return;
      const last = b.state.log.findLast((l) => l.fx)?.fx; if (last) setV((x) => ({ ...x, hp: last.hp, mom: last.momentum, pose: [REST, REST], cut: null, slot: null }));
      skip.current = false;
      if (!b.state.done) { setV((x) => ({ ...x, line: "", nums: [], word: null })); setPhase("pick"); return; }
      const w = b.state.winner as Side, l: Side = w === 0 ? 1 : 0, c = cam.current; pose(l, "down", "hurt"); pose(w, "cheer", "bliss"); sfx.ko(); c?.shake(18); c?.to(w === 0 ? -0.17 : 0.17, -0.05, 1.3);
      setV((x) => ({ ...x, nums: [], word: null, line: enemy?.lines && !b.ghost ? (w === 0 ? enemy.lines.lose : enemy.lines.win) : "" }));
      await wait(700); if (w === 0) { sfx.win(); const s = c?.size(); if (s) c?.fx?.confetti(s.w, s.h); } else sfx.lose(); await wait(1100); if (live.current) setPhase("end");
    })();
  }, [b.state.log.length]);

  // ---- elegir ----
  const slots = actionsThisRound(me, b.state.round), theirs = useMemo(() => (b.state.done ? [] : chooseActions(b.state, 1, content).slice(0, actionsThisRound(foe, b.state.round))), [b.state]);
  const known = foe.statuses.revealed ? 9 : (pet.build.attributes.int ?? 3) >= 10 ? 2 : 1, disc = me.abilities.includes("queue") ? 2 : 1;
  // Igual que en el motor: el segundo hack de la ronda y los siguientes salen más baratos.
  const cost = (id: string, before: Action[]) => Math.max(1, (hackOf(id)?.ram ?? 0) - (before.some((p) => p.type === "hack") ? disc : 0));
  const ramUsed = plan.reduce((x, a, i) => x + (a.type === "hack" ? cost(a.hackId, plan.slice(0, i)) : 0), 0), ram = Math.min(me.stats.ram, me.ram + me.stats.ramRegen);
  const active = me.abilities.filter((a) => (ACTIVE_ABILITIES as readonly string[]).includes(a)).at(-1), full = plan.length >= slots, planned = (k: Action["type"]) => plan.some((p) => p.type === k);
  const cards: { a: Action; name: string; how: string; cost?: number; off: boolean; col?: string }[] = [
    { a: { type: "attack" }, name: NAME.attack, how: HOW.attack, off: full }, { a: { type: "heavy" }, name: NAME.heavy, how: HOW.heavy, off: full }, { a: { type: "defend" }, name: NAME.defend, how: HOW.defend, off: full },
    { a: { type: "finisher" }, name: FINISHER[me.species], how: me.momentum >= MAX_MOMENTUM ? HOW.finisher : `remate: impulso ${me.momentum}/${MAX_MOMENTUM}`, off: full || me.momentum < MAX_MOMENTUM || planned("finisher") },
  ];
  if (active) cards.push({ a: { type: "ability" }, name: ABILITY[active] ?? "habilidad", how: me.usedAbility ? "ya usada" : HOW.ability, off: full || me.usedAbility || planned("ability") });
  for (const id of me.deck) { const h = hackOf(id); if (!h) continue; const spent = h.kind === "ultimate" && (me.usedUltimate || plan.some((p) => p.type === "hack" && p.hackId === id)), k = cost(id, plan); cards.push({ a: { type: "hack", hackId: id }, name: h.name, how: me.statuses.locked ? "bloqueado" : spent ? "ya usado" : effect(h.effect), cost: k, col: KIND[h.kind], off: full || spent || ramUsed + k > ram || !!me.statuses.locked }); }
  const add = (a: Action) => { sfx.tap(); setPlan((p) => (p.length < slots ? [...p, a] : p)); };
  const go = (own: boolean) => { if (phase !== "pick") return; setPlan([]); round(own || !slots ? plan : undefined); };
  const keys = useRef<(e: KeyboardEvent) => void>(() => {});
  keys.current = (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const k = Number(e.key), onButton = e.target instanceof HTMLButtonElement;
    if (phase === "intro" || phase === "play") { if ([" ", "Enter", "Escape"].includes(e.key) && !onButton) { e.preventDefault(); jump(); } }
    else if (phase === "pick") { const c = cards[k - 1]; if (k >= 1 && c) { if (!c.off) add(c.a); } else if (e.key === "Backspace") setPlan((p) => p.slice(0, -1)); else if (e.key === "Enter" && !onButton) go(plan.length > 0); }
    if (e.key !== "Tab" && !(onButton && (e.key === "Enter" || e.key === " "))) e.stopPropagation();
  };
  useEffect(() => { const f = (e: KeyboardEvent) => keys.current(e); window.addEventListener("keydown", f, true); return () => window.removeEventListener("keydown", f, true); }, []);
  useEffect(() => { if (phase === "pick" || phase === "end") dock.current?.querySelector<HTMLElement>(phase === "pick" ? ".move:not(:disabled)" : "button")?.focus({ preventScroll: true }); }, [phase]);

  const mc = coatOf(pet.species, pet.coat), fc = coatOf(foe.species, b.coat ?? content.species.find((s) => s.id === foe.species)!.coats[2]!.id), ware = useMemo(() => [wareOf(installed(pet.build)), wareOf(enemy && !b.ghost ? enemy.implants : [])] as const, []);
  const looks = useMemo<[Look, Look]>(() => [{ ...look, temper: "tranquila" }, { ...DEFAULT_LOOK, blush: false, ...(b.ghost ? {} : enemy?.wear) }], []);
  const actor = (side: Side, cut = false): ReactNode => {
    const f = side ? foe : me, c = side ? fc : mc, p = v.pose[side];
    return <Pet stage species={f.species} fur={c.fur} belly={c.belly} accent={c.accent} coatId={c.id} mood={phase === "end" && b.state.winner !== side ? "sad" : "happy"} look={looks[side]} cyber={ware[side]} size={100} still frozen={cut} act={cut ? null : p.act} actKey={p.key} dir={side ? -1 : 1} mien={cut ? "fierce" : p.mien} ambient={AMB[scene]} grade={0.14} title={f.name} />;
  };
  const talking = v.line !== b.boon && ((v.shout || (phase === "intro" || b.state.done) && phase !== "play") ? true : b.state.done && v.pose[b.state.winner ?? 0].act === "cheer");

  return createPortal(
    <section className="fight" role="dialog" aria-modal aria-label={`combate contra ${foe.name}`} data-phase={phase} data-ready={ready || undefined}>
      <div className="fight-stage" onClick={phase === "intro" || phase === "play" ? jump : undefined}>
        <Stage id={scene} cam={cam}>
          {([0, 1] as const).map((s) => (
            <div key={s} ref={body[s]} className="fighter" data-side={s}>
              {actor(s)}
              {v.nums.filter((x) => x.side === s).map((x) => <span key={x.id} className="hitnum num" data-big={x.big || undefined} data-heal={x.heal || undefined} aria-hidden>{x.text}</span>)}
              {v.word?.side === s && <span key={v.word.n} className="hitword" data-tone={v.word.tone} aria-hidden>{v.word.text}</span>}
            </div>
          ))}
        </Stage>
        <Plate f={me} hp={v.hp[0]} mom={v.mom[0]} side={0} /><Plate f={foe} hp={v.hp[1]} mom={v.mom[1]} side={1} lv={enemy && !b.ghost ? enemy.level : undefined} />
        {v.cut !== null && <div className="cutin" data-side={v.cut} aria-hidden><div className="cutin-lines" /><div className="cutin-pet">{actor(v.cut, true)}</div><strong>{FINISHER[b.state.fighters[v.cut].species]}</strong></div>}
        {v.line && <p className="fight-line" data-said={talking || undefined} aria-live="polite">{talking && <b>{foe.name}</b>}{v.line}</p>}
      </div>

      <div className="dock" ref={dock}>
        {phase === "end" ? <Result won={b.state.winner === 0} low={best.current.low} fin={best.current.fin} hit={best.current.hit} rounds={b.state.round} /> : phase === "pick" ? <>
          <div className="lanes" role="group" aria-label="cruces de esta ronda">
            {Array.from({ length: Math.max(slots, theirs.length, 1) }, (_, i) => {
              const t = theirs[i], see = i < known, m = plan[i], o = see ? outcome(m, t) : null;
              return (
                <div key={i} className="lane" data-tone={o?.tone}>
                  <span className="lane-them" data-known={(see && !!t) || undefined}>{t ? see ? <><Icon a={t} />{label(t)}</> : <><Icon />no lo ves</> : "pierde el turno"}</span>
                  <span className="lane-how mono">{o?.text ?? "contra"}</span>
                  {i >= slots ? <span className="lane-me" data-empty>sin acción</span> : m ? <button className="lane-me" onClick={() => setPlan((p) => p.filter((_, k) => k !== i))} aria-label={`quitar ${label(m)}`}><Icon a={m} />{label(m)}</button> : <span className="lane-me" data-empty>elige</span>}
                </div>
              );
            })}
            {theirs.length > known && <p className="lanes-tip">Escanéalo con un hack para ver todo lo que prepara.</p>}
          </div>
          <div className="moves">
            {cards.map((c, i) => <button key={i} className="move" disabled={c.off} onClick={() => add(c.a)} style={c.col ? { ["--mv" as string]: c.col } : undefined} data-kind={c.a.type}><Icon a={c.a} /><span className="move-n">{c.name}</span><span className="move-h">{c.cost !== undefined && <b className="num">{c.cost} ram</b>}{c.how}</span>{i < 9 && <kbd aria-hidden>{i + 1}</kbd>}</button>)}
          </div>
          <div className="go">
            {me.deck.length > 0 && <span className="ram mono" role="meter" aria-label="RAM" aria-valuemin={0} aria-valuemax={me.stats.ram} aria-valuenow={ram - ramUsed}>ram <b className="num">{ram - ramUsed}</b>/{me.stats.ram}</span>}
            <button className="btn primary" onClick={() => go(true)} disabled={slots > 0 && plan.length === 0}>{slots ? "¡vamos!" : "aguantar"}</button>
            <button className="btn" onClick={() => go(false)}>que decida ella</button>
            <div className="go-more"><button className="linkish" onClick={() => { setPlan([]); auto(); }}>automático</button><button className="linkish" onClick={() => leave(false)}>retirarse</button></div>
          </div>
        </> : <><Replay round={b.state.history.at(-1)} log={b.state.log.slice(0, v.at)} slot={v.slot} intro={phase === "intro"} /><div className="dock-wait"><button className="btn sm" onClick={jump}>saltar</button><button className="btn sm" aria-pressed={fast} onClick={() => { localStorage.setItem("nko:fight-fast", fast ? "0" : "1"); setFast(!fast); }}>velocidad ×{fast ? 2 : 1}</button></div></>}
      </div>
    </section>, document.body);
}

/** Cierra la pelea y, si venía de la historia, le dice cómo ha acabado. */
function leave(won: boolean) {
  const st = useStore.getState(), node = st.battle?.storyNode; st.endBattle();
  if (node) { window.dispatchEvent(new CustomEvent("nko:story-battle", { detail: { won } })); }
}

/** Mientras se pelea, los cruces que se han jugado: se ve qué contestaba a qué y por cuál va. */
function Replay({ round, log, slot, intro }: { round?: { round: number; a: Action[]; b: Action[] }; log: LogEntry[]; slot: number | null; intro: boolean }) {
  if (intro || !round) return <p className="dock-hint">Rápido corta al cargado. Cargado rompe la guardia. Guardia devuelve el rápido.</p>;
  const lines = log.filter((l) => l.round === round.round && l.kind !== "end").slice(-4);
  return <>
    <div className="lanes" data-replay>
      {Array.from({ length: Math.max(round.a.length, round.b.length) }, (_, i) => { const m = round.a[i], t = round.b[i], o = outcome(m, t); return <div key={i} className="lane" data-tone={o?.tone} data-now={slot === i || undefined}><span className="lane-them" data-known={!!t || undefined}>{t ? <><Icon a={t} />{label(t)}</> : "nada"}</span><span className="lane-how mono">{o?.text ?? "contra"}</span><span className="lane-me" data-empty={!m || undefined}>{m ? <><Icon a={m} />{label(m)}</> : "nada"}</span></div>; })}
    </div>
    <ol className="blow" aria-hidden>{lines.map((l, i) => <li key={`${l.text}${i}`} data-me={l.actor === 0 || undefined}>{l.text}</li>)}</ol>
  </>;
}

function Plate({ f, hp, mom, side, lv }: { f: Fighter; hp: number; mom: number; side: Side; lv?: number }) {
  const p = Math.max(0, hp / f.stats.hp);
  return (
    <div className="plate" data-side={side}>
      <div className="plate-n"><strong>{f.name}</strong>{lv !== undefined && <span className="mono">nv {lv}</span>}<span className="mono num plate-hp">{Math.max(0, hp)}<small>/{f.stats.hp}</small></span></div>
      <div className="life" role="meter" aria-label={`vida de ${f.name}`} aria-valuemin={0} aria-valuemax={f.stats.hp} aria-valuenow={Math.max(0, hp)} style={{ ["--v" as string]: p }} data-low={p < 0.3 || undefined}><i /><b /></div>
      <div className="plate-b"><span className="pips" role="img" aria-label={`impulso ${mom} de ${MAX_MOMENTUM}`} data-full={mom >= MAX_MOMENTUM || undefined}>{[0, 1, 2].map((i) => <i key={i} data-on={i < mom || undefined} />)}</span>{(Object.keys(f.statuses) as StatusId[]).filter((s) => (f.statuses[s] ?? 0) > 0).map((s) => <span key={s} className="st mono">{STATUS_LABEL[s]} {f.statuses[s]}</span>)}</div>
    </div>
  );
}

export const MEDALS = [["ganar", 1], ["con más de media vida", 2], ["con un remate", 4]] as const;
function Result({ won, low, fin, hit, rounds }: { won: boolean; low: number; fin: boolean; hit: number; rounds: number }) {
  const b = useStore((s) => s.battle)!, record = useStore((s) => s.recordFight), [extra, setExtra] = useState(0), once = useRef(false);
  const got = won ? 1 | (low >= 0.5 ? 2 : 0) | (fin ? 4 : 0) : 0;
  useEffect(() => { if (once.current) return; once.current = true; if (b.enemyId && !b.ghost && got) setExtra(record(b.enemyId, got)); }, []);
  const again = () => { const id = b.enemyId!, st = useStore.getState(); st.endBattle(); setTimeout(() => st.startBattle(id), 40); };
  return (
    <div className="result">
      <div><h2>{won ? "Victoria." : "Derrota."}</h2><p>{won ? `+${40 + extra} créditos, +2 chatarra, +60 xp` : "+10 créditos, +20 xp. Mira qué prepara antes de elegir."}</p></div>
      {won && !b.ghost && <ul className="medals">{MEDALS.map(([t, bit]) => <li key={bit} data-on={(got & bit) > 0 || undefined}><Medal />{t}</li>)}</ul>}
      <p className="mono result-s">{rounds} rondas, mejor golpe {hit}</p>
      <div className="row">
        <button className="btn primary" onClick={() => leave(won)}>{b.storyNode ? (won ? "seguir la historia" : "volver a la historia") : "salir"}</button>
        {!b.storyNode && !b.ghost && <button className="btn" onClick={again}>{won ? "otra vez" : "revancha"}</button>}
        {!won && <button className="btn" onClick={() => { const st = useStore.getState(); st.endBattle(); st.closeTale(); st.setModule("deck"); }}>revisar build</button>}
      </div>
    </div>
  );
}
export const Medal = (): JSX.Element => <svg viewBox="0 0 24 24" aria-hidden><path d="M12 1.5l2.7 3.1 4.1-.4.3 4.1 3.4 2.3-2.2 3.5 1 4-4 1-1.7 3.7L12 21.2l-3.6 1.6-1.7-3.7-4-1 1-4-2.2-3.5 3.4-2.3.3-4.1 4.1.4z" /><path d="M8 12.3l2.7 2.7 5.3-5.7" fill="none" /></svg>;

/** Un dibujo por acción: se reconocen por la forma, no solo por el color. */
const ICON: Record<string, string> = {
  attack: "M3 8h7M2 12h9M3 16h7M13 6l7 6-7 6", heavy: "M12 2l2.5 6L21 6.5 17.5 12 21 17.5 14.5 16 12 22l-2.5-6L3 17.5 6.5 12 3 6.5 9.5 8z", defend: "M12 3l8 3v5.5c0 4.7-3.3 8-8 9.5-4.7-1.5-8-4.8-8-9.5V6zM12 7v10", finisher: "M13 2L5 13.5h6L10 22l9-12.5h-6z",
  ability: "M12 4v4M12 16v4M4 12h4M16 12h4M6.5 6.5L9 9M15 15l2.5 2.5M17.5 6.5L15 9M9 15l-2.5 2.5", hack: "M8 7l-5 5 5 5M16 7l5 5-5 5M13.5 5l-3 14", none: "M9 9a3 3 0 1 1 4.5 2.6c-1 .6-1.5 1.2-1.5 2.4M12 18v.1",
};
const Icon = ({ a }: { a?: Action }): JSX.Element => <svg className="ic" viewBox="0 0 24 24" fill={a?.type === "finisher" ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={ICON[a?.type ?? "none"]} /></svg>;
