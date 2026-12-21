import { useState, useEffect } from "react";
import { tabKeys } from "../components/tabs";
import { Cards } from "./Cards";
import { Journal } from "./Journal";
import { DayPlan } from "./DayPlan";
import { AmbientBar } from "../components/AmbientBar";
import { dayKey, daysUntil, habitStreak, needsBreak, phaseMinutes, remainingMs, sortTasks, type Repeat } from "@nko/core";
import { useStore } from "../store";
import { Agenda, Notes, Stats } from "./Study";
import { useNow } from "../hooks/useNow";

const PHASE: Record<string, string> = { idle: "listo", focus: "foco", shortBreak: "descanso", longBreak: "descanso largo" };
const REPEAT: Record<Repeat, string> = { daily: "cada día", weekdays: "entre semana", weekly: "cada semana" };
/** «hoy», «mañana», «ayer» o el día y el mes. */
function dueLabel(due: string, today: string): string {
  const n = daysUntil(due, today);
  return n === 0 ? "hoy" : n === 1 ? "mañana" : n === -1 ? "ayer" : new Date(`${due}T12:00`).toLocaleDateString("es", { day: "numeric", month: "short" });
}
const HABIT_ICONS = ["◐", "◆", "▲", "●", "✦", "■"];

export function Focus() {
  const now = useNow(500);
  const s = useStore();
  const f = s.focus;
  const total = phaseMinutes(s.focusSettings, f.phase) * 60_000 || s.focusSettings.focusMin * 60_000;
  const rem = f.phase === "idle" ? s.focusSettings.focusMin * 60_000 : remainingMs(f, s.focusSettings, now);
  const mm = Math.floor(rem / 60_000), ss = Math.floor((rem % 60_000) / 1000);
  const progress = f.phase === "idle" ? 0 : 1 - rem / total;
  const [label, setLabel] = useState(f.label);
  const [taskTitle, setTaskTitle] = useState("");
  const [priority, setPriority] = useState<0 | 1 | 2>(1);
  const [due, setDue] = useState("");
  const [repeat, setRepeat] = useState<Repeat | "">("");
  const [habit, setHabit] = useState("");
  const today = dayKey(new Date(now));
  const tasks = sortTasks(s.tasks, today);
  const water = s.wellbeing.water[today] ?? 0;
  const breakDue = needsBreak(s.wellbeing, now) && f.phase !== "focus";
  const [tab, setTab] = useState<FocusTab>(takeTabHint);
  // La cabecera (cuenta atrás) puede pedir una pestaña aunque el panel ya esté abierto.
  useEffect(() => { sessionStorage.removeItem("nko:focus-tab"); const on = (e: Event) => setTab((e as CustomEvent<FocusTab>).detail); window.addEventListener("nko:focus-tab", on); return () => window.removeEventListener("nko:focus-tab", on); }, []);
  const askNotif = () => { if (typeof Notification !== "undefined" && Notification.permission === "default") void Notification.requestPermission(); };

  return (
    <div className="module-enter">
      <div className="tabstrip fit" role="tablist" onKeyDown={tabKeys}>
        {([["clock", "reloj"], ["day", "día"], ["tasks", "tareas"], ["agenda", "agenda"], ["notes", "apuntes"], ["cards", "tarjetas"], ["journal", "diario"], ["stats", "progreso"]] as const).map(([k, l]) => (
          <button key={k} role="tab" aria-selected={tab === k} className="tab" tabIndex={tab === k ? 0 : -1} onClick={(e) => { setTab(k); e.currentTarget.scrollIntoView({ block: "nearest", inline: "nearest" }); }}>{l}</button>
        ))}
      </div>

      <header className="tab-head" key={tab}>
        <h1 className="h1">{TITLE[tab][0]}</h1>
        <p className="lede">{TITLE[tab][1]}</p>
      </header>

      {tab === "clock" && <>

      <section className="clock" data-phase={f.phase} data-paused={f.paused || undefined}>
        <div className="clock-n num" role="timer" aria-label={`${mm} minutos y ${ss} segundos`}>{String(mm).padStart(2, "0")}<i>:</i>{String(ss).padStart(2, "0")}</div>
        <div className="clock-line" aria-hidden><span style={{ transform: `scaleX(${progress})` }} /></div>
        <div className="clock-foot mono">
          <span>{PHASE[f.phase]}{f.paused ? " · pausa" : ""}</span>
          <span className="clock-cycles" role="img" aria-label={`ciclo ${f.cycle % s.focusSettings.longEvery} de ${s.focusSettings.longEvery}`}>{Array.from({ length: s.focusSettings.longEvery }, (_, i) => <i key={i} data-on={i < f.cycle % s.focusSettings.longEvery || undefined} />)}</span>
        </div>
        <div className="clock-go">
          <input className="input" placeholder="asignatura o proyecto" value={label} maxLength={40} onChange={(e) => setLabel(e.target.value)} aria-label="etiqueta de la sesión" />
          <select className="select" value={f.taskId ?? ""} onChange={(e) => useStore.setState({ focus: { ...f, taskId: e.target.value || null } })} aria-label="tarea">
            <option value="">sin tarea</option>
            {s.tasks.filter((t) => !t.done).map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}
          </select>
          {f.phase === "idle" && <button className="btn primary" onClick={() => { askNotif(); s.focusStart(label, f.taskId); }}>empezar foco</button>}
          {f.phase !== "idle" && !f.paused && <button className="btn" onClick={s.focusPause}>pausa</button>}
          {f.phase !== "idle" && f.paused && <button className="btn primary" onClick={s.focusResume}>seguir</button>}
          {f.phase !== "idle" && <button className="btn ghost" onClick={s.focusStop}>parar</button>}
        </div>
      </section>

      <details className="card">
        <summary className="mono" style={{ cursor: "pointer" }}>[ajustes del temporizador]</summary>
        <div className="grid2" style={{ marginTop: 12 }}>
          {([["focusMin", "foco (min)"], ["shortMin", "descanso (min)"], ["longMin", "descanso largo"], ["longEvery", "largo cada"]] as const).map(([k, l]) => (
            <label key={k} className="small muted" style={{ display: "grid", gap: 4 }}>{l}
              <input className="input" type="number" min={1} max={180} value={s.focusSettings[k]} onChange={(e) => s.setFocusSettings({ [k]: Number(e.target.value) })} />
            </label>
          ))}
          <label className="row small"><input type="checkbox" checked={s.focusSettings.autoStartBreaks} onChange={(e) => s.setFocusSettings({ autoStartBreaks: e.target.checked })} /> empezar descansos solos</label>
          <div className="row">{[[25, 5], [50, 10], [90, 20]].map(([a, b]) => <button key={a} className="btn sm" onClick={() => s.setFocusSettings({ focusMin: a, shortMin: b })}>{a}/{b}</button>)}</div>
        </div>
      </details>

      <AmbientBar />

      {breakDue && (
        <section className="card" style={{ borderColor: "var(--warn)" }}>
          <div className="card-head"><span className="card-title">Llevas {Math.round((now - s.wellbeing.lastBreak) / 60_000)} min sin parar</span><div className="row" style={{ gap: 6 }}><button className="btn sm primary" onClick={() => s.offerCoach()}>pausa activa</button><button className="btn sm ghost" onClick={s.tookBreak}>ya he descansado</button></div></div>
          <p className="muted small" style={{ margin: "6px 0 0" }}>Levántate, mira lejos 20 segundos, estira la espalda.</p>
        </section>
      )}

      </>}

      {tab === "tasks" && <>
      <section>
                <form className="row" onSubmit={(e) => { e.preventDefault(); s.addTask(taskTitle, { priority, due: due || (repeat ? today : null), repeat: repeat || null }); setTaskTitle(""); setDue(""); setRepeat(""); }}>
          <input className="input" style={{ flex: 1, minWidth: 160 }} placeholder="nueva tarea" value={taskTitle} maxLength={140} onChange={(e) => setTaskTitle(e.target.value)} aria-label="nueva tarea" />
          <select className="select" value={priority} onChange={(e) => setPriority(Number(e.target.value) as 0 | 1 | 2)} aria-label="prioridad"><option value={2}>alta</option><option value={1}>media</option><option value={0}>baja</option></select>
          <input className="input" type="date" value={due} onChange={(e) => setDue(e.target.value)} aria-label="fecha límite" />
          <select className="select" value={repeat} onChange={(e) => setRepeat(e.target.value as Repeat | "")} aria-label="repetición"><option value="">una vez</option><option value="daily">cada día</option><option value="weekdays">entre semana</option><option value="weekly">cada semana</option></select>
          <button className="btn" type="submit">añadir</button>
        </form>
        <ul className="tasks">
          {tasks.map((t) => (
            <li key={t.id} data-done={t.done || undefined}>
              <input type="checkbox" checked={t.done} onChange={(e) => s.updateTask(t.id, { done: e.target.checked })} aria-label={`hecha: ${t.title}`} />
              <span className="task-t">{t.title}</span>
              <span className="task-m mono">
                {t.due && <span data-late={(t.due < today && !t.done) || undefined}>{dueLabel(t.due, today)}</span>}
                {t.repeat && <span>{REPEAT[t.repeat]}</span>}
                {t.priority !== 1 && <span>{t.priority ? "prioridad alta" : "prioridad baja"}</span>}
                {t.pomos > 0 && <span>{t.pomos} {t.pomos === 1 ? "pomodoro" : "pomodoros"}</span>}
              </span>
              {!t.done && <button className="btn sm ghost" onClick={() => { askNotif(); s.focusStart(label || t.title, t.id); }} aria-label={`enfocar en ${t.title}`}>foco</button>}
              <button className="btn sm ghost task-x" onClick={() => s.removeTask(t.id)} aria-label={`borrar ${t.title}`}>×</button>
            </li>
          ))}
        </ul>
      </section>

      <section className="card">
          <div className="card-head"><span className="card-title">Agua</span><span className="mono num">{water}/{s.wellbeing.waterGoal}</span></div>
          <div className="row" style={{ gap: 4, margin: "12px 0" }}>
            {Array.from({ length: s.wellbeing.waterGoal }, (_, i) => <span key={i} style={{ width: 16, height: 24, borderRadius: 3, border: "1px solid var(--line-2)", background: i < water ? "var(--accent)" : "transparent", transition: "background-color 300ms" }} />)}
          </div>
          <div className="row"><button className="btn sm" onClick={() => s.drinkWater(1)}>+1 vaso</button><button className="btn sm ghost" onClick={() => s.drinkWater(-1)}>−1</button></div>
      </section>

      <section>
        <div className="card-head"><h2 className="h2">Hábitos</h2><span className="tag">racha = días seguidos</span></div>
        <form className="row" onSubmit={(e) => { e.preventDefault(); s.addHabit(habit, HABIT_ICONS[s.habits.length % HABIT_ICONS.length]!); setHabit(""); }}>
          <input className="input" style={{ flex: 1 }} placeholder="leer 20 min, estirar, inglés…" value={habit} maxLength={40} onChange={(e) => setHabit(e.target.value)} aria-label="nuevo hábito" />
          <button className="btn" type="submit">añadir</button>
        </form>
        <div className="grid2" style={{ marginTop: 12 }}>
          {s.habits.map((h) => {
            const done = h.log.includes(today);
            return (
              <div key={h.id} className={`card ${done ? "sel" : ""}`} style={{ display: "flex", gap: 10, alignItems: "center" }}>
                <button className={`btn sm ${done ? "primary" : ""}`} onClick={() => s.toggleHabitToday(h.id)} aria-pressed={done} aria-label={`marcar ${h.name}`}>{h.icon}</button>
                <span style={{ flex: 1 }}>{h.name}</span>
                <span className="mono num">{habitStreak(h, new Date(now))} d</span>
                <button className="btn sm ghost" onClick={() => s.removeHabit(h.id)} aria-label={`borrar ${h.name}`}>×</button>
              </div>
            );
          })}
        </div>
      </section>
      </>}

      {tab === "cards" && <Cards />}
      {tab === "day" && <DayPlan />}
      {tab === "journal" && <Journal />}
      {tab === "agenda" && <Agenda now={now} />}
      {tab === "notes" && <Notes />}
      {tab === "stats" && <Stats now={now} />}
    </div>
  );
}

const TITLE: Record<FocusTab, [string, string]> = {
  clock: ["Trabaja. Yo vigilo el reloj.", "Cada bloque de foco le da créditos y experiencia."],
  day: ["Tu día, por horas.", "Toca un hueco de la tira para poner un bloque. Te aviso cuando empiece."],
  tasks: ["Tareas y hábitos.", "Tachar da créditos. «Foco» empieza un bloque con esa tarea."],
  agenda: ["Agenda.", "Exámenes, entregas y avisos."],
  notes: ["Apuntes.", "Se guardan solos y no salen de este aparato."],
  cards: ["Tarjetas de repaso.", "Si aciertas, la ficha vuelve más tarde. Si fallas, mañana otra vez."],
  journal: ["¿Qué tal hoy?", "Una línea al día basta."],
  stats: ["Tu progreso.", "Metas, racha y en qué se te va el tiempo."],
};

type FocusTab = "clock" | "day" | "tasks" | "cards" | "journal" | "agenda" | "notes" | "stats";
const TABS: FocusTab[] = ["clock", "day", "tasks", "cards", "journal", "agenda", "notes", "stats"];
function takeTabHint(): FocusTab {
  const h = sessionStorage.getItem("nko:focus-tab") as FocusTab | null;
  return h && TABS.includes(h) ? h : "clock";
}
