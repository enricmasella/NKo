import { describe, expect, it } from "vitest";
import { goalProgress, goalReached, setGoal, weekStart, type FocusSession } from "../src/index";

const now = new Date("2026-12-23T18:00"); // miércoles
const ses = (day: string, label: string, minutes: number): FocusSession => ({ id: day + label + minutes, label, taskId: null, start: new Date(day).getTime(), minutes });

describe("metas semanales", () => {
  it("la semana empieza el lunes, también en domingo", () => {
    expect(weekStart(now).getDate()).toBe(21); expect(weekStart(new Date("2026-12-27T23:59")).getDate()).toBe(21); expect(weekStart(new Date("2026-12-28T00:00")).getDate()).toBe(28);
  });
  it("suma solo esta semana y sin distinguir mayúsculas", () => {
    const [p] = goalProgress([{ label: "Física", minutes: 140 }], [ses("2026-12-20T20:00", "Física", 50), ses("2026-12-21T09:00", "física ", 25), ses("2026-12-22T09:00", "Física", 25), ses("2026-12-22T10:00", "Inglés", 25)], now);
    expect(p).toMatchObject({ done: 50, left: 90, pace: 60 });
  });
  it("una por etiqueta y dentro de límites", () => {
    let g = setGoal([], " Física ", 120); g = setGoal(g, "física", 1); expect(g).toEqual([{ label: "Física", minutes: 15 }]);
    expect(setGoal(g, "  ", 60)).toBe(g); expect(setGoal(g, "x", Number.NaN)).toBe(g); expect(setGoal([], "x", 1e9)[0]!.minutes).toBe(4800);
  });
  it("se celebra una sola vez", () => {
    const g = [{ label: "Física", minutes: 50 }], a = ses("2026-12-22T09:00", "Física", 25), b = ses("2026-12-23T09:00", "Física", 25), c = ses("2026-12-23T10:00", "Física", 25);
    expect(goalReached(g, [a], b, now)?.label).toBe("Física"); expect(goalReached(g, [a, b], c, now)).toBeNull(); expect(goalReached(g, [], a, now)).toBeNull();
  });
});
