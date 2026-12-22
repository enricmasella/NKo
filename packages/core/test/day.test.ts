import { describe, expect, it } from "vitest";
import { dayBrief, newTask, nextRepeatDay, setTaskDone } from "../src/index";

const at = (s: string) => new Date(s).getTime();
let n = 0; const id = () => `n${++n}`;

describe("tareas que se repiten", () => {
  it("siguiente día: diaria, entre semana (salta el finde) y semanal, sin acumular retrasos", () => {
    expect(nextRepeatDay("2026-12-21", "daily", "2026-12-21")).toBe("2026-12-22");
    expect(nextRepeatDay("2026-12-25", "weekdays", "2026-12-25")).toBe("2026-12-28");
    expect(nextRepeatDay("2026-12-01", "weekly", "2026-12-21")).toBe("2026-12-22");
    expect(nextRepeatDay("2026-12-31", "daily", "2026-12-31")).toBe("2027-01-01");
  });
  it("tachar crea la siguiente y desmarcar la retira sin duplicar", () => {
    const now = at("2026-12-21T10:00"), t = newTask("a", "regar", now, { repeat: "daily", due: "2026-12-21" });
    const a = setTaskDone([t], "a", true, now, id);
    expect(a).toHaveLength(2); expect(a[0]).toMatchObject({ done: true, repeat: null }); expect(a[1]).toMatchObject({ done: false, repeat: "daily", due: "2026-12-22" });
    const b = setTaskDone(a, "a", false, now, id);
    expect(b).toHaveLength(1); expect(b[0]).toMatchObject({ done: false, repeat: "daily", due: "2026-12-21" });
  });
  it("si la siguiente ya está hecha, desmarcar no la borra; tachar dos veces no hace nada", () => {
    const now = at("2026-12-21T10:00"); let l = setTaskDone([newTask("a", "x", now, { repeat: "daily" })], "a", true, now, id);
    expect(setTaskDone(l, "a", true, now, id)).toBe(l);
    l = setTaskDone(l, l[1]!.id, true, now, id); expect(setTaskDone(l, "a", false, now, id)).toHaveLength(3);
  });
});

describe("tu día", () => {
  const base = { blocks: [], tasks: [], countdowns: [], reminders: [] };
  it("vacío si no hay nada", () => expect(dayBrief(base, new Date("2026-12-21T08:00"))).toEqual([]));
  it("ordena de lo inmediato a lo lejano y se salta lo pasado", () => {
    const b = (h: number, title: string, done = false) => ({ id: title, day: "2026-12-21", start: h * 60, mins: 60, title, kind: "estudio" as const, done });
    const r = dayBrief({ blocks: [b(6, "correr"), b(9, "tema 4"), b(11, "clase")], tasks: [{ title: "informe", done: false, due: "2026-12-21" }, { title: "vieja", done: false, due: "2026-12-01" }, { title: "hecha", done: true, due: "2026-12-21" }], countdowns: [{ id: "c", title: "Examen", day: "2026-12-24" }], reminders: [{ at: at("2026-12-21T18:30"), text: "llamar" }, { at: at("2026-12-21T07:00"), text: "tarde" }] }, new Date("2026-12-21T08:00"));
    expect(r.map((x) => x.k)).toEqual(["plan", "due", "late", "remind", "count"]);
    expect(r[0]!.text).toBe("09:00 tema 4 y 1 bloque más"); expect(r[3]!.text).toBe("18:30 aviso: llamar"); expect(r[4]!.text).toBe("Examen, en 3 días");
  });
});
