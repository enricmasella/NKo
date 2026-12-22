import { describe, expect, it } from "vitest";
import { allocAttribute, combatStats, equipImplant, isBuildError, loadHack, newBuild, ternura, unlockPerk } from "../src/build";
import { content } from "./helpers";

describe("builds", () => {
  it("reparte atributos con límite de puntos", () => {
    let b = newBuild();
    for (let i = 0; i < 7; i++) { const r = allocAttribute(b, "int"); if (isBuildError(r)) throw r; b = r; }
    expect(b.attributes.int).toBe(10);
    expect(allocAttribute(b, "int")).toBe("no-points");
  });
  it("los perks exigen el umbral del atributo", () => {
    const b = newBuild();
    expect(unlockPerk(b, "nr-cola", content)).toBe("locked");
    const ok = unlockPerk({ ...b, attributes: { ...b.attributes, int: 4 } }, "nr-cola", content);
    expect(isBuildError(ok)).toBe(false);
  });
  it("cyberware baja la Ternura y el SO de cyberdeck habilita hacks", () => {
    let b = newBuild();
    expect(loadHack(b, "ping", content)).toBe("no-deck");
    const r = equipImplant(b, "deck-mk1", content); if (isBuildError(r)) throw r; b = r;
    const r2 = loadHack(b, "ping", content); if (isBuildError(r2)) throw r2; b = r2;
    expect(b.deck).toEqual(["ping"]);
    expect(ternura(b, 1, content)).toBeLessThan(100);
    expect(combatStats(b, 1, content).ram).toBeGreaterThan(combatStats(newBuild(), 1, content).ram);
  });
  it("cambiar a un SO sin deck vacía los hacks", () => {
    let b = equipImplant(newBuild(), "deck-mk1", content); if (isBuildError(b)) throw b;
    b = loadHack(b, "ping", content) as typeof b;
    b = equipImplant(b, "speedware-1", content) as typeof b;
    expect(b.deck).toEqual([]);
  });
});
