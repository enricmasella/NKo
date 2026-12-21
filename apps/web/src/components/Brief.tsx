import { useEffect, useMemo, useState } from "react";
import { dayBrief, dayKey } from "@nko/core";
import { useStore } from "../store";

const KEY = "nko:brief";
/**
 * Tu día: la primera vez que abres por la mañana, la mascota te deja una nota con lo de hoy.
 * Solo sale si hay algo apuntado. Se puede pedir cuando sea escribiendo «hoy» en apuntar (evento nko:brief).
 */
export function Brief({ night }: { night: boolean }) {
  const s = useStore();
  const [open, setOpen] = useState(false);
  const lines = useMemo(() => (open ? dayBrief(s, new Date()) : []), [open, s.blocks, s.tasks, s.countdowns, s.reminders]);
  useEffect(() => {
    const show = () => { const st = useStore.getState(); if (dayBrief(st, new Date()).length) { st.closePanel(); setOpen(true); } else st.say("Hoy no tienes nada apuntado. Día libre.", 4000); };
    window.addEventListener("nko:brief", show);
    const d = new Date(), today = dayKey(d); let t = 0;
    if (d.getHours() >= 5 && d.getHours() < 13 && localStorage.getItem(KEY) !== today && dayBrief(useStore.getState(), d).length) t = window.setTimeout(() => { if (useStore.getState().panel) return; localStorage.setItem(KEY, today); setOpen(true); }, 2600);
    return () => { clearTimeout(t); window.removeEventListener("nko:brief", show); };
  }, []);
  useEffect(() => { if (s.panel) setOpen(false); }, [s.panel]);
  if (!open || !lines.length) return null;
  const go = (tab: string) => { sessionStorage.setItem("nko:focus-tab", tab); window.dispatchEvent(new CustomEvent("nko:focus-tab", { detail: tab })); s.setModule("focus"); };
  const h = new Date().getHours();
  return (
    <aside className="brief" aria-label="tu día" data-night={night || undefined}>
      <h2 className="brief-h">{h < 13 ? "Buenos días." : h < 20 ? "Lo que queda de hoy." : "Antes de acabar el día."}</h2>
      <ul>{lines.map((l, i) => <li key={l.k} data-k={l.k} style={{ animationDelay: `${260 + i * 90}ms` }}>{l.text}</li>)}</ul>
      <div className="brief-go">
        <button className="btn sm primary" onClick={() => { setOpen(false); s.focusStart(); }} disabled={s.focus.phase !== "idle"}>empezar foco</button>
        <button className="btn sm ghost" onClick={() => go(lines[0]!.k === "plan" ? "day" : lines[0]!.k === "count" || lines[0]!.k === "remind" ? "agenda" : "tasks")}>ver el día</button>
        <button className="btn sm ghost" onClick={() => setOpen(false)}>cerrar</button>
      </div>
    </aside>
  );
}
