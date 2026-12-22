import { useEffect, useMemo, useRef, useState } from "react";
import { BLOCK_KINDS, dayKey, dayPlan, hhmm, overlapping, parseHHMM, type BlockKind, type DayBlock } from "@nko/core";
import { useStore } from "../store";

const HOUR = 52; // px por hora
const KIND_LABEL: Record<BlockKind, string> = { estudio: "estudio", trabajo: "trabajo", descanso: "descanso", personal: "personal" };
const shift = (day: string, n: number) => { const d = new Date(`${day}T12:00:00`); d.setDate(d.getDate() + n); return dayKey(d); };
const minuteNow = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };

/** Plan del día: una tira de papel con las horas y los bloques encima (estilo agenda visual). */
export function DayPlan() {
  const blocks = useStore((s) => s.blocks);
  const { addBlock, toggleBlock, removeBlock, moveBlock, copyYesterday, toast } = useStore.getState();
  const today = dayKey(new Date());
  const [day, setDay] = useState(today);
  const [now, setNow] = useState(minuteNow);
  const list = useMemo(() => dayPlan(blocks, day), [blocks, day]);
  const clash = useMemo(() => overlapping(blocks, day), [blocks, day]);
  const lanes = useMemo(() => layoutLanes(list), [list]);
  const from = Math.min(7 * 60, ...list.map((b) => Math.floor(b.start / 60) * 60));
  const to = 24 * 60;
  const strip = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLInputElement>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [slot, setSlot] = useState<number | null>(null);

  useEffect(() => { const t = setInterval(() => setNow(minuteNow()), 30_000); return () => clearInterval(t); }, []);
  // Al abrir hoy, la tira se coloca en la hora actual.
  useEffect(() => {
    if (day !== today || !strip.current) return;
    strip.current.scrollTop = Math.max(0, ((now - from) / 60) * HOUR - 120);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [day]);

  // Formulario: propone la siguiente media hora libre.
  const nextSlot = () => { const n = Math.ceil((minuteNow() + 1) / 30) * 30; return hhmm(Math.min(23 * 60 + 30, n)); };
  const [title, setTitle] = useState("");
  const [time, setTime] = useState(nextSlot);
  const [mins, setMins] = useState(60);
  const [kind, setKind] = useState<BlockKind>("estudio");
  const add = (e: React.FormEvent) => {
    e.preventDefault();
    const start = parseHHMM(time);
    if (!title.trim() || start === null) return;
    addBlock({ day, start, mins, title, kind });
    setTitle(""); setTime(hhmm(Math.min(23 * 60 + 30, start + mins))); setSlot(null); setFormOpen(false);
  };

  const done = list.filter((b) => b.done).length;
  const planned = list.reduce((a, b) => a + b.mins, 0);
  const label = day === today ? "hoy" : day === shift(today, 1) ? "mañana" : day === shift(today, -1) ? "ayer" : day;

  return (
    <div className="dayplan">
      <section className="card">
        <div className="card-head">
          <div className="row" style={{ gap: 6 }}>
            <button className="btn sm ghost" aria-label="día anterior" onClick={() => setDay(shift(day, -1))}>←</button>
            <h2 className="h2" style={{ minWidth: 92, textAlign: "center" }}>{label}</h2>
            <button className="btn sm ghost" aria-label="día siguiente" onClick={() => setDay(shift(day, 1))}>→</button>
          </div>
          <span className="tag">{list.length ? `${done}/${list.length} hechos · ${Math.round(planned / 6) / 10} h` : "sin plan"}</span>
        </div>

        <button className="btn add-block" aria-expanded={formOpen} onClick={() => { setFormOpen(!formOpen); if (!formOpen) requestAnimationFrame(() => titleRef.current?.focus()); }}>{formOpen ? "cerrar" : "+ añadir bloque"}</button>
        <form className="block-form" data-open={formOpen ? "1" : undefined} onSubmit={add}>
          <input ref={titleRef} className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="qué vas a hacer" maxLength={60} aria-label="nombre del bloque" />
          <input className="input" type="time" value={time} onChange={(e) => setTime(e.target.value)} aria-label="hora de inicio" step={300} />
          <select className="input" value={mins} onChange={(e) => setMins(+e.target.value)} aria-label="duración">
            {[15, 30, 45, 60, 90, 120, 180].map((m) => <option key={m} value={m}>{m < 60 ? `${m} min` : `${m / 60} h`}</option>)}
          </select>
          <div className="kinds" role="radiogroup" aria-label="tipo">
            {BLOCK_KINDS.map((k) => (
              <button type="button" key={k} role="radio" aria-checked={kind === k} className="kind" data-k={k} onClick={() => setKind(k)}><i aria-hidden />{KIND_LABEL[k]}</button>
            ))}
          </div>
          <button className="btn primary" disabled={!title.trim()}>añadir</button>
        </form>
        {list.length === 0 && (
          <div className="row" style={{ marginTop: 10 }}>
            <button className="btn sm" onClick={() => { const n = copyYesterday(day, shift(day, -1)); toast(n ? `${n} bloques copiados del día anterior` : "el día anterior no tenía plan", n ? "ok" : "info"); }}>copiar el plan del día anterior</button>
          </div>
        )}
      </section>

      <div className="strip" ref={strip} style={{ ["--hour" as string]: `${HOUR}px` }}>
        {/* Tocar un hueco de la tira propone esa hora (en cuartos) y abre el formulario. */}
        <div className="strip-inner" style={{ height: ((to - from) / 60) * HOUR }} onClick={(e) => {
          const el = e.target as HTMLElement;
          if (el.closest(".block")) return;
          const r = e.currentTarget.getBoundingClientRect();
          const m = Math.max(0, Math.min(23 * 60 + 45, from + Math.floor((((e.clientY - r.top) / HOUR) * 60) / 15) * 15));
          setTime(hhmm(m)); setSlot(m); setFormOpen(true);
          requestAnimationFrame(() => titleRef.current?.focus({ preventScroll: true }));
        }}>
          {Array.from({ length: (to - from) / 60 }, (_, i) => (
            <div key={i} className="hour" style={{ top: i * HOUR }}><span className="mono">{hhmm(from + i * 60)}</span></div>
          ))}
          {day === today && now >= from && <div className="now" style={{ top: ((now - from) / 60) * HOUR }} aria-hidden><span className="mono">{hhmm(now)}</span></div>}
          {list.map((b) => <Block key={b.id} b={b} from={from} lane={lanes.get(b.id) ?? { i: 0, n: 1 }} clash={clash.has(b.id)} live={day === today && now >= b.start && now < b.start + b.mins} onToggle={() => toggleBlock(b.id)} onRemove={() => removeBlock(b.id)} onMove={(m) => moveBlock(b.id, m)} />)}
          {slot !== null && <div className="slot" style={{ top: ((slot - from) / 60) * HOUR, height: (mins / 60) * HOUR - 3 }} aria-hidden><span className="mono">{hhmm(slot)}</span></div>}
          {list.length === 0 && <p className="small strip-empty">Toca una hora para poner algo ahí, o escríbelo arriba. Te aviso cuando empiece cada bloque.</p>}
        </div>
      </div>
    </div>
  );
}

function Block({ b, from, lane, clash, live, onToggle, onRemove, onMove }: { b: DayBlock; from: number; lane: { i: number; n: number }; clash: boolean; live: boolean; onToggle(): void; onRemove(): void; onMove(m: number): void }) {
  const drag = useRef<{ y: number; start: number; moved: boolean } | null>(null);
  const [dy, setDy] = useState(0);
  const dragged = useRef(false);
  const top = ((b.start - from) / 60) * HOUR + dy;
  const h = Math.max(26, (b.mins / 60) * HOUR - 3);
  const snap = (px: number) => Math.round(((px / HOUR) * 60) / 5) * 5;
  return (
    <div className="block" data-k={b.kind} data-done={b.done ? "1" : undefined} data-live={live ? "1" : undefined} data-clash={clash ? "1" : undefined} data-narrow={lane.n > 1 ? "1" : undefined} data-drag={dy ? "1" : undefined} style={{ top, height: h, left: `calc(6px + (100% - 12px) * ${lane.i / lane.n})`, width: `calc((100% - 12px) / ${lane.n} - ${lane.n > 1 ? 3 : 0}px)` }}>
      <button
        className="block-body"
        aria-pressed={b.done}
        aria-label={`${b.title}, ${hhmm(b.start)} a ${hhmm(b.start + b.mins)}${b.done ? ", hecho" : ""}. Alt y flechas para moverlo`}
        onPointerDown={(e) => { (e.currentTarget as Element).setPointerCapture(e.pointerId); drag.current = { y: e.clientY, start: b.start, moved: false }; }}
        onPointerMove={(e) => { const d = drag.current; if (!d) return; const dd = e.clientY - d.y; if (Math.abs(dd) > 4) d.moved = true; if (d.moved) setDy(dd); }}
        onPointerUp={(e) => { const d = drag.current; drag.current = null; setDy(0); dragged.current = !!d?.moved; if (d?.moved) onMove(d.start + snap(e.clientY - d.y)); }}
        onPointerCancel={() => { drag.current = null; setDy(0); }}
        onClick={() => { if (dragged.current) { dragged.current = false; return; } onToggle(); }}
        onKeyDown={(e) => {
          if (e.altKey && (e.key === "ArrowUp" || e.key === "ArrowDown")) { e.preventDefault(); onMove(b.start + (e.key === "ArrowUp" ? -15 : 15)); }
          if (e.key === "Delete") onRemove();
        }}
      >
        <span className="block-check" aria-hidden />
        <span className="block-title">{b.title}</span>
        <span className="block-time mono">{hhmm(b.start)}–{hhmm(b.start + b.mins)}</span>
      </button>
      <button className="block-x" aria-label={`quitar ${b.title}`} onClick={onRemove}>×</button>
    </div>
  );
}

/** Bloques que se pisan van en columnas, uno al lado del otro (como en un calendario). */
function layoutLanes(list: DayBlock[]): Map<string, { i: number; n: number }> {
  const out = new Map<string, { i: number; n: number }>();
  let cluster: DayBlock[] = [], ends: number[] = [], clusterEnd = -1;
  const flush = () => { for (const b of cluster) out.set(b.id, { i: out.get(b.id)!.i, n: ends.length }); cluster = []; ends = []; };
  for (const b of list) {
    if (b.start >= clusterEnd) { flush(); clusterEnd = -1; }
    let i = ends.findIndex((e) => e <= b.start);
    if (i < 0) { i = ends.length; ends.push(0); }
    ends[i] = b.start + b.mins;
    out.set(b.id, { i, n: 1 });
    cluster.push(b);
    clusterEnd = Math.max(clusterEnd, b.start + b.mins);
  }
  flush();
  return out;
}
