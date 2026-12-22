import type { AttributeId, ContentBundle, Implant, Perk, SlotId, StatMods } from "./schemas";

/** Builds: atributos, perks y cyberware (GAME_DESIGN §2-4). */

export type Attributes = Record<AttributeId, number>;

export interface BuildState {
  attributes: Attributes;
  /** Puntos sin gastar. */
  attributePoints: number;
  perkPoints: number;
  perks: string[];
  /** Implantes equipados por ranura (puede haber varios por ranura según SLOT_COUNTS). */
  implants: Partial<Record<SlotId, string[]>>;
  /** Hacks cargados en el cyberdeck. */
  deck: string[];
}

export const ATTR_MIN = 3;
export const ATTR_MAX = 20;
export const PERK_TIERS = [4, 9, 15, 20] as const;

export const SLOT_COUNTS: Record<SlotId, number> = {
  os: 1, cortex: 3, ocular: 1, nervous: 3, circulatory: 3, immune: 2,
  integumentary: 3, skeleton: 2, hands: 2, arms: 1, legs: 1, tail: 1,
};

export function newBuild(): BuildState {
  return {
    attributes: { body: 3, reflexes: 3, tech: 3, int: 3, cool: 3 },
    attributePoints: 7,
    perkPoints: 1,
    perks: [],
    implants: {},
    deck: [],
  };
}

export const xpForLevel = (level: number) => Math.round(100 * Math.pow(level, 1.5));

export function equippedImplants(build: BuildState, content: ContentBundle): Implant[] {
  const ids = Object.values(build.implants).flat().filter(Boolean) as string[];
  return ids.map((id) => content.implants.find((i) => i.id === id)).filter((i): i is Implant => !!i);
}

export function capacity(build: BuildState, level: number, content: ContentBundle): number {
  const extra = sumMods([...equippedImplants(build, content).map((i) => i.mods), ...perksOf(build, content).map((p) => p.mods)]).capacity ?? 0;
  return 8 + build.attributes.tech * 2 + level + extra;
}

export function usedCapacity(build: BuildState, content: ContentBundle): number {
  return equippedImplants(build, content).reduce((a, i) => a + i.cost, 0);
}

/** Ternura 0-100: baja con cada implante y con la sobrecarga. */
export function ternura(build: BuildState, level: number, content: ContentBundle, careBonus = 0): number {
  const implants = equippedImplants(build, content);
  let t = 100 - implants.reduce((a, i) => a + i.ternura, 0) + careBonus;
  const over = usedCapacity(build, content) - capacity(build, level, content);
  if (over > 0) t -= over * 5;
  return Math.max(0, Math.min(100, Math.round(t)));
}

export function perksOf(build: BuildState, content: ContentBundle): Perk[] {
  return build.perks.map((id) => content.perks.find((p) => p.id === id)).filter((p): p is Perk => !!p);
}

/** Multiplica los bonus numéricos salvo capacidad y acciones. */
export function scaleMods(m: StatMods, k: number): StatMods {
  const out: StatMods = {};
  for (const [key, v] of Object.entries(m) as [keyof StatMods, number][]) out[key] = key === "capacity" || key === "actions" ? v : v * k;
  return out;
}

export function sumMods(list: StatMods[]): Required<StatMods> {
  const out: Required<StatMods> = { hp: 0, armor: 0, attack: 0, speed: 0, ram: 0, ramRegen: 0, crit: 0, dodge: 0, hackPower: 0, hackResist: 0, capacity: 0, actions: 0 };
  for (const m of list) for (const k of Object.keys(out) as (keyof StatMods)[]) out[k] += m[k] ?? 0;
  return out;
}

export type BuildError = "no-points" | "max" | "locked" | "owned" | "slot-full" | "unknown" | "wrong-slot" | "deck-full" | "no-deck";

export function allocAttribute(build: BuildState, attr: AttributeId): BuildState | BuildError {
  if (build.attributePoints <= 0) return "no-points";
  if (build.attributes[attr] >= ATTR_MAX) return "max";
  return { ...build, attributePoints: build.attributePoints - 1, attributes: { ...build.attributes, [attr]: build.attributes[attr] + 1 } };
}

export function unlockPerk(build: BuildState, perkId: string, content: ContentBundle): BuildState | BuildError {
  const perk = content.perks.find((p) => p.id === perkId);
  if (!perk) return "unknown";
  if (build.perks.includes(perkId)) return "owned";
  if (build.perkPoints <= 0) return "no-points";
  const role = content.roles.find((r) => r.id === perk.role);
  if (!role || build.attributes[role.attribute] < perk.requires) return "locked";
  return { ...build, perkPoints: build.perkPoints - 1, perks: [...build.perks, perkId] };
}

export function equipImplant(build: BuildState, implantId: string, content: ContentBundle): BuildState | BuildError {
  const imp = content.implants.find((i) => i.id === implantId);
  if (!imp) return "unknown";
  const current = build.implants[imp.slot] ?? [];
  if (current.includes(implantId)) return "owned";
  let next = [...current, implantId];
  if (next.length > SLOT_COUNTS[imp.slot]) {
    if (SLOT_COUNTS[imp.slot] === 1) next = [implantId];
    else return "slot-full";
  }
  const out: BuildState = { ...build, implants: { ...build.implants, [imp.slot]: next } };
  // Cambiar de SO vacía el deck si el nuevo no es cyberdeck.
  if (imp.slot === "os" && imp.os !== "cyberdeck") out.deck = [];
  return out;
}

export function unequipImplant(build: BuildState, implantId: string): BuildState {
  const implants: BuildState["implants"] = {};
  for (const [slot, ids] of Object.entries(build.implants)) implants[slot as SlotId] = (ids ?? []).filter((i) => i !== implantId);
  const hadDeck = (build.implants.os ?? []).includes(implantId);
  return { ...build, implants, deck: hadDeck ? [] : build.deck };
}

export function deckSize(build: BuildState, content: ContentBundle): number {
  const osId = build.implants.os?.[0];
  const os = content.implants.find((i) => i.id === osId);
  return os?.os === "cyberdeck" ? os.deckSize ?? 4 : 0;
}

export function loadHack(build: BuildState, hackId: string, content: ContentBundle): BuildState | BuildError {
  if (!content.hacks.some((h) => h.id === hackId)) return "unknown";
  const size = deckSize(build, content);
  if (size === 0) return "no-deck";
  if (build.deck.includes(hackId)) return "owned";
  if (build.deck.length >= size) return "deck-full";
  return { ...build, deck: [...build.deck, hackId] };
}

export const isBuildError = (v: unknown): v is BuildError => typeof v === "string";

/** Stats de combate derivados de atributos, especie, implantes y perks. */
export interface CombatStats {
  hp: number; armor: number; attack: number; speed: number; ram: number; ramRegen: number;
  crit: number; dodge: number; hackPower: number; hackResist: number; actions: number;
}

export function combatStats(build: BuildState, level: number, content: ContentBundle, speciesBonus: StatMods = {}): CombatStats {
  const a = build.attributes;
  // Tech calibra los implantes: cada punto mejora un 1,5 % sus bonus (no la capacidad ni las acciones).
  const calib = 1 + a.tech * 0.015;
  const tuned = equippedImplants(build, content).map((i) => scaleMods(i.mods, calib));
  const m = sumMods([speciesBonus, ...tuned, ...perksOf(build, content).map((p) => p.mods)]);
  const over = Math.max(0, usedCapacity(build, content) - capacity(build, level, content));
  return {
    // ×1.45: un combate dura 5-7 rondas, lo justo para leer al rival y llegar a un remate.
    hp: Math.round((100 + a.body * 3 + level * 3 + m.hp) * 1.45),
    armor: Math.floor(a.body / 3) + Math.round(m.armor),
    attack: 8 + Math.floor(a.body / 2) + Math.floor(a.reflexes / 2) + Math.floor(a.cool / 2) + Math.floor(a.tech / 3) + Math.round(m.attack) + over,
    speed: 10 + a.reflexes * 2 + Math.round(m.speed),
    ram: (deckSize(build, content) > 0 ? 6 : 0) + a.int + Math.round(m.ram),
    ramRegen: 2 + Math.floor(a.int / 5) + Math.round(m.ramRegen),
    crit: 0.05 + a.cool * 0.021 + m.crit,
    dodge: 0.03 + a.reflexes * 0.006 + m.dodge,
    hackPower: Math.round(a.int * 1.4 + a.cool * 0.8) + Math.round(m.hackPower),
    hackResist: Math.floor(a.cool / 4) + Math.floor(a.body / 6) + Math.round(m.hackResist),
    actions: 2 + m.actions,
  };
}
