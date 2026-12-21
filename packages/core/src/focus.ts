/** Productividad diaria: pomodoro, sesiones de estudio, tareas, hábitos e hidratación. Puro y por tiempo. */

export type FocusPhase = "idle" | "focus" | "shortBreak" | "longBreak";

export interface FocusSettings {
  focusMin: number;
  shortMin: number;
  longMin: number;
  /** Pomodoros antes del descanso largo. */
  longEvery: number;
  autoStartBreaks: boolean;
}

export interface FocusState {
  phase: FocusPhase;
  /** Inicio de la fase actual (ms) o null si está en pausa/parado. */
  startedAt: number | null;
  /** Ms ya consumidos de la fase antes de la última pausa. */
  elapsed: number;
  paused: boolean;
  /** Pomodoros completados en el ciclo actual. */
  cycle: number;
  /** Etiqueta libre (asignatura, proyecto). */
  label: string;
  taskId: string | null;
}

export interface FocusSession { id: string; label: string; taskId: string | null; start: number; minutes: number }

export const DEFAULT_FOCUS: FocusSettings = { focusMin: 25, shortMin: 5, longMin: 15, longEvery: 4, autoStartBreaks: true };

export function newFocus(): FocusState {
  return { phase: "idle", startedAt: null, elapsed: 0, paused: false, cycle: 0, label: "", taskId: null };
}

export const phaseMinutes = (s: FocusSettings, p: FocusPhase) => (p === "focus" ? s.focusMin : p === "shortBreak" ? s.shortMin : p === "longBreak" ? s.longMin : 0);

export function elapsedMs(f: FocusState, now: number) {
  return f.elapsed + (f.startedAt !== null && !f.paused ? Math.max(0, now - f.startedAt) : 0);
}

export function remainingMs(f: FocusState, s: FocusSettings, now: number) {
  return Math.max(0, phaseMinutes(s, f.phase) * 60_000 - elapsedMs(f, now));
}

export function startFocus(f: FocusState, now: number, opts: { label?: string; taskId?: string | null } = {}): FocusState {
  return { ...f, phase: "focus", startedAt: now, elapsed: 0, paused: false, label: opts.label ?? f.label, taskId: opts.taskId ?? f.taskId };
}

export function pauseFocus(f: FocusState, now: number): FocusState {
  if (f.paused || f.startedAt === null) return f;
  return { ...f, paused: true, elapsed: elapsedMs(f, now), startedAt: null };
}

export function resumeFocus(f: FocusState, now: number): FocusState {
  if (!f.paused) return f;
  return { ...f, paused: false, startedAt: now };
}

export function stopFocus(f: FocusState): FocusState {
  return { ...newFocus(), label: f.label, taskId: f.taskId };
}

export interface TickResult { state: FocusState; completed: FocusSession | null; changed: boolean }

/** Avanza el temporizador. Si la fase terminó, pasa a la siguiente y devuelve la sesión completada. */
export function tickFocus(f: FocusState, s: FocusSettings, now: number, makeId: () => string): TickResult {
  if (f.phase === "idle" || f.paused || f.startedAt === null) return { state: f, completed: null, changed: false };
  if (remainingMs(f, s, now) > 0) return { state: f, completed: null, changed: false };
  const endedAt = f.startedAt + (phaseMinutes(s, f.phase) * 60_000 - f.elapsed);
  if (f.phase === "focus") {
    const cycle = f.cycle + 1;
    const next: FocusPhase = cycle % s.longEvery === 0 ? "longBreak" : "shortBreak";
    const session: FocusSession = { id: makeId(), label: f.label, taskId: f.taskId, start: endedAt - s.focusMin * 60_000, minutes: s.focusMin };
    const state: FocusState = s.autoStartBreaks ? { ...f, phase: next, startedAt: endedAt, elapsed: 0, cycle } : { ...f, phase: next, startedAt: null, elapsed: 0, paused: true, cycle };
    return { state, completed: session, changed: true };
  }
  // Fin del descanso: queda listo para el siguiente pomodoro, sin arrancar solo.
  return { state: { ...f, phase: "idle", startedAt: null, elapsed: 0, paused: false, cycle: f.phase === "longBreak" ? 0 : f.cycle }, completed: null, changed: true };
}

/** Recompensa por foco: créditos y XP para la mascota (enfoque = cuidado). */
export const focusReward = (minutes: number) => ({ credits: Math.round(minutes * 0.8), xp: Math.round(minutes * 1.2), mood: Math.min(15, Math.round(minutes / 2)) });

// ---------- Tareas ----------
export interface Task {
  id: string;
  title: string;
  done: boolean;
  createdAt: number;
  doneAt: number | null;
  /** Pomodoros estimados / hechos. */
  estimate: number;
  pomos: number;
  due: string | null;
  tag: string;
  priority: 0 | 1 | 2;
  /** Se repite: al tacharla aparece la siguiente. */
  repeat?: Repeat | null;
  /** Id de la copia que creó al tacharla (para deshacer sin dejar duplicados). */
  next?: string | null;
}

export type Repeat = "daily" | "weekdays" | "weekly";
export const REPEATS: Repeat[] = ["daily", "weekdays", "weekly"];

/** Próximo día que toca, siempre posterior a hoy: si ibas con retraso no se acumulan. */
export function nextRepeatDay(due: string | null, repeat: Repeat, today: string): string {
  const d = new Date(`${repeat === "weekly" && due ? due : today}T12:00`);
  do d.setDate(d.getDate() + (repeat === "weekly" ? 7 : 1)); while (dayKey(d) <= today || (repeat === "weekdays" && (d.getDay() === 0 || d.getDay() === 6)));
  return dayKey(d);
}

/** Marca o desmarca una tarea. Si se repite, tacharla crea la siguiente y desmarcarla la retira (si sigue sin hacer). */
export function setTaskDone(tasks: Task[], id: string, done: boolean, now: number, makeId: () => string): Task[] {
  const t = tasks.find((x) => x.id === id); if (!t || t.done === done) return tasks;
  if (!done) {
    const back = t.next ? tasks.find((x) => x.id === t.next && !x.done) : undefined;
    return tasks.filter((x) => x !== back).map((x) => (x.id === id ? { ...x, done: false, doneAt: null, next: null, repeat: back?.repeat ?? x.repeat ?? null } : x));
  }
  if (!t.repeat) return tasks.map((x) => (x.id === id ? { ...x, done: true, doneAt: now } : x));
  const nid = makeId();
  // La hecha queda en el historial sin repetición; la nueva la hereda.
  return [...tasks.map((x) => (x.id === id ? { ...x, done: true, doneAt: now, repeat: null, next: nid } : x)), { ...t, id: nid, createdAt: now, pomos: 0, due: nextRepeatDay(t.due, t.repeat, dayKey(new Date(now))), next: null }];
}

export function newTask(id: string, title: string, now: number, extra: Partial<Task> = {}): Task {
  return { id, title: title.trim().slice(0, 140), done: false, createdAt: now, doneAt: null, estimate: 1, pomos: 0, due: null, tag: "", priority: 1, ...extra };
}

export function sortTasks(tasks: Task[], today: string): Task[] {
  return [...tasks].sort((a, b) => {
    if (a.done !== b.done) return a.done ? 1 : -1;
    const ao = a.due !== null && a.due < today ? 1 : 0;
    const bo = b.due !== null && b.due < today ? 1 : 0;
    if (ao !== bo) return bo - ao;
    if (a.priority !== b.priority) return b.priority - a.priority;
    if ((a.due ?? "9") !== (b.due ?? "9")) return (a.due ?? "9") < (b.due ?? "9") ? -1 : 1;
    return a.createdAt - b.createdAt;
  });
}

// ---------- Hábitos ----------
export interface Habit {
  id: string;
  name: string;
  /** Días de la semana activos (0 = domingo). */
  days: number[];
  /** Fechas YYYY-MM-DD hechas. */
  log: string[];
  icon: string;
}

export const dayKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export function toggleHabit(h: Habit, day: string): Habit {
  return { ...h, log: h.log.includes(day) ? h.log.filter((x) => x !== day) : [...h.log, day].sort() };
}

/** Racha actual: días activos seguidos hechos hasta hoy (hoy cuenta si está hecho; si no, empieza ayer). */
export function habitStreak(h: Habit, today: Date): number {
  const done = new Set(h.log);
  let streak = 0;
  const d = new Date(today);
  if (!done.has(dayKey(d))) d.setDate(d.getDate() - 1);
  for (let i = 0; i < 400; i++) {
    if (h.days.includes(d.getDay())) {
      if (!done.has(dayKey(d))) break;
      streak++;
    }
    d.setDate(d.getDate() - 1);
  }
  return streak;
}

// ---------- Estadísticas ----------
export function focusStats(sessions: FocusSession[], now: Date) {
  const today = dayKey(now);
  const week: { day: string; minutes: number }[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    week.push({ day: dayKey(d), minutes: 0 });
  }
  const byLabel: Record<string, number> = {};
  let todayMin = 0;
  for (const s of sessions) {
    const k = dayKey(new Date(s.start));
    const w = week.find((x) => x.day === k);
    if (w) w.minutes += s.minutes;
    if (k === today) todayMin += s.minutes;
    byLabel[s.label || "sin etiqueta"] = (byLabel[s.label || "sin etiqueta"] ?? 0) + s.minutes;
  }
  return { todayMin, week, byLabel, total: sessions.reduce((a, s) => a + s.minutes, 0) };
}

// ---------- Metas semanales ----------
/** Minutos de foco a la semana para una etiqueta (asignatura o proyecto). */
export interface Goal { label: string; minutes: number }
export interface GoalProgress extends Goal { done: number; left: number; /** lo que tocaría llevar a estas alturas de la semana */ pace: number }

const sameLabel = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
/** Lunes de la semana de `d`, a las 0:00. */
export function weekStart(d: Date): Date { const m = new Date(d.getFullYear(), d.getMonth(), d.getDate()); m.setDate(m.getDate() - ((m.getDay() + 6) % 7)); return m; }

export function goalProgress(goals: Goal[], sessions: FocusSession[], now: Date): GoalProgress[] {
  const from = weekStart(now).getTime(), day = (now.getDay() + 6) % 7 + 1;
  return goals.map((g) => {
    const done = sessions.filter((s) => s.start >= from && s.start <= now.getTime() && sameLabel(s.label, g.label)).reduce((a, s) => a + s.minutes, 0);
    return { ...g, done, left: Math.max(0, g.minutes - done), pace: Math.round((g.minutes * day) / 7) };
  });
}
/** Crea o cambia una meta (una por etiqueta, como mucho 12, de 15 min a 80 h). */
export function setGoal(goals: Goal[], label: string, minutes: number): Goal[] {
  const l = label.trim().slice(0, 40), m = Math.max(15, Math.min(4800, Math.round(minutes))); if (!l || !Number.isFinite(m)) return goals;
  return goals.some((g) => sameLabel(g.label, l)) ? goals.map((g) => (sameLabel(g.label, l) ? { ...g, minutes: m } : g)) : [...goals, { label: l, minutes: m }].slice(0, 12);
}
/** Meta que se cumple justo con esta sesión (para celebrarla una sola vez). */
export function goalReached(goals: Goal[], before: FocusSession[], added: FocusSession, now: Date): Goal | null {
  const g = goals.find((x) => sameLabel(x.label, added.label)); if (!g) return null;
  const [a] = goalProgress([g], before, now), [b] = goalProgress([g], [...before, added], now);
  return a!.left > 0 && b!.left === 0 ? g : null;
}

// ---------- Recordatorios de bienestar ----------
export interface Wellbeing { waterGoal: number; water: Record<string, number>; breakEveryMin: number; lastBreak: number }

export const newWellbeing = (now: number): Wellbeing => ({ waterGoal: 8, water: {}, breakEveryMin: 50, lastBreak: now });

export function needsBreak(w: Wellbeing, now: number, idleMs = 0): boolean {
  return idleMs < 5 * 60_000 && now - w.lastBreak >= w.breakEveryMin * 60_000;
}
