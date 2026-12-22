import { content } from "./content";
import type { SlotId } from "@nko/core";
import { Pet, type Act } from "./components/Pet";
import { COSMETIC_SLOT, DEFAULT_LOOK, MARKS, type Look, type Mark } from "./look";

const CYBER: SlotId[] = ["os", "cortex", "ocular", "circulatory", "nervous", "immune", "integumentary", "skeleton", "hands", "arms", "legs", "tail"];

/**
 * Hojas de control visual (solo en desarrollo). Es lo que se mira en cada revisión (docs/pm/REVIEW.md):
 *   #gallery             especies × pelajes
 *   #gallery=acc         accesorios × especies            (&n=0..: tramo de 6)
 *   #gallery=cyber       cyberware × especies             (&n=0..)
 *   #gallery=coats:ID    una pieza (accesorio o ranura) en todos los pelajes
 *   #gallery=mix         combinaciones difíciles
 *   #gallery=act         gestos                        (&n=0..2, &dress, &ware)
 *   #gallery=mood        ánimos y gestos con todo puesto
 */
export function Gallery() {
  const h = location.hash.slice(1).split("&"), mode = (h[0]!.split("=")[1] ?? "") as string, n = Number(h.find((x) => x.startsWith("n="))?.slice(2) ?? 0), size = Number(h.find((x) => x.startsWith("s="))?.slice(2) ?? 210);
  const bg = h.includes("dark") ? "#3a2c22" : "#efe4d2";
  const pet = (sp: string, coatI: number, look: Partial<Look>, cyber: Partial<Record<SlotId, boolean>>, mood: "happy" | "sleeping" | "sad" = "happy", key = "", focusing = false, act?: Act) => {
    const s = content.species.find((x) => x.id === sp)!, c = s.coats[Math.min(coatI, s.coats.length - 1)]!;
    return <Pet key={key || sp + coatI} species={s.id} fur={c.fur} belly={c.belly} accent={c.accent} coatId={c.id} mood={mood} look={{ ...DEFAULT_LOOK, ...look }} cyber={cyber} size={size} still frozen ambient={bg} focusing={focusing} act={act} />;
  };
  const wear = (id: string): Partial<Look> => (id in MARKS ? { mark: id as Mark } : COSMETIC_SLOT[id] ? { [COSMETIC_SLOT[id]!]: id } : {});
  const species = content.species.map((s) => s.id);
  let rows: [string, React.ReactNode[]][] = [];
  if (mode === "acc") rows = [...Object.keys(COSMETIC_SLOT), ...Object.keys(MARKS)].slice(n * 6, n * 6 + 6).map((id) => [id, species.map((s) => pet(s, 0, wear(id), {}))]);
  else if (mode === "cyber") rows = [...CYBER.map((c) => [c] as SlotId[]), CYBER].slice(n * 5, n * 5 + 5).map((c) => [c.length > 1 ? "todo" : c[0]!, species.map((s) => pet(s, 0, {}, Object.fromEntries(c.map((x) => [x, true]))))]);
  else if (mode.startsWith("coats:")) { const ids = mode.slice(6).split("+"); rows = content.species.map((s) => [s.id, s.coats.map((_, i) => pet(s.id, i, Object.assign({}, ...ids.map(wear)) as Partial<Look>, Object.fromEntries(ids.filter((x) => (CYBER as string[]).includes(x)).map((x) => [x, true]))))]); }
  else if (mode === "mix") rows = ([
    ["gorro+cascos+visor", { hat: "gorro-led", eyes: "gafas-visor", neck: "bufanda-neon", body: "chaqueta-reflectante" }, {}],
    ["boina+gafas+furoshiki+hanten", { hat: "boina", eyes: "gafas-redondas", neck: "furoshiki", body: "hanten", mark: "pecas" }, {}],
    ["kitsune+kanzashi+suzu", { hat: "mascara-kitsune", ears: "kanzashi", neck: "suzu", mark: "tirita" }, { arms: true }],
    ["soldador+cascos+cable", { eyes: "gafas-soldador", ears: "auriculares-gato", neck: "cable-reparado", mark: "corazon" }, { ocular: true, os: true, legs: true }],
    ["foco+parche", { eyes: "parche-optico", neck: "furoshiki" }, { skeleton: true, tail: true }],
  ] as [string, Partial<Look>, Partial<Record<SlotId, boolean>>][]).map(([l, look, cy], k) => [l, species.map((s) => pet(s, k % 3, look, cy, "happy", s, l.startsWith("foco")))]);
  else if (mode === "act") rows = (["walk", "wave", "cheer", "punch", "kick", "guard", "cast", "point", "eat", "talk", "down"] as Act[]).slice(n * 4, n * 4 + 4).map((a) => [a, species.map((s) => pet(s, 0, h.includes("dress") ? { body: "chaqueta-reflectante", neck: "bufanda-neon", hat: "gorro-led" } : {}, h.includes("ware") ? { arms: true, legs: true, hands: true, skeleton: true } : {}, "happy", s, false, a))]);
  else if (mode === "mood") rows = (["happy", "sleeping", "sad"] as const).map((m) => [m, species.map((s) => pet(s, 0, { hat: "boina", eyes: "gafas-redondas", neck: "bufanda-neon" }, { ocular: true, arms: true, legs: true }, m))]);
  else rows = content.species.map((s) => [s.id, s.coats.map((_, i) => pet(s.id, i, { blush: false }, {}))]);
  return (
    <div style={{ background: bg, minHeight: "100vh", padding: 12, display: "grid", gap: 6, alignContent: "start", width: "max-content" }}>
      {rows.map(([l, cells]) => <div key={l} style={{ display: "flex", alignItems: "center", gap: 6 }}><span className="mono" style={{ width: 92, color: bg === "#3a2c22" ? "#f5ead8" : "#2b2521", overflowWrap: "anywhere" }}>{l}</span>{cells}</div>)}
    </div>
  );
}
