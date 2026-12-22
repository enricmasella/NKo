import { getChapter, getNode } from "@nko/core";
import { useStore } from "../store";
import { content } from "../content";
import { District } from "../components/District";
import { choiceOf } from "./Tale";

/** Portada de la historia: por dónde vas, capítulos y decisiones. Se juega a pantalla completa (Tale.tsx). */
export function Story() {
  const pet = useStore((s) => s.pet)!, dispatch = useStore((s) => s.dispatch), open = useStore((s) => s.openTale);
  const ch = getChapter(content, pet.story.chapter), node = getNode(content, pet.story.chapter, pet.story.node);
  if (!ch || !node) return <div className="module-enter"><p className="muted">Historia no encontrada.</p></div>;
  const idx = content.chapters.indexOf(ch), done = pet.story.completed.includes(ch.id), fresh = node.id === ch.start, all = pet.story.completed.length >= content.chapters.length, path = ch.nodes.map((n) => n.id), at = path.indexOf(node.id), made = pet.story.flags.map(choiceOf).filter(Boolean);
  return (
    <div className="module-enter">
      <button className="poster" onClick={open} aria-label={`${fresh ? "empezar" : "seguir"}: ${ch.title}`}>
        <District id={ch.id} kind={node.type} />
        <span className="poster-t"><span className="mono">capítulo {idx + 1} de {content.chapters.length}, {ch.district.toLowerCase()}</span><strong>{ch.title}</strong></span>
      </button>
      <p className="story-pitch">{fresh ? ch.pitch : node.text}</p>
      {!fresh && <div className="beads" role="img" aria-label={`escena ${at + 1} de ${path.length}`}>{path.map((n, k) => <i key={n} data-s={k < at ? "done" : k === at ? "now" : "todo"} />)}</div>}
      <div className="row story-go"><button className="btn primary" onClick={open}>{fresh ? (done ? "volver a verlo" : "empezar") : "seguir la historia"}</button>{!fresh && <button className="btn ghost" onClick={() => dispatch({ type: "storyGo", chapter: ch.id, node: "start" })}>desde el principio</button>}</div>
      {all && fresh && done && <p className="muted small">Has terminado los tres capítulos. Puedes repetirlos y decidir otra cosa; las recompensas no se repiten.</p>}

      <section>
        <h2 className="h2">Capítulos</h2>
        <div className="chapters">
          {content.chapters.map((c, i) => {
            const ok = pet.story.completed.includes(c.id), current = c.id === ch.id, free = i === 0 || pet.story.completed.includes(content.chapters[i - 1]!.id);
            return (
              <button key={c.id} className="chapter-row" aria-current={current ? "step" : undefined} disabled={!free || current} onClick={() => dispatch({ type: "storyGo", chapter: c.id, node: "start" })}>
                <span className="mono num muted">{i + 1}</span><span className="chapter-title">{c.title}</span><span className="chapter-leader" aria-hidden /><span className="tag">{ok ? "completado" : current ? "en curso" : free ? "disponible" : "bloqueado"}</span>
              </button>
            );
          })}
        </div>
      </section>
      {made.length > 0 && <section><h2 className="h2">Lo que has decidido</h2><ul className="choices-made">{made.map((m) => <li key={m}>{m}</li>)}</ul><p className="muted small">Algunas decisiones te dan ventaja en las peleas y cambian los finales.</p></section>}
    </div>
  );
}
