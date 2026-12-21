import { useEffect, useRef, useState } from "react";
import { dayKey, hhmm } from "@nko/core";
import { parseQuick, QUICK_MAX, type QuickAction } from "../quick";
import { useStore } from "../store";
import { MODULE_NAMES } from "./Room";

const EXAMPLES = ["comprar pilas", "10:30 repasar tema 4 45min", "regar las plantas cada semana", "nota: idea para el TFG", "recuérdame en 20 min tender la ropa", "foco leer", "hoy"];

function describe(a: QuickAction | null): string {
  if (!a) return "escribe algo";
  switch (a.kind) {
    case "task": return a.repeat ? `tarea ${{ daily: "de cada día", weekdays: "entre semana", weekly: "de cada semana" }[a.repeat]}` : "tarea nueva";
    case "brief": return "lo que tienes hoy";
    case "note": return "nota nueva";
    case "block": return `bloque de hoy · ${hhmm(a.start)}–${hhmm(a.start + a.mins)} · ${a.block}`;
    case "reminder": return `aviso dentro de ${a.inMin >= 60 && a.inMin % 60 === 0 ? `${a.inMin / 60} h` : `${a.inMin} min`}`;
    case "focus": return a.label ? `pomodoro · ${a.label}` : "empezar un pomodoro";
    case "open": return `abrir ${MODULE_NAMES[a.module]}`;
  }
}

/** Ejecuta la acción. Todo pasa por las acciones del store, que ya validan y limitan. */
function run(a: QuickAction) {
  const s = useStore.getState();
  switch (a.kind) {
    case "brief": window.dispatchEvent(new Event("nko:brief")); break;
    case "task": s.addTask(a.title, a.repeat ? { repeat: a.repeat, due: dayKey(new Date()) } : undefined); s.say("Apuntado.", 1800); break;
    case "note": s.saveNote({ title: a.title, body: a.body }); s.toast("nota guardada", "ok"); break;
    case "block": s.addBlock({ day: dayKey(new Date()), start: a.start, mins: a.mins, title: a.title, kind: a.block }); s.toast(`bloque a las ${hhmm(a.start)}`, "ok"); break;
    case "reminder": s.addReminder(a.text, Date.now() + a.inMin * 60_000); s.toast("aviso puesto", "ok"); break;
    case "focus": if (s.focus.phase === "idle") s.focusStart(a.label || undefined); s.setModule("focus"); break;
    case "open": s.setModule(a.module); break;
  }
}

/** Apuntar rápido: Ctrl/⌘+K o «/» (y el botón de la barra) abre una línea donde escribir. */
export function Quick() {
  const ref = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [text, setText] = useState("");
  const action = parseQuick(text);

  useEffect(() => {
    const open = () => { const d = ref.current; if (d && !d.open) { setText(""); d.showModal(); requestAnimationFrame(() => input.current?.focus()); } };
    const onKey = (e: KeyboardEvent) => {
      const typing = e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement || (e.target as HTMLElement | null)?.isContentEditable;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); open(); }
      else if (e.key === "/" && !typing && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); open(); }
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("nko:quick", open);
    return () => { window.removeEventListener("keydown", onKey); window.removeEventListener("nko:quick", open); };
  }, []);

  const close = () => ref.current?.close();
  const submit = (e: React.FormEvent) => { e.preventDefault(); if (!action) return; run(action); close(); };

  return (
    <dialog ref={ref} className="quick" aria-label="apuntar rápido" onClick={(e) => { if (e.target === ref.current) close(); }}>
      <form onSubmit={submit} className="quick-form">
        <label className="quick-line">
          <span className="sr-only">qué quieres apuntar</span>
          <input ref={input} className="quick-input" value={text} maxLength={QUICK_MAX} autoComplete="off" spellCheck={false}
            placeholder="apunta algo…" onChange={(e) => setText(e.target.value)} />
        </label>
        <div className="quick-what mono" aria-live="polite"><span data-k={action?.kind ?? "none"}>{describe(action)}</span><kbd>intro</kbd></div>
        {!text && (
          <ul className="quick-eg" aria-label="ejemplos">
            {EXAMPLES.map((x) => <li key={x}><button type="button" onClick={() => { setText(x); input.current?.focus(); }}>{x}</button></li>)}
          </ul>
        )}
      </form>
    </dialog>
  );
}
