/** Builds arquetipo y matriz de enfrentamientos (la usan scripts/balance.ts y test/balance.test.ts). */
import { ContentBundle, capacity, usedCapacity, combatStats, equipImplant, newBuild, simulateBattle, type BuildState, type FighterInput, type Strategy } from "../src/index";
import { rawContent } from "@nko/content";

export const content = ContentBundle.parse(rawContent);
export const L = 10;
/** Rellena la capacidad libre con implantes comunes/raros según lo que valora cada estilo (como haría un jugador). */
const W: Partial<Record<Strategy, Record<string, number>>> = {
  hacker: { hackPower: 3, ram: 1, ramRegen: 4, hackResist: 1, hp: 0.15, armor: 1, speed: 0.3, crit: 20, dodge: 20, attack: 0.5, capacity: 0.5 },
  aggressive: { attack: 3, crit: 40, speed: 0.6, dodge: 30, hp: 0.25, armor: 2, hackResist: 0.6, capacity: 0.5 },
  balanced: { attack: 2, crit: 30, speed: 0.4, dodge: 25, hp: 0.3, armor: 2.5, hackResist: 0.8, hackPower: 0.5, capacity: 0.5 },
};
function fill(b: BuildState, strategy: Strategy) {
  const w = W[strategy] ?? W.balanced!;
  const pool = content.implants.filter((i) => i.rarity === "common" || i.rarity === "rare")
    .map((i) => ({ i, v: Object.entries(i.mods).reduce((a, [k, x]) => a + (w[k] ?? 0) * (x as number), 0) / i.cost }))
    .filter((x) => x.v > 0).sort((a, b2) => b2.v - a.v);
  for (const { i } of pool) {
    if (usedCapacity(b, content) + i.cost > capacity(b, L, content)) continue;
    const r = equipImplant(b, i.id, content);
    if (typeof r !== "string") Object.assign(b, r);
  }
}
function arche(name: string, attrs: Partial<BuildState["attributes"]>, implants: string[], deck: string[], perks: string[], strategy: Strategy): FighterInput {
  const b = newBuild();
  b.attributes = { body: 3, reflexes: 3, tech: 3, int: 3, cool: 3, ...attrs };
  for (const id of implants) { const i = content.implants.find((x) => x.id === id)!; b.implants[i.slot] = [...(b.implants[i.slot] ?? []), id]; }
  b.deck = deck; b.perks = perks;
  fill(b, strategy);
  return { id: name, name, species: "bear", level: L, build: b, strategy };
}
const pts = 16;
export const builds = [
  arche("Netrunner", { int: 3 + pts }, ["deck-mk2", "ram-plus", "coprocesador", "cola-antena", "cortafuegos-neural"], ["port-scan", "worm", "blue-screen", "exploit", "ice"], ["nr-cola", "nr-recolector", "nr-overclock", "nr-propagacion"], "hacker"),
  arche("Solo", { body: 3 + pts }, ["overdrive-2", "blindaje-subdermico", "biomonitor", "brazos-hidraulicos", "columna-reforzada"], [], ["so-aguante", "so-contragolpe", "so-blindaje", "so-imparable"], "aggressive"),
  arche("Samurai", { reflexes: 3 + pts }, ["speedware-1", "cuchillas-antebrazo", "reflejos-cableados", "tendones-reforzados"], [], ["sa-doble-paso", "sa-esquiva", "sa-filo", "sa-tempo"], "aggressive"),
  arche("Techie", { tech: 3 + pts }, ["overdrive-1", "huesos-titanio", "placas-dermicas", "smartlink", "biomonitor", "cola-escudo"], [], ["te-capacidad", "te-calibrado", "te-dron", "te-autorreparacion"], "balanced"),
  arche("Ghost", { cool: 3 + pts }, ["speedware-1", "cyberopticos", "smartlink", "piel-malla"], [], ["gh-primer-golpe", "gh-sangre-fria", "gh-marcado", "gh-sombra"], "balanced"),
  arche("Net+Ghost", { int: 3 + pts / 2, cool: 3 + pts / 2 }, ["deck-mk2", "ram-plus", "cyberopticos", "speedware-1", "cortafuegos-neural"], ["worm", "blue-screen", "exploit", "ice"], ["nr-cola", "nr-recolector", "gh-primer-golpe", "gh-sangre-fria"], "hacker"),
  arche("Solo+Sam", { body: 3 + pts / 2, reflexes: 3 + pts / 2 }, ["overdrive-2", "blindaje-subdermico", "speedware-1", "cuchillas-antebrazo"], [], ["so-aguante", "so-blindaje", "sa-esquiva", "sa-filo"], "aggressive"),
  arche("Tech+Solo", { tech: 3 + pts / 2, body: 3 + pts / 2 }, ["overdrive-1", "huesos-titanio", "placas-dermicas", "biomonitor"], [], ["te-capacidad", "te-calibrado", "so-aguante", "so-blindaje"], "balanced"),
];

/** Tasa de victorias de cada build contra las puras. Cada semilla se juega dos veces con lados cambiados. */
export function matrix(N: number) {
  const pure = builds.filter((b) => !b.id.includes("+"));
  const pair = new Map<string, number>();
  for (const a of builds) for (const b of pure) {
    if (a === b) continue;
    let w = 0;
    for (let s = 0; s < N; s++) {
      if (simulateBattle(a, b, s * 7919 + 1, content).winner === 0) w++;
      if (simulateBattle(b, a, s * 7919 + 2, content).winner === 1) w++;
    }
    pair.set(a.id + ">" + b.id, w / (2 * N));
  }
  return builds.map((a) => {
    const vs = pure.filter((b) => b !== a).map((b) => ({ id: b.id, rate: pair.get(a.id + ">" + b.id) ?? 0 }));
    return { id: a.id, hybrid: a.id.includes("+"), rate: vs.reduce((x, y) => x + y.rate, 0) / vs.length, vs };
  });
}
