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
