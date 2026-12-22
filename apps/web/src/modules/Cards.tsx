import { useMemo, useState } from "react";
import { dayKey, deckStats, dueCards, parseCardLines, BOX_DAYS, type Card } from "@nko/core";
import { useStore } from "../store";
import { Empty } from "../components/Empty";

/** Tarjetas de estudio: una caja de fichas de madera con 5 compartimentos (sistema Leitner). */
export function Cards() {
  const cards = useStore((s) => s.cards);
  const today = dayKey(new Date());
  const decks = useMemo(() => deckStats(cards, today), [cards, today]);
  const [session, setSession] = useState<{ deck?: string; queue: string[]; done: number; ok: number } | null>(null);
  const [adding, setAdding] = useState(false);
  const [open, setOpen] = useState<string | null>(null);

  const start = (deck?: string) => {
    const q = dueCards(cards, today, deck).slice(0, 40).map((c) => c.id);
    if (q.length) setSession({ deck, queue: q, done: 0, ok: 0 });
  };

  if (session) return <Review s={session} set={setSession} />;
  const due = decks.reduce((a, d) => a + d.due, 0);

  return (
    <>
      <section className="card">
        <div className="card-head"><h2 className="h2">Caja de fichas</h2><span className="tag">{due} para hoy</span></div>
        <LeitnerBox cards={cards} />
        <p className="small muted" style={{ maxWidth: "52ch" }}>
          Si aciertas, la ficha pasa al siguiente compartimento y vuelve más tarde ({BOX_DAYS.slice(1).join(", ")} días). Si fallas, vuelve al primero. Así repasas justo lo que se te olvida.
        </p>
        <div className="row">
          <button className="btn primary" disabled={!due} onClick={() => start()}>{due ? `repasar ${Math.min(due, 40)}` : "nada pendiente hoy"}</button>
          <button className="btn" onClick={() => setAdding((v) => !v)} aria-expanded={adding}>{adding ? "cerrar" : "añadir fichas"}</button>
        </div>
        {adding && <AddCards decks={decks.map((d) => d.deck)} onDone={() => setAdding(false)} />}
      </section>

      <section className="card">
        <div className="card-head"><h2 className="h2">Mazos</h2><span className="tag">{cards.length} fichas</span></div>
        {decks.length === 0 && <Empty art="notes" action={<button className="btn sm" onClick={() => setAdding(true)}>crear la primera</button>}>Aún no hay fichas. Pega una lista "pregunta ; respuesta" y se crean todas de golpe.</Empty>}
        <ul className="plain-list">
          {decks.map((d) => (
            <li key={d.deck}><div className="deck-row">
              <button className="deck-name" aria-expanded={open === d.deck} onClick={() => setOpen(open === d.deck ? null : d.deck)}>{d.deck}</button>
              <span className="leader" aria-hidden />
              <span className="mono small muted num">{d.mastered}/{d.total} dominadas</span>
              <button className="btn sm" disabled={!d.due} onClick={() => start(d.deck)}>{d.due ? `repasar ${d.due}` : "al día"}</button>
              <DeleteDeck deck={d.deck} />
            </div>{open === d.deck && <DeckEditor deck={d.deck} />}</li>
          ))}
        </ul>
      </section>
    </>
  );
}

function DeleteDeck({ deck }: { deck: string }) {
  const removeDeck = useStore((s) => s.removeDeck);
  const [sure, setSure] = useState(false);
  return sure
    ? <button className="btn sm" onClick={() => removeDeck(deck)} onBlur={() => setSure(false)} autoFocus>¿borrar el mazo?</button>
    : <button className="btn sm ghost" onClick={() => setSure(true)} aria-label={`borrar el mazo ${deck}`}>borrar</button>;
}

function LeitnerBox({ cards }: { cards: Card[] }) {
  const counts = [1, 2, 3, 4, 5].map((b) => cards.filter((c) => c.box === b).length);
  const max = Math.max(1, ...counts);
  return (
    <div className="leitner" role="img" aria-label={`fichas por compartimento: ${counts.join(", ")}`}>
      {counts.map((n, i) => (
        <div key={i} className="leitner-slot">
          <div className="leitner-stack">{Array.from({ length: Math.min(8, Math.ceil((n / max) * 8)) }, (_, k) => <i key={k} style={{ ["--k" as string]: k }} />)}</div>
          <span className="mono small">{n}</span>
          <span className="mono tiny muted">{i === 0 ? "cada día" : `${BOX_DAYS[i + 1]} d`}</span>
        </div>
      ))}
    </div>
  );
}

function AddCards({ decks, onDone }: { decks: string[]; onDone: () => void }) {
  const addCards = useStore((s) => s.addCards);
  const toast = useStore((s) => s.toast);
  const [deck, setDeck] = useState(decks[0] ?? "");
  const [text, setText] = useState("");
  const parsed = parseCardLines(text);
  return (
    <form className="add-cards" onSubmit={(e) => { e.preventDefault(); const n = addCards(deck || "general", parsed); if (n) { toast(`${n} fichas nuevas`, "ok"); setText(""); onDone(); } }}>
      <label className="small">mazo
        <input className="input" list="nko-decks" value={deck} maxLength={40} onChange={(e) => setDeck(e.target.value)} placeholder="biología, inglés…" />
        <datalist id="nko-decks">{decks.map((d) => <option key={d} value={d} />)}</datalist>
      </label>
      <label className="small">una ficha por línea: <span className="mono">pregunta ; respuesta</span>
        <textarea className="note-body" rows={6} value={text} maxLength={100_000} onChange={(e) => setText(e.target.value)} placeholder={"mitocondria ; produce la energía de la célula\nthe ladder ; la escalera"} />
      </label>
      <div className="row"><button className="btn primary" disabled={!parsed.length}>crear {parsed.length || ""} fichas</button><span className="small muted">Se guardan solo en este aparato (y viajan si te llevas la mascota).</span></div>
    </form>
  );
}

function Review({ s, set }: { s: { deck?: string; queue: string[]; done: number; ok: number }; set: (v: typeof s | null) => void }) {
  const cards = useStore((st) => st.cards);
  const review = useStore((st) => st.reviewCard);
  const say = useStore((st) => st.say);
  const [flipped, setFlipped] = useState(false);
  const card = cards.find((c) => c.id === s.queue[0]);

  if (!card) {
    const pct = s.done ? Math.round((s.ok / s.done) * 100) : 0;
    return (
      <section className="card review-end">
        <h2 className="h2">Repaso terminado</h2>
        <p className="lede">{s.done} fichas · {pct} % a la primera.</p>
        <button className="btn primary" onClick={() => set(null)}>volver a los mazos</button>
      </section>
    );
  }
  const answer = (knew: boolean) => {
    review(card.id, knew);
    setFlipped(false);
    // Las falladas vuelven al final de la cola (una vez), como en una caja de fichas real.
    const rest = s.queue.slice(1);
    const queue = knew || rest.includes(card.id) ? rest : [...rest, card.id];
    const done = s.done + 1, ok = s.ok + (knew ? 1 : 0);
    if (!queue.length && done >= 5) say(ok / done > 0.8 ? "Te lo sabes casi todo." : "Mañana repasamos las difíciles.", 3500);
    set({ ...s, queue, done, ok });
  };
  return (
    <section className="review" onKeyDown={(e) => {
      if (e.key === " " && !flipped) { e.preventDefault(); setFlipped(true); }
      else if (flipped && (e.key === "1" || e.key === "ArrowLeft")) answer(false);
      else if (flipped && (e.key === "2" || e.key === "ArrowRight")) answer(true);
    }}>
      <div className="row" style={{ justifyContent: "space-between" }}>
        <span className="tag">{card.deck} · compartimento {card.box}</span>
        <span className="mono small muted num">{s.done + 1} / {s.done + s.queue.length}</span>
      </div>
      <button className="ficha" data-flipped={flipped ? "1" : undefined} onClick={() => setFlipped((v) => !v)} aria-live="polite" aria-label={flipped ? `respuesta: ${card.back}` : `pregunta: ${card.front}. Pulsa para ver la respuesta`} autoFocus>
        <span className="ficha-face front"><span className="ficha-q">{card.front}</span><span className="mono tiny muted">toca o espacio para girar</span></span>
        <span className="ficha-face back"><span className="mono tiny muted">{card.front}</span><span className="ficha-a">{card.back}</span></span>
      </button>
      <div className="row review-actions">
        <button className="btn" disabled={!flipped} onClick={() => answer(false)}>no la sabía <span className="kbd">1</span></button>
        <button className="btn primary" disabled={!flipped} onClick={() => answer(true)}>la sabía <span className="kbd">2</span></button>
        <button className="btn ghost" onClick={() => set({ ...s, queue: [] })}>terminar</button>
      </div>
    </section>
  );
}

/** Lista de fichas de un mazo: se corrigen escribiendo encima (se guarda al salir del campo) o se quitan. */
function DeckEditor({ deck }: { deck: string }) {
  const cards = useStore((s) => s.cards).filter((c) => c.deck === deck);
  const edit = useStore((s) => s.editCard);
  const remove = useStore((s) => s.removeCard);
  return (
    <ul className="plain-list deck-editor">
      {cards.map((c) => (
        <li key={c.id}>
          <input className="input" defaultValue={c.front} maxLength={300} onBlur={(e) => e.target.value !== c.front && edit(c.id, e.target.value, c.back)} aria-label="pregunta" />
          <input className="input" defaultValue={c.back} maxLength={600} onBlur={(e) => e.target.value !== c.back && edit(c.id, c.front, e.target.value)} aria-label="respuesta" />
          <span className="mono tiny muted" title="compartimento">c{c.box}</span>
          <button className="btn sm ghost" onClick={() => remove(c.id)} aria-label={`quitar la ficha ${c.front}`}>quitar</button>
        </li>
      ))}
    </ul>
  );
}
