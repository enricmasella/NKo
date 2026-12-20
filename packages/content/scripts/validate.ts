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
