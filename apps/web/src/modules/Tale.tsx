/**
 * La historia, representada: cada nodo del guion (packages/content/scripts/story.py) son planos con quién sale, qué hace, qué dice y dónde mira la cámara.
 * Al acabar los planos toca decidir, recoger, comprar o pelear; la pelea se abre encima (Fight.tsx) y al volver sigue por donde iba.
 */
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { getChapter, getNode, nextChapter, type Beat, type StoryNode } from "@nko/core";
import { useStore } from "../store";
import { content, coatOf } from "../content";
import { installed, wareOf } from "../ware";
import { DEFAULT_LOOK, type Look } from "../look";
import { Pet, type Act, type CyberSet, type Mien } from "../components/Pet";
import { power, prefersReducedMotion } from "../hooks/spring";
import { Set as Stage, preloadScene, sceneOf, type Camera, type SceneId } from "../stage/Set";
import { sfx } from "../stage/sfx";

interface Role { name: string; species: Parameters<typeof coatOf>[0]; coat: string; look: Look; ware: CyberSet; size: number; pitch: number }
interface Actor { x: number; act: Act | null; key: number; mien: Mien | null; gone?: boolean; quick?: boolean; drop?: boolean }
type Phase = "title" | "beats" | "choice" | "reward" | "shop" | "retry" | "end";
interface Line { who: string | null; text: string; n: number; voice?: boolean }

const roleCache = new Map<string, Role>();
function roleOf(id: string): Role {
  if (id === "yo") { const { pet, look } = useStore.getState(); return { name: pet!.name, species: pet!.species, coat: pet!.coat, look: { ...look, temper: "tranquila" }, ware: wareOf(installed(pet!.build)), size: 1, pitch: 1.3 }; }
  const had = roleCache.get(id); if (had) return had;
  const c = content.cast.find((x) => x.id === id), e = content.enemies.find((x) => x.id === id), base = { ...DEFAULT_LOOK, blush: !!c };
  const r: Role = c ? { name: c.name, species: c.species, coat: c.coat, look: { ...base, ...c.wear }, ware: {}, size: c.size, pitch: c.pitch } : { name: e?.name ?? id, species: e?.species ?? "bear", coat: e?.coat ?? "", look: { ...base, ...e?.wear }, ware: wareOf(e?.implants ?? []), size: e?.story ? 1.12 : 1, pitch: e?.species === "bear" ? 0.7 : e?.species === "axolotl" ? 1.5 : 1.1 };
  roleCache.set(id, r); return r;
}
/** Texto de la decisión que dejó esa marca. */
export const choiceOf = (flag: string) => content.chapters.flatMap((c) => c.nodes).flatMap((n) => n.choices ?? []).find((c) => c.flag === flag)?.label;
const AMB: Record<SceneId, string> = { dojo: "#c98a4c", mercado: "#b0603c", torre: "#4c5a86", servidores: "#3f7a69", azotea: "#d9a08a" };

export default function Tale() {
  const story = useStore((s) => s.pet!.story), battle = useStore((s) => s.battle), dispatch = useStore((s) => s.dispatch), close = useStore((s) => s.closeTale);
  const ch = getChapter(content, story.chapter)!, node = getNode(content, story.chapter, story.node) ?? ch.nodes[0]!, replay = story.completed.includes(ch.id), idx = content.chapters.indexOf(ch);
  const cam = useRef<Camera>(null), box = useRef<HTMLElement>(null), [scene, setScene] = useState<SceneId>(() => sceneOf(node.scene, "mercado")), [dark, setDark] = useState(true), [dim, setDim] = useState(false);
  const [phase, setPhase] = useState<Phase>("beats"), [actors, setActors] = useState<Record<string, Actor>>({}), [line, setLine] = useState<Line | null>(null), [shown, setShown] = useState(0);
  const live = useRef(true), skip = useRef(false), run = useRef(0), n = useRef(0), tapped = useRef<(() => void) | null>(null), typing = useRef(false), stage = useRef(actors); stage.current = actors;
  const flags = useStore((s) => s.pet!.story.flags);

  const wait = useCallback((ms: number) => (skip.current ? Promise.resolve() : new Promise<void>((r) => { const t = setTimeout(done, ms); function done() { clearTimeout(t); tapped.current = null; r(); } tapped.current = done; })), []);
  const tap = () => { if (typing.current) { typing.current = false; return; } tapped.current?.(); };
  const put = (id: string, a: Partial<Actor>) => setActors((s) => ({ ...s, [id]: { ...(s[id] ?? { x: 0, act: null, mien: null, key: 0 }), key: ++n.current, ...a } }));
  const paint = () => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())));
  const look = (b: Beat) => {
    const c = cam.current, on = Object.values(stage.current).filter((a) => !a.gone), x = (b.who ? stage.current[b.who]?.x : 0) ?? 0, mid = on.length ? on.reduce((s, a) => s + a.x, 0) / on.length : 0;
    if (b.cam === "close") c?.to(x * 0.39, -0.13, 1.8); else if (b.cam === "who") c?.to(x * 0.32, -0.06, 1.3); else if (b.cam === "two") c?.to(mid * 0.4, -0.02, 1.12); else if (b.cam === "wide") c?.to(0, 0, 1);
  };
  const flash = (b: Beat) => {
    const c = cam.current, s = c?.size(), f = c?.fx, x = s ? s.w * (0.5 + ((b.who && stage.current[b.who]?.x) || 0) * 0.4) : 0, y = s ? s.h * 0.6 : 0, z = s ? Math.min(s.h * 0.4, s.w * 0.34) : 0; setDim(b.fx === "dark"); if (!s || skip.current) return;
    if (b.fx === "shake") { c!.shake(16); sfx.hit(true); } else if (b.fx === "glitch") { f?.glitch(x, y, z, "#ff9c84", 520); sfx.zap(); } else if (b.fx === "confetti") { f?.confetti(s.w, s.h); sfx.win(); } else if (b.fx === "ring") { f?.ring(x, s.h * 0.83, z, "#ffc46b", 760, true); sfx.power(); } else if (b.fx === "embers") { f?.embers(x, s.h * 0.8, z, "#ffcf7a"); sfx.zap(); }
  };

  /** Un plano. Con texto, espera a que lo leas; sin texto, dura lo que dice el guion. */
  const play = async (b: Beat, id: number) => {
    const here = () => live.current && run.current === id, who = b.who; flash(b);
    if (who && !b.voice) {
      const side = b.enter === "left" ? -1.5 : 1.5;
      if (b.enter && b.enter !== "drop") {
        put(who, { x: side, act: "walk", mien: null, gone: false, quick: true, drop: false }); await paint(); if (!here()) return;
        put(who, { x: b.exit ? (b.exit === "left" ? -1.6 : 1.6) : b.x ?? 0.45, act: "walk", quick: false }); if (b.cam) look({ ...b, cam: "wide" }); await wait(b.exit ? 1250 : 1050); if (!here()) return;
        if (b.exit) { put(who, { gone: true, act: null }); await wait(b.wait ?? 0); return; }
      } else if (b.enter === "drop") { put(who, { x: b.x ?? 0.45, act: null, gone: false, quick: true, drop: true }); await wait(420); const s = cam.current?.size(); if (s && !skip.current) { cam.current?.fx?.dust(s.w * (0.5 + (b.x ?? 0.45) * 0.4), s.h * 0.83, s.w * 0.1); cam.current?.shake(12); } }
      else if (b.exit) { put(who, { x: b.exit === "left" ? -1.6 : 1.6, act: "walk", quick: false }); look(b); await wait(1150); if (!here()) return; put(who, { gone: true, act: null }); await wait(b.wait ?? 0); return; }
      else if (!stage.current[who] || stage.current[who]!.gone) { put(who, { x: b.x ?? 0.45, gone: false, quick: true, act: null }); await paint(); }
      put(who, { act: (b.act as Act) ?? null, mien: (b.mien as Mien) ?? null }); await paint();
    }
    if (!here()) return; look(b);
    if (!b.say) { await wait(b.wait ?? 500); if (who && here()) put(who, { act: null }); return; }
    if (skip.current) return;
    setLine({ who: who ?? null, text: b.say, n: ++n.current, voice: b.voice }); setShown(0); typing.current = true;
    const pitch = who ? roleOf(who).pitch : 0, len = b.say.length; let i = prefersReducedMotion() ? len : 0;
    while (i < len && typing.current && here() && !skip.current) { i = Math.min(len, i + 1); setShown(i); const chr = b.say[i - 1]!; if (pitch && i % 3 === 0 && /\p{L}/u.test(chr)) sfx.talk(pitch); await new Promise((r) => setTimeout(r, /[.!?…]/.test(chr) ? 170 : chr === "," || chr === ":" ? 90 : 24)); }
    typing.current = false; if (!here()) return; setShown(len);
    if (who && !b.voice && b.act === "talk") put(who, { act: null, mien: (b.mien as Mien) === "talk" ? null : (b.mien as Mien) ?? null });
    if (!skip.current) await new Promise<void>((r) => { tapped.current = () => { tapped.current = null; r(); }; });
  };

  // ---- representar el nodo ----
  useEffect(() => {
    if (battle) return; const id = ++run.current, here = () => live.current && run.current === id; skip.current = false; cam.current?.fx?.stop();
    void (async () => {
      const next = sceneOf(node.scene, "mercado"), first = node.id === ch.start, moved = next !== scene || first || !Object.keys(stage.current).length; setLine(null); setDim(false); setPhase("beats");
      if (moved) { setDark(true); await Promise.all([preloadScene(next), new Promise((r) => setTimeout(r, 420))]); if (!here()) return; setScene(next); cam.current?.to(first ? 0.12 : 0, -0.03, first ? 1.24 : 1.08, true); }
      const cast: Record<string, Actor> = {}; for (const c of node.cast ?? []) { const had = moved ? undefined : stage.current[c.id]; cast[c.id] = { x: c.x, act: null, mien: null, key: ++n.current, quick: !had || had.gone }; } setActors(cast); await paint(); if (!here()) return; setDark(false);
      if (first) { setPhase("title"); cam.current?.to(-0.06, -0.02, 1.12); await wait(3200); if (!here()) return; skip.current = false; setPhase("beats"); await wait(250); }
      const has = useStore.getState().pet!.story.flags;
      for (const b of node.beats ?? [{ who: null, say: node.text } as Beat]) { if (!here()) return; if ((b.if && !has.includes(b.if)) || (b.unless && has.includes(b.unless))) continue; await play(b, id); }
      if (!here()) return; skip.current = false; setDim(false);
      if (node.type === "battle") { fight(); return; }
      if (node.type === "dialogue" && !node.choices && node.next) { go(node.next); return; }
      if (node.type !== "dialogue") setLine(null); setPhase(node.type === "dialogue" ? "choice" : node.type === "reward" ? "reward" : node.type === "shop" ? "shop" : "end"); cam.current?.to(0, -0.01, 1.05);
    })();
  }, [story.chapter, node.id]);

  const go = (next: string, flag?: string) => dispatch({ type: "storyGo", chapter: ch.id, node: next, flag });
  const fight = () => { setLine(null); setPhase("retry"); useStore.getState().startBattle(node.enemy!, node.id); };
  useEffect(() => {
    const onDone = (e: Event) => { if ((e as CustomEvent<{ won: boolean }>).detail.won && node.next) go(node.next); };
    window.addEventListener("nko:story-battle", onDone); return () => window.removeEventListener("nko:story-battle", onDone);
  });

  // La habitación se tapa y se para mientras dura (la pelea hace lo mismo y la destapa al cerrarse).
  useEffect(() => {
    if (battle) return; const app = document.querySelector<HTMLElement>(".room-app"); power.covered = true; if (app) app.inert = true; window.dispatchEvent(new CustomEvent("nko:visible", { detail: false }));
    return () => { power.covered = false; if (app) app.inert = false; window.dispatchEvent(new CustomEvent("nko:visible", { detail: true })); };
  }, [!!battle]);
  useEffect(() => { live.current = true; return () => { live.current = false; run.current++; tapped.current?.(); }; }, []);

  const keys = useRef<(e: KeyboardEvent) => void>(() => {});
  keys.current = (e) => {
    if (battle || e.metaKey || e.ctrlKey || e.altKey) return; const onButton = e.target instanceof HTMLButtonElement;
    if (e.key === "Escape") { e.preventDefault(); close(); }
    else if ((e.key === " " || e.key === "Enter" || e.key === "ArrowRight") && !onButton) { e.preventDefault(); tap(); }
    else if (phase === "choice") node.choices?.[Number(e.key) - 1] && choose(Number(e.key) - 1);
    if (e.key !== "Tab" && !(onButton && (e.key === "Enter" || e.key === " "))) e.stopPropagation();
  };
  useEffect(() => { const f = (e: KeyboardEvent) => keys.current(e); window.addEventListener("keydown", f, true); return () => window.removeEventListener("keydown", f, true); }, []);
  useEffect(() => { if (phase !== "beats" && phase !== "title") box.current?.querySelector<HTMLElement>(".tale-act button")?.focus({ preventScroll: true }); else box.current?.focus({ preventScroll: true }); }, [phase]);

  const choose = (i: number) => { const c = node.choices![i]!; sfx.tap(); go(c.next, c.flag); };
  const claim = () => { if (node.reward && !replay) dispatch({ type: "reward", ...node.reward }); sfx.win(); };
  const finish = (on: boolean) => { claim(); const nx = nextChapter(content, ch.id); dispatch({ type: "storyGo", chapter: nx?.id ?? ch.id, node: "start", complete: ch.id }); if (!on || !nx) close(); };
  const made = [...new Set(ch.nodes.flatMap((x) => x.choices ?? []).filter((c) => c.flag && flags.includes(c.flag)).map((c) => c.label))];
  const inBeats = phase === "beats" || phase === "title";

  return createPortal(
    <section ref={box} tabIndex={-1} className="tale" role="dialog" aria-modal aria-label={`historia: ${ch.title}`} data-dark={dark || undefined} data-dim={dim || undefined} data-phase={phase} hidden={!!battle}>
      <div className="tale-stage" onClick={inBeats ? tap : undefined}>
        <Stage id={scene} cam={cam}>
          {Object.entries(actors).filter(([, a]) => !a.gone).map(([id, a]) => <Player key={id} id={id} a={a} scene={scene} z={line?.who === id} />)}
        </Stage>
      </div>
      <div className="bar" aria-hidden /><div className="bar" data-low aria-hidden />
      {phase === "title" && <div className="chapter-card" onClick={tap}><span className="mono">capítulo {idx + 1}</span><h2>{ch.title}</h2><p>{ch.district}</p></div>}
      <header className="tale-top">{inBeats && <button className="btn sm" onClick={() => { skip.current = true; typing.current = false; tapped.current?.(); }}>saltar escena</button>}<button className="btn sm" onClick={close}>salir</button></header>

      <div className="tale-low">
        {line && inBeats || (line && phase === "choice") ? (
          <div className="say" data-who={line.who ? (line.who === "yo" ? "yo" : "otro") : "voz"} key={line.n} onClick={inBeats ? tap : undefined}>
            {line.who && <b>{roleOf(line.who).name}{line.voice && line.who === "rin" ? " (por radio)" : ""}</b>}
            <p><span aria-hidden>{line.text.slice(0, shown)}<i>{line.text.slice(shown)}</i></span><span className="sr" aria-live="polite">{line.text}</span></p>
            {inBeats && shown >= line.text.length && <svg className="say-more" viewBox="0 0 12 12" aria-hidden><path d="M2 4l4 4 4-4" /></svg>}
          </div>
        ) : null}
        <div className="tale-act">
          {phase === "choice" && node.choices?.map((c, i) => <button key={c.label} className="pick" onClick={() => choose(i)}><kbd aria-hidden>{i + 1}</kbd>{c.label}</button>)}
          {phase === "reward" && <div className="loot"><h3>{node.text}</h3><Loot r={node.reward} off={replay} /><button className="btn primary" onClick={() => { claim(); go(node.next!); }}>{replay ? "seguir" : "recoger"}</button></div>}
          {phase === "shop" && <div className="loot"><h3>{node.text}</h3><p>Puedes comprar ahora y volver cuando quieras.</p><div className="row"><button className="btn primary" onClick={() => go(node.next!)}>seguir</button><button className="btn" onClick={() => { close(); useStore.getState().setModule("shop"); }}>ver el puesto</button></div></div>}
          {phase === "retry" && <div className="loot"><h3>{node.text}</h3><p>Aún no has ganado este combate. Cada intento te enseña algo: el siguiente lo empiezas con ventaja.</p><div className="row"><button className="btn primary" onClick={fight}>pelear</button><button className="btn" onClick={() => { close(); useStore.getState().setModule("deck"); }}>mejorar su build</button></div></div>}
          {phase === "end" && <div className="loot" data-end><span className="mono">fin del capítulo {idx + 1}</span><h3>{ch.title}</h3><Loot r={node.reward} off={replay} />{made.length > 0 && <p>Tus decisiones: {made.join(", ")}.</p>}<div className="row">{nextChapter(content, ch.id) ? <button className="btn primary" onClick={() => finish(true)}>siguiente capítulo</button> : <button className="btn primary" onClick={() => finish(false)}>volver a casa</button>}{nextChapter(content, ch.id) && <button className="btn" onClick={() => finish(false)}>dejarlo por hoy</button>}</div></div>}
        </div>
      </div>
    </section>, document.body);
}

function Player({ id, a, scene, z }: { id: string; a: Actor; scene: SceneId; z: boolean }) {
  const r = roleOf(id), c = coatOf(r.species, r.coat);
  return (
    <div className="player" data-quick={a.quick || undefined} data-drop={a.drop || undefined} style={{ ["--x" as string]: a.x, ["--k" as string]: r.size, zIndex: z ? 3 : 2 } as CSSProperties}>
      <Pet stage species={r.species as never} fur={c.fur} belly={c.belly} accent={c.accent} coatId={c.id} mood="ok" look={r.look} cyber={r.ware} size={100} still act={a.act} actKey={a.key} dir={a.x > 0.05 ? -1 : 1} mien={a.mien} ambient={AMB[scene]} grade={0.14} title={r.name} />
    </div>
  );
}

function Loot({ r, off }: { r: StoryNode["reward"]; off: boolean }) {
  if (!r) return null; const it = r.implant ? content.implants.find((i) => i.id === r.implant) : null, pet = useStore.getState().pet!, c = coatOf(pet.species, pet.coat);
  const rows = [r.credits && `${r.credits} créditos`, r.scrap && `${r.scrap} chatarra`, r.blueprints && `${r.blueprints} ${r.blueprints === 1 ? "plano" : "planos"}`, r.xp && `${r.xp} xp`].filter(Boolean) as string[];
  return (
    <div className="spoils" data-off={off || undefined}>
      {it && <div className="spoil-ware"><span aria-hidden><Pet stage species={pet.species} fur={c.fur} belly={c.belly} accent={c.accent} coatId={c.id} mood="happy" look={{ ...DEFAULT_LOOK, led: useStore.getState().look.led }} cyber={{ [it.slot]: it.rarity }} size={104} still frozen /></span><div><strong>{it.name}</strong><p>{it.description}</p></div></div>}
      <ul>{rows.map((x) => <li key={x} className="num">{x}</li>)}</ul>
      {off && <p>Ya lo tienes: esta vez es solo por el gusto.</p>}
    </div>
  );
}
