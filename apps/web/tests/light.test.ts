import { describe, expect, it } from "vitest";
import { lightAt } from "../src/components/room3d/light";

describe("luz por horas", () => {
  it("de noche manda el farol y de día el sol", () => {
    expect(lightAt(23).dark).toBe(true); expect(lightAt(3).dark).toBe(true); expect(lightAt(12).dark).toBe(false);
    expect(lightAt(12).sunI).toBeGreaterThan(lightAt(23).sunI * 2); expect(lightAt(23).lamp).toBeGreaterThan(lightAt(12).lamp * 5);
  });
  it("el sol siempre entra desde detrás de la ventana, por encima del suelo", () => {
    for (let h = 0; h < 24; h += 0.25) { const d = lightAt(h).dir; expect(d.z).toBeLessThan(0); expect(d.y).toBeGreaterThan(0); expect(d.length()).toBeCloseTo(1, 5); }
  });
  it("no salta al cruzar medianoche ni entre horas", () => {
    expect(lightAt(23.99).lamp).toBeCloseTo(lightAt(0).lamp, 1);
    for (let h = 0; h < 23.9; h += 0.1) expect(Math.abs(lightAt(h + 0.1).sunI - lightAt(h).sunI)).toBeLessThan(0.45);
  });
});
