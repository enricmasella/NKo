/** Simulador de equilibrio: pnpm balance (N=200 STATS=1 LOG=1 A=0 B=4). */
import { combatStats, capacity, usedCapacity, simulateBattle } from "../src/index";
import { builds, content, L, matrix } from "./matrix";

if (process.env.STATS) { for (const b of builds) console.log(b.id, usedCapacity(b.build, content) + "/" + capacity(b.build, L, content), JSON.stringify(combatStats(b.build, L, content))); }
if (process.env.LOG) { const r = simulateBattle(builds[Number(process.env.A ?? 0)]!, builds[Number(process.env.B ?? 4)]!, 3, content); console.log(r.log.map((l) => l.round + " " + l.text).join("\n")); process.exit(0); }
const N = Number(process.env.N ?? 200);
let bad = false;
for (const r of matrix(N)) {
  if (r.rate > 0.62 || r.rate < 0.38) bad ||= !r.hybrid;
  console.log(r.id.padEnd(10), (r.rate * 100).toFixed(1).padStart(5) + " %  ", r.vs.map((v) => v.id.slice(0, 4) + " " + Math.round(v.rate * 100)).join("  "));
}
console.log(bad ? "⚠️  Hay builds puras fuera del rango 38-62 %" : "✅ Builds puras entre 38 % y 62 %");
