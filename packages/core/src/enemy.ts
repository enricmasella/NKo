import { newBuild, SLOT_COUNTS, type BuildState } from "./build";
import type { FighterInput } from "./combat";
import type { ContentBundle, Enemy } from "./schemas";

/** Convierte un enemigo del contenido en un luchador. */
export function enemyFighter(enemy: Enemy, content: ContentBundle): FighterInput {
  const build: BuildState = { ...newBuild(), attributePoints: 0, perkPoints: 0, attributes: { body: 3, reflexes: 3, tech: 3, int: 3, cool: 3, ...enemy.attributes }, perks: [...enemy.perks], implants: {}, deck: [] };
  for (const id of enemy.implants) {
    const imp = content.implants.find((i) => i.id === id);
    if (!imp) continue;
    const cur = build.implants[imp.slot] ?? [];
    if (cur.length < SLOT_COUNTS[imp.slot]) build.implants[imp.slot] = [...cur, id];
  }
  build.deck = enemy.hacks.filter((h) => content.hacks.some((x) => x.id === h));
  return { id: enemy.id, name: enemy.name, species: enemy.species, level: enemy.level, build, strategy: enemy.strategy ?? (enemy.hacks.length > 2 ? "hacker" : "balanced") };
}
