import { advanceCare, applyCare, newCare, type CareAction, type CareState } from "./care";
import { allocAttribute, equipImplant, isBuildError, loadHack, newBuild, unequipImplant, unlockPerk, xpForLevel, type BuildState } from "./build";
import { addBond, giftOf, tasteOf, type BondWay } from "./bond";
import { dayKey } from "./focus";
import type { AttributeId, ContentBundle, SpeciesId } from "./schemas";

/** Estado completo de una mascota y reducer de eventos (local-first, sincronizable). */

export interface Wallet { credits: number; scrap: number; blueprints: number }

export interface PetState {
  id: string;
  name: string;
  species: SpeciesId;
  coat: string;
  bornAt: number;
  care: CareState;
  level: number;
  xp: number;
  wallet: Wallet;
  /** id de ítem/implante/hack → cantidad. */
  inventory: Record<string, number>;
  build: BuildState;
  story: { chapter: string; node: string; flags: string[]; completed: string[] };
  location: "desktop" | "mobile" | "visiting" | "battle";
  /** Último día (YYYY-MM-DD) en que cobró la paga diaria. */
  lastDaily: string | null;
  stats: { battlesWon: number; battlesLost: number };
  /** Vínculo (bond.ts): puntos, lo ganado hoy y último regalo. Opcionales: las partidas antiguas no los tienen. */
  bond?: number;
  bondDay?: { day: string; n: number };
  lastGift?: string;
}

export type PetEvent =
  | { type: "care"; action: CareAction }
  | { type: "buy"; itemId: string }
  | { type: "use"; itemId: string }
  | { type: "buyImplant"; implantId: string }
  | { type: "buyHack"; hackId: string }
  | { type: "equip"; implantId: string }
  | { type: "unequip"; implantId: string }
  | { type: "loadHack"; hackId: string }
  | { type: "unloadHack"; hackId: string }
  | { type: "alloc"; attr: AttributeId }
  | { type: "perk"; perkId: string }
  | { type: "reward"; credits?: number; scrap?: number; blueprints?: number; xp?: number; implant?: string }
  | { type: "battleResult"; won: boolean }
  | { type: "storyGo"; chapter: string; node: string; flag?: string; complete?: string }
  | { type: "bond"; way: BondWay }
  | { type: "gift"; day: string }
  | { type: "daily"; day: string }
  | { type: "move"; location: PetState["location"] }
  | { type: "rename"; name: string }
  | { type: "recolor"; coat: string };

export interface EventEnvelope { id: string; petId: string; deviceId: string; ts: number; event: PetEvent }

export function newPet(opts: { id: string; name: string; species: SpeciesId; coat: string; now: number }): PetState {
  return {
    id: opts.id, name: opts.name, species: opts.species, coat: opts.coat, bornAt: opts.now,
    care: newCare(opts.now), level: 1, xp: 0,
    wallet: { credits: 150, scrap: 5, blueprints: 0 },
    inventory: { "croqueta-neon": 3 },
    build: newBuild(),
    story: { chapter: "cap1", node: "start", flags: [], completed: [] },
    location: "desktop", lastDaily: null,
    stats: { battlesWon: 0, battlesLost: 0 },
  };
}

export function advancePet(pet: PetState, now: number): PetState {
  return { ...pet, care: advanceCare(pet.care, now) };
}

export type ApplyResult = { pet: PetState; ok: true } | { pet: PetState; ok: false; reason: string };

const ok = (pet: PetState): ApplyResult => ({ pet, ok: true });
const fail = (pet: PetState, reason: string): ApplyResult => ({ pet, ok: false, reason });

function addXp(pet: PetState, xp: number): PetState {
  let { level, xp: cur } = pet;
  let build = pet.build;
  cur += xp;
  while (cur >= xpForLevel(level)) {
    cur -= xpForLevel(level);
    level += 1;
    build = { ...build, attributePoints: build.attributePoints + 1, perkPoints: build.perkPoints + 1 };
  }
  return { ...pet, level, xp: cur, build };
}

/** Aplica un evento en el instante `ts`. Puro. Si no es válido, devuelve el estado sin cambios y el motivo. */
export function applyEvent(pet0: PetState, env: { ts: number; event: PetEvent }, content: ContentBundle): ApplyResult {
  const pet = advancePet(pet0, env.ts);
  const e = env.event;
  switch (e.type) {
    case "care":
      return ok({ ...pet, care: applyCare(pet.care, e.action) });
    case "buy": {
      const item = content.shop.find((i) => i.id === e.itemId);
      if (!item) return fail(pet, "unknown-item");
      if (pet.wallet.credits < item.price) return fail(pet, "no-credits");
      return ok({ ...pet, wallet: { ...pet.wallet, credits: pet.wallet.credits - item.price }, inventory: { ...pet.inventory, [item.id]: (pet.inventory[item.id] ?? 0) + 1 } });
    }
    case "use": {
      const item = content.shop.find((i) => i.id === e.itemId);
      if (!item) return fail(pet, "unknown-item");
      if ((pet.inventory[item.id] ?? 0) <= 0) return fail(pet, "not-owned");
      if (pet.care.away) return fail(pet, "away");
      const s = { ...pet.care.stats };
      for (const k of ["hunger", "energy", "mood", "hygiene"] as const) if (item.effect[k]) s[k] = Math.max(0, Math.min(100, s[k] + (item.effect[k] ?? 0)));
      const inventory = { ...pet.inventory, [item.id]: (pet.inventory[item.id] ?? 0) - 1 };
      if (inventory[item.id] === 0) delete inventory[item.id];
      const next: PetState = { ...pet, care: { ...pet.care, stats: s }, inventory };
      if (item.kind !== "food" && item.kind !== "treat") return ok(next);
      // Lo que le encanta la anima de verdad; lo que no, lo come igual, pero pone cara.
      const t = tasteOf(pet.id, item, content); s.mood = Math.max(0, Math.min(100, s.mood + (t === "love" ? 12 : t === "meh" ? -4 : 2)));
      return ok(addBond(next, t === "love" ? "love" : "feed", dayKey(new Date(env.ts))));
    }
    case "buyImplant": {
      const imp = content.implants.find((i) => i.id === e.implantId);
      if (!imp) return fail(pet, "unknown-implant");
      if (imp.rarity === "prototype") return fail(pet, "not-for-sale");
      const bp = imp.rarity === "epic" ? 1 : imp.rarity === "legendary" ? 3 : 0;
      if (pet.wallet.credits < imp.price || pet.wallet.blueprints < bp) return fail(pet, "no-credits");
      if ((pet.inventory[imp.id] ?? 0) > 0) return fail(pet, "owned");
      return ok({ ...pet, wallet: { ...pet.wallet, credits: pet.wallet.credits - imp.price, blueprints: pet.wallet.blueprints - bp }, inventory: { ...pet.inventory, [imp.id]: 1 } });
    }
    case "buyHack": {
      const hack = content.hacks.find((h) => h.id === e.hackId);
      if (!hack) return fail(pet, "unknown-hack");
      if (pet.wallet.credits < hack.price) return fail(pet, "no-credits");
      if ((pet.inventory[hack.id] ?? 0) > 0) return fail(pet, "owned");
      return ok({ ...pet, wallet: { ...pet.wallet, credits: pet.wallet.credits - hack.price }, inventory: { ...pet.inventory, [hack.id]: 1 } });
    }
    case "equip": {
      if ((pet.inventory[e.implantId] ?? 0) <= 0) return fail(pet, "not-owned");
      const r = equipImplant(pet.build, e.implantId, content);
      return isBuildError(r) ? fail(pet, r) : ok({ ...pet, build: r });
    }
    case "unequip":
      return ok({ ...pet, build: unequipImplant(pet.build, e.implantId) });
    case "loadHack": {
      if ((pet.inventory[e.hackId] ?? 0) <= 0) return fail(pet, "not-owned");
      const r = loadHack(pet.build, e.hackId, content);
      return isBuildError(r) ? fail(pet, r) : ok({ ...pet, build: r });
    }
    case "unloadHack":
      return ok({ ...pet, build: { ...pet.build, deck: pet.build.deck.filter((h) => h !== e.hackId) } });
    case "alloc": {
      const r = allocAttribute(pet.build, e.attr);
      return isBuildError(r) ? fail(pet, r) : ok({ ...pet, build: r });
    }
    case "perk": {
      const r = unlockPerk(pet.build, e.perkId, content);
      return isBuildError(r) ? fail(pet, r) : ok({ ...pet, build: r });
    }
    case "reward": {
      let next: PetState = { ...pet, wallet: { credits: pet.wallet.credits + (e.credits ?? 0), scrap: pet.wallet.scrap + (e.scrap ?? 0), blueprints: pet.wallet.blueprints + (e.blueprints ?? 0) } };
      if (e.implant) next = { ...next, inventory: { ...next.inventory, [e.implant]: 1 } };
      if (e.xp) next = addXp(next, e.xp);
      return ok(next);
    }
    case "battleResult": {
      const next = addXp(pet, e.won ? 60 : 20);
      const care = { ...next.care, stats: { ...next.care.stats, energy: Math.max(0, next.care.stats.energy - 15), hunger: Math.max(0, next.care.stats.hunger - 10), mood: Math.max(0, Math.min(100, next.care.stats.mood + (e.won ? 10 : -5))) } };
      return ok({ ...next, care, wallet: { ...next.wallet, credits: next.wallet.credits + (e.won ? 40 : 10), scrap: next.wallet.scrap + (e.won ? 2 : 0) }, stats: { battlesWon: pet.stats.battlesWon + (e.won ? 1 : 0), battlesLost: pet.stats.battlesLost + (e.won ? 0 : 1) } });
    }
    case "storyGo": {
      const flags = e.flag && !pet.story.flags.includes(e.flag) ? [...pet.story.flags, e.flag] : pet.story.flags;
      const completed = e.complete && !pet.story.completed.includes(e.complete) ? [...pet.story.completed, e.complete] : pet.story.completed;
      return ok({ ...pet, story: { chapter: e.chapter, node: e.node, flags, completed } });
    }
    case "bond":
      return pet.care.away ? fail(pet, "away") : ok(addBond(pet, e.way, dayKey(new Date(env.ts))));
    case "gift": {
      const g = giftOf(pet, e.day); if (!g) return fail(pet, "no-gift");
      const next = addBond({ ...pet, lastGift: e.day, wallet: { credits: pet.wallet.credits + (g.credits ?? 0), scrap: pet.wallet.scrap + (g.scrap ?? 0), blueprints: pet.wallet.blueprints + (g.blueprints ?? 0) } }, "gift", e.day);
      return ok(g.item ? { ...next, inventory: { ...next.inventory, [g.item]: (next.inventory[g.item] ?? 0) + 1 } } : next);
    }
    case "daily": {
      if (pet.lastDaily === e.day) return fail(pet, "already-claimed");
      const bonus = Math.round(20 + (pet.care.stats.mood + pet.care.stats.hunger) / 10);
      return ok({ ...pet, lastDaily: e.day, wallet: { ...pet.wallet, credits: pet.wallet.credits + bonus } });
    }
    case "move":
      return ok({ ...pet, location: e.location });
    case "rename":
      return e.name.trim().length === 0 || e.name.length > 20 ? fail(pet, "bad-name") : ok({ ...pet, name: e.name.trim() });
    case "recolor": {
      const sp = content.species.find((s) => s.id === pet.species);
      return sp?.coats.some((c) => c.id === e.coat) ? ok({ ...pet, coat: e.coat }) : fail(pet, "bad-coat");
    }
  }
}

/** Reconstruye el estado aplicando eventos ordenados por (ts, id). Mismo historial ⇒ mismo estado. */
export function replay(base: PetState, events: EventEnvelope[], content: ContentBundle): { pet: PetState; rejected: string[] } {
  const sorted = [...events].sort((a, b) => a.ts - b.ts || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  let pet = base;
  const rejected: string[] = [];
  for (const env of sorted) {
    const r = applyEvent(pet, env, content);
    pet = r.pet;
    if (!r.ok) rejected.push(env.id);
  }
  return { pet, rejected };
}
