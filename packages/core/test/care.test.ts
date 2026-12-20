import { describe, expect, it } from "vitest";
import { advanceCare, applyCare, currentMood, newCare, AWAY_AFTER_MS } from "../src/care";

const H = 3_600_000;
describe("cuidado", () => {
  it("decae con el tiempo y es determinista", () => {
    const s = newCare(0);
    const a = advanceCare(s, 5 * H);
    expect(a.stats.hunger).toBeCloseTo(60);
    expect(advanceCare(s, 5 * H)).toEqual(a);
  });
  it("avanzar en dos pasos da lo mismo que en uno (sin cruzar límites)", () => {
    const s = newCare(0);
    expect(advanceCare(advanceCare(s, 2 * H), 5 * H).stats).toEqual(advanceCare(s, 5 * H).stats);
  });
  it("dormir recupera energía y se despierta sola", () => {
    let s = applyCare(newCare(0), { type: "sleep" });
    s = advanceCare(s, 10 * H);
    expect(s.stats.energy).toBe(100);
    expect(s.sleeping).toBe(false);
  });
  it("nunca muere: se va de viaje y vuelve al llamarla", () => {
    let s = advanceCare(newCare(0), 30 * H);
    s = advanceCare(s, 30 * H + AWAY_AFTER_MS + H);
    expect(s.away).toBe(true);
    expect(currentMood(s)).toBe("away");
    s = applyCare(s, { type: "callBack" });
    expect(s.away).toBe(false);
    expect(s.stats.hunger).toBeGreaterThan(0);
  });
  it("comer sube el hambre y no pasa de 100", () => {
    const s = applyCare({ ...newCare(0), stats: { hunger: 90, energy: 50, mood: 50, hygiene: 50 } }, { type: "feed" });
    expect(s.stats.hunger).toBe(100);
  });
});
