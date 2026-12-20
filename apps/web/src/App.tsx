import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { currentMood, pickPhrase, createRng, ternura, remainingMs } from "@nko/core";
import { useStore, type Module } from "./store";
import { content, speciesById } from "./content";
import { FIELDS } from "./look";
import { Scene } from "./components/Scene";
import { PetStage } from "./components/PetStage";
import { Onboarding } from "./modules/Onboarding";
import { Care } from "./modules/Care";
import { Focus } from "./modules/Focus";
import { Deck } from "./modules/Deck";
import { Battle } from "./modules/Battle";
import { Story } from "./modules/Story";
import { Shop } from "./modules/Shop";
import { Style } from "./modules/Style";
import { Net } from "./modules/Net";
import { useNow } from "./hooks/useNow";
import { bridge } from "./bridge";
import { react as petReact } from "./components/PetStage";

const MODULES: [Module, string][] = [["care", "cuidado"], ["focus", "enfoque"], ["deck", "cyberdeck"], ["battle", "combate"], ["story", "historia"], ["shop", "tienda"], ["style", "estilo"], ["net", "red"]];
const VIEWS: Record<Module, () => React.ReactElement> = { care: Care, focus: Focus, deck: Deck, battle: Battle, story: Story, shop: Shop, style: Style, net: Net };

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
    if (a.type === "open" && typeof a.module === "string" && MODULES.some(([m]) => m === a.module)) s.setModule(a.module as Module);
    if (a.type === "feed") { const food = content.shop.find((i) => i.kind === "food" && (s.pet?.inventory[i.id] ?? 0) > 0); if (food) s.dispatch({ type: "use", itemId: food.id }); else s.toast("no queda comida", "warn"); }
    if (a.type === "focus") { if (s.focus.phase === "idle") s.focusStart(); else s.focusStop(); }
  }), []);
  if (!pet) return <><Onboarding /><Toasts /></>;
  return <Device />;
}

function Device() {
  const now = useNow(1000);
  const s = useStore();
  const pet = s.pet!;
  const View = VIEWS[s.module];
  // Subrayado de pestaña que se desliza (transform, sin animar layout).
  const tabsRef = useRef<HTMLElement>(null);
  const [ink, setInk] = useState<CSSProperties>({ opacity: 0 });
  useLayoutEffect(() => {
    const place = () => {
      const el = tabsRef.current?.querySelector<HTMLElement>('[aria-selected="true"]');
      if (!el) return;
      setInk({ transform: `translateX(${el.offsetLeft + 9}px) scaleX(${Math.max(1, el.offsetWidth - 18)})` });
    };
    place();
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [s.module]);
  const field = FIELDS[s.look.field];
  const mood = currentMood(pet.care);
  const sp = speciesById(pet.species);

  useEffect(() => {
    document.documentElement.style.setProperty("--field", field);
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement || e.metaKey || e.ctrlKey || e.altKey) return;
      const n = Number(e.key);
      if (n >= 1 && n <= MODULES.length) s.setModule(MODULES[n - 1]![0]);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [field]);

  const focusing = s.focus.phase !== "idle";
  const rem = focusing ? remainingMs(s.focus, s.focusSettings, now) : 0;
  const clock = new Date(now).toLocaleTimeString("es", { hour: "2-digit", minute: "2-digit" });

  return (
    <div className="device">
      <div className="device-top">
        <div className="brand"><b>NKo</b><span className="mono serial">os 0.1 · unidad {pet.id.slice(4, 8)}</span></div>
        <div className="top-right mono">
          {focusing && <button className="btn sm ghost" onClick={() => s.setModule("focus")}>● {s.focus.phase === "focus" ? "foco" : "descanso"} {String(Math.floor(rem / 60000)).padStart(2, "0")}:{String(Math.floor((rem % 60000) / 1000)).padStart(2, "0")}</button>}
          <span>{pet.wallet.credits}c</span>
          <span className="muted">{clock}</span>
        </div>
      </div>

      <div className="screen" style={{ background: field }}>
        <Scene look={s.look} field={field}>
          <PetStage size={250} />
        </Scene>
        {s.bubble && <div className="bubble" key={s.bubble.text} role="status">{s.bubble.text}</div>}
        <div className="screen-hud tl">[{sp.name.toLowerCase()} · nv {pet.level}]<div className="screen-name">{pet.name}</div></div>
        <div className="screen-hud tr">{MOOD[mood]}<br />ternura {ternura(pet.build, pet.level, content)}</div>
        <div className="screen-hud bl">
          {(["hunger", "energy", "mood", "hygiene"] as const).map((k) => (
            <span key={k} style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
              {LABEL[k]}
              <span style={{ width: 44, height: 5, background: "rgba(0,0,0,0.18)", borderRadius: 1, overflow: "hidden" }}>
                <span className="hudbar" style={{ ["--v" as string]: pet.care.stats[k] / 100, background: pet.care.stats[k] < 25 ? "#a5473b" : "var(--field-ink)" }} />
              </span>
            </span>
          ))}
        </div>
      </div>

      <div className="side">
        <nav className="tabs" role="tablist" aria-label="módulos" ref={tabsRef}>
          <span className="tab-ink" aria-hidden style={ink} />
          {MODULES.map(([m, label], i) => (
            <button key={m} role="tab" className="tab" aria-selected={s.module === m} onClick={() => s.setModule(m)}>
              <span className="k">{i + 1}</span>{label}{(m === "battle" && s.battle && !s.battle.state.done) || (m === "deck" && (pet.build.attributePoints > 0 || pet.build.perkPoints > 0)) ? <span className="dot" aria-label="pendiente" /> : null}
            </button>
          ))}
        </nav>
        <main className="module" key={s.module}><View /></main>
      </div>
      <Toasts />
    </div>
  );
}

function Toasts() {
  const toasts = useStore((s) => s.toasts);
  return <div className="toasts" aria-live="polite">{toasts.map((t) => <div key={t.id} className={`toast ${t.tone}`}>{t.text}</div>)}</div>;
}

const MOOD: Record<string, string> = { happy: "contenta", ok: "tranquila", hungry: "con hambre", sleepy: "con sueño", dirty: "sucia", sad: "triste", sleeping: "durmiendo", away: "de viaje" };
const LABEL = { hunger: "hambre", energy: "energía", mood: "ánimo", hygiene: "higiene" } as const;
