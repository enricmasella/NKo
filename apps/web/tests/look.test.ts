import { describe, expect, it } from "vitest";
import { cleanLook, DEFAULT_LOOK, isNight } from "../src/look";

describe("apariencia guardada", () => {
  it("lo válido pasa igual", () => { const l = { ...DEFAULT_LOOK, hat: "boina", size: 1.1, room: { ...DEFAULT_LOOK.room, wood: "nogal" as const, light: "tarde" as const } }; expect(cleanLook(l)).toEqual(l); });
  it("lo raro vuelve a su valor por defecto", () => {
    const l = cleanLook({ hat: "hanten", neck: 7, led: "url(//x)", size: 9999, field: "__proto__", temper: "x", eyeShape: null, room: { wood: "oro", screen: "x", props: ["furin", "x"] }, extra: 1 });
    expect(l).toMatchObject({ hat: null, neck: null, led: DEFAULT_LOOK.led, size: 1.25, field: "kinari", temper: "tranquila", eyeShape: "round" });
    expect(l.room).toMatchObject({ wood: "cedro", screen: "verde", light: "real", props: ["furin"] }); expect("extra" in l).toBe(false);
    expect(cleanLook(null)).toEqual(DEFAULT_LOOK); expect(cleanLook({ size: Number.NaN }).size).toBe(1);
  });
  it("la luz elegida manda sobre el reloj", () => { expect(isNight("real", 23)).toBe(true); expect(isNight("real", 12)).toBe(false); expect(isNight("noche", 12)).toBe(true); expect(isNight("manana", 23)).toBe(false); });
});
