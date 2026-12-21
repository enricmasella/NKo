import { useMemo, useState, useEffect } from "react";
import { dayKey, weekReview, focusStats, upcomingCountdowns, goalProgress } from "@nko/core";
import { useStore } from "../store";
import { downloadText, fileStamp, notesToMarkdown } from "../exportText";

const DOW = ["l", "m", "x", "j", "v", "s", "d"];
const MONTHS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const pad = (n: number) => String(n).padStart(2, "0");
const hm = (ms: number) => { const d = new Date(ms); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };

/** Minutos de foco por día (clave YYYY-MM-DD). */
function minutesByDay(sessions: { start: number; minutes: number }[]) {
  const m: Record<string, number> = {};
  for (const s of sessions) { const k = dayKey(new Date(s.start)); m[k] = (m[k] ?? 0) + s.minutes; }
  return m;
}

/* ---------------- Agenda: calendario del mes + recordatorios ---------------- */
export function Agenda({ now }: { now: number }) {
  const s = useStore();
  const today = dayKey(new Date(now));
  const [cursor, setCursor] = useState(() => { const d = new Date(now); return new Date(d.getFullYear(), d.getMonth(), 1); });
  const [sel, setSel] = useState(today);
  const [text, setText] = useState("");
  const [time, setTime] = useState("18:00");
  const mins = useMemo(() => minutesByDay(s.sessions), [s.sessions]);

  const y = cursor.getFullYear(), mo = cursor.getMonth();
  const lead = (new Date(y, mo, 1).getDay() + 6) % 7; // lunes primero
  const days = new Date(y, mo + 1, 0).getDate();
  const cells: (string | null)[] = [...Array(lead).fill(null), ...Array.from({ length: days }, (_, i) => `${y}-${pad(mo + 1)}-${pad(i + 1)}`)];
  const due = (k: string) => s.tasks.filter((t) => t.due === k && !t.done).length;
  const rems = (k: string) => s.reminders.filter((r) => dayKey(new Date(r.at)) === k);
  const maxMin = Math.max(60, ...Object.values(mins));

  const add = (e: React.FormEvent) => {
    e.preventDefault();
    const [hh, mm] = time.split(":").map(Number);
    const [yy, MM, dd] = sel.split("-").map(Number);
    s.addReminder(text, new Date(yy!, MM! - 1, dd!, hh ?? 9, mm ?? 0).getTime());
    setText("");
  };

  const dayTasks = s.tasks.filter((t) => t.due === sel);
  const daySessions = s.sessions.filter((x) => dayKey(new Date(x.start)) === sel);
  const upcoming = s.reminders.filter((r) => !r.notified).slice(0, 6);

  return (
    <>
      <Countdowns today={today} defaultDay={sel > today ? sel : ""} />
      <section>
        <div className="card-head">
          <h2 className="h2">{MONTHS[mo]} {y}</h2>
          <div className="row" style={{ gap: 6 }}>
            <button className="btn sm ghost" onClick={() => setCursor(new Date(y, mo - 1, 1))} aria-label="mes anterior">←</button>
            <button className="btn sm ghost" onClick={() => { const d = new Date(now); setCursor(new Date(d.getFullYear(), d.getMonth(), 1)); setSel(today); }}>hoy</button>
            <button className="btn sm ghost" onClick={() => setCursor(new Date(y, mo + 1, 1))} aria-label="mes siguiente">→</button>
          </div>
        </div>
        <div className="cal" role="grid" aria-label="calendario">
          {DOW.map((d) => <span key={d} className="cal-dow mono">{d}</span>)}
          {cells.map((k, i) => k === null ? <span key={`e${i}`} /> : (
            <button key={k} className="cal-day" data-today={k === today ? "1" : undefined} data-sel={k === sel ? "1" : undefined} onClick={() => setSel(k)}
              style={{ ["--heat" as string]: (mins[k] ?? 0) / maxMin }} aria-label={`${k}: ${mins[k] ?? 0} min de foco, ${due(k)} tareas, ${rems(k).length} recordatorios`}>
              <span className="num">{Number(k.slice(8))}</span>
              <span className="cal-marks">{due(k) > 0 && <i className="m-task" />}{rems(k).length > 0 && <i className="m-rem" />}</span>
            </button>
          ))}
        </div>
        <p className="small muted" style={{ marginTop: 8 }}>El tono del día marca los minutos de foco. Punto marrón: tarea que vence. Punto rojo: recordatorio.</p>
      </section>

      <section>
        <div className="card-head"><h2 className="h2">{sel === today ? "Hoy" : new Date(sel + "T12:00").toLocaleDateString("es", { weekday: "long", day: "numeric", month: "long" })}</h2><span className="tag">{mins[sel] ?? 0} min de foco</span></div>
        <form className="row" onSubmit={add}>
          <input className="input" style={{ flex: 1, minWidth: 140 }} placeholder="recuérdame… (examen, entregar práctica)" value={text} maxLength={120} onChange={(e) => setText(e.target.value)} aria-label="texto del recordatorio" />
          <input className="input" type="time" value={time} onChange={(e) => setTime(e.target.value)} aria-label="hora" />
          <button className="btn" type="submit" disabled={!text.trim()}>avisar</button>
        </form>
        <ul className="plain-list">
          {rems(sel).map((r) => (
            <li key={r.id}><span className="mono num">{hm(r.at)}</span><span style={{ flex: 1, opacity: r.notified ? 0.55 : 1 }}>{r.text}</span><button className="btn sm ghost" onClick={() => s.removeReminder(r.id)} aria-label={`borrar ${r.text}`}>×</button></li>
          ))}
          {dayTasks.map((t) => (
            <li key={t.id}><span className="mono">tarea</span><span style={{ flex: 1, textDecoration: t.done ? "line-through" : "none" }}>{t.title}</span></li>
          ))}
          {daySessions.map((x) => (
            <li key={x.id}><span className="mono num">{hm(x.start)}</span><span style={{ flex: 1 }} className="muted">{x.minutes} min · {x.label || "sin etiqueta"}</span></li>
          ))}
          {!rems(sel).length && !dayTasks.length && !daySessions.length && <li className="muted small">Nada este día.</li>}
        </ul>
      </section>

      {upcoming.length > 0 && (
        <section>
          <h2 className="h2">Próximos avisos</h2>
          <ul className="plain-list">
            {upcoming.map((r) => <li key={r.id}><span className="mono num">{new Date(r.at).toLocaleDateString("es", { day: "2-digit", month: "2-digit" })} {hm(r.at)}</span><span style={{ flex: 1 }}>{r.text}</span></li>)}
          </ul>
        </section>
      )}
    </>
  );
}

/* ---------------- Apuntes ---------------- */
export function Notes() {
  const s = useStore();
  const [openId, setOpenId] = useState<string | null>(() => { const h = sessionStorage.getItem("nko:note"); return s.notes.some((n) => n.id === h) ? h : s.notes[0]?.id ?? null; });
  // Desde la búsqueda se puede pedir un apunte aunque la pestaña ya esté abierta.
  useEffect(() => { sessionStorage.removeItem("nko:note"); const on = (e: Event) => setOpenId((e as CustomEvent<string>).detail); window.addEventListener("nko:note", on); return () => window.removeEventListener("nko:note", on); }, []);
  const [q, setQ] = useState("");
  const list = s.notes.filter((n) => !q || (n.title + n.body + n.label).toLowerCase().includes(q.toLowerCase()));
  const note = s.notes.find((n) => n.id === openId) ?? null;

  return (
    <>
      <div className="row">
        <input className="input" style={{ flex: 1 }} placeholder="buscar en apuntes" value={q} onChange={(e) => setQ(e.target.value)} aria-label="buscar en apuntes" />
        <button className="btn" onClick={() => setOpenId(s.saveNote({ title: "", body: "", label: "" }))}>nuevo apunte</button>
        <button className="btn ghost" disabled={!s.notes.length} onClick={() => downloadText(`apuntes-${fileStamp()}.md`, notesToMarkdown(s.notes), "text/markdown")}>exportar .md</button>
      </div>

      {note && (
        <section className="note-sheet">
          <div className="row">
            <input className="note-title" placeholder="título" value={note.title} maxLength={80} onChange={(e) => s.saveNote({ id: note.id, title: e.target.value })} aria-label="título del apunte" />
            <input className="input" style={{ width: 140 }} placeholder="asignatura" value={note.label} maxLength={40} onChange={(e) => s.saveNote({ id: note.id, label: e.target.value })} aria-label="asignatura" />
          </div>
          <textarea className="note-body" placeholder="escribe aquí… se guarda solo" value={note.body} maxLength={20000} onChange={(e) => s.saveNote({ id: note.id, body: e.target.value })} aria-label="contenido del apunte" />
          <div className="row small muted" style={{ justifyContent: "space-between" }}>
            <span className="mono">guardado {hm(note.updatedAt)} · {note.body.trim() ? note.body.trim().split(/\s+/).length : 0} palabras</span>
            <button className="btn sm ghost" onClick={() => { s.removeNote(note.id); setOpenId(s.notes.find((n) => n.id !== note.id)?.id ?? null); }}>borrar</button>
          </div>
        </section>
      )}

      <ul className="plain-list">
        {list.map((n) => (
          <li key={n.id}>
            <button className="note-row" data-on={n.id === openId ? "1" : undefined} onClick={() => setOpenId(n.id)}>
              <span style={{ flex: 1, textAlign: "left" }}>{n.title || "sin título"}</span>
              {n.label && <span className="chip">{n.label}</span>}
              <span className="mono num muted">{new Date(n.updatedAt).toLocaleDateString("es", { day: "2-digit", month: "2-digit" })}</span>
            </button>
          </li>
        ))}
        {!s.notes.length && <li className="muted small">Aún no hay apuntes. Lo que escribas se queda en este dispositivo.</li>}
      </ul>
    </>
  );
}

/* ---------------- Estadísticas ---------------- */
export function Stats({ now }: { now: number }) {
  const s = useStore();
  const stats = focusStats(s.sessions, new Date(now));
  const today = dayKey(new Date(now));
  const mins = useMemo(() => minutesByDay(s.sessions), [s.sessions]);
  const maxWeek = Math.max(25, ...stats.week.map((w) => w.minutes));

  // 12 semanas, columnas de lunes a domingo.
  const end = new Date(now); end.setHours(12, 0, 0, 0);
  const start = new Date(end); start.setDate(end.getDate() - ((end.getDay() + 6) % 7) - 7 * 11);
  const heat: { k: string; m: number; future: boolean }[] = [];
  for (let d = new Date(start); heat.length < 84; d.setDate(d.getDate() + 1)) { const k = dayKey(d); heat.push({ k, m: mins[k] ?? 0, future: k > today }); }
  const maxHeat = Math.max(30, ...heat.map((h) => h.m));

  let streak = 0;
  for (let d = new Date(end); ; d.setDate(d.getDate() - 1)) {
    const k = dayKey(d);
    if (mins[k]) streak++;
    else if (k !== today) break;
    if (streak > 3650) break;
  }
  const active = Object.values(mins).filter(Boolean);
  const best = Object.entries(mins).sort((a, b) => b[1] - a[1])[0];
  const doneTasks = s.tasks.filter((t) => t.done).length;

  return (
    <>
      <Goals now={now} />
      <WeekReviewCard now={now} />
      <section className="stat-row">
        <div><span className="stat-n num">{streak}</span><span className="small muted">días seguidos</span></div>
        <div><span className="stat-n num">{Math.round(stats.total / 6) / 10}</span><span className="small muted">horas en total</span></div>
        <div><span className="stat-n num">{active.length ? Math.round(stats.total / active.length) : 0}</span><span className="small muted">min por día activo</span></div>
        <div><span className="stat-n num">{doneTasks}</span><span className="small muted">tareas hechas</span></div>
      </section>

      <section>
        <div className="card-head"><h2 className="h2">Esta semana</h2><span className="tag">{stats.todayMin} min hoy</span></div>
        <div style={{ display: "flex", alignItems: "flex-end", gap: 6, height: 80, marginTop: 12 }} aria-label="minutos de foco por día">
          {stats.week.map((w) => (
            <div key={w.day} style={{ flex: 1, display: "grid", gap: 4, justifyItems: "center" }} title={`${w.day}: ${w.minutes} min`}>
              <div style={{ width: "100%", height: 60, transformOrigin: "bottom", transform: `scaleY(${Math.max(2, (w.minutes / maxWeek) * 60) / 60})`, background: w.day === today ? "var(--accent)" : "var(--line-2)", borderRadius: 2, transition: "transform 500ms var(--ease-out)" }} />
              <span className="mono" style={{ fontSize: 11, color: "var(--ink-3)" }}>{"dlmxjvs"[new Date(w.day + "T12:00").getDay()]}</span>
            </div>
          ))}
        </div>
      </section>

      <section>
        <div className="card-head"><h2 className="h2">Últimas 12 semanas</h2>{best && <span className="tag">mejor día {best[0].slice(5)} · {best[1]} min</span>}</div>
        <div className="heat" aria-label="mapa de minutos de foco de las últimas 12 semanas">
          {heat.map((h) => <span key={h.k} title={`${h.k}: ${h.m} min`} data-future={h.future ? "1" : undefined} style={{ ["--heat" as string]: h.m / maxHeat }} />)}
        </div>
      </section>

      {Object.keys(stats.byLabel).length > 0 && (
        <section>
          <h2 className="h2">Por asignatura</h2>
          <div style={{ display: "grid", gap: 8, marginTop: 12 }}>
            {Object.entries(stats.byLabel).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([l, m]) => (
              <div key={l} className="meter" style={{ gridTemplateColumns: "120px 1fr 54px" }}>
                <span className="small" style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{l}</span>
                <div className="bar"><div className="fill" style={{ ["--v" as string]: Math.max(0, Math.min(1, m / stats.total)) }} /></div>
                <span className="mono num" style={{ textAlign: "right" }}>{m}m</span>
              </div>
            ))}
          </div>
        </section>
      )}
    </>
  );
}

/* ---------------- Cuentas atrás ---------------- */
function Countdowns({ today, defaultDay }: { today: string; defaultDay: string }) {
  const list = useStore((s) => s.countdowns);
  const add = useStore((s) => s.addCountdown);
  const remove = useStore((s) => s.removeCountdown);
  const [title, setTitle] = useState("");
  const [day, setDay] = useState("");
  const up = upcomingCountdowns(list, today);
  return (
    <section className="card">
      <div className="card-head"><h2 className="h2">Cuenta atrás</h2><span className="tag">exámenes y entregas</span></div>
      {up.length > 0 && (
        <ul className="countdowns">
          {up.map((c) => (
            <li key={c.id} className="countdown" data-soon={c.days <= 3 ? "1" : undefined}>
              <span className="countdown-n num">{c.days === 0 ? "hoy" : c.days}</span>
              <span className="mono tiny">{c.days === 0 ? "" : c.days === 1 ? "día" : "días"}</span>
              <span className="countdown-t">{c.title}</span>
              <span className="mono tiny muted">{new Date(c.day + "T12:00").toLocaleDateString("es", { day: "numeric", month: "short" })}</span>
              <button className="countdown-x" onClick={() => remove(c.id)} aria-label={`quitar ${c.title}`}>×</button>
            </li>
          ))}
        </ul>
      )}
      <form className="row countdown-form" onSubmit={(e) => { e.preventDefault(); add(title, day || defaultDay); setTitle(""); }}>
        <input className="input" style={{ flex: 1, minWidth: 0 }} value={title} maxLength={60} onChange={(e) => setTitle(e.target.value)} placeholder="examen de historia, entrega del TFG…" aria-label="qué cuenta atrás" />
        <input className="input" type="date" min={today} value={day || defaultDay} onChange={(e) => setDay(e.target.value)} aria-label="fecha" />
        <button className="btn" disabled={!title.trim() || !(day || defaultDay)}>añadir</button>
      </form>
    </section>
  );
}

/** Repaso de la semana: los últimos 7 días contra los 7 anteriores, con un consejo de la mascota. Todo se calcula aquí, nada sale del aparato. */
function WeekReviewCard({ now }: { now: number }) {
  const s = useStore();
  const name = s.pet?.name ?? "NKo";
  const r = useMemo(() => weekReview({ sessions: s.sessions, tasks: s.tasks, habits: s.habits, journal: s.journal, sleepLog: s.sleepLog }, new Date(now)),
    [s.sessions, s.tasks, s.habits, s.journal, s.sleepLog, Math.floor(now / 36e5)]);
  const diff = (a: number | null, b: number | null, unit: string) => {
    if (a === null) return "sin datos";
    if (b === null) return `${a}${unit}`;
    const d = Math.round((a - b) * 10) / 10;
    return d === 0 ? `${a}${unit}, igual` : `${a}${unit}, ${d > 0 ? "+" : "−"}${Math.abs(d)}`;
  };
  const rows: [string, string][] = [
    ["foco", diff(r.now.focusMin, r.prev.focusMin, " min")],
    ["tareas hechas", diff(r.now.tasksDone, r.prev.tasksDone, "")],
    ["hábitos", diff(r.now.habitPct, r.prev.habitPct, " %")],
    ["ánimo", diff(r.now.mood, r.prev.mood, " / 5")],
    ["sueño", diff(r.now.sleep, r.prev.sleep, " h")],
  ];
  return (
    <section className="review" aria-label="repaso de la semana">
      <div className="card-head"><h2 className="h2">Tu semana</h2><span className="tag">frente a la anterior</span></div>
      <dl className="review-grid">
        {rows.map(([k, v]) => <div key={k}><dt className="small muted">{k}</dt><dd className="num">{v}</dd></div>)}
      </dl>
      <p className="review-tip"><b>{name}:</b> {r.tip}</p>
    </section>
  );
}

const hm2 = (m: number) => (m < 60 ? `${m} min` : `${Math.round(m / 6) / 10} h`.replace(".", ","));
/** Metas de la semana por asignatura o proyecto: barra con lo hecho y una marca de por dónde deberías ir hoy. */
function Goals({ now }: { now: number }) {
  const s = useStore();
  const [label, setLabel] = useState(""), [hours, setHours] = useState("3");
  const list = goalProgress(s.goals, s.sessions, new Date(now));
  const known = [...new Set(s.sessions.map((x) => x.label).filter(Boolean))].slice(-20);
  const h = Number(hours.replace(",", "."));
  return (
    <section>
      <h2 className="h2">Metas de la semana</h2>
      {list.length > 0 && (
        <ul className="goals">
          {list.map((g) => (
            <li key={g.label} data-done={g.left === 0 || undefined}>
              <div className="goal-top"><span className="goal-n">{g.label}</span><span className="small muted num">{g.left === 0 ? `cumplida, ${hm2(g.done)}` : g.done >= g.pace ? `${hm2(g.done)} de ${hm2(g.minutes)}, vas bien` : `${hm2(g.done)} de ${hm2(g.minutes)}`}</span>
                <button className="btn sm ghost" onClick={() => s.focusStart(g.label)} disabled={s.focus.phase !== "idle"} aria-label={`empezar foco de ${g.label}`}>foco</button>
                <button className="btn sm ghost" onClick={() => s.removeGoal(g.label)} aria-label={`borrar meta de ${g.label}`}>×</button></div>
              <div className="goal-bar" role="meter" aria-label={g.label} aria-valuemin={0} aria-valuemax={g.minutes} aria-valuenow={Math.min(g.done, g.minutes)}><i style={{ transform: `scaleX(${Math.min(1, g.done / g.minutes)})` }} /><b style={{ left: `${Math.min(100, (g.pace / g.minutes) * 100)}%` }} title="por dónde deberías ir hoy" /></div>
            </li>
          ))}
        </ul>
      )}
      <form className="row goal-form" onSubmit={(e) => { e.preventDefault(); s.putGoal(label, h * 60); setLabel(""); }}>
        <input className="input" list="goal-labels" placeholder="asignatura o proyecto" value={label} maxLength={40} onChange={(e) => setLabel(e.target.value)} aria-label="asignatura o proyecto" />
        <datalist id="goal-labels">{known.map((k) => <option key={k} value={k} />)}</datalist>
        <input className="input num" inputMode="decimal" value={hours} maxLength={4} onChange={(e) => setHours(e.target.value)} aria-label="horas por semana" /><span className="small muted">h por semana</span>
        <button className="btn" type="submit" disabled={!label.trim() || !(h > 0)}>poner meta</button>
      </form>
      {list.length === 0 && <p className="small muted" style={{ margin: "10px 0 0" }}>Cuenta el foco que hagas con esa misma etiqueta, de lunes a domingo.</p>}
    </section>
  );
}
