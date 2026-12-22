import { useEffect, useRef, useState, lazy, Suspense } from "react";
import { currentMood, pickPhrase, createRng, ternura, remainingMs, upcomingCountdowns, dayKey } from "@nko/core";
import { useStore, type Module } from "./store";
import { content, speciesById } from "./content";
import { Quick } from "./components/Quick";
import { Room, RoomStage, MODULE_NAMES, MODULE_ORDER } from "./components/Room";
import { Glyph } from "./components/Glyph";
import { BreakCoach } from "./components/BreakCoach";
import { Brief } from "./components/Brief";
import { FirstSteps } from "./components/FirstSteps";
import { PetStage } from "./components/PetStage";
import { Onboarding } from "./modules/Onboarding";
import { useNow } from "./hooks/useNow";
import { bridge } from "./bridge";
import { isNight } from "./look";
import { power } from "./hooks/spring";
import { watchBlocks, watchNight } from "./coach";
import { react as petReact } from "./components/PetStage";

// Cada módulo se carga aparte (el arranque solo trae la habitación) y se precarga en un rato libre,
// así abrirlo por primera vez no da tirones.
const LOADERS = {
  care: () => import("./modules/Care").then((m) => ({ default: m.Care })), focus: () => import("./modules/Focus").then((m) => ({ default: m.Focus })),
  deck: () => import("./modules/Deck").then((m) => ({ default: m.Deck })), battle: () => import("./modules/Battle").then((m) => ({ default: m.Battle })),
  story: () => import("./modules/Story").then((m) => ({ default: m.Story })), shop: () => import("./modules/Shop").then((m) => ({ default: m.Shop })),
  style: () => import("./modules/Style").then((m) => ({ default: m.Style })), net: () => import("./modules/Net").then((m) => ({ default: m.Net })),
} satisfies Record<Module, () => Promise<{ default: () => React.ReactElement }>>;
const VIEWS = Object.fromEntries(Object.entries(LOADERS).map(([k, l]) => [k, lazy(l)])) as Record<Module, React.LazyExoticComponent<() => React.ReactElement>>;
// Los ya cargados se pintan directamente: React.lazy, aunque esté descargado, enseña el hueco unos 300 ms.
const READY: Partial<Record<Module, () => React.ReactElement>> = {};
const loadModule = (m: Module) => LOADERS[m]().then((x) => { READY[m] = x.default; });
const CareScene = lazy(() => import("./modules/CareScene"));
const Tale = lazy(() => import("./modules/Tale"));
const Fight = lazy(() => import("./modules/Fight"));
let prefetched = false;
function prefetchModules() {
  if (prefetched) return;
  prefetched = true;
  const idle = (cb: () => void) => ((window as { requestIdleCallback?: (f: () => void, o?: object) => void }).requestIdleCallback ?? ((f: () => void) => setTimeout(f, 1500)))(cb, { timeout: 4000 });
  const list = Object.keys(LOADERS) as Module[];
  const next = () => { const l = list.shift(); if (l) void loadModule(l).catch(() => {}).finally(() => idle(next)); };
  idle(next);
}

export function useHeartbeat() {
  const tick = useStore((s) => s.tick);
  useEffect(() => {
    tick(Date.now());
    const id = setInterval(() => tick(Date.now()), 1000);
    return () => clearInterval(id);
  }, [tick]);
}

/** Frases espontáneas según el estado y lo habladora que sea. */
export function useChatter() {
  const rng = useRef(createRng(Date.now() >>> 0));
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const loop = () => {
      const s = useStore.getState();
      const gaps = [0, 180_000, 75_000, 35_000];
      const gap = gaps[s.settings.talkative] ?? 75_000;
      if (gap && s.pet && !s.bubble && s.focus.phase !== "focus" && !s.battle) {
        const text = pickPhrase(content, s.pet.care, { hour: new Date().getHours(), ternura: ternura(s.pet.build, s.pet.level, content), rng: rng.current, name: s.pet.name });
        s.say(text, 5000);
      }
      timer = setTimeout(loop, (gap || 60_000) * (0.7 + Math.random() * 0.6));
    };
    timer = setTimeout(loop, 8000);
    return () => clearTimeout(timer);
  }, []);
}

export function App() {
  const pet = useStore((s) => s.pet);
  useHeartbeat();
  useChatter();
  useEffect(() => bridge()?.onAction((a) => {
    const s = useStore.getState();
    if (a.type === "pet") { s.dispatch({ type: "care", action: { type: "pet" } }); petReact("pet"); }
    if (a.type === "open" && typeof a.module === "string" && MODULE_ORDER.includes(a.module as Module)) s.setModule(a.module as Module);
    if (a.type === "feed") { const food = content.shop.find((i) => i.kind === "food" && (s.pet?.inventory[i.id] ?? 0) > 0); if (food) s.dispatch({ type: "use", itemId: food.id }); else s.toast("no queda comida", "warn"); }
    if (a.type === "focus") { if (s.focus.phase === "idle") s.focusStart(); else s.focusStop(); }
    if (a.type === "sleep" && s.pet && !s.pet.care.sleeping && s.focus.phase !== "focus") s.dispatch({ type: "care", action: { type: "sleep" } });
  }), []);
  // En Electron la ventana se esconde en la bandeja sin que el navegador lo sepa: se para el dibujo (el pomodoro sigue).
  useEffect(() => bridge()?.onVisible?.((on) => { power.fps = on ? 60 : 1; window.dispatchEvent(new CustomEvent("nko:visible", { detail: on })); }), []);
  if (!pet) return <><Onboarding /><Toasts /></>;
  return <Device />;
}

function Device() {
  const sheet = useRef<HTMLElement>(null);
  const swipe = useSheetSwipe(sheet, () => useStore.getState().closePanel());
  const now = useNow(1000);
  const s = useStore();
  const next = upcomingCountdowns(s.countdowns, dayKey(new Date()))[0];
  useEffect(prefetchModules, []);
  // Rutina de noche (en Electron la lleva la mascota de escritorio).
  useEffect(() => (bridge() ? undefined : watchNight(useStore.getState, (t, kind) => { const st = useStore.getState(); st.say(t, 8000); if (kind === "bed" && st.pet && !st.pet.care.sleeping && st.focus.phase !== "focus") st.dispatch({ type: "care", action: { type: "sleep" } }); })), []);
  // Plan del día: aviso al empezar cada bloque. En Electron avisa la mascota de escritorio, no esta ventana.
  useEffect(() => (bridge() ? undefined : watchBlocks(useStore.getState, (t) => { useStore.getState().say(t, 7000); if ("Notification" in window && Notification.permission === "granted" && document.hidden) new Notification("NKo", { body: t, silent: true }); })), []);
  // Al abrir un módulo, la mascota mira el objeto que lo abre.
  useEffect(() => {
    if (!s.panel) return;
    const el = document.querySelector(`.room-svg [data-mod="${s.module}"]`);
    const r = el?.getBoundingClientRect();
    if (r) window.dispatchEvent(new CustomEvent("nko:look", { detail: { x: r.left + r.width / 2, y: r.top + r.height / 2 } }));
  }, [s.panel, s.module]);
  // Foco: al abrir un módulo va a su cabecera; al cerrar vuelve al objeto de la habitación que lo abrió.
  const opener = useRef<Element | null>(null);
  useEffect(() => {
    if (s.panel) {
      if (!sheet.current?.contains(document.activeElement)) opener.current = document.activeElement;
      // El módulo se carga bajo demanda: se espera a su título unos fotogramas.
      let tries = 0;
      const tryFocus = () => { const h = sheet.current?.querySelector<HTMLElement>(".module h1"); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); } else if (++tries < 30) requestAnimationFrame(tryFocus); else sheet.current?.querySelector<HTMLElement>(".hikite")?.focus(); };
      requestAnimationFrame(tryFocus);
    } else if (opener.current instanceof HTMLElement || opener.current instanceof SVGElement) { (opener.current as HTMLElement).focus?.({ preventScroll: true }); opener.current = null; }
  }, [s.panel, s.module]);
  const pet = s.pet!;
  const View = READY[s.module] ?? VIEWS[s.module];
  const mood = currentMood(pet.care);
  const sp = speciesById(pet.species);
  const hour = new Date(now).getHours();
  const night = isNight(s.look.room.light, hour);
  const tall = useTall();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (document.querySelector("dialog[open]")) return;
      if (e.key === "Escape") { useStore.getState().closePanel(); return; }
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement || e.metaKey || e.ctrlKey || e.altKey) return;
      const n = Number(e.key);
      if (n >= 1 && n <= MODULE_ORDER.length) useStore.getState().setModule(MODULE_ORDER[n - 1]!);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const focusing = s.focus.phase !== "idle";
  const rem = focusing ? remainingMs(s.focus, s.focusSettings, now) : 0;
  const clock = new Date(now).toLocaleTimeString("es", { hour: "2-digit", minute: "2-digit" });
  const idx = MODULE_ORDER.indexOf(s.module);
  const step = (d: number) => s.setModule(MODULE_ORDER[(idx + d + MODULE_ORDER.length) % MODULE_ORDER.length]!);
  const alert = { battle: !!(s.battle && !s.battle.state.done), deck: pet.build.attributePoints > 0 || pet.build.perkPoints > 0 };

  return (
    <div className="room-app" data-open={s.panel ? "1" : "0"} data-night={night ? "1" : "0"} data-focusing={focusing ? "1" : undefined}>
      <div className="room-world">
        <RoomStage active={s.panel ? s.module : null} onOpen={s.setModule} night={night} focusing={focusing} alert={alert} deco={s.look.room} field={s.look.field}>
          <div className="pet-zone"><PetStage size={tall ? 135 : 200} /></div>
          {s.bubble && <div className="bubble" key={s.bubble.text} role="status">{s.bubble.text}</div>}
        </RoomStage>
      </div>

      <header className="hud">
        <div className="hud-id">
          <span className="seal" aria-label="NKo">NKo</span>
          <div>
            <div className="mono hud-meta">{sp.name.toLowerCase()} · nv {pet.level} · {MOOD[mood]}</div>
            <div className="hud-name">{pet.name}</div>
          </div>
        </div>
        <div className="hud-right mono">
          {focusing && <button className="hud-timer" onClick={() => s.setModule("focus")}>{s.focus.phase === "focus" ? "foco" : "descanso"} {String(Math.floor(rem / 60000)).padStart(2, "0")}:{String(Math.floor((rem % 60000) / 1000)).padStart(2, "0")}</button>}
          {next && next.days <= 14 && <button className="hud-count" onClick={() => { sessionStorage.setItem("nko:focus-tab", "agenda"); window.dispatchEvent(new CustomEvent("nko:focus-tab", { detail: "agenda" })); s.setModule("focus"); }} title={`${next.title}: ${next.day}`}>{next.title.slice(0, 18)} · {next.days === 0 ? "hoy" : `${next.days} d`}</button>}
          <button className="hud-quick" onClick={() => window.dispatchEvent(new Event("nko:quick"))} aria-keyshortcuts="Control+K /">apuntar<kbd>{MAC ? "⌘K" : "Ctrl K"}</kbd></button>
          <span title="créditos: se ganan cuidándola, con foco y peleando">{pet.wallet.credits}<span className="unit"> créditos</span></span>
          <span className="muted">{clock}</span>
        </div>
      </header>

      <aside className="gauges" aria-label="estado">
        {(["hunger", "energy", "mood", "hygiene"] as const).map((k) => (
          <div key={k} className={`gauge${pet.care.stats[k] < 25 ? " low" : ""}`} title={`${LABEL[k]} ${Math.round(pet.care.stats[k])}`} role="meter" aria-label={LABEL[k]} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pet.care.stats[k])}>
            <span className="mono">{LABEL[k]}</span>
            <span className="gauge-tube"><i style={{ ["--v" as string]: pet.care.stats[k] / 100 }} /></span>
            <span className="mono gauge-v">{Math.round(pet.care.stats[k])}</span>
          </div>
        ))}
        <div className="gauge-t mono">ternura {ternura(pet.build, pet.level, content)}</div>
      </aside>

      <section ref={sheet} className="fusuma" data-mod={s.module} aria-hidden={!s.panel} aria-label={MODULE_NAMES[s.module]} inert={!s.panel}>
        <div className="fusuma-head" {...swipe}>
          <span className="grab" aria-hidden />
          <button className="hikite" onClick={s.closePanel} aria-label="cerrar (esc)"><span /></button>
          <Glyph m={s.module} key={s.module} />
          <div className="fusuma-title"><span className="mono">{String(idx + 1).padStart(2, "0")} / 08</span>{MODULE_NAMES[s.module]}</div>
          <div className="fusuma-nav">
            <button className="btn sm ghost" onClick={() => step(-1)} aria-label="anterior">←</button>
            <button className="btn sm ghost" onClick={() => step(1)} aria-label="siguiente">→</button>
          </div>
        </div>
        <main className="module" key={s.module}><Suspense fallback={null}><View /></Suspense></main>
      </section>
      {s.careMode && <Suspense fallback={<div className="caring" />}><CareScene /></Suspense>}
      {s.tale && <Suspense fallback={<div className="tale" data-dark />}><Tale /></Suspense>}
      {s.battle && <Suspense fallback={<div className="fight" />}><Fight key={s.battle.state.seed} /></Suspense>}
      <BreakCoach />
      <Brief night={night} />
      <FirstSteps />
      <Quick />
      {focusing && !s.panel && (
        <div className="scene-clock">
          <span className="scene-clock-n num" role="timer">{String(Math.floor(rem / 60000)).padStart(2, "0")}:{String(Math.floor((rem % 60000) / 1000)).padStart(2, "0")}</span>
          <span className="scene-clock-row mono">
            <span>{s.focus.phase === "focus" ? s.focus.label || "foco" : "descanso"}</span>
            <button onClick={s.focus.paused ? s.focusResume : s.focusPause}>{s.focus.paused ? "seguir" : "pausa"}</button>
            <button onClick={s.focusStop}>parar</button>
          </span>
        </div>
      )}
      <nav className="rail" aria-label="secciones" inert={s.panel}>
        {MODULE_ORDER.map((m) => <button key={m} onClick={() => s.setModule(m)} data-alert={(alert as Partial<Record<Module, boolean>>)[m] || undefined}><Glyph m={m} />{MODULE_NAMES[m]}</button>)}
      </nav>
      {!s.panel && !focusing && <p className="room-hint mono">toca un objeto de la habitación · 1-8</p>}
      <Toasts />
    </div>
  );
}

function Toasts() {
  const toasts = useStore((s) => s.toasts);
  return <div className="toasts" aria-live="polite">{toasts.map((t) => <div key={t.id} className={`toast ${t.tone}`}>{t.text}</div>)}</div>;
}

const MOOD: Record<string, string> = { happy: "contenta", ok: "tranquila", hungry: "con hambre", sleepy: "con sueño", dirty: "sucia", sad: "triste", sleeping: "durmiendo", away: "de viaje" };
const MAC = typeof navigator !== "undefined" && /mac|iphone|ipad/i.test(navigator.platform);
const LABEL = { hunger: "hambre", energy: "energía", mood: "ánimo", hygiene: "higiene" } as const;

function useTall() {
  const q = () => typeof window !== "undefined" && window.innerHeight > window.innerWidth * 1.1;
  const [t, setT] = useState(q);
  useEffect(() => { const on = () => setT(q()); window.addEventListener("resize", on); return () => window.removeEventListener("resize", on); }, []);
  return t;
}

/** En el móvil, la hoja de papel se cierra arrastrándola hacia abajo desde su cabecera. */
function useSheetSwipe(ref: React.RefObject<HTMLElement | null>, close: () => void) {
  const st = useRef<{ y: number; id: number } | null>(null);
  const mobile = () => window.matchMedia("(max-width: 760px), (max-aspect-ratio: 10/11)").matches;
  return {
    onPointerDown: (e: React.PointerEvent) => { if (!mobile() || (e.target as HTMLElement).closest("button")) return; st.current = { y: e.clientY, id: e.pointerId }; (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); },
    onPointerMove: (e: React.PointerEvent) => { if (!st.current || !ref.current) return; const dy = Math.max(0, e.clientY - st.current.y); ref.current.style.transition = "none"; ref.current.style.transform = `translateY(${dy}px)`; },
    onPointerUp: (e: React.PointerEvent) => {
      if (!st.current || !ref.current) return;
      const dy = e.clientY - st.current.y; st.current = null;
      ref.current.style.transition = ""; ref.current.style.transform = "";
      if (dy > 90) close();
    },
    onPointerCancel: () => { st.current = null; if (ref.current) { ref.current.style.transition = ""; ref.current.style.transform = ""; } },
  };
}
