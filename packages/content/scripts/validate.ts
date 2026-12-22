import { ContentBundle, validateChapter } from "@nko/core";
import { rawContent } from "../index";

const parsed = ContentBundle.safeParse(rawContent);
if (!parsed.success) {
  console.error("❌ Contenido inválido:\n" + parsed.error.issues.map((i) => `  ${i.path.join(".")}: ${i.message}`).join("\n"));
  process.exit(1);
}
const c = parsed.data;
const errors: string[] = [];
const dupes = (name: string, ids: string[]) => {
  const seen = new Set<string>();
  for (const id of ids) { if (seen.has(id)) errors.push(`${name}: id duplicado "${id}"`); seen.add(id); }
};
dupes("implants", c.implants.map((i) => i.id));
dupes("hacks", c.hacks.map((h) => h.id));
dupes("perks", c.perks.map((p) => p.id));
dupes("shop", c.shop.map((s) => s.id));
const allIds = new Set([...c.implants.map((i) => i.id), ...c.hacks.map((h) => h.id), ...c.shop.map((s) => s.id)]);
if (allIds.size !== c.implants.length + c.hacks.length + c.shop.length) errors.push("ids repetidos entre implantes, hacks y tienda");
for (const ch of c.chapters) {
  errors.push(...validateChapter(ch));
  for (const n of ch.nodes) {
    if (n.type === "battle" && !c.enemies.some((e) => e.id === n.enemy)) errors.push(`${ch.id}/${n.id}: enemigo "${n.enemy}" no existe`);
    if (n.reward?.implant && !c.implants.some((i) => i.id === n.reward?.implant)) errors.push(`${ch.id}/${n.id}: implante "${n.reward.implant}" no existe`);
  }
}
const people = new Set(["yo", ...c.cast.map((x) => x.id), ...c.enemies.map((e) => e.id)]), flags = new Set(c.chapters.flatMap((ch) => ch.nodes).flatMap((n) => n.choices ?? []).map((x) => x.flag).filter(Boolean));
for (const x of [...c.cast, ...c.enemies]) if (x.coat && !c.species.find((s) => s.id === x.species)?.coats.some((k) => k.id === x.coat)) errors.push(`${x.id}: pelaje "${x.coat}" no existe`);
for (const ch of c.chapters) for (const n of ch.nodes) {
  for (const x of n.cast ?? []) if (!people.has(x.id)) errors.push(`${ch.id}/${n.id}: "${x.id}" no está en el reparto`);
  for (const [i, b] of (n.beats ?? []).entries()) { if (b.who && !people.has(b.who)) errors.push(`${ch.id}/${n.id} plano ${i}: "${b.who}" no está en el reparto`); for (const f of [b.if, b.unless]) if (f && !flags.has(f)) errors.push(`${ch.id}/${n.id} plano ${i}: decisión "${f}" no existe`); }
  for (const b of n.boons ?? []) if (!flags.has(b.flag)) errors.push(`${ch.id}/${n.id}: ventaja por "${b.flag}", que no existe`);
}
for (const e of c.enemies) {
  for (const id of e.implants) if (!c.implants.some((i) => i.id === id)) errors.push(`enemigo ${e.id}: implante "${id}" no existe`);
  for (const id of e.hacks) if (!c.hacks.some((h) => h.id === id)) errors.push(`enemigo ${e.id}: hack "${id}" no existe`);
  for (const id of e.perks) if (!c.perks.some((p) => p.id === id)) errors.push(`enemigo ${e.id}: perk "${id}" no existe`);
}
const osCount = c.implants.filter((i) => i.slot === "os").length;
if (osCount < 3) errors.push("faltan sistemas operativos");
if (errors.length) {
  console.error("❌ " + errors.length + " errores:\n  " + errors.join("\n  "));
  process.exit(1);
}
console.log(`✅ Contenido OK: ${c.species.length} especies, ${c.implants.length} implantes, ${c.hacks.length} hacks, ${c.perks.length} perks, ${c.shop.length} ítems, ${c.chapters.length} capítulos, ${c.enemies.length} enemigos.`);
