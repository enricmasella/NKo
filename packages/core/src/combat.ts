import { careCombatMods, type CareStats } from "./care";
import { combatStats, perksOf, type BuildState, type CombatStats } from "./build";
import { createRng } from "./rng";
import type { ContentBundle, Hack, SpeciesId, StatusId } from "./schemas";

/**
 * Motor de combate por turnos, determinista (GAME_DESIGN §6). Igual en cliente y servidor.
 * Cada ronda son varios cruces: la acción 1 de uno contra la 1 del otro, la 2 contra la 2…
 *   golpe rápido  corta el golpe cargado   ·  golpe cargado rompe la guardia  ·  guardia para y devuelve el golpe rápido
 * Ganar un cruce da impulso; con 3, se puede hacer el remate de la especie.
 */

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
  /** 0-3. Se gana en los cruces; el remate lo gasta. */
  momentum: number;
  firstTurnActions: number;
  strategy: Strategy;
}

export type Action = { type: "attack" } | { type: "heavy" } | { type: "finisher" } | { type: "hack"; hackId: string } | { type: "defend" } | { type: "ability" };

export interface LogEntry { round: number; actor: 0 | 1; text: string; kind: "attack" | "hack" | "defend" | "status" | "info" | "glitch" | "ability" | "end"; fx?: HitFx }
/** Qué pasó exactamente, para poder dibujarlo sin leer el texto. */
export type HitTag = "heavy" | "finisher" | "parry" | "break" | "interrupt" | "dodge" | "counter" | "blocked" | "ice" | "burn" | "resist";
export interface HitFx { target?: 0 | 1; dmg?: number; heal?: number; crit?: boolean; tags?: HitTag[]; hack?: string; ability?: string; status?: StatusId; /** cruce dentro de la ronda */ slot?: number; /** vida e impulso de los dos después de esto */ hp: [number, number]; momentum: [number, number] }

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
export const MAX_MOMENTUM = 3;
/** El remate de cada especie. */
export const FINISHER: Record<SpeciesId, string> = { bear: "Abrazo de prensa", hamster: "Rueda a fondo", otter: "Pedrada de río", monkey: "Latigazo de cola", axolotl: "Marea fría" };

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
    momentum: 0,
    firstTurnActions: care.firstTurnActions,
    strategy: input.strategy ?? "balanced",
  };
}

export function createBattle(a: FighterInput, b: FighterInput, seed: number, content: ContentBundle): BattleState {
  return { seed, rng: seed >>> 0, round: 0, fighters: [makeFighter(a, content), makeFighter(b, content)], log: [], history: [], winner: null, done: false };
}

/** Ventajas con las que se empieza por decisiones de la historia. Solo peleas contra la máquina: no pasa por verifyBattle. */
export function applyBoons(b: BattleState, boons: readonly { give: "momentum" | "revealed" | "shield"; n?: number }[]): BattleState {
  const s = structuredClone(b), [me, foe] = s.fighters;
  for (const x of boons) { if (x.give === "momentum") me.momentum = Math.min(MAX_MOMENTUM, me.momentum + (x.n ?? 1)); else if (x.give === "revealed") foe.statuses.revealed = 9; else me.statuses.shield = 5; }
  return s;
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
  let finisherPlanned = false;
  const heavyBias = { aggressive: 0.42, balanced: 0.28, defensive: 0.18, hacker: 0.2 }[me.strategy], guardBias = { aggressive: 0.06, balanced: 0.14, defensive: 0.32, hacker: 0.14 }[me.strategy];
  for (let i = 0; i < n; i++) {
    const affordable = me.statuses.locked ? [] : me.deck.map((id) => hackById(content, id)).filter((h): h is Hack => !!h && h.ram <= ram && !(h.effect.status && planned.has(h.effect.status)) && (h.kind !== "ultimate" || !me.usedUltimate));
    if (!abilityPlanned && foe.hp < foe.stats.hp * 0.7 && rng.chance(0.5)) {
      abilityPlanned = true;
      actions.push({ type: "ability" });
      continue;
    }
    if (me.momentum >= MAX_MOMENTUM && !finisherPlanned && rng.chance(0.85)) { finisherPlanned = true; actions.push({ type: "finisher" }); continue; }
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
    const roll = rng.next(), guard = guardBias * (me.hp < me.stats.hp * 0.4 ? 1.5 : 1);
    actions.push({ type: roll < guard ? "defend" : roll < guard + heavyBias ? "heavy" : "attack" });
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

export function actionsThisRound(f: Fighter, round: number): number {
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
  let slot: number | undefined;
  const log: Log = (actor, text, kind, fx = {}) => battle.log.push({ round: battle.round, actor, text, kind, fx: { ...fx, ...(slot === undefined ? {} : { slot }), hp: [Math.max(0, battle.fighters[0].hp), Math.max(0, battle.fighters[1].hp)], momentum: [battle.fighters[0].momentum, battle.fighters[1].momentum] } });
  const chosen: [Action[], Action[]] = [
    (input.a ?? chooseActions(battle, 0, content)).slice(0, actionsThisRound(battle.fighters[0], battle.round)),
    (input.b ?? chooseActions(battle, 1, content)).slice(0, actionsThisRound(battle.fighters[1], battle.round)),
  ];
  battle.history.push({ round: battle.round, a: chosen[0], b: chosen[1] });

  // Inicio de ronda: estados y RAM.
  for (const side of [0, 1] as const) {
    const f = battle.fighters[side];
    f.defending = false;
    if (f.statuses.burn) {
      const dmg = Math.max(1, Math.round(f.stats.hp * 0.05));
      f.hp -= dmg;
      log(side, `${f.name} se quema: −${dmg}`, "status", { target: side, dmg, tags: ["burn"], status: "burn" });
    }
    if (f.statuses.stun) log(side, `${f.name} está en pantalla azul y pierde el turno`, "status", { target: side, status: "stun" });
    f.ram = Math.min(f.stats.ram, f.ram + f.stats.ramRegen);
  }

  // Orden dentro de cada cruce, por velocidad (empate: azar).
  const [f0, f1] = battle.fighters;
  const s0 = f0.stats.speed * (f0.statuses.slow ? 0.7 : 1);
  const s1 = f1.stats.speed * (f1.statuses.slow ? 0.7 : 1);
  const order: (0 | 1)[] = s0 === s1 ? (rng.chance(0.5) ? [0, 1] : [1, 0]) : s0 > s1 ? [0, 1] : [1, 0];
  const discount: [number, number] = [0, 0];

  for (slot = 0; slot < Math.max(chosen[0].length, chosen[1].length); slot++) {
    if (f0.hp <= 0 || f1.hp <= 0) break;
    const acts: [Action | undefined, Action | undefined] = [chosen[0][slot], chosen[1][slot]];
    // Primero, quién falla por un glitch y quién se cubre: la guardia vale para todo el cruce, sea quien sea el más rápido.
    for (const side of order) {
      const me = battle.fighters[side];
      me.defending = false;
      if (acts[side] && rng.chance(me.glitch)) { acts[side] = undefined; log(side, `${me.name} sufre un glitch y falla la acción`, "glitch", { target: side }); }
      if (acts[side]?.type === "defend") { me.defending = true; me.ram = Math.min(me.stats.ram, me.ram + 1); log(side, `${me.name} se protege`, "defend"); }
    }
    for (const side of order) {
      const me = battle.fighters[side], foe = battle.fighters[side === 0 ? 1 : 0], action = acts[side], against = acts[side === 0 ? 1 : 0];
      if (!action || action.type === "defend" || me.hp <= 0 || foe.hp <= 0) continue;
      if (action.type === "attack" || action.type === "heavy") doAttack(battle, side, rng, log, { against, heavy: action.type === "heavy", forceCrit: battle.round === 0 && me.abilities.includes("first-strike") });
      else if (action.type === "finisher") doFinisher(battle, side, rng, log);
      else if (action.type === "ability") doAbility(battle, side, rng, log);
      else {
        const hack = hackById(content, action.hackId);
        if (!hack || !me.deck.includes(hack.id) || me.statuses.locked) { log(side, `${me.name} no puede ejecutar ese hack`, "info"); continue; }
        const cost = Math.max(1, hack.ram - discount[side]);
        if (cost > me.ram || (hack.kind === "ultimate" && me.usedUltimate)) { log(side, `${me.name} no tiene RAM para ${hack.name}`, "info"); continue; }
        me.ram -= cost;
        discount[side] = me.abilities.includes("queue") ? 2 : 1;
        if (hack.kind === "ultimate") me.usedUltimate = true;
        doHack(battle, side, hack, rng, log, against);
      }
    }
  }
  slot = undefined;
  for (const f of battle.fighters) f.defending = false;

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

type Log = (actor: 0 | 1, text: string, kind: LogEntry["kind"], fx?: Partial<HitFx>) => void;
const gain = (f: Fighter) => { f.momentum = Math.min(MAX_MOMENTUM, f.momentum + 1); };

function doAttack(battle: BattleState, side: 0 | 1, rng: ReturnType<typeof createRng>, log: Log, o: { against?: Action; heavy?: boolean; forceCrit?: boolean } = {}) {
  const foeSide = side === 0 ? 1 : 0, me = battle.fighters[side], foe = battle.fighters[foeSide];
  const dodge = foe.statuses.revealed ? 0 : foe.stats.dodge;
  if (!o.forceCrit && rng.chance(dodge)) {
    gain(foe);
    log(side, `${foe.name} esquiva el ${o.heavy ? "golpe cargado" : "ataque"} de ${me.name}`, "attack", { target: foeSide, tags: o.heavy ? ["dodge", "heavy"] : ["dodge"] });
    if (foe.abilities.includes("perfect-dodge")) {
      const counter = damageTo(me, foe.stats.attack * 0.6);
      me.hp -= counter;
      log(foeSide, `${foe.name} contraataca: −${counter}`, "attack", { target: side, dmg: counter, tags: ["counter"] });
    }
    return;
  }
  const crit = !!o.forceCrit || rng.chance(me.stats.crit + me.critBonus), tags: HitTag[] = o.heavy ? ["heavy"] : [];
  const cut = !!o.heavy && o.against?.type === "attack", broke = !!o.heavy && foe.defending, parry = !o.heavy && foe.defending;
  if (cut) tags.push("interrupt");
  if (broke) { tags.push("break"); foe.defending = false; }
  if (parry) tags.push("parry");
  const mult = !o.heavy ? 1 : cut ? 0.7 : broke ? 1.9 : 1.55;
  const raw = me.stats.attack * (0.85 + rng.next() * 0.3) * (crit ? 1.8 : 1) * mult;
  const dmg = damageTo(foe, raw);
  foe.hp -= dmg;
  if (crit || broke) gain(me);
  // Cortar un golpe cargado da impulso a quien ha pegado rápido.
  if (!o.heavy && o.against?.type === "heavy") gain(me);
  if (parry) gain(foe);
  const verb = o.heavy ? (cut ? "suelta el golpe cargado a medias" : broke ? "rompe la guardia" : "suelta un golpe cargado") : "ataca";
  log(side, `${me.name} ${verb}${crit ? " (¡crítico!)" : ""}: −${dmg}`, "attack", { target: foeSide, dmg, crit, tags });
  if (parry && foe.hp > 0) {
    const back = damageTo(me, foe.stats.attack * 0.45);
    me.hp -= back;
    log(foeSide, `${foe.name} para el golpe y lo devuelve: −${back}`, "attack", { target: side, dmg: back, tags: ["parry", "counter"] });
  } else if (foe.abilities.includes("counter") && foe.hp > 0 && rng.chance(0.15)) {
    const counter = damageTo(me, foe.stats.attack * 0.5);
    me.hp -= counter;
    log(foeSide, `${foe.name} devuelve el golpe: −${counter}`, "attack", { target: side, dmg: counter, tags: ["counter"] });
  }
}

/** Remate de la especie: no se esquiva ni se para. Suma fuerza y potencia de hackeo para que le sirva a cualquier build. */
function doFinisher(battle: BattleState, side: 0 | 1, rng: ReturnType<typeof createRng>, log: Log) {
  const foeSide = side === 0 ? 1 : 0, me = battle.fighters[side], foe = battle.fighters[foeSide];
  if (me.momentum < MAX_MOMENTUM) { log(side, `${me.name} no tiene impulso para rematar`, "info"); return; }
  me.momentum = 0; foe.defending = false;
  const dmg = damageTo(foe, (me.stats.attack * 1.5 + me.stats.hackPower) * (0.95 + rng.next() * 0.1));
  foe.hp -= dmg;
  log(side, `${me.name} remata con ${FINISHER[me.species]}: −${dmg}`, "attack", { target: foeSide, dmg, tags: ["finisher"] });
}

function doHack(battle: BattleState, side: 0 | 1, hack: Hack, rng: ReturnType<typeof createRng>, log: Log, against?: Action) {
  const me = battle.fighters[side];
  const foeSide = side === 0 ? 1 : 0;
  const foe = battle.fighters[foeSide];
  const e = hack.effect;
  const target = e.self ? me : foe;
  if (!e.self) {
    if (foe.statuses.shield && !e.ignoreDefense) {
      delete foe.statuses.shield;
      log(side, `${hack.name} rebota en el firewall de ${foe.name}`, "hack", { target: foeSide, hack: hack.id, tags: ["blocked"] });
      return;
    }
    if (foe.statuses.ice && !e.ignoreDefense) {
      const ice = Math.max(1, Math.round(me.stats.hp * 0.06));
      me.hp -= ice;
      log(foeSide, `El ICE de ${foe.name} quema a ${me.name}: −${ice}`, "hack", { target: side, dmg: ice, tags: ["ice"] });
    }
  }
  // Cubrirse no sirve contra la Red.
  if (!e.self && against?.type === "defend") gain(me);
  let text = `${me.name} ejecuta ${hack.name}`;
  const fx: Partial<HitFx> = { target: e.self ? side : foeSide, hack: hack.id };
  if (e.damage) {
    // Los hacks también pueden ser críticos (mitad de probabilidad, ×1.5): la sangre fría del ghost sirve en la red.
    const hcrit = rng.chance((me.stats.crit + me.critBonus) / 2);
    const raw = (e.damage + me.stats.hackPower * 0.85) * (hcrit ? 1.5 : 1) * (e.ignoreDefense ? 1 : 100 / (100 + target.stats.hackResist * 5));
    const dmg = damageTo(target, raw, true);
    target.hp -= dmg;
    fx.dmg = dmg; fx.crit = hcrit; if (hcrit && !e.self) gain(me);
    text += `${hcrit ? " (¡crítico!)" : ""}: −${dmg}`;
  }
  if (e.status) {
    const resisted = !e.self && !e.ignoreDefense && e.status === "stun" && foe.abilities.includes("unstoppable") && foe.hp < foe.stats.hp / 2;
    if (resisted) { fx.tags = ["resist"]; text += ` (${foe.name} es imparable)`; }
    else {
      if (e.status === "stun" && !e.self && target.stunGuard > 0) { text += ` (${target.name} tiene el sistema reforzado)`; log(side, text, "hack", { ...fx, tags: ["resist"] }); return; }
      fx.status = e.status;
      target.statuses[e.status] = Math.max(target.statuses[e.status] ?? 0, (e.turns ?? 1) + (e.self ? 0 : 1));
      if (e.status === "stun" && !e.self) target.stunGuard = (e.turns ?? 1) + 3;
      text += ` → ${STATUS_LABEL[e.status]}`;
    }
  }
  log(side, text, "hack", fx);
}

function doAbility(battle: BattleState, side: 0 | 1, rng: ReturnType<typeof createRng>, log: Log) {
  const me = battle.fighters[side];
  const foeSide = side === 0 ? 1 : 0, foe = battle.fighters[foeSide];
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
      log(side, `${me.name} provoca un KERNEL PANIC: ${foe.name} pierde su turno`, "ability", { target: foeSide, ability, status: "stun" });
      break;
    case "overdrive":
      log(side, `${me.name} entra en OVERDRIVE`, "ability", { target: side, ability });
      doAttack(battle, side, rng, log);
      doAttack(battle, side, rng, log);
      me.statuses.burn = 2;
      break;
    case "camo":
      me.statuses.shield = 2;
      me.statuses.revealed = 0;
      log(side, `${me.name} activa el camuflaje óptico`, "ability", { target: side, ability, status: "shield" });
      break;
    case "drone": {
      const dmg = damageTo(foe, me.stats.attack * 1.6 + me.stats.hackPower);
      foe.statuses.marked = 2;
      foe.hp -= dmg;
      log(side, `El dron de ${me.name} dispara: −${dmg}`, "ability", { target: foeSide, ability, dmg, status: "marked" });
      break;
    }
    default: {
      const heal = Math.round(me.stats.hp * 0.2);
      me.hp = Math.min(me.stats.hp, me.hp + heal);
      log(side, `${me.name} se repara: +${heal}`, "ability", { target: side, ability: "repair", heal });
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
