import { ContentBundle } from "@nko/core";
import { rawContent } from "@nko/content";

/** Contenido validado al arrancar: si un JSON está mal, falla aquí y no en mitad de una partida. */
export const content = ContentBundle.parse(rawContent);

export const speciesById = (id: string) => content.species.find((s) => s.id === id) ?? content.species[0]!;
export const coatOf = (species: string, coat: string) => {
  const s = speciesById(species);
  return s.coats.find((c) => c.id === coat) ?? s.coats[0]!;
};
