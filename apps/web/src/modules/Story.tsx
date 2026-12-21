import { useEffect, type JSX } from "react";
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

      <District id={ch.id} kind={node.type} />
      <section className="story-paper" key={node.id}>
        {node.speaker && <div className="story-speaker mono">{node.speaker}</div>}
        <p className="story-text">{node.text}</p>
        <Beads nodes={ch.nodes.map((n) => n.id)} at={node.id} />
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
        <div className="chapters">
          {content.chapters.map((c, i) => {
            const done = pet.story.completed.includes(c.id);
            const current = c.id === pet.story.chapter;
            const unlocked = i === 0 || pet.story.completed.includes(content.chapters[i - 1]!.id);
            return (
              <button key={c.id} className="chapter-row" aria-current={current ? "step" : undefined} disabled={!unlocked || current}
                onClick={() => dispatch({ type: "storyGo", chapter: c.id, node: "start" })}>
                <span className="mono num muted">{String(i + 1).padStart(2, "0")}</span>
                <span className="chapter-title">{c.title}</span>
                <span className="chapter-leader" aria-hidden />
                <span className="tag">{done ? "completado" : current ? "en curso" : unlocked ? "disponible" : "bloqueado"}</span>
              </button>
            );
          })}
        </div>
      </section>
      {pet.story.flags.length > 0 && <p className="mono muted">decisiones: {pet.story.flags.join(", ")}</p>}
    </div>
  );
}

/** Cuentas de un collar: un nudo por escena del capítulo, rellenas hasta la actual. */
function Beads({ nodes, at }: { nodes: string[]; at: string }) {
  const i = Math.max(0, nodes.indexOf(at));
  return (
    <div className="beads" role="img" aria-label={`escena ${i + 1} de ${nodes.length}`}>
      {nodes.map((n, k) => <i key={n} data-s={k < i ? "done" : k === i ? "now" : "todo"} />)}
    </div>
  );
}

/** Lo que se ve por el shoji en cada distrito, dibujado como el resto de la habitación. */
function District({ id, kind }: { id: string; kind: string }) {
  const ink = "#2b2521", wood = "#8a6649", paper = "#f2d8a6";
  const scene: Record<string, JSX.Element> = {
    cap1: <g>
      {[[20, 70, 70], [110, 60, 80], [210, 75, 60], [290, 55, 90]].map(([x, h, w], i) => <g key={i}><rect x={x} y={150 - h!} width={w} height={h} fill={ink} opacity="0.16" /><path d={`M${x! - 6} ${150 - h!} h${w! + 12} l-8 -14 h${-w! + 4} Z`} fill="#c8553d" opacity="0.5" /></g>)}
      <path d="M0 40 Q100 60 200 38 T400 44" stroke={ink} strokeWidth="1.5" fill="none" opacity="0.5" />
      {[40, 90, 140, 250, 330].map((x) => <circle key={x} cx={x} cy={46 + (x % 3) * 4} r="5" fill="#f7dca0" stroke={wood} strokeWidth="1.5" />)}
    </g>,
    cap2: <g>
      {[[40, 120], [100, 150], [170, 100], [240, 160], [320, 130]].map(([x, h], i) => <g key={i}><rect x={x} y={150 - h!} width="46" height={h} fill={ink} opacity={0.12 + i * 0.03} />{Array.from({ length: Math.floor(h! / 18) }, (_, k) => <rect key={k} x={x! + 8} y={150 - h! + 8 + k * 18} width="30" height="6" fill="#fff" opacity="0.35" />)}</g>)}
    </g>,
    cap3: <g>
      {[30, 110, 190, 270].map((x) => <g key={x}><rect x={x} y="20" width="60" height="130" fill={ink} opacity="0.2" />{Array.from({ length: 7 }, (_, k) => <g key={k}><rect x={x + 6} y={28 + k * 17} width="48" height="11" fill={ink} opacity="0.25" /><circle cx={x + 48} cy={33 + k * 17} r="2" fill={k % 3 ? "#7fe0c8" : "#c8553d"} className="rack-led" style={{ animationDelay: `${(x + k * 70) % 900}ms` }} /></g>)}</g>)}
      <path d="M0 150 Q80 120 160 148 T330 140 T400 150" stroke={ink} strokeWidth="2" fill="none" opacity="0.4" />
    </g>,
  };
  return (
    <svg className="district" data-kind={kind} viewBox="0 0 400 160" role="img" aria-label="ilustración del distrito">
      <rect width="400" height="160" fill={paper} />
      {scene[id] ?? scene.cap1}
      <path d="M133 0 V160 M266 0 V160 M0 80 H400" stroke={wood} strokeWidth="5" />
      <rect x="2.5" y="2.5" width="395" height="155" fill="none" stroke={wood} strokeWidth="5" />
    </svg>
  );
}
