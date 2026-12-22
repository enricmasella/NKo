import { z } from "zod";

/** Esquemas del contenido (packages/content). El mismo esquema valida en CI, cliente y servidor. */

export const SpeciesId = z.enum(["bear", "hamster", "otter", "monkey", "axolotl"]);
export type SpeciesId = z.infer<typeof SpeciesId>;

export const AttributeId = z.enum(["body", "reflexes", "tech", "int", "cool"]);
export type AttributeId = z.infer<typeof AttributeId>;

export const RoleId = z.enum(["netrunner", "solo", "samurai", "techie", "ghost"]);
export type RoleId = z.infer<typeof RoleId>;

export const SlotId = z.enum([
  "os", "cortex", "ocular", "nervous", "circulatory", "immune",
  "integumentary", "skeleton", "hands", "arms", "legs", "tail",
]);
export type SlotId = z.infer<typeof SlotId>;

export const Rarity = z.enum(["common", "rare", "epic", "legendary", "prototype"]);
export type Rarity = z.infer<typeof Rarity>;

/** Modificadores de stats de combate. Todos opcionales y aditivos. */
export const StatMods = z.object({
  hp: z.number().optional(),
  armor: z.number().optional(),
  attack: z.number().optional(),
  speed: z.number().optional(),
  ram: z.number().optional(),
  ramRegen: z.number().optional(),
  crit: z.number().optional(),
  dodge: z.number().optional(),
  hackPower: z.number().optional(),
  hackResist: z.number().optional(),
  capacity: z.number().optional(),
  actions: z.number().optional(),
});
export type StatMods = z.infer<typeof StatMods>;

export const Coat = z.object({ id: z.string(), name: z.string(), fur: z.string(), belly: z.string(), accent: z.string() });

export const Species = z.object({
  id: SpeciesId,
  name: z.string(),
  trait: z.string(),
  bonus: StatMods,
  coats: z.array(Coat).length(5),
});
export type Species = z.infer<typeof Species>;

export const OsKind = z.enum(["cyberdeck", "speedware", "overdrive"]);

export const Implant = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  name: z.string(),
  slot: SlotId,
  rarity: Rarity,
  cost: z.number().int().min(1),
  ternura: z.number().int().min(0),
  price: z.number().int().min(0),
  mods: StatMods,
  os: OsKind.optional(),
  deckSize: z.number().int().optional(),
  description: z.string(),
});
export type Implant = z.infer<typeof Implant>;

export const HackKind = z.enum(["recon", "damage", "control", "defense", "ultimate"]);
export const StatusId = z.enum(["burn", "stun", "slow", "marked", "shield", "revealed", "ice", "locked"]);
export type StatusId = z.infer<typeof StatusId>;

export const HackEffect = z.object({
  damage: z.number().optional(),
  status: StatusId.optional(),
  turns: z.number().int().optional(),
  self: z.boolean().optional(),
  ignoreDefense: z.boolean().optional(),
});

export const Hack = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  name: z.string(),
  kind: HackKind,
  ram: z.number().int().min(1),
  price: z.number().int().min(0),
  effect: HackEffect,
  description: z.string(),
});
export type Hack = z.infer<typeof Hack>;

export const Perk = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  name: z.string(),
  role: RoleId,
  requires: z.number().int().min(4).max(20),
  mods: StatMods,
  ability: z.string().optional(),
  description: z.string(),
});
export type Perk = z.infer<typeof Perk>;

export const Role = z.object({ id: RoleId, name: z.string(), attribute: AttributeId, fantasy: z.string() });

export const ShopItem = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  name: z.string(),
  kind: z.enum(["food", "toy", "soap", "cosmetic", "treat"]),
  price: z.number().int().min(0),
  effect: z.object({ hunger: z.number().optional(), energy: z.number().optional(), mood: z.number().optional(), hygiene: z.number().optional(), ternura: z.number().optional() }),
  description: z.string(),
});
export type ShopItem = z.infer<typeof ShopItem>;

export const PhraseContext = z.enum(["greeting", "hungry", "sleepy", "dirty", "happy", "bored", "night", "lowTernura", "away", "battleWin", "battleLose", "idle"]);
export const Phrases = z.record(PhraseContext, z.array(z.string()).min(1));

const ACTS = ["walk", "wave", "cheer", "punch", "kick", "guard", "cast", "talk", "point", "eat", "down"] as const;
const MIENS = ["calm", "joy", "bliss", "soft", "sleep", "sleepy", "sad", "hungry", "yum", "fierce", "stern", "hurt", "shock", "bored", "talk"] as const;
/** Un plano de la historia: quién, qué dice, qué hace y dónde mira la cámara. Se escriben en packages/content/scripts/story.py. */
export const Beat = z.object({
  who: z.string().nullish(), say: z.string().max(220).optional(), act: z.enum(ACTS).optional(), mien: z.enum(MIENS).optional(), cam: z.enum(["wide", "who", "close", "two"]).optional(),
  enter: z.enum(["left", "right", "drop"]).optional(), exit: z.enum(["left", "right"]).optional(), x: z.number().min(-1).max(1).optional(), wait: z.number().max(4000).optional(),
  fx: z.enum(["shake", "glitch", "confetti", "ring", "embers", "dark", "light"]).optional(), voice: z.boolean().optional(), if: z.string().optional(), unless: z.string().optional(),
});
export type Beat = z.infer<typeof Beat>;
/** Ventaja en la pelea según lo que se decidió antes. */
export const Boon = z.object({ flag: z.string(), give: z.enum(["momentum", "revealed", "shield"]), n: z.number().int().min(1).max(3).optional(), text: z.string() });
export type Boon = z.infer<typeof Boon>;

export const StoryNode = z.object({
  id: z.string(),
  type: z.enum(["dialogue", "battle", "shop", "reward", "end"]),
  speaker: z.string().optional(),
  text: z.string(),
  enemy: z.string().optional(),
  reward: z.object({ credits: z.number().optional(), scrap: z.number().optional(), blueprints: z.number().optional(), implant: z.string().optional(), xp: z.number().optional() }).optional(),
  choices: z.array(z.object({ label: z.string(), next: z.string(), flag: z.string().optional() })).optional(),
  next: z.string().optional(),
  scene: z.string().optional(),
  cast: z.array(z.object({ id: z.string(), x: z.number() })).optional(),
  beats: z.array(Beat).optional(),
  boons: z.array(Boon).optional(),
});
export type StoryNode = z.infer<typeof StoryNode>;

export const Chapter = z.object({ id: z.string(), title: z.string(), district: z.string(), start: z.string(), pitch: z.string().optional(), nodes: z.array(StoryNode) });
export type Chapter = z.infer<typeof Chapter>;

const Wear = z.partialRecord(z.enum(["hat", "neck", "eyes", "body", "ears", "led"]), z.string());
/** Personajes de la historia que no pelean. */
export const CastMember = z.object({ id: z.string(), name: z.string(), species: SpeciesId, coat: z.string(), wear: Wear, size: z.number(), pitch: z.number() });
export type CastMember = z.infer<typeof CastMember>;

export const Enemy = z.object({
  id: z.string(),
  name: z.string(),
  species: SpeciesId,
  level: z.number().int(),
  attributes: z.partialRecord(AttributeId, z.number().int()),
  implants: z.array(z.string()),
  hacks: z.array(z.string()),
  perks: z.array(z.string()),
  /** Cómo pelea, cómo viste, dónde se le encuentra y qué dice. */
  strategy: z.enum(["balanced", "aggressive", "hacker", "defensive"]).optional(),
  coat: z.string().optional(),
  wear: Wear.optional(),
  scene: z.string().optional(),
  lines: z.object({ intro: z.string(), win: z.string(), lose: z.string(), /** al quedarle media vida */ half: z.string().optional() }).optional(),
  /** Solo sale en la historia. */
  story: z.boolean().optional(),
});
export type Enemy = z.infer<typeof Enemy>;

export const ContentBundle = z.object({
  species: z.array(Species),
  roles: z.array(Role),
  implants: z.array(Implant),
  hacks: z.array(Hack),
  perks: z.array(Perk),
  shop: z.array(ShopItem),
  phrases: Phrases,
  chapters: z.array(Chapter),
  cast: z.array(CastMember),
  enemies: z.array(Enemy),
});
export type ContentBundle = z.infer<typeof ContentBundle>;
