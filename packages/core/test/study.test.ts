import { describe, expect, it } from "vitest";
import { dueCards, newCard, parseCardLines, reviewCard, upsertJournal, moodAverage, deckStats } from "../src/study";

const T = "2026-12-21";
describe("tarjetas Leitner", () => {
  it("acierto sube de caja y programa el repaso", () => {
    let c = newCard("a", "bio", "mitocondria", "central de energía", T);
    c = reviewCard(c, true, T);
    expect(c.box).toBe(2); expect(c.due).toBe("2026-12-23");
    c = reviewCard({ ...c, box: 5 }, true, T);
    expect(c.box).toBe(5); expect(c.due).toBe("2027-01-20");
  });
  it("fallo vuelve a la caja 1 y sigue tocando hoy", () => {
    const c = reviewCard({ ...newCard("a", "x", "q", "r", T), box: 4 }, false, T);
    expect(c.box).toBe(1); expect(c.due).toBe(T); expect(c.lapses).toBe(1);
  });
  it("dueCards ordena por caja y filtra por mazo", () => {
    const a = { ...newCard("a", "x", "q", "r", T), box: 3, due: "2026-12-20" };
    const b = { ...newCard("b", "x", "q", "r", T), box: 1 };
    const c = { ...newCard("c", "y", "q", "r", T), due: "2026-12-25" };
    expect(dueCards([a, b, c], T).map((x) => x.id)).toEqual(["b", "a"]);
    expect(dueCards([a, b, c], T, "y")).toEqual([]);
    expect(deckStats([a, b, c], T)[0]).toMatchObject({ deck: "x", total: 2, due: 2 });
  });
  it("importa líneas con separadores varios y recorta textos", () => {
    expect(parseCardLines("H2O ; agua\nNaCl\tsal\n\nsin separador\nFe - hierro")).toEqual([
      { front: "H2O", back: "agua" }, { front: "NaCl", back: "sal" }, { front: "Fe", back: "hierro" },
    ]);
    expect(newCard("z", "  ", "x".repeat(999), "y", T).front.length).toBe(300);
  });
});

describe("diario", () => {
  it("una entrada por día y media semanal", () => {
    let j = upsertJournal([], { day: "2026-12-20", mood: 2, text: "meh" });
    j = upsertJournal(j, { day: T, mood: 4, text: "bien" });
    j = upsertJournal(j, { day: T, mood: 5, text: "mejor" });
    expect(j).toHaveLength(2);
    expect(moodAverage(j, T)).toBe(3.5);
    expect(moodAverage(j, "2027-02-01")).toBeNull();
  });
});

describe("cuentas atrás", () => {
  it("cuenta días, ordena y quita las pasadas", async () => {
    const { daysUntil, upcomingCountdowns, editCard, newCard } = await import("../src/study");
    expect(daysUntil("2026-12-24", T)).toBe(3);
    expect(daysUntil("2027-03-29", "2027-03-27")).toBe(2); // cambio de hora en medio
    const l = [{ id: "a", title: "bio", day: "2026-12-30" }, { id: "b", title: "ayer", day: "2026-12-20" }, { id: "c", title: "hoy", day: T }];
    expect(upcomingCountdowns(l, T).map((c) => [c.id, c.days])).toEqual([["c", 0], ["a", 9]]);
    const c = newCard("x", "d", "q", "r", T);
    expect(editCard(c, "  ", "nueva").front).toBe("q");
    expect(editCard(c, "  ", "nueva").back).toBe("nueva");
  });
});

describe("plan del día", async () => {
  const { dayPlan, currentBlock, overlapping, copyPlan, parseHHMM, hhmm } = await import("../src/study");
  const b = (id: string, start: number, mins: number, day = "2026-12-21") => ({ id, day, start, mins, title: id, kind: "estudio" as const, done: id === "a" });
  const list = [b("c", 600, 60), b("a", 480, 90), b("b", 540, 30), b("z", 480, 60, "2026-12-20")];
  it("ordena por hora y filtra el día", () => expect(dayPlan(list, "2026-12-21").map((x) => x.id)).toEqual(["a", "b", "c"]));
  it("bloque en curso: el último que empezó", () => { expect(currentBlock(list, "2026-12-21", 550)?.id).toBe("b"); expect(currentBlock(list, "2026-12-21", 700)).toBeUndefined(); });
  it("detecta solapes", () => expect([...overlapping(list, "2026-12-21")].sort()).toEqual(["a", "b"]));
  it("copia el plan sin duplicar y sin hechos", () => {
    let n = 0; const out = copyPlan(list, "2026-12-21", "2026-12-22", () => `n${n++}`);
    expect(out).toHaveLength(3); expect(out.every((x) => !x.done && x.day === "2026-12-22")).toBe(true);
    expect(copyPlan([...list, ...out], "2026-12-21", "2026-12-22", () => "x")).toHaveLength(0);
  });
  it("horas", () => { expect(parseHHMM("7:05")).toBe(425); expect(parseHHMM("24:00")).toBeNull(); expect(hhmm(425)).toBe("07:05"); });
});

describe("rutina de noche", async () => {
  const { sleepHours, upsertSleep, sleepAverage, cleanNight } = await import("../src/study");
  it("horas cruzando la medianoche", () => { expect(sleepHours(23 * 60 + 30, 7 * 60 + 30)).toBe(8); expect(sleepHours(60, 9 * 60 + 15)).toBe(8.5); });
  it("una entrada por día y límites", () => {
    let l = upsertSleep([], { day: "2026-12-20", hours: 7, feel: 2 });
    l = upsertSleep(l, { day: "2026-12-20", hours: 99, feel: 3 });
    expect(l).toEqual([{ day: "2026-12-20", hours: 16, feel: 3 }]);
  });
  it("media de la semana", () => {
    const l = [{ day: "2026-12-10", hours: 4, feel: 1 as const }, { day: "2026-12-20", hours: 7, feel: 2 as const }, { day: "2026-12-21", hours: 8, feel: 3 as const }];
    expect(sleepAverage(l, "2026-12-21")).toBe(7.5); expect(sleepAverage([], "2026-12-21")).toBeNull();
  });
  it("limpia rutinas manipuladas", () => {
    expect(cleanNight({ bedtime: 99999, wake: "x", windDown: 7 })).toEqual({ bedtime: null, wake: 450, windDown: 30 });
    expect(cleanNight({ bedtime: 1380, wake: 420, windDown: 60 })).toEqual({ bedtime: 1380, wake: 420, windDown: 60 });
  });
});
