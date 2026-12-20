import { describe, expect, it } from "vitest";
import { applyEvent, newPet, replay, type EventEnvelope } from "../src/pet";
import { content } from "./helpers";

const base = () => newPet({ id: "p1", name: "Mochi", species: "otter", coat: "marron", now: 0 });

describe("mascota", () => {
  it("comprar sin créditos falla y no cambia nada", () => {
    const pet = { ...base(), wallet: { credits: 0, scrap: 0, blueprints: 0 } };
    const r = applyEvent(pet, { ts: 0, event: { type: "buy", itemId: "bento-cromado" } }, content);
    expect(r.ok).toBe(false);
    expect(r.pet.inventory["bento-cromado"]).toBeUndefined();
  });
  it("comprar y equipar un implante", () => {
    let r = applyEvent(base(), { ts: 0, event: { type: "buyImplant", implantId: "deck-mk1" } }, content);
    expect(r.ok).toBe(true);
    r = applyEvent(r.pet, { ts: 1, event: { type: "equip", implantId: "deck-mk1" } }, content);
    expect(r.pet.build.implants.os).toEqual(["deck-mk1"]);
  });
  it("no se puede equipar lo que no tienes", () => {
    expect(applyEvent(base(), { ts: 0, event: { type: "equip", implantId: "deck-quantum" } }, content).ok).toBe(false);
  });
  it("replay es determinista y ordena por tiempo", () => {
    const evs: EventEnvelope[] = [
      { id: "b", petId: "p1", deviceId: "pc", ts: 2000, event: { type: "care", action: { type: "play" } } },
      { id: "a", petId: "p1", deviceId: "phone", ts: 1000, event: { type: "care", action: { type: "feed" } } },
    ];
    const r1 = replay(base(), evs, content);
    const r2 = replay(base(), [...evs].reverse(), content);
    expect(r1.pet).toEqual(r2.pet);
  });
  it("la paga diaria solo una vez al día", () => {
    let r = applyEvent(base(), { ts: 0, event: { type: "daily", day: "2026-12-20" } }, content);
    expect(r.ok).toBe(true);
    r = applyEvent(r.pet, { ts: 1, event: { type: "daily", day: "2026-12-20" } }, content);
    expect(r.ok).toBe(false);
  });
  it("subir de nivel da puntos", () => {
    const r = applyEvent(base(), { ts: 0, event: { type: "reward", xp: 500 } }, content);
    expect(r.pet.level).toBeGreaterThan(1);
    expect(r.pet.build.attributePoints).toBeGreaterThan(7);
  });
});
