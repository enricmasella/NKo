import { describe, expect, it } from "vitest";
import { searchAll, type SearchData } from "../src/search";
import { dyeColor } from "../src/components/color";
import { cleanOutfits, DYES } from "../src/look";

const d: SearchData = {
  tasks: [{ id: "t1", title: "Repasar Física", done: false }, { id: "t2", title: "Física: informe", done: true }],
  notes: [{ id: "n1", title: "Ideas", body: "El examen de física entra hasta el tema 4, ojo con la termodinámica.", label: "" }, { id: "n2", title: "", body: "comprar leche", label: "casa" }],
  reminders: [{ id: "r1", text: "llamar al dentista" }], countdowns: [{ id: "c1", title: "Examen de física", day: "2027-01-12" }], journal: [{ day: "2026-12-20", text: "Día largo de física" }], cards: [{ id: "k1", deck: "Física", front: "¿Qué es la entropía?", back: "Desorden" }],
};
describe("buscar", () => {
  it("sin tildes ni mayúsculas, títulos primero y lo hecho detrás", () => { const r = searchAll(d, "FISICA"); expect(r).toHaveLength(6); expect(r[0]!.id).toBe("t1"); expect(r.at(-1)!.id).toBe("t2"); });
  it("todas las palabras tienen que estar", () => { expect(searchAll(d, "examen termo").map((h) => h.id)).toEqual(["n1"]); expect(searchAll(d, "examen dentista")).toEqual([]); });
  it("enseña el trozo y abre la pestaña buena", () => { const [h] = searchAll(d, "termodinamica"); expect(h).toMatchObject({ kind: "note", tab: "notes" }); expect(h!.hint).toContain("termodinámica"); expect(searchAll(d, "leche")[0]!.title).toBe("sin título"); });
  it("no busca con una sola letra ni con símbolos de expresiones", () => { expect(searchAll(d, "f")).toEqual([]); expect(searchAll(d, "(.*")).toEqual([]); });
});
describe("tintes y conjuntos", () => {
  it("tiñe la tela y respeta contornos", () => { expect(dyeColor("#1f1b19", DYES.matcha)).toBe("#1f1b19"); const c = dyeColor("#c25b5b", DYES.anil); expect(c).toMatch(/^#[0-9a-f]{6}$/); expect(parseInt(c.slice(5), 16)).toBeGreaterThan(parseInt(c.slice(1, 3), 16)); });
  it("un conjunto recibido solo trae prendas reales en su sitio", () => {
    const r = cleanOutfits([{ id: "a", name: "x".repeat(99), hat: "hanten", body: "hanten", dye: { hat: "matcha", body: "oro", __proto__: 1 } }, null, 3, { id: 1 }]);
    expect(r).toHaveLength(1); expect(r[0]).toMatchObject({ hat: null, body: "hanten", dye: { hat: "matcha" } }); expect(r[0]!.name).toHaveLength(24); expect(cleanOutfits("x")).toEqual([]);
  });
});
