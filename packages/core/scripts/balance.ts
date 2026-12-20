/** Simulador de equilibrio: enfrenta builds arquetipo entre sí y saca tasas de victoria. */
import { ContentBundle, combatStats, newBuild, simulateBattle, type BuildState, type FighterInput, type Strategy } from "../src/index";
import { rawContent } from "@nko/content";

const content = ContentBundle.parse(rawContent);
const L = 10;
function arche(name: string, attrs: Partial<BuildState["attributes"]>, implants: string[], deck: string[], perks: string[], strategy: Strategy): FighterInput {
  const b = newBuild();
  b.attributes = { body: 3, reflexes: 3, tech: 3, int: 3, cool: 3, ...attrs };
  for (const id of implants) { const i = content.implants.find((x) => x.id === id)!; b.implants[i.slot] = [...(b.implants[i.slot] ?? []), id]; }
  b.deck = deck; b.perks = perks;
  return { id: name, name, species: "bear", level: L, build: b, strategy };
}
const pts = 16;
const builds = [
  arche("Netrunner", { int: 3 + pts }, ["deck-mk2", "ram-plus", "coprocesador", "cola-antena", "cortafuegos-neural"], ["port-scan", "worm", "blue-screen", "exploit", "ice"], ["nr-cola", "nr-recolector", "nr-overclock", "nr-propagacion"], "hacker"),
  arche("Solo", { body: 3 + pts }, ["overdrive-2", "blindaje-subdermico", "biomonitor", "brazos-hidraulicos", "columna-reforzada"], [], ["so-aguante", "so-contragolpe", "so-blindaje", "so-imparable"], "aggressive"),
  arche("Samurai", { reflexes: 3 + pts }, ["speedware-1", "cuchillas-antebrazo", "reflejos-cableados", "tendones-reforzados"], [], ["sa-doble-paso", "sa-esquiva", "sa-filo", "sa-tempo"], "aggressive"),
  arche("Techie", { tech: 3 + pts }, ["overdrive-1", "huesos-titanio", "placas-dermicas", "smartlink", "biomonitor", "cola-escudo"], [], ["te-capacidad", "te-calibrado", "te-dron", "te-autorreparacion"], "balanced"),
  arche("Ghost", { cool: 3 + pts }, ["speedware-1", "cyberopticos", "smartlink", "piel-malla"], [], ["gh-primer-golpe", "gh-sangre-fria", "gh-marcado", "gh-sombra"], "balanced"),
  arche("Net+Ghost", { int: 3 + pts / 2, cool: 3 + pts / 2 }, ["deck-mk1", "ram-plus", "cyberopticos"], ["ping", "exploit", "ddos", "firewall"], ["nr-cola", "gh-primer-golpe", "nr-recolector"], "hacker"),
];
if (process.env.STATS) { for (const b of builds) console.log(b.id, JSON.stringify(combatStats(b.build, L, content))); }
if (process.env.LOG) { const r = simulateBattle(builds[0]!, builds[4]!, 3, content); console.log(r.log.map((l) => l.round + " " + l.text).join("\n")); process.exit(0); }
const N = Number(process.env.N ?? 200);
const pure = builds.filter((b) => !b.id.includes("+"));
const pair = new Map<string, number>();
for (const a of builds) for (const b of pure) {
  if (a === b) continue;
  let w = 0;
  for (let s = 0; s < N; s++) {
    // Cada semilla se juega dos veces con lados cambiados para quitar la ventaja de ir primero.
    if (simulateBattle(a, b, s * 7919 + 1, content).winner === 0) w++;
    if (simulateBattle(b, a, s * 7919 + 2, content).winner === 1) w++;
  }
  pair.set(a.id + ">" + b.id, w / (2 * N));
}
let bad = false;
for (const a of builds) {
  const rows = pure.filter((b) => b !== a).map((b) => pair.get(a.id + ">" + b.id) ?? 0);
  const rate = rows.reduce((x, y) => x + y, 0) / rows.length;
  if (!a.id.includes("+") && (rate > 0.65 || rate < 0.35)) bad = true;
  console.log(a.id.padEnd(10), (rate * 100).toFixed(1).padStart(5) + " %  ", pure.filter((b) => b !== a).map((b) => b.id.slice(0, 4) + " " + Math.round((pair.get(a.id + ">" + b.id) ?? 0) * 100)).join("  "));
}
console.log(bad ? "⚠️  Hay builds puras fuera del rango 35-65 %" : "✅ Builds puras entre 35 % y 65 %");
