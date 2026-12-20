import { useState } from "react";
import { dayKey, focusStats, habitStreak, needsBreak, phaseMinutes, remainingMs, sortTasks } from "@nko/core";
import { useStore } from "../store";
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
  const stats = focusStats(s.sessions, new Date(now));
  const maxWeek = Math.max(25, ...stats.week.map((w) => w.minutes));
  const tasks = sortTasks(s.tasks, today);
  const water = s.wellbeing.water[today] ?? 0;
  const breakDue = needsBreak(s.wellbeing, now) && f.phase !== "focus";
  const R = 92, C = 2 * Math.PI * R;
  const askNotif = () => { if (typeof Notification !== "undefined" && Notification.permission === "default") void Notification.requestPermission(); };

  return (
    <div className="module-enter">
      <header>
        <span className="tag">módulo 02 · enfoque</span>
        <h1 className="h1">Trabaja. Yo vigilo el reloj.</h1>
        <p className="lede">Pomodoro, sesiones de estudio por asignatura, tareas, hábitos y agua. Cada bloque de foco le da créditos y experiencia.</p>
      </header>

      <section className="card focus-card" style={{ display: "grid", gridTemplateColumns: "auto 1fr", gap: 24, alignItems: "center" }}>
        <svg width="210" height="210" viewBox="0 0 210 210" className="ring" aria-hidden>
          <circle cx="105" cy="105" r={R} fill="none" stroke="#efe9df" strokeWidth="6" />
          <circle cx="105" cy="105" r={R} fill="none" stroke="var(--accent)" strokeWidth="6" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - progress)} />
          {Array.from({ length: 60 }, (_, i) => <line key={i} x1="105" y1="8" x2="105" y2={i % 5 ? 11 : 15} stroke="#d3c9b8" strokeWidth="1.5" transform={`rotate(${i * 6} 105 105)`} />)}
        </svg>
        <div>
          <span className="tag">{PHASE[f.phase]}{f.paused ? " · pausa" : ""} · ciclo {f.cycle % s.focusSettings.longEvery}/{s.focusSettings.longEvery}</span>
          <div className="timer num" aria-live="polite">{String(mm).padStart(2, "0")}:{String(ss).padStart(2, "0")}</div>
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

      {breakDue && (
        <section className="card" style={{ borderColor: "var(--warn)" }}>
          <div className="card-head"><span className="card-title">Llevas {Math.round((now - s.wellbeing.lastBreak) / 60_000)} min sin parar</span><button className="btn sm" onClick={s.tookBreak}>he descansado</button></div>
          <p className="muted small" style={{ margin: "6px 0 0" }}>Levántate, mira lejos 20 segundos, estira la espalda.</p>
        </section>
      )}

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

      <section className="grid2">
        <div className="card">
          <div className="card-head"><span className="card-title">Agua</span><span className="mono num">{water}/{s.wellbeing.waterGoal}</span></div>
          <div className="row" style={{ gap: 4, margin: "12px 0" }}>
            {Array.from({ length: s.wellbeing.waterGoal }, (_, i) => <span key={i} style={{ width: 16, height: 24, borderRadius: 3, border: "1px solid var(--line-2)", background: i < water ? "#8b6243" : "transparent", transition: "background-color 300ms" }} />)}
          </div>
          <div className="row"><button className="btn sm" onClick={() => s.drinkWater(1)}>+1 vaso</button><button className="btn sm ghost" onClick={() => s.drinkWater(-1)}>−1</button></div>
        </div>
        <div className="card">
          <div className="card-head"><span className="card-title">Esta semana</span><span className="mono num">{stats.todayMin} min hoy</span></div>
          <div style={{ display: "flex", alignItems: "flex-end", gap: 6, height: 80, marginTop: 12 }} aria-label="minutos de foco por día">
            {stats.week.map((w) => (
              <div key={w.day} style={{ flex: 1, display: "grid", gap: 4, justifyItems: "center" }} title={`${w.day}: ${w.minutes} min`}>
                <div style={{ width: "100%", height: 60, transformOrigin: "bottom", transform: `scaleY(${Math.max(2, (w.minutes / maxWeek) * 60) / 60})`, background: w.day === today ? "var(--accent)" : "#d3c9b8", borderRadius: 2, transition: "transform 500ms var(--ease-out)" }} />
                <span className="mono" style={{ fontSize: 11, color: "var(--ink-3)" }}>{"dlmxjvs"[new Date(w.day + "T12:00").getDay()]}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {Object.keys(stats.byLabel).length > 0 && (
        <section className="card">
          <span className="card-title">Sesiones de estudio por asignatura</span>
          <div style={{ display: "grid", gap: 8, marginTop: 12 }}>
            {Object.entries(stats.byLabel).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([l, m]) => (
              <div key={l} className="meter" style={{ gridTemplateColumns: "120px 1fr 54px" }}>
                <span className="small" style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{l}</span>
                <div className="bar"><div className="fill" style={{ ["--v" as string]: Math.max(0, Math.min(1, ((m / stats.total) * 100) / 100)) }} /></div>
                <span className="mono num" style={{ textAlign: "right" }}>{m}m</span>
              </div>
            ))}
          </div>
        </section>
      )}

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
    </div>
  );
}
