import { useEffect, useState } from "react";
import { AMBIENTS, playAmbient, setAmbientVolume, stopAmbient, type Ambient } from "../ambient";
import { useStore } from "../store";

type Pref = { kind: Ambient; volume: number; follow: boolean };
const KEY = "nko:ambient";
const read = (): Pref => {
  try { const p = JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<Pref>; return { kind: AMBIENTS.some((a) => a.id === p.kind) ? p.kind! : "lluvia", volume: typeof p.volume === "number" ? Math.max(0, Math.min(1, p.volume)) : 0.5, follow: p.follow === true }; }
  catch { return { kind: "lluvia", volume: 0.5, follow: false }; }
};

// Estado de reproducción a nivel de módulo: el sonido sigue aunque se cierre el panel.
let playing: Ambient | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((f) => f());
const start = (k: Ambient, v: number) => { playAmbient(k, v); playing = k; emit(); };
const stop = () => { stopAmbient(); playing = null; emit(); };

// "Seguir el foco": suena al empezar un bloque de foco y calla en el descanso o al parar.
let followHooked = false;
function hookFollow() {
  if (followHooked) return;
  followHooked = true;
  useStore.subscribe((s, prev) => {
    if (s.focus.phase === prev.focus.phase && s.focus.paused === prev.focus.paused) return;
    const p = read();
    if (!p.follow) return;
    const on = s.focus.phase === "focus" && !s.focus.paused;
    if (on && !playing) start(p.kind, p.volume);
    else if (!on && playing) stop();
  });
}

export function AmbientBar() {
  const [pref, setPref] = useState(read);
  const [, force] = useState(0);
  useEffect(() => { const f = () => force((n) => n + 1); listeners.add(f); return () => { listeners.delete(f); }; }, []);
  useEffect(() => { if (pref.follow) hookFollow(); }, [pref.follow]);
  const save = (p: Partial<Pref>) => { const next = { ...pref, ...p }; setPref(next); localStorage.setItem(KEY, JSON.stringify(next)); return next; };

  return (
    <section className="card ambient">
      <div className="card-head"><h2 className="h2">Sonido de fondo</h2><span className="tag">{playing ? "sonando" : "en silencio"}</span></div>
      <div className="row" role="group" aria-label="sonido de fondo">
        {AMBIENTS.map((a) => (
          <button key={a.id} className={`btn sm ${playing === a.id ? "primary" : ""}`} aria-pressed={playing === a.id}
            onClick={() => { save({ kind: a.id }); if (playing === a.id) stop(); else start(a.id, pref.volume); }}>{a.label}</button>
        ))}
      </div>
      <div className="row ambient-row">
        <label className="small muted" style={{ display: "flex", alignItems: "center", gap: 8, flex: 1 }}>volumen
          <input type="range" min={0} max={1} step={0.05} value={pref.volume} style={{ flex: 1 }} onChange={(e) => { const v = Number(e.target.value); save({ volume: v }); setAmbientVolume(v); }} />
        </label>
        <label className="row small"><input type="checkbox" checked={pref.follow} onChange={(e) => save({ follow: e.target.checked })} /> que suene solo durante el foco</label>
      </div>
      <p className="small muted" style={{ margin: 0 }}>Se genera en tu aparato al momento: no descarga nada.</p>
    </section>
  );
}
