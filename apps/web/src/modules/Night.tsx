import { useState } from "react";
import { dayKey, hhmm, parseHHMM, sleepAverage, sleepHours } from "@nko/core";
import { useStore } from "../store";

const FEEL = [{ v: 1, label: "mal" }, { v: 2, label: "regular" }, { v: 3, label: "bien" }] as const;

/** Rutina de noche: hora de dormir con aviso para desconectar, y un registro de sueño que apuntas tú. */
export function Night() {
  const night = useStore((s) => s.night);
  const log = useStore((s) => s.sleepLog);
  const { setNight, logSleep } = useStore.getState();
  const today = dayKey(new Date());
  const entry = log.find((x) => x.day === today);
  const [hours, setHours] = useState(() => (night.bedtime !== null ? sleepHours(night.bedtime, night.wake) : 8));
  const [editing, setEditing] = useState(false);
  const avg = sleepAverage(log, today);
  const days = Array.from({ length: 7 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - (6 - i)); const k = dayKey(d); return { k, e: log.find((x) => x.day === k), wd: "lmxjvsd"[(d.getDay() + 6) % 7] }; });
  const setTime = (key: "bedtime" | "wake", v: string) => { const m = parseHHMM(v); if (m !== null) setNight({ [key]: m }); };

  return (
    <section className="night">
      <div className="card-head"><h2 className="h2">Noche</h2><span className="tag">{avg === null ? "sin registro" : `media ${avg} h esta semana`}</span></div>
      {night.bedtime === null ? (
        <div className="night-row">
          <p className="small" style={{ flex: 1, margin: 0 }}>Pon una hora de dormir: te aviso antes para ir desconectando y a esa hora se duerme contigo.</p>
          <button className="btn sm" onClick={() => setNight({ bedtime: 23 * 60 + 30 })}>poner hora</button>
        </div>
      ) : (
        <div className="night-grid">
          <label>a dormir<input className="input" type="time" step={300} value={hhmm(night.bedtime)} onChange={(e) => setTime("bedtime", e.target.value)} /></label>
          <label>despertar<input className="input" type="time" step={300} value={hhmm(night.wake)} onChange={(e) => setTime("wake", e.target.value)} /></label>
          <label>aviso antes<select className="input" value={night.windDown} onChange={(e) => setNight({ windDown: +e.target.value })}>{[0, 15, 30, 45, 60].map((m) => <option key={m} value={m}>{m ? `${m} min` : "sin aviso"}</option>)}</select></label>
          <button className="btn sm ghost" onClick={() => setNight({ bedtime: null })}>quitar</button>
        </div>
      )}

      <div className="sleep-log">
        {entry ? (
          <p className="small" style={{ margin: 0 }}>Hoy: <b className="num">{entry.hours} h</b> · {FEEL[entry.feel - 1]!.label}. <button className="linkish" onClick={() => { setHours(entry.hours); setEditing(true); }}>cambiar</button></p>
        ) : null}
        {(!entry || editing) && (
          <div className="night-row">
            <span className="small">¿Qué tal has dormido?</span>
            <div className="stepper" role="group" aria-label="horas dormidas">
              <button className="btn sm ghost" aria-label="media hora menos" onClick={() => setHours((h) => Math.max(0, h - 0.5))}>−</button>
              <span className="num mono" aria-live="polite">{hours} h</span>
              <button className="btn sm ghost" aria-label="media hora más" onClick={() => setHours((h) => Math.min(16, h + 0.5))}>+</button>
            </div>
            <div className="row" style={{ gap: 6 }}>
              {FEEL.map((f) => <button key={f.v} className="btn sm" onClick={() => { logSleep({ day: today, hours, feel: f.v }); setEditing(false); }}>{f.label}</button>)}
            </div>
          </div>
        )}
        <svg className="sleep-week" viewBox="0 0 280 74" role="img" aria-label={`horas dormidas los últimos 7 días${avg !== null ? `, media ${avg}` : ""}`}>
          <line x1="0" x2="280" y1={60 - 8 * 6} y2={60 - 8 * 6} className="sleep-goal" />
          {days.map((d, i) => (
            <g key={d.k} transform={`translate(${i * 40 + 8} 0)`}>
              {d.e ? <rect x="0" y={60 - Math.min(12, d.e.hours) * 6} width="24" height={Math.min(12, d.e.hours) * 6} rx="2" data-feel={d.e.feel} /> : <rect x="0" y="57" width="24" height="3" rx="1.5" className="sleep-none" />}
              <text x="12" y="72" textAnchor="middle" className="sleep-wd">{d.wd}</text>
            </g>
          ))}
        </svg>
      </div>
    </section>
  );
}
