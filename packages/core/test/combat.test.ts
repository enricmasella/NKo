import { describe, expect, it } from "vitest";
import { chooseActions, createBattle, playRound, simulateBattle, verifyBattle, type Action, type BattleState, type FighterInput } from "../src/combat";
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
    const b = createBattle(enemy("dron-vigilante"), enemy("rata-chatarra"), 1, content); b.fighters[0].glitch = 0;
    const next = playRound(b, content, { a: [{ type: "hack", hackId: "ping" }, { type: "attack" }] });
    expect(next.log.some((l) => l.text.includes("Ping"))).toBe(true);
  });

  // Dos luchadores iguales, sin esquiva, críticos ni glitches: solo cuenta el cruce.
  const flat = (): BattleState => { const b = createBattle(enemy("sparring"), enemy("sparring"), 3, content); for (const f of b.fighters) { f.stats.dodge = 0; f.stats.crit = 0; f.critBonus = 0; f.glitch = 0; f.firstTurnActions = 2; } return b; };
  const duel = (a: Action["type"], b: Action["type"], prep?: (s: BattleState) => void) => { const s = flat(); prep?.(s); const n = playRound(s, content, { a: [{ type: a } as Action], b: [{ type: b } as Action] }); return { lostA: s.fighters[0].hp - n.fighters[0].hp, lostB: s.fighters[1].hp - n.fighters[1].hp, n }; };
  it("la guardia gana al golpe rápido, el cargado a la guardia y el rápido al cargado", () => {
    const parry = duel("attack", "defend"); expect(parry.lostA).toBeGreaterThan(0); expect(parry.n.fighters[1].momentum).toBe(1); expect(parry.n.log.some((l) => l.fx?.tags?.includes("parry"))).toBe(true);
    const broke = duel("heavy", "defend"); expect(broke.lostA).toBe(0); expect(broke.lostB).toBeGreaterThan(parry.lostB * 2.5); expect(broke.n.fighters[0].momentum).toBe(1);
    const cut = duel("attack", "heavy"); expect(cut.lostB).toBeGreaterThan(cut.lostA); expect(cut.n.fighters[0].momentum).toBe(1);
  });
  it("la guardia vale aunque el rival sea más rápido", () => {
    const slow = duel("attack", "defend", (s) => { s.fighters[0].stats.speed = 99; }), none = duel("attack", "attack", (s) => { s.fighters[0].stats.speed = 99; });
    expect(slow.lostB).toBeLessThan(none.lostB);
  });
  it("el remate pide impulso, lo gasta y atraviesa la guardia", () => {
    const no = duel("finisher", "defend"); expect(no.lostB).toBe(0);
    const yes = duel("finisher", "defend", (s) => { s.fighters[0].momentum = 3; }); expect(yes.lostB).toBeGreaterThan(20); expect(yes.n.fighters[0].momentum).toBe(0); expect(yes.lostA).toBe(0);
  });
  it("lo que enseña la intención del rival es lo que hace", () => {
    let b = createBattle(enemy("guardia-corpo"), enemy("jefa-torre"), 11, content);
    while (!b.done) { const plan = chooseActions(b, 1, content); b = playRound(b, content); expect(b.history.at(-1)!.b).toEqual(plan); }
  });
  it("cada línea del registro lleva la vida y el impulso de los dos", () => {
    const b = simulateBattle(enemy("jefa-torre"), enemy("guardia-corpo"), 5, content), last = b.log.filter((l) => l.fx).at(-1)!;
    expect(last.fx!.hp).toEqual([Math.max(0, b.fighters[0].hp), Math.max(0, b.fighters[1].hp)]);
    for (const l of b.log) for (const m of l.fx!.momentum) expect(m).toBeLessThanOrEqual(3);
  });
  it("leer al rival sirve: responder a su intención gana más que ir en automático", () => {
    const answer: Partial<Record<Action["type"], Action["type"]>> = { attack: "defend", defend: "heavy", heavy: "attack" }; let auto = 0, smart = 0;
    for (let seed = 0; seed < 120; seed++) {
      if (simulateBattle(enemy("sparring"), enemy("sparring"), seed, content).winner === 0) auto++;
      let b = createBattle(enemy("sparring"), enemy("sparring"), seed, content);
      while (!b.done) { const plan = chooseActions(b, 1, content); b = playRound(b, content, { a: plan.map((x) => (b.fighters[0].momentum >= 3 ? { type: "finisher" } : { type: answer[x.type] ?? "attack" }) as Action) }); }
      if (b.winner === 0) smart++;
    }
    expect(auto).toBeGreaterThan(40); expect(auto).toBeLessThan(80); expect(smart).toBeGreaterThan(95);
  });
});
