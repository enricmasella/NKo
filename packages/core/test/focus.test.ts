import { describe, expect, it } from "vitest";
import { DEFAULT_FOCUS, habitStreak, newFocus, pauseFocus, remainingMs, resumeFocus, sortTasks, startFocus, tickFocus, newTask, focusStats, dayKey } from "../src/focus";

const M = 60_000;
let n = 0;
const id = () => `s${++n}`;
describe("pomodoro", () => {
  it("cuenta, pausa y reanuda", () => {
    let f = startFocus(newFocus(), 0);
    expect(remainingMs(f, DEFAULT_FOCUS, 10 * M)).toBe(15 * M);
    f = pauseFocus(f, 10 * M);
    expect(remainingMs(f, DEFAULT_FOCUS, 60 * M)).toBe(15 * M);
    f = resumeFocus(f, 60 * M);
    expect(remainingMs(f, DEFAULT_FOCUS, 65 * M)).toBe(10 * M);
  });
  it("al terminar, registra sesión y pasa a descanso; el 4º es largo", () => {
    let f = startFocus(newFocus(), 0, { label: "mates" });
    const r = tickFocus(f, DEFAULT_FOCUS, 25 * M, id);
    expect(r.completed?.minutes).toBe(25);
    expect(r.state.phase).toBe("shortBreak");
    f = { ...r.state, cycle: 3, phase: "focus", startedAt: 0, elapsed: 0 };
    expect(tickFocus(f, DEFAULT_FOCUS, 26 * M, id).state.phase).toBe("longBreak");
  });
  it("tras el descanso queda en idle", () => {
    const f = { ...newFocus(), phase: "shortBreak" as const, startedAt: 0 };
    expect(tickFocus(f, DEFAULT_FOCUS, 6 * M, id).state.phase).toBe("idle");
  });
});
describe("tareas y hábitos", () => {
  it("ordena: pendientes, vencidas, prioridad", () => {
    const t = [newTask("a", "baja", 1, { priority: 0 }), newTask("b", "vencida", 2, { due: "2026-01-01" }), newTask("c", "hecha", 0, { done: true }), newTask("d", "alta", 3, { priority: 2 })];
    expect(sortTasks(t, "2026-12-20").map((x) => x.id)).toEqual(["b", "d", "a", "c"]);
  });
  it("racha de hábitos", () => {
    const today = new Date(2026, 11, 20);
    const log = [0, 1, 2].map((i) => { const d = new Date(today); d.setDate(d.getDate() - i); return dayKey(d); });
    expect(habitStreak({ id: "h", name: "agua", days: [0, 1, 2, 3, 4, 5, 6], log, icon: "" }, today)).toBe(3);
    expect(habitStreak({ id: "h", name: "agua", days: [0, 1, 2, 3, 4, 5, 6], log: log.slice(1), icon: "" }, today)).toBe(2);
  });
  it("estadísticas semanales", () => {
    const now = new Date(2026, 11, 20, 12);
    const s = focusStats([{ id: "1", label: "x", taskId: null, start: now.getTime() - 3600_000, minutes: 25 }], now);
    expect(s.todayMin).toBe(25);
    expect(s.week).toHaveLength(7);
  });
});
