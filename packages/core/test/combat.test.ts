import { describe, expect, it } from "vitest";
import { createBattle, playRound, simulateBattle, verifyBattle, type FighterInput } from "../src/combat";
import { enemyFighter } from "../src/enemy";
import { content } from "./helpers";

const enemy = (id: string): FighterInput => enemyFighter(content.enemies.find((e) => e.id === id)!, content);

describe("combate", () => {
  it("es determinista con la misma semilla", () => {
    const a = simulateBattle(enemy("jefa-torre"), enemy("jefe-chatarra"), 42, content);
    const b = simulateBattle(enemy("jefa-torre"), enemy("jefe-chatarra"), 42, content);
    expect(a.winner).toBe(b.winner);
    expect(a.log).toEqual(b.log);
    expect(a.done).toBe(true);
  });
  it("siempre termina", () => {
    for (let s = 0; s < 50; s++) expect(simulateBattle(enemy("sparring"), enemy("sparring"), s, content).done).toBe(true);
  });
  it("el servidor valida el ganador re-simulando", () => {
    const res = simulateBattle(enemy("script-kiddie"), enemy("guardia-corpo"), 7, content);
    expect(verifyBattle(enemy("script-kiddie"), enemy("guardia-corpo"), 7, res.history, res.winner!, content)).toBe(true);
    expect(verifyBattle(enemy("script-kiddie"), enemy("guardia-corpo"), 7, res.history, res.winner === 0 ? 1 : 0, content)).toBe(false);
  });
  it("un jefe gana casi siempre a un enemigo de nivel 1", () => {
    let wins = 0;
    for (let s = 0; s < 40; s++) if (simulateBattle(enemy("jefe-chatarra"), enemy("rata-chatarra"), s, content).winner === 0) wins++;
    expect(wins).toBeGreaterThan(34);
  });
  it("acepta acciones del jugador", () => {
    const b = createBattle(enemy("dron-vigilante"), enemy("rata-chatarra"), 1, content);
    const next = playRound(b, content, { a: [{ type: "hack", hackId: "ping" }, { type: "attack" }] });
    expect(next.log.some((l) => l.text.includes("Ping"))).toBe(true);
  });
});
