import type { SlotId } from "@nko/core";
import { content } from "./content";
import { cyberSet, type CyberSet } from "./components/pet/Cyber";

const BY_ID = new Map(content.implants.map((i) => [i.id, i]));
/** Qué se ve en el cuerpo con esos implantes instalados: por ranura, el de más rareza (da el tono del metal). */
export const wareOf = (ids: readonly string[]): CyberSet => cyberSet(ids.flatMap((id) => { const i = BY_ID.get(id); return i ? [{ slot: i.slot as SlotId, rarity: i.rarity }] : []; }));
export const installed = (build: { implants: Partial<Record<string, readonly string[]>> }) => Object.values(build.implants).flatMap((x) => x ?? []);
