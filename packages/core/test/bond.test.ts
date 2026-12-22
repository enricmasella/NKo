import { describe, expect, it } from "vitest";
import { BOND_DAILY, addBond, applyEvent, bondLevel, bondOf, giftOf, newPet, tasteOf, type PetState } from "../src/index";
import { content } from "./helpers";

const T = Date.parse("2026-12-22T10:00:00"), pet = (id = "p1"): PetState => newPet({ id, name: "Oso", species: "bear", coat: "pardo", now: T });
const foods = content.shop.filter((i) => i.kind === "food" || i.kind === "treat");

describe("vínculo y gustos", () => {
  it("cada mascota tiene una comida favorita y una que no, siempre las mismas", () => {
    const seen = new Set<string>();
    for (let k = 0; k < 60; k++) { const t = foods.map((f) => tasteOf(`m${k}`, f, content)); expect(t.filter((x) => x === "love")).toHaveLength(1); expect(t.filter((x) => x === "meh")).toHaveLength(1); expect(t).toEqual(foods.map((f) => tasteOf(`m${k}`, f, content))); seen.add(foods[t.indexOf("love")]!.id); }
    expect(seen.size).toBe(foods.length);
  });
  it("la favorita anima más que la que no le gusta", () => {
    const by = (t: string) => foods.find((f) => tasteOf("p1", f, content) === t)!, eat = (id: string) => { const p = { ...pet(), inventory: { [id]: 1 } }; p.care = { ...p.care, stats: { ...p.care.stats, mood: 40 } }; return applyEvent(p, { ts: T, event: { type: "use", itemId: id } }, content).pet; };
    const a = eat(by("love").id), b = eat(by("meh").id);
    expect(a.care.stats.mood - (by("love").effect.mood ?? 0)).toBe(52); expect(b.care.stats.mood - (by("meh").effect.mood ?? 0)).toBe(36); expect(bondOf(a)).toBeGreaterThan(bondOf(b));
  });
  it("el vínculo tiene tope diario y no se cuela con partidas raras", () => {
    let p = pet(); for (let i = 0; i < 50; i++) p = addBond(p, "bath", "2026-12-22"); expect(bondOf(p)).toBe(BOND_DAILY);
    p = addBond(p, "bath", "2026-12-23"); expect(bondOf(p)).toBe(BOND_DAILY + 3);
    expect(bondOf({ ...pet(), bond: "999" as never })).toBe(0); expect(bondOf({ ...pet(), bond: Number.NaN })).toBe(0); expect(bondLevel(1e9)).toBe(5);
  });
  it("el regalo es uno al día y solo con confianza", () => {
    expect(giftOf(pet(), "2026-12-22")).toBeNull();
    const p = { ...pet(), bond: 40 }, r = applyEvent(p, { ts: T, event: { type: "gift", day: "2026-12-22" } }, content); expect(r.ok).toBe(true);
    expect(applyEvent(r.pet, { ts: T, event: { type: "gift", day: "2026-12-22" } }, content).ok).toBe(false);
  });
});
