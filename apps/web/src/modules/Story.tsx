import { useEffect } from "react";
import { getChapter, getNode, nextChapter } from "@nko/core";
import { useStore } from "../store";
import { content } from "../content";

export function Story() {
  const pet = useStore((s) => s.pet)!;
  const dispatch = useStore((s) => s.dispatch);
  const startBattle = useStore((s) => s.startBattle);
  const setModule = useStore((s) => s.setModule);
  const ch = getChapter(content, pet.story.chapter);
  const node = getNode(content, pet.story.chapter, pet.story.node);
  const replay = pet.story.completed.includes(pet.story.chapter);

  const go = (next: string, flag?: string) => dispatch({ type: "storyGo", chapter: pet.story.chapter, node: next, flag });

  useEffect(() => {
    const onDone = (e: Event) => {
      const { won } = (e as CustomEvent<{ won: boolean }>).detail;
      const n = getNode(content, useStore.getState().pet!.story.chapter, useStore.getState().pet!.story.node);
      if (won && n?.next) go(n.next);
    };
    window.addEventListener("nko:story-battle", onDone);
    return () => window.removeEventListener("nko:story-battle", onDone);
  });

  if (!ch || !node) return <div className="module-enter"><p className="muted">Historia no encontrada.</p></div>;
  const idx = content.chapters.findIndex((c) => c.id === ch.id);

  const claim = (thenNext?: string) => {
    if (node.reward && !replay) dispatch({ type: "reward", ...node.reward });
    if (thenNext) go(thenNext);
  };

  return (
    <div className="module-enter">
      <header>
        <span className="tag">módulo 05 · historia · capítulo {String(idx + 1).padStart(2, "0")}/{String(content.chapters.length).padStart(2, "0")}</span>
        <h1 className="h1">{ch.title}</h1>
        <p className="lede">Nekópolis · {ch.district}{replay ? " · repetición sin recompensas" : ""}</p>
      </header>

      <section className="card" style={{ padding: 20 }}>
        {node.speaker && <div className="tag" style={{ marginBottom: 8 }}>{node.speaker}</div>}
        <p style={{ fontSize: 18, lineHeight: 1.45, margin: 0, maxWidth: "52ch", letterSpacing: "-0.005em" }}>{node.text}</p>
        {node.reward && (
          <div className="row" style={{ marginTop: 14 }}>
            {node.reward.credits ? <span className="chip">+{node.reward.credits} créditos</span> : null}
            {node.reward.scrap ? <span className="chip">+{node.reward.scrap} chatarra</span> : null}
            {node.reward.blueprints ? <span className="chip">+{node.reward.blueprints} planos</span> : null}
            {node.reward.xp ? <span className="chip">+{node.reward.xp} xp</span> : null}
            {node.reward.implant ? <span className="chip rar rar-prototype">{content.implants.find((i) => i.id === node.reward!.implant)?.name}</span> : null}
          </div>
        )}
        <div className="row" style={{ marginTop: 18 }}>
          {node.type === "dialogue" && node.choices?.map((c) => <button key={c.label} className="btn" onClick={() => go(c.next, c.flag)}>{c.label}</button>)}
          {node.type === "dialogue" && !node.choices && node.next && <button className="btn primary" onClick={() => go(node.next!)}>seguir</button>}
          {node.type === "reward" && <button className="btn primary" onClick={() => claim(node.next)}>{replay ? "seguir" : "recoger"}</button>}
          {node.type === "battle" && <button className="btn primary" onClick={() => startBattle(node.enemy!, node.id)}>combatir</button>}
          {node.type === "battle" && <button className="btn ghost" onClick={() => setModule("deck")}>revisar build</button>}
          {node.type === "shop" && <><button className="btn" onClick={() => setModule("shop")}>abrir tienda</button><button className="btn primary" onClick={() => go(node.next!)}>seguir</button></>}
          {node.type === "end" && (
            <button className="btn primary" onClick={() => {
              claim();
              const next = nextChapter(content, ch.id);
              dispatch({ type: "storyGo", chapter: next?.id ?? ch.id, node: "start", complete: ch.id });
            }}>{nextChapter(content, ch.id) ? "siguiente capítulo" : "fin (por ahora)"}</button>
          )}
        </div>
      </section>

      <section>
        <h2 className="h2">Capítulos</h2>
        <div style={{ display: "grid", gap: 6 }}>
          {content.chapters.map((c, i) => {
            const done = pet.story.completed.includes(c.id);
            const current = c.id === pet.story.chapter;
            const unlocked = i === 0 || pet.story.completed.includes(content.chapters[i - 1]!.id);
            return (
              <button key={c.id} className={`card hover ${current ? "sel" : ""}`} style={{ textAlign: "left", display: "flex", gap: 14, alignItems: "center", opacity: unlocked ? 1 : 0.4 }} disabled={!unlocked || current}
                onClick={() => dispatch({ type: "storyGo", chapter: c.id, node: "start" })}>
                <span className="mono num muted">{String(i + 1).padStart(2, "0")}</span>
                <span className="card-title" style={{ flex: 1 }}>{c.title}</span>
                <span className="tag">{done ? "completado" : current ? "en curso" : unlocked ? "disponible" : "bloqueado"}</span>
              </button>
            );
          })}
          <div className="card muted small">03 · Subsuelo de servidores — próximamente.</div>
        </div>
      </section>
      {pet.story.flags.length > 0 && <p className="mono muted">decisiones: {pet.story.flags.join(", ")}</p>}
    </div>
  );
}
