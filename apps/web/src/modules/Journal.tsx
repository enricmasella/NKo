import { useMemo, useState } from "react";
import { dayKey, moodAverage, type JournalEntry } from "@nko/core";
import { useStore } from "../store";
import { downloadText, fileStamp, journalToCsv } from "../exportText";

const MOODS: { v: JournalEntry["mood"]; label: string; mouth: string }[] = [
  { v: 1, label: "fatal", mouth: "M14 27 Q20 21 26 27" },
  { v: 2, label: "regular", mouth: "M14 26 Q20 23 26 26" },
  { v: 3, label: "normal", mouth: "M14 25 H26" },
  { v: 4, label: "bien", mouth: "M14 24 Q20 28 26 24" },
  { v: 5, label: "genial", mouth: "M13 23 Q20 31 27 23" },
];
const SHADE = ["", "#c9b8a6", "#d9c7a8", "#e3d2b0", "#b9a06e", "#8b6243"];

function Face({ mouth }: { mouth: string }) {
  return (
    <svg viewBox="0 0 40 40" width="34" height="34" aria-hidden>
      <circle cx="20" cy="20" r="17" fill="none" stroke="currentColor" strokeWidth="2" />
      <circle cx="14.5" cy="16" r="1.8" fill="currentColor" /><circle cx="25.5" cy="16" r="1.8" fill="currentColor" />
      <path d={mouth} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

/** Diario de ánimo: un sello al día y una línea. Se queda en este aparato. */
export function Journal() {
  const journal = useStore((s) => s.journal);
  const saveJournal = useStore((s) => s.saveJournal);
  const today = dayKey(new Date());
  const mine = journal.find((j) => j.day === today);
  const [mood, setMood] = useState<JournalEntry["mood"] | null>(mine?.mood ?? null);
  const [text, setText] = useState(mine?.text ?? "");
  const avg = moodAverage(journal, today);
  const byDay = useMemo(() => new Map(journal.map((j) => [j.day, j])), [journal]);

  // 12 semanas en columnas de lunes a domingo, como el calendario de la pared.
  const weeks = useMemo(() => {
    const end = new Date(); const start = new Date(end); start.setDate(end.getDate() - 7 * 11 - ((end.getDay() + 6) % 7));
    const cols: string[][] = [];
    for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) { const i = Math.floor((d.getTime() - start.getTime()) / (7 * 864e5)); (cols[i] ??= []).push(dayKey(d)); }
    return cols;
  }, [today]);
  const recent = [...journal].reverse().slice(0, 7);

  return (
    <>
      <section className="card">
        <div className="card-head"><h2 className="h2">¿Qué tal hoy?</h2><span className="tag">{avg === null ? "sin datos esta semana" : `media semanal ${avg.toFixed(1)}`}</span></div>
        <div className="moods" role="radiogroup" aria-label="ánimo de hoy">
          {MOODS.map((m) => (
            <button key={m.v} role="radio" aria-checked={mood === m.v} className="mood" data-on={mood === m.v ? "1" : undefined} onClick={() => setMood(m.v)}>
              <Face mouth={m.mouth} /><span className="small">{m.label}</span>
            </button>
          ))}
        </div>
        <form className="row" onSubmit={(e) => { e.preventDefault(); if (mood) saveJournal(mood, text); }}>
          <input className="input" style={{ flex: 1, minWidth: 0 }} value={text} maxLength={280} onChange={(e) => setText(e.target.value)} placeholder="una línea: qué ha pasado, qué te preocupa…" aria-label="nota del día" />
          <button className="btn primary" disabled={!mood}>{mine ? "actualizar" : "guardar"}</button>
        </form>
      </section>

      <section className="card">
        <div className="card-head"><h2 className="h2">Últimas 12 semanas</h2><div className="row" style={{ gap: 8 }}><span className="tag">{journal.length} días apuntados</span><button className="btn sm ghost" disabled={!journal.length} onClick={() => downloadText(`diario-${fileStamp()}.csv`, journalToCsv(journal), "text/csv")}>exportar .csv</button></div></div>
        <div className="mood-grid" role="img" aria-label={`ánimo de las últimas 12 semanas, ${journal.length} días con entrada`}>
          {weeks.map((col, i) => (
            <div key={i} className="mood-col">{col.map((d) => { const j = byDay.get(d); return <i key={d} title={j ? `${d}: ${MOODS[j.mood - 1]!.label}${j.text ? " · " + j.text : ""}` : d} style={j ? { background: SHADE[j.mood] } : undefined} data-today={d === today ? "1" : undefined} />; })}</div>
          ))}
        </div>
        <div className="row small muted mood-legend"><span>fatal</span>{[1, 2, 3, 4, 5].map((v) => <i key={v} style={{ background: SHADE[v] }} />)}<span>genial</span></div>
        {recent.length > 0 && (
          <ul className="plain-list journal-list">
            {recent.map((j) => <li key={j.day}><span className="mono small muted num">{j.day.slice(5).replace("-", "/")}</span><span className="chip">{MOODS[j.mood - 1]!.label}</span><span>{j.text || <span className="muted">sin nota</span>}</span></li>)}
          </ul>
        )}
      </section>
    </>
  );
}
