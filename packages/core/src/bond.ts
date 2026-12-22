import type { ContentBundle, ShopItem } from "./schemas";
import type { PetState } from "./pet";

/**
 * Vínculo y gustos. El vínculo solo sube, poco a poco y con tope diario: premia volver cada día, no machacar botones.
 * Los gustos salen del id de la mascota: siempre los mismos para esa mascota, distintos de una a otra.
 */
export const BOND_LEVELS = [0, 12, 35, 75, 140, 240] as const;
export const BOND_NAMES = ["os estáis conociendo", "te busca con la mirada", "te guarda cosas", "te espera despierta", "se fía de ti", "familia"] as const;
export const BOND_DAILY = 12;
export const BOND_POINTS = { feed: 1, love: 3, bath: 3, play: 2, pet: 0.5, gift: 1 } as const;
export type BondWay = keyof typeof BOND_POINTS;

const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? Math.max(0, v) : 0);
export const bondOf = (p: PetState) => num(p.bond);
export const bondLevel = (points: number) => { let l = 0; while (l < BOND_LEVELS.length - 1 && points >= BOND_LEVELS[l + 1]!) l++; return l; };
/** Cuánto lleva hacia el siguiente nivel (0-1). */
export function bondProgress(points: number): number { const l = bondLevel(points), a = BOND_LEVELS[l]!, b = BOND_LEVELS[l + 1]; return b === undefined ? 1 : (points - a) / (b - a); }

export function addBond(p: PetState, way: BondWay, day: string): PetState {
  const today = p.bondDay?.day === day ? num(p.bondDay.n) : 0, add = Math.min(BOND_POINTS[way], BOND_DAILY - today);
  return add <= 0 ? p : { ...p, bond: bondOf(p) + add, bondDay: { day, n: today + add } };
}

const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
export type Taste = "love" | "like" | "meh";
const edible = (c: ContentBundle) => c.shop.filter((i) => i.kind === "food" || i.kind === "treat");
/** Una comida le encanta, otra no le hace gracia y las demás le gustan. */
export function tasteOf(petId: string, item: Pick<ShopItem, "id">, content: ContentBundle): Taste {
  const list = edible(content), h = hash(petId), love = h % list.length, meh = (love + 1 + ((h >>> 8) % (list.length - 1))) % list.length, i = list.findIndex((x) => x.id === item.id);
  return i === love ? "love" : i === meh ? "meh" : "like";
}

/** Regalo del día (desde el nivel 2 de vínculo): el mismo todo el día, mejor cuanto más os conocéis. */
export function giftOf(p: PetState, day: string): { credits?: number; scrap?: number; blueprints?: number; item?: string; text: string } | null {
  const l = bondLevel(bondOf(p)); if (l < 2 || p.lastGift === day) return null;
  const h = hash(`${p.id}:${day}`), pool = [
    { credits: 12 + l * 3, text: "unas monedas de debajo del tansu" }, { scrap: 1 + Math.floor(l / 2), text: "un tornillo muy brillante" }, { item: "croqueta-neon", text: "media croqueta. Bueno, una entera" },
    { credits: 20 + l * 4, text: "un ticket premiado del mercado" }, { item: "bateria-mochi", text: "un mochi que no se ha comido, y mira que ha costado" }, ...(l >= 4 ? [{ blueprints: 1, text: "un plano arrugado que «se cayó» de algún sitio" }] : []),
  ];
  return pool[h % pool.length]!;
}
