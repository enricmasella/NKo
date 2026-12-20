import { careCombatMods, type CareStats } from "./care";
import { combatStats, perksOf, type BuildState, type CombatStats } from "./build";
import { createRng } from "./rng";
import type { ContentBundle, Hack, SpeciesId, StatusId } from "./schemas";

/** Motor de combate por turnos, determinista (GAME_DESIGN §6). Igual en cliente y servidor. */

export type Strategy = "balanced" | "aggressive" | "hacker" | "defensive";

export interface FighterInput {
  id: string;
  name: string;
  species: SpeciesId;
  level: number;
  build: BuildState;
  care?: CareStats;
  strategy?: Strategy;
}

export interface Fighter {
  id: string;
  name: string;
  species: SpeciesId;
  stats: CombatStats;
  hp: number;
  ram: number;
  statuses: Partial<Record<StatusId, number>>;
  deck: string[];
  abilities: string[];
  usedUltimate: boolean;
  usedAbility: boolean;
  /** Rondas de inmunidad a pantalla azul tras sufrirla. */
  stunGuard: number;
  defending: boolean;
  glitch: number;
  critBonus: number;
  firstTurnActions: number;
  strategy: Strategy;
}

export type Action = { type: "attack" } | { type: "hack"; hackId: string } | { type: "defend" } | { type: "ability" };

export interface LogEntry { round: number; actor: 0 | 1; text: string; kind: "attack" | "hack" | "defend" | "status" | "info" | "glitch" | "ability" | "end" }

export interface BattleState {
  seed: number;
  rng: number;
  round: number;
  fighters: [Fighter, Fighter];
  log: LogEntry[];
  /** Acciones elegidas por cada lado, por ronda. Con semilla + esto el servidor re-simula. */
  history: { round: number; a: Action[]; b: Action[] }[];
  winner: 0 | 1 | null;
  done: boolean;
}

export const MAX_ROUNDS = 30;

/** Habilidades que se activan como acción (el resto son pasivas). */
export const ACTIVE_ABILITIES = ["kernel-panic", "overdrive", "camo", "drone", "repair"] as const;
const activeOf = (f: Fighter) => f.abilities.filter((a) => (ACTIVE_ABILITIES as readonly string[]).includes(a));

export function makeFighter(input: FighterInput, content: ContentBundle): Fighter {
  const species = content.species.find((s) => s.id === input.species);
  const stats = combatStats(input.build, input.level, content, species?.bonus ?? {});
  const care = careCombatMods(input.care ?? { hunger: 80, energy: 80, mood: 80, hygiene: 80 });
  return {
    id: input.id,
    name: input.name,
    species: input.species,
    stats,
    hp: stats.hp,
    ram: Math.round(stats.ram * care.battery),
    statuses: {},
    deck: [...input.build.deck],
    abilities: perksOf(input.build, content).map((p) => p.ability).filter((a): a is string => !!a),
    usedUltimate: false,
    usedAbility: false,
    stunGuard: 0,
    defending: false,
    glitch: care.glitch,
    critBonus: care.moraleCrit,
    firstTurnActions: care.firstTurnActions,
    strategy: input.strategy ?? "balanced",
  };
}

export function createBattle(a: FighterInput, b: FighterInput, seed: number, content: ContentBundle): BattleState {
  return { seed, rng: seed >>> 0, round: 0, fighters: [makeFighter(a, content), makeFighter(b, content)], log: [], history: [], winner: null, done: false };
}

const hackById = (content: ContentBundle, id: string) => content.hacks.find((h) => h.id === id);

/** IA determinista: elige las acciones de un luchador para esta ronda. */
export function chooseActions(battle: BattleState, side: 0 | 1, content: ContentBundle, count?: number): Action[] {
  const me = battle.fighters[side];
  const foe = battle.fighters[side === 0 ? 1 : 0];
  const rng = createRng((battle.rng ^ (side + 1) * 0x9e3779b9 ^ battle.round) >>> 0);
  const n = count ?? actionsThisRound(me, battle.round);
  const actions: Action[] = [];
  let ram = me.ram;
  const planned = new Set<string>();
  let abilityPlanned = me.usedAbility || activeOf(me).length === 0;
  for (let i = 0; i < n; i++) {
    const affordable = me.statuses.locked ? [] : me.deck.map((id) => hackById(content, id)).filter((h): h is Hack => !!h && h.ram <= ram && !(h.effect.status && planned.has(h.effect.status)) && (h.kind !== "ultimate" || !me.usedUltimate));
    if (!abilityPlanned && foe.hp < foe.stats.hp * 0.7 && rng.chance(0.5)) {
      abilityPlanned = true;
      actions.push({ type: "ability" });
      continue;
    }
    const hackBias = me.strategy === "hacker" ? 0.85 : me.strategy === "aggressive" ? 0.25 : me.strategy === "defensive" ? 0.4 : 0.55;
    if (me.strategy === "defensive" && me.hp < me.stats.hp * 0.35 && rng.chance(0.5)) {
      actions.push({ type: "defend" });
      continue;
    }
    if (affordable.length > 0 && rng.chance(hackBias)) {
      const pick = pickHack(affordable, me, foe, rng);
      ram -= pick.ram;
      if (pick.effect.status) planned.add(pick.effect.status);
      actions.push({ type: "hack", hackId: pick.id });
      continue;
    }
    actions.push({ type: "attack" });
  }
  return actions;
}

/** Puntúa cada hack según la situación y elige el mejor (con algo de azar). */
function pickHack(list: Hack[], me: Fighter, foe: Fighter, rng: ReturnType<typeof createRng>): Hack {
  const score = (h: Hack) => {
    const e = h.effect;
    let v = (e.damage ?? 0) * (foe.statuses.marked ? 1.3 : 1);
    if (e.status) {
      const has = (e.self ? me : foe).statuses[e.status];
      if (has) return -1;
      if (e.status === "stun") v += foe.stunGuard > 0 ? -50 : 30;
      if (e.status === "burn") v += 14;
      if (e.status === "slow" || e.status === "locked") v += 12;
      if (e.status === "marked" || e.status === "revealed") v += 8;
      if (e.self) v += me.hp < me.stats.hp * 0.6 ? 14 : 4;
    }
    if (h.kind === "ultimate") v += 20;
    return v / Math.max(1, h.ram * 0.5) + rng.next() * 3;
  };
  let best = list[0]!;
  let bestScore = -Infinity;
  for (const h of list) { const sc = score(h); if (sc > bestScore) { best = h; bestScore = sc; } }
  return best;
}

function actionsThisRound(f: Fighter, round: number): number {
  if (f.statuses.stun) return 0;
  let n = round === 0 ? Math.min(f.firstTurnActions, f.stats.actions) : f.stats.actions;
  if (f.statuses.slow) n -= 1;
  return Math.max(0, n);
}

/**
 * Juega una ronda. Si falta la lista de un lado, decide la IA.
 * Devuelve un estado nuevo (no muta el anterior).
 */
export function playRound(prev: BattleState, content: ContentBundle, input: { a?: Action[]; b?: Action[] } = {}): BattleState {
  if (prev.done) return prev;
  const battle: BattleState = structuredClone(prev);
  const rng = createRng(battle.rng);
  const log = (actor: 0 | 1, text: string, kind: LogEntry["kind"]) => battle.log.push({ round: battle.round, actor, text, kind });
  const chosen: [Action[], Action[]] = [
    (input.a ?? chooseActions(battle, 0, content)).slice(0, actionsThisRound(battle.fighters[0], battle.round)),
    (input.b ?? chooseActions(battle, 1, content)).slice(0, actionsThisRound(battle.fighters[1], battle.round)),
  ];
  battle.history.push({ round: battle.round, a: chosen[0], b: chosen[1] });

  // Inicio de ronda: estados.
  for (const side of [0, 1] as const) {
    const f = battle.fighters[side];
    f.defending = false;
    if (f.statuses.burn) {
      const dmg = Math.max(1, Math.round(f.stats.hp * 0.05));
      f.hp -= dmg;
      log(side, `${f.name} se quema: −${dmg}`, "status");
    }
    if (f.statuses.stun) log(side, `${f.name} está en pantalla azul y pierde el turno`, "status");
  }

  // Orden por velocidad (empate: azar).
  const [f0, f1] = battle.fighters;
  const s0 = f0.stats.speed * (f0.statuses.slow ? 0.7 : 1);
  const s1 = f1.stats.speed * (f1.statuses.slow ? 0.7 : 1);
  const order: (0 | 1)[] = s0 === s1 ? (rng.chance(0.5) ? [0, 1] : [1, 0]) : s0 > s1 ? [0, 1] : [1, 0];

  for (const side of order) {
    const me = battle.fighters[side];
    const foeSide = side === 0 ? 1 : 0;
    const foe = battle.fighters[foeSide];
    me.ram = Math.min(me.stats.ram, me.ram + me.stats.ramRegen);
    let queueDiscount = 0;
    for (const action of chosen[side]) {
      if (me.hp <= 0 || foe.hp <= 0) break;
      if (rng.chance(me.glitch)) {
        log(side, `${me.name} sufre un glitch y falla la acción`, "glitch");
        continue;
      }
      if (action.type === "defend") {
        me.defending = true;
        log(side, `${me.name} se protege`, "defend");
      } else if (action.type === "attack") {
        doAttack(battle, side, rng, log, battle.round === 0 && me.abilities.includes("first-strike"));
      } else if (action.type === "ability") {
        doAbility(battle, side, rng, log);
      } else {
        const hack = hackById(content, action.hackId);
        if (!hack || !me.deck.includes(hack.id) || me.statuses.locked) {
          log(side, `${me.name} no puede ejecutar ese hack`, "info");
          continue;
        }
        const cost = Math.max(1, hack.ram - queueDiscount);
        if (cost > me.ram || (hack.kind === "ultimate" && me.usedUltimate)) {
          log(side, `${me.name} no tiene RAM para ${hack.name}`, "info");
          continue;
        }
        me.ram -= cost;
        queueDiscount = me.abilities.includes("queue") ? 2 : 1;
        if (hack.kind === "ultimate") me.usedUltimate = true;
        doHack(battle, side, hack, rng, log);
      }
    }
  }

  // Fin de ronda: bajan los contadores de estados.
  for (const f of battle.fighters) {
    if (f.stunGuard > 0) f.stunGuard -= 1;
    for (const k of Object.keys(f.statuses) as StatusId[]) {
      const left = (f.statuses[k] ?? 0) - 1;
      if (left <= 0) delete f.statuses[k];
      else f.statuses[k] = left;
    }
  }

  battle.round += 1;
  battle.rng = rng.state();
  const [a, b] = battle.fighters;
  if (a.hp <= 0 || b.hp <= 0 || battle.round >= MAX_ROUNDS) {
    battle.done = true;
    if (a.hp <= 0 && b.hp <= 0) battle.winner = rng.chance(0.5) ? 0 : 1;
    else if (a.hp <= 0) battle.winner = 1;
    else if (b.hp <= 0) battle.winner = 0;
    else battle.winner = a.hp / a.stats.hp >= b.hp / b.stats.hp ? 0 : 1;
    const w = battle.fighters[battle.winner];
    log(battle.winner, `¡${w.name} gana!`, "end");
  }
  return battle;
}

function damageTo(target: Fighter, raw: number, ignoreArmor = false): number {
  let dmg = raw;
  if (!ignoreArmor) dmg *= 100 / (100 + target.stats.armor * 3);
  if (target.statuses.marked) dmg *= 1.25;
  if (target.defending) dmg *= 0.5;
  return Math.max(1, Math.round(dmg));
}

type Log = (actor: 0 | 1, text: string, kind: LogEntry["kind"]) => void;

function doAttack(battle: BattleState, side: 0 | 1, rng: ReturnType<typeof createRng>, log: Log, forceCrit = false) {
  const me = battle.fighters[side];
  const foe = battle.fighters[side === 0 ? 1 : 0];
  const dodge = foe.statuses.revealed ? 0 : foe.stats.dodge;
  if (!forceCrit && rng.chance(dodge)) {
    log(side, `${foe.name} esquiva el ataque de ${me.name}`, "attack");
    if (foe.abilities.includes("perfect-dodge")) {
      const counter = damageTo(me, foe.stats.attack * 0.6);
      me.hp -= counter;
      log(side === 0 ? 1 : 0, `${foe.name} contraataca: −${counter}`, "attack");
    }
    return;
  }
  const crit = forceCrit || rng.chance(me.stats.crit + me.critBonus);
  const raw = me.stats.attack * (0.85 + rng.next() * 0.3) * (crit ? 2 : 1);
  const dmg = damageTo(foe, raw);
  foe.hp -= dmg;
  log(side, `${me.name} ataca${crit ? " (¡crítico!)" : ""}: −${dmg}`, "attack");
  if (foe.abilities.includes("counter") && foe.hp > 0 && rng.chance(0.15)) {
    const counter = damageTo(me, foe.stats.attack * 0.5);
    me.hp -= counter;
    log(side === 0 ? 1 : 0, `${foe.name} devuelve el golpe: −${counter}`, "attack");
  }
}

function doHack(battle: BattleState, side: 0 | 1, hack: Hack, rng: ReturnType<typeof createRng>, log: Log) {
  const me = battle.fighters[side];
  const foeSide = side === 0 ? 1 : 0;
  const foe = battle.fighters[foeSide];
  const e = hack.effect;
  const target = e.self ? me : foe;
  if (!e.self) {
    if (foe.statuses.shield && !e.ignoreDefense) {
      delete foe.statuses.shield;
      log(side, `${hack.name} rebota en el firewall de ${foe.name}`, "hack");
      return;
    }
    if (foe.statuses.ice && !e.ignoreDefense) {
      const ice = Math.max(1, Math.round(me.stats.hp * 0.06));
      me.hp -= ice;
      log(foeSide, `El ICE de ${foe.name} quema a ${me.name}: −${ice}`, "hack");
    }
  }
  let text = `${me.name} ejecuta ${hack.name}`;
  if (e.damage) {
    // Los hacks también pueden ser críticos (mitad de probabilidad, ×1.5): la sangre fría del ghost sirve en la red.
    const hcrit = rng.chance((me.stats.crit + me.critBonus) / 2);
    const raw = (e.damage + me.stats.hackPower * 1.0) * (hcrit ? 1.5 : 1) * (e.ignoreDefense ? 1 : 100 / (100 + target.stats.hackResist * 5));
    const dmg = damageTo(target, raw, true);
    target.hp -= dmg;
    text += `${hcrit ? " (¡crítico!)" : ""}: −${dmg}`;
  }
  if (e.status) {
    const resisted = !e.self && !e.ignoreDefense && e.status === "stun" && foe.abilities.includes("unstoppable") && foe.hp < foe.stats.hp / 2;
    if (resisted) text += ` (${foe.name} es imparable)`;
    else {
      if (e.status === "stun" && !e.self && target.stunGuard > 0) { text += ` (${target.name} tiene el sistema reforzado)`; log(side, text, "hack"); return; }
      target.statuses[e.status] = Math.max(target.statuses[e.status] ?? 0, (e.turns ?? 1) + (e.self ? 0 : 1));
      if (e.status === "stun" && !e.self) target.stunGuard = (e.turns ?? 1) + 3;
      text += ` → ${STATUS_LABEL[e.status]}`;
    }
  }
  log(side, text, "hack");
}

function doAbility(battle: BattleState, side: 0 | 1, rng: ReturnType<typeof createRng>, log: Log) {
  const me = battle.fighters[side];
  const foe = battle.fighters[side === 0 ? 1 : 0];
  const active = activeOf(me);
  if (me.usedAbility || active.length === 0) {
    log(side, `${me.name} no tiene habilidad disponible`, "info");
    return;
  }
  me.usedAbility = true;
  const ability = active[active.length - 1];
  switch (ability) {
    case "kernel-panic":
      foe.statuses.stun = 2;
      foe.stunGuard = 4;
      log(side, `${me.name} provoca un KERNEL PANIC: ${foe.name} pierde su turno`, "ability");
      break;
    case "overdrive":
      log(side, `${me.name} entra en OVERDRIVE`, "ability");
      doAttack(battle, side, rng, log);
      doAttack(battle, side, rng, log);
      me.statuses.burn = 2;
      break;
    case "camo":
      me.statuses.shield = 2;
      me.statuses.revealed = 0;
      log(side, `${me.name} activa el camuflaje óptico`, "ability");
      break;
    case "drone": {
      const dmg = damageTo(foe, me.stats.attack * 1.6 + me.stats.hackPower);
      foe.statuses.marked = 2;
      foe.hp -= dmg;
      log(side, `El dron de ${me.name} dispara: −${dmg}`, "ability");
      break;
    }
    default: {
      const heal = Math.round(me.stats.hp * 0.2);
      me.hp = Math.min(me.stats.hp, me.hp + heal);
      log(side, `${me.name} se repara: +${heal}`, "ability");
    }
  }
}

export const STATUS_LABEL: Record<StatusId, string> = {
  burn: "sobrecalentado", stun: "pantalla azul", slow: "lag", marked: "marcado",
  shield: "firewall", revealed: "escaneado", ice: "ICE activo", locked: "bloqueado",
};

/** Simula una batalla entera con IA en los dos lados. */
export function simulateBattle(a: FighterInput, b: FighterInput, seed: number, content: ContentBundle): BattleState {
  let battle = createBattle(a, b, seed, content);
  while (!battle.done) battle = playRound(battle, content);
  return battle;
}

/** Re-simula con las acciones registradas y comprueba el ganador (anti-trampas). */
export function verifyBattle(a: FighterInput, b: FighterInput, seed: number, history: BattleState["history"], claimedWinner: 0 | 1, content: ContentBundle): boolean {
  let battle = createBattle(a, b, seed, content);
  for (const h of history) {
    if (battle.done) return false;
    battle = playRound(battle, content, { a: h.a, b: h.b });
  }
  return battle.done && battle.winner === claimedWinner;
}
