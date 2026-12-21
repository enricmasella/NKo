import { useState, useEffect } from "react";
import { tabKeys } from "../components/tabs";
import { Cards } from "./Cards";
import { Journal } from "./Journal";
import { DayPlan } from "./DayPlan";
import { AmbientBar } from "../components/AmbientBar";
import { dayKey, habitStreak, needsBreak, phaseMinutes, remainingMs, sortTasks } from "@nko/core";
import { useStore } from "../store";
import { Agenda, Notes, Stats } from "./Study";
import { useNow } from "../hooks/useNow";

const PHASE: Record<string, string> = { idle: "listo", focus: "foco", shortBreak: "descanso", longBreak: "descanso largo" };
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
  const [habit, setHabit] = useState("");
  const today = dayKey(new Date(now));
  const tasks = sortTasks(s.tasks, today);
  const water = s.wellbeing.water[today] ?? 0;
  const breakDue = needsBreak(s.wellbeing, now) && f.phase !== "focus";
  const R = 92, C = 2 * Math.PI * R;
  const [tab, setTab] = useState<FocusTab>(takeTabHint);
  // La cabecera (cuenta atrás) puede pedir una pestaña aunque el panel ya esté abierto.
  useEffect(() => { sessionStorage.removeItem("nko:focus-tab"); const on = (e: Event) => setTab((e as CustomEvent<FocusTab>).detail); window.addEventListener("nko:focus-tab", on); return () => window.removeEventListener("nko:focus-tab", on); }, []);
  const askNotif = () => { if (typeof Notification !== "undefined" && Notification.permission === "default") void Notification.requestPermission(); };

  return (
    <div className="module-enter">
      <header>
        <span className="tag">módulo 02 · enfoque</span>
        <h1 className="h1">Trabaja. Yo vigilo el reloj.</h1>
        <p className="lede">Pomodoro, tarjetas de repaso, diario y apuntes. Cada bloque de foco le da créditos y experiencia, y se pone la cinta de estudiar.</p>
      </header>
      <div className="tabstrip" role="tablist" onKeyDown={tabKeys}>
        {([["clock", "reloj"], ["day", "día"], ["tasks", "tareas"], ["cards", "tarjetas"], ["journal", "diario"], ["agenda", "agenda"], ["notes", "apuntes"], ["stats", "estadísticas"]] as const).map(([k, l]) => (
          <button key={k} role="tab" aria-selected={tab === k} className="tab" tabIndex={tab === k ? 0 : -1} onClick={(e) => { setTab(k); e.currentTarget.scrollIntoView({ block: "nearest", inline: "nearest" }); }}>{l}</button>
        ))}
      </div>

      {tab === "clock" && <>

      <section className="card focus-card" style={{ display: "grid", gridTemplateColumns: "auto 1fr", gap: 24, alignItems: "center" }}>
        <svg width="210" height="210" viewBox="0 0 210 210" className="ring" aria-hidden>
          <circle cx="105" cy="105" r={R} fill="none" stroke="#efe9df" strokeWidth="6" />
          <circle cx="105" cy="105" r={R} fill="none" stroke="var(--accent)" strokeWidth="6" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - progress)} />
          {Array.from({ length: 60 }, (_, i) => <line key={i} x1="105" y1="8" x2="105" y2={i % 5 ? 11 : 15} stroke="#d3c9b8" strokeWidth="1.5" transform={`rotate(${i * 6} 105 105)`} />)}
        </svg>
        <div>
          <span className="tag">{PHASE[f.phase]}{f.paused ? " · pausa" : ""} · ciclo {f.cycle % s.focusSettings.longEvery}/{s.focusSettings.longEvery}</span>
          <div className="timer num" aria-live="polite">{String(mm).padStart(2, "0")}:{String(ss).padStart(2, "0")}</div>
          <div className="ring-bar" aria-hidden><span style={{ transform: `scaleX(${progress})` }} /></div>
          <div className="row" style={{ marginTop: 14 }}>
            {f.phase === "idle" && <button className="btn primary" onClick={() => { askNotif(); s.focusStart(label, f.taskId); }}>empezar foco</button>}
            {f.phase !== "idle" && !f.paused && <button className="btn" onClick={s.focusPause}>pausa</button>}
            {f.phase !== "idle" && f.paused && <button className="btn primary" onClick={s.focusResume}>seguir</button>}
            {f.phase !== "idle" && <button className="btn ghost" onClick={s.focusStop}>parar</button>}
          </div>
          <div className="row" style={{ marginTop: 12 }}>
            <input className="input" style={{ flex: 1, minWidth: 0 }} placeholder="asignatura o proyecto" value={label} maxLength={40} onChange={(e) => setLabel(e.target.value)} aria-label="etiqueta de la sesión" />
            <select className="select" value={f.taskId ?? ""} onChange={(e) => useStore.setState({ focus: { ...f, taskId: e.target.value || null } })} aria-label="tarea">
              <option value="">sin tarea</option>
              {s.tasks.filter((t) => !t.done).map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}
            </select>
          </div>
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
        <div className="card-head"><h2 className="h2">Tareas</h2><span className="tag">{s.tasks.filter((t) => !t.done).length} pendientes</span></div>
        <form className="row" onSubmit={(e) => { e.preventDefault(); s.addTask(taskTitle, { priority, due: due || null }); setTaskTitle(""); setDue(""); }}>
          <input className="input" style={{ flex: 1, minWidth: 160 }} placeholder="nueva tarea" value={taskTitle} maxLength={140} onChange={(e) => setTaskTitle(e.target.value)} aria-label="nueva tarea" />
          <select className="select" value={priority} onChange={(e) => setPriority(Number(e.target.value) as 0 | 1 | 2)} aria-label="prioridad"><option value={2}>alta</option><option value={1}>media</option><option value={0}>baja</option></select>
          <input className="input" type="date" value={due} onChange={(e) => setDue(e.target.value)} aria-label="fecha límite" />
          <button className="btn" type="submit">añadir</button>
        </form>
        <ul style={{ listStyle: "none", padding: 0, margin: "12px 0 0", display: "grid", gap: 6 }}>
          {tasks.map((t) => (
            <li key={t.id} className="card" style={{ display: "flex", gap: 12, alignItems: "center", padding: "10px 12px", opacity: t.done ? 0.5 : 1 }}>
              <input type="checkbox" checked={t.done} onChange={(e) => s.updateTask(t.id, { done: e.target.checked })} aria-label={`hecha: ${t.title}`} />
              <span style={{ flex: 1, textDecoration: t.done ? "line-through" : "none" }}>{t.title}</span>
              {t.due && <span className={`chip ${t.due < today && !t.done ? "rar rar-prototype" : ""}`}>{t.due.slice(5)}</span>}
              <span className="chip">{["baja", "media", "alta"][t.priority]}</span>
              <span className="mono num muted">{t.pomos}●</span>
              {!t.done && <button className="btn sm ghost" onClick={() => { askNotif(); s.focusStart(label || t.title, t.id); }} aria-label={`enfocar en ${t.title}`}>▶</button>}
              <button className="btn sm ghost" onClick={() => s.removeTask(t.id)} aria-label={`borrar ${t.title}`}>×</button>
            </li>
          ))}
        </ul>
      </section>

      <section className="card">
          <div className="card-head"><span className="card-title">Agua</span><span className="mono num">{water}/{s.wellbeing.waterGoal}</span></div>
          <div className="row" style={{ gap: 4, margin: "12px 0" }}>
            {Array.from({ length: s.wellbeing.waterGoal }, (_, i) => <span key={i} style={{ width: 16, height: 24, borderRadius: 3, border: "1px solid var(--line-2)", background: i < water ? "#8b6243" : "transparent", transition: "background-color 300ms" }} />)}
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

type FocusTab = "clock" | "day" | "tasks" | "cards" | "journal" | "agenda" | "notes" | "stats";
const TABS: FocusTab[] = ["clock", "day", "tasks", "cards", "journal", "agenda", "notes", "stats"];
function takeTabHint(): FocusTab {
  const h = sessionStorage.getItem("nko:focus-tab") as FocusTab | null;
  return h && TABS.includes(h) ? h : "clock";
}
