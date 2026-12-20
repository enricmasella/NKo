import { describe, expect, it } from "vitest";
import { decodeGhost, encodeGhost, parseGhost, toGhost } from "../src/ghost";
import { newPet } from "../src/pet";
import { content } from "./helpers";

const pet = newPet({ id: "p", name: "Mochi", species: "bear", coat: "pardo", now: 0 });
describe("fantasmas", () => {
  it("ida y vuelta", () => {
    const code = encodeGhost(toGhost(pet));
    const r = parseGhost(decodeGhost(code), content);
    expect(r.ok).toBe(true);
  });
  it("rechaza atributos trucados", () => {
    const g = { ...toGhost(pet), attributes: { body: 20, reflexes: 20, tech: 20, int: 20, cool: 20 } };
    expect(parseGhost(g, content).ok).toBe(false);
  });
  it("rechaza implantes inexistentes o en otra ranura", () => {
    expect(parseGhost({ ...toGhost(pet), implants: { os: ["nope"] } }, content).ok).toBe(false);
    expect(parseGhost({ ...toGhost(pet), implants: { arms: ["deck-mk1"] } }, content).ok).toBe(false);
  });
  it("rechaza basura", () => {
    expect(parseGhost(decodeGhost("hola"), content).ok).toBe(false);
    expect(parseGhost({ v: 1, name: "<script>", species: "dragon" }, content).ok).toBe(false);
  });
});
