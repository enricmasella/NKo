/* Tarjetas de estudio (sistema Leitner) y diario de ánimo. Lógica pura, sin estado global. */

import { dayKey } from "./focus";

export interface Card { id: string; deck: string; front: string; back: string; box: number; due: string; reviews: number; lapses: number }
export interface JournalEntry { day: string; mood: 1 | 2 | 3 | 4 | 5; text: string }

/** Días hasta el siguiente repaso según la caja (1-5). La caja 5 se repasa al mes. */
export const BOX_DAYS = [0, 1, 2, 4, 9, 30] as const;
export const MAX_BOX = 5;

const addDays = (day: string, n: number) => {
  const d = new Date(day + "T12:00:00");
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

export function newCard(id: string, deck: string, front: string, back: string, today: string): Card {
  return { id, deck: deck.trim().slice(0, 40) || "general", front: front.trim().slice(0, 300), back: back.trim().slice(0, 600), box: 1, due: today, reviews: 0, lapses: 0 };
}

/** Acierto: sube una caja. Fallo: vuelve a la 1 y toca hoy otra vez (se repite al final de la sesión). */
export function reviewCard(c: Card, knew: boolean, today: string): Card {
  const box = knew ? Math.min(MAX_BOX, c.box + 1) : 1;
  return { ...c, box, due: knew ? addDays(today, BOX_DAYS[box]!) : today, reviews: c.reviews + 1, lapses: c.lapses + (knew ? 0 : 1) };
}

/** Tarjetas que tocan hoy (o atrasadas), primero las de caja baja y las más atrasadas. */
export function dueCards(cards: Card[], today: string, deck?: string): Card[] {
  return cards
    .filter((c) => c.due <= today && (!deck || c.deck === deck))
    .sort((a, b) => a.box - b.box || a.due.localeCompare(b.due));
}

export function deckStats(cards: Card[], today: string) {
  const m = new Map<string, { total: number; due: number; mastered: number }>();
  for (const c of cards) {
    const s = m.get(c.deck) ?? { total: 0, due: 0, mastered: 0 };
    s.total++;
    if (c.due <= today) s.due++;
    if (c.box >= 4) s.mastered++;
    m.set(c.deck, s);
  }
  return [...m.entries()].map(([deck, s]) => ({ deck, ...s })).sort((a, b) => b.due - a.due || a.deck.localeCompare(b.deck));
}

/** Importar tarjetas desde texto: una por línea, "pregunta ; respuesta" (también tabulador o " - "). */
export function parseCardLines(text: string, max = 500): { front: string; back: string }[] {
  const out: { front: string; back: string }[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const m = line.split(/\t|\s;\s|;|\s-\s/);
    if (m.length < 2) continue;
    const front = m[0]!.trim(), back = m.slice(1).join(" ").trim();
    if (front && back) out.push({ front, back });
    if (out.length >= max) break;
  }
  return out;
}

/** Guarda la entrada del día (una por día; la última gana). Mantiene como mucho 2 años. */
export function upsertJournal(list: JournalEntry[], e: JournalEntry): JournalEntry[] {
  const next = list.filter((x) => x.day !== e.day);
  next.push({ day: e.day, mood: e.mood, text: e.text.trim().slice(0, 280) });
  return next.sort((a, b) => a.day.localeCompare(b.day)).slice(-730);
}

/** Media de ánimo de los últimos n días con entrada, o null. */
export function moodAverage(list: JournalEntry[], today: string, days = 7): number | null {
  const from = addDays(today, -(days - 1));
  const xs = list.filter((x) => x.day >= from && x.day <= today);
  return xs.length ? xs.reduce((a, x) => a + x.mood, 0) / xs.length : null;
}

/* ---------- Cuentas atrás (exámenes, entregas) ---------- */
export interface Countdown { id: string; title: string; day: string }

/** Días enteros de hoy a la fecha (0 = hoy, negativo = ya pasó). */
export function daysUntil(day: string, today: string): number {
  const a = new Date(today + "T12:00:00").getTime(), b = new Date(day + "T12:00:00").getTime();
  return Math.round((b - a) / 864e5);
}

/** Las que quedan (hoy incluido), de la más cercana a la más lejana. */
export function upcomingCountdowns(list: Countdown[], today: string): (Countdown & { days: number })[] {
  return list.map((c) => ({ ...c, days: daysUntil(c.day, today) })).filter((c) => c.days >= 0).sort((a, b) => a.days - b.days);
}

export function editCard(c: Card, front: string, back: string): Card {
  return { ...c, front: front.trim().slice(0, 300) || c.front, back: back.trim().slice(0, 600) || c.back };
}

/** Plan del día por bloques horarios (estilo agenda visual). `start` en minutos desde las 00:00. */
export type BlockKind = "estudio" | "trabajo" | "descanso" | "personal";
export const BLOCK_KINDS: BlockKind[] = ["estudio", "trabajo", "descanso", "personal"];
export interface DayBlock { id: string; day: string; start: number; mins: number; title: string; kind: BlockKind; done: boolean }

/** Bloques de un día, ordenados por hora. */
export function dayPlan(blocks: DayBlock[], day: string): DayBlock[] {
  return blocks.filter((b) => b.day === day).sort((a, b) => a.start - b.start || a.mins - b.mins);
}

/** El bloque que está en curso a esa hora (si hay varios solapados, el que empezó más tarde). */
export function currentBlock(blocks: DayBlock[], day: string, minute: number): DayBlock | undefined {
  return dayPlan(blocks, day).filter((b) => minute >= b.start && minute < b.start + b.mins).at(-1);
}

/** Los bloques que se pisan con otro del mismo día (para avisar en la interfaz). */
export function overlapping(blocks: DayBlock[], day: string): Set<string> {
  const list = dayPlan(blocks, day), out = new Set<string>();
  for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
    const a = list[i]!, b = list[j]!;
    if (b.start >= a.start + a.mins) break;
    out.add(a.id); out.add(b.id);
  }
  return out;
}

/** Copia los bloques de un día a otro (sin marcar como hechos), saltando los que ya existen a la misma hora y con el mismo nombre. */
export function copyPlan(blocks: DayBlock[], from: string, to: string, makeId: () => string): DayBlock[] {
  const have = new Set(dayPlan(blocks, to).map((b) => `${b.start}|${b.title}`));
  return dayPlan(blocks, from).filter((b) => !have.has(`${b.start}|${b.title}`)).map((b) => ({ ...b, id: makeId(), day: to, done: false }));
}

export const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
export function parseHHMM(s: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(s.trim());
  if (!m) return null;
  const h = +m[1]!, mi = +m[2]!;
  return h < 24 && mi < 60 ? h * 60 + mi : null;
}

/** Rutina de noche: registro de sueño (lo apunta la persona por la mañana, no se mide nada). */
export interface SleepEntry { day: string; hours: number; feel: 1 | 2 | 3 }
export interface NightRoutine { bedtime: number | null; wake: number; windDown: number }
export const DEFAULT_NIGHT: NightRoutine = { bedtime: null, wake: 7 * 60 + 30, windDown: 30 };

/** Horas entre acostarse y levantarse (cruza la medianoche), redondeadas a media hora. */
export function sleepHours(bed: number, wake: number): number {
  const m = (wake - bed + 1440) % 1440;
  return Math.round((m / 60) * 2) / 2;
}

/** Una entrada por día; se guardan las 120 últimas. Horas entre 0 y 16, en medias horas. */
export function upsertSleep(list: SleepEntry[], e: SleepEntry): SleepEntry[] {
  const hours = Math.max(0, Math.min(16, Math.round(e.hours * 2) / 2));
  const rest = list.filter((x) => x.day !== e.day);
  return [...rest, { day: e.day, hours, feel: e.feel }].sort((a, b) => a.day.localeCompare(b.day)).slice(-120);
}

/** Media de horas de los últimos `days` días que tengan registro (null si no hay). */
export function sleepAverage(list: SleepEntry[], today: string, days = 7): number | null {
  const d = new Date(`${today}T12:00:00`); d.setDate(d.getDate() - (days - 1));
  const from = d.toISOString().slice(0, 10);
  const xs = list.filter((x) => x.day >= from && x.day <= today);
  return xs.length ? Math.round((xs.reduce((a, x) => a + x.hours, 0) / xs.length) * 10) / 10 : null;
}

/** Normaliza una rutina venida de fuera (partida guardada o paquete). */
export function cleanNight(n: unknown): NightRoutine {
  const o = (n && typeof n === "object" ? n : {}) as Record<string, unknown>;
  const min = (v: unknown, def: number) => (Number.isInteger(v) && (v as number) >= 0 && (v as number) < 1440 ? (v as number) : def);
  return {
    bedtime: o.bedtime === null ? null : Number.isInteger(o.bedtime) && (o.bedtime as number) >= 0 && (o.bedtime as number) < 1440 ? (o.bedtime as number) : null,
    wake: min(o.wake, DEFAULT_NIGHT.wake),
    windDown: [0, 15, 30, 45, 60].includes(o.windDown as number) ? (o.windDown as number) : DEFAULT_NIGHT.windDown,
  };
}

// ---------- Repaso de la semana ----------
export interface WeekNumbers { focusMin: number; tasksDone: number; habitPct: number | null; mood: number | null; sleep: number | null }
export interface WeekReview { now: WeekNumbers; prev: WeekNumbers; tip: string }

interface ReviewInput {
  sessions: { start: number; minutes: number }[];
  tasks: { doneAt: number | null }[];
  habits: { days: number[]; log: string[] }[];
  journal: JournalEntry[];
  sleepLog: SleepEntry[];
}

const keyOf = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

function numbersFor(inp: ReviewInput, end: Date): WeekNumbers {
  const days: Date[] = [];
  for (let i = 6; i >= 0; i--) { const d = new Date(end); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - i); days.push(d); }
  const keys = new Set(days.map(keyOf));
  const from = new Date(days[0]!); from.setHours(0, 0, 0, 0);
  const to = new Date(days[6]!); to.setHours(23, 59, 59, 999);
  const inRange = (t: number) => t >= from.getTime() && t <= to.getTime();
  let scheduled = 0, done = 0;
  for (const h of inp.habits) for (const d of days) if (h.days.includes(d.getDay())) { scheduled++; if (h.log.includes(keyOf(d))) done++; }
  const avg = (xs: number[]) => (xs.length ? Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 10) / 10 : null);
  return {
    focusMin: inp.sessions.filter((s) => inRange(s.start)).reduce((a, s) => a + s.minutes, 0),
    tasksDone: inp.tasks.filter((t) => t.doneAt !== null && inRange(t.doneAt)).length,
    habitPct: scheduled ? Math.round((done / scheduled) * 100) : null,
    mood: avg(inp.journal.filter((j) => keys.has(j.day)).map((j) => j.mood)),
    sleep: avg(inp.sleepLog.filter((s) => keys.has(s.day)).map((s) => s.hours)),
  };
}

/** Los últimos 7 días contra los 7 anteriores, y un consejo concreto (lo que más ha bajado manda). */
export function weekReview(inp: ReviewInput, now: Date): WeekReview {
  const prevEnd = new Date(now); prevEnd.setDate(prevEnd.getDate() - 7);
  const a = numbersFor(inp, now), b = numbersFor(inp, prevEnd);
  let tip = "Semana tranquila. Apunta una tarea pequeña para mañana y empieza por ahí.";
  if (a.sleep !== null && a.sleep < 7) tip = `Duermes ${a.sleep} h de media. Adelanta la hora de acostarte 20 minutos esta semana.`;
  else if (a.habitPct !== null && b.habitPct !== null && a.habitPct < b.habitPct - 15) tip = "Los hábitos han bajado. Quédate con uno solo y márcalo cada día.";
  else if (a.focusMin < b.focusMin * 0.7 && b.focusMin >= 60) tip = "Menos foco que la semana pasada. Reserva un bloque de 25 minutos a la misma hora cada día.";
  else if (a.mood !== null && a.mood < 2.6) tip = "El ánimo ha estado bajo. Apunta una cosa buena al día en el diario, aunque sea pequeña.";
  else if (a.focusMin > b.focusMin && a.focusMin >= 60) tip = "Más foco que la semana pasada. Mantén el ritmo y descansa de verdad entre bloques.";
  return { now: a, prev: b, tip };
}

// ---------- Tu día (parte de la mañana) ----------
export interface BriefLine { k: "plan" | "due" | "late" | "count" | "remind"; text: string }
export interface BriefInput { blocks: DayBlock[]; tasks: { title: string; done: boolean; due: string | null }[]; countdowns: Countdown[]; reminders: { at: number; text: string; notified?: boolean }[] }
/** Lo de hoy en pocas líneas, de lo más inmediato a lo más lejano. Vacío si no hay nada apuntado. */
export function dayBrief(inp: BriefInput, now: Date): BriefLine[] {
  const today = dayKey(now), min = now.getHours() * 60 + now.getMinutes(), out: BriefLine[] = [];
  const left = dayPlan(inp.blocks, today).filter((b) => !b.done && b.start + b.mins > min);
  if (left[0]) out.push({ k: "plan", text: `${hhmm(left[0].start)} ${left[0].title}${left.length > 1 ? ` y ${left.length - 1} ${left.length === 2 ? "bloque más" : "bloques más"}` : ""}` });
  const due = inp.tasks.filter((t) => !t.done && t.due === today), late = inp.tasks.filter((t) => !t.done && t.due !== null && t.due < today);
  if (due.length) out.push({ k: "due", text: due.length === 1 ? `Vence «${due[0]!.title}»` : `Vencen ${due.length} tareas, la primera «${due[0]!.title}»` });
  if (late.length) out.push({ k: "late", text: late.length === 1 ? `Atrasada: «${late[0]!.title}»` : `${late.length} tareas atrasadas` });
  const rem = inp.reminders.filter((r) => !r.notified && r.at > now.getTime() && dayKey(new Date(r.at)) === today).sort((a, b) => a.at - b.at)[0];
  if (rem) { const d = new Date(rem.at); out.push({ k: "remind", text: `${hhmm(d.getHours() * 60 + d.getMinutes())} aviso: ${rem.text}` }); }
  const c = upcomingCountdowns(inp.countdowns, today)[0];
  if (c && c.days <= 14) out.push({ k: "count", text: c.days === 0 ? `Hoy es «${c.title}»` : `${c.title}, en ${c.days} ${c.days === 1 ? "día" : "días"}` });
  return out;
}
