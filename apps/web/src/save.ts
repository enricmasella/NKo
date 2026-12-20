import { z } from "zod";

/**
 * Forma mínima de una mascota guardada. Se comprueba al rehidratar y al importar un archivo:
 * una partida manipulada no puede meter tipos raros que rompan la interfaz o la economía.
 * Es "loose" para no perder campos que añadan versiones nuevas.
 */
const num = z.number().finite();
const stat = num.min(0).max(100);

export const PetSave = z.looseObject({
  id: z.string().min(1).max(40),
  name: z.string().min(1).max(20),
  species: z.enum(["bear", "hamster", "otter", "monkey", "axolotl"]),
  coat: z.string().max(40),
  bornAt: num,
  level: num.int().min(1).max(999),
  xp: num.min(0),
  care: z.looseObject({
    stats: z.looseObject({ hunger: stat, energy: stat, mood: stat, hygiene: stat }),
    sleeping: z.boolean(),
    away: z.boolean(),
    lastUpdate: num,
  }),
  wallet: z.looseObject({ credits: num.min(0).max(1e9), scrap: num.min(0).max(1e9), blueprints: num.min(0).max(1e9) }),
  inventory: z.record(z.string().max(60), num.int().min(0).max(1e6)),
  build: z.looseObject({
    attributes: z.record(z.string(), num.int().min(0).max(30)),
    attributePoints: num.int().min(0),
    perkPoints: num.int().min(0),
    perks: z.array(z.string().max(60)).max(200),
  }),
  story: z.looseObject({ chapter: z.string().max(60), node: z.string().max(60), flags: z.array(z.string().max(60)), completed: z.array(z.string().max(60)) }),
  stats: z.looseObject({ battlesWon: num.int().min(0), battlesLost: num.int().min(0) }),
});

export const isValidPet = (p: unknown) => PetSave.safeParse(p).success;
