import { describe, expect, it } from "vitest";
import { cleanList, decodeHandoff, encodeHandoff, handoffRisks, HANDOFF_PREFIX, isValidPet } from "../src/save";
import { fromWmo } from "../src/weather";

const pet = {
  id: "p1", name: "Mochi", species: "bear", coat: "pardo", bornAt: 1, level: 3, xp: 40,
  care: { stats: { hunger: 80, energy: 80, mood: 80, hygiene: 80 }, sleeping: false, away: false, lastUpdate: 1 },
  wallet: { credits: 10, scrap: 0, blueprints: 0 }, inventory: {},
  build: { attributes: { body: 3 }, attributePoints: 0, perkPoints: 0, perks: [] },
  story: { chapter: "c1", node: "n1", flags: [], completed: [] }, stats: { battlesWon: 0, battlesLost: 0 },
};

describe("partida guardada", () => {
  it("acepta una mascota válida y rechaza una manipulada", () => {
    expect(isValidPet(pet)).toBe(true);
    expect(isValidPet({ ...pet, name: { x: 1 } })).toBe(false);
    expect(isValidPet({ ...pet, wallet: { ...pet.wallet, credits: 1e12 } })).toBe(false);
    expect(isValidPet({ ...pet, level: 0 })).toBe(false);
  });
  it("descarta solo los elementos rotos de una lista", () => {
    const notes = [{ id: "a", title: "ok", body: "", label: "", updatedAt: 1 }, { id: "b", title: { evil: true } }, "<img>"];
    expect(cleanList("notes", notes)).toHaveLength(1);
    expect(cleanList("notes", "no es una lista")).toEqual([]);
  });
});

describe("paquete para llevarse la mascota", () => {
  it("ida y vuelta conserva los datos y deja fuera claves extra", async () => {
    const code = await encodeHandoff({ pet, notes: [], settings: { evil: true } });
    expect(code.startsWith(HANDOFF_PREFIX)).toBe(true);
    const d = await decodeHandoff(code);
    expect(d?.state.pet).toEqual(pet);
    expect(d?.state).not.toHaveProperty("settings");
    expect(d?.meta?.id).toMatch(/^[a-z0-9]{8,32}$/);
  });
  it("rechaza basura, otro prefijo y mascotas inválidas", async () => {
    expect(await decodeHandoff("NKOGO1.basura")).toBeNull();
    expect(await decodeHandoff("hola")).toBeNull();
    expect(await decodeHandoff(HANDOFF_PREFIX + "x".repeat(300_000))).toBeNull();
    expect(await decodeHandoff(await encodeHandoff({ pet: { ...pet, species: "dragon" } }))).toBeNull();
  });
  it("avisa de repetición, de progreso que se perdería y de fechas raras", async () => {
    const d = (await decodeHandoff(await encodeHandoff({ pet })))!;
    const now = d.meta!.sentAt;
    expect(handoffRisks(d, null, [], now)).toEqual({ reused: false, older: false, stale: false });
    expect(handoffRisks(d, null, [d.meta!.id], now).reused).toBe(true);
    expect(handoffRisks(d, { id: "p1", level: 4, xp: 0 }, [], now).older).toBe(true);
    expect(handoffRisks(d, { id: "otra", level: 9, xp: 0 }, [], now).older).toBe(false);
    expect(handoffRisks(d, null, [], now + 25 * 3_600_000).stale).toBe(true);
    expect(handoffRisks(d, null, [], now - 3_600_000).stale).toBe(true);
  });
});

describe("tiempo real", () => {
  it("traduce códigos WMO", () => {
    expect(fromWmo(0)).toBe("despejado");
    expect(fromWmo(45)).toBe("niebla");
    expect(fromWmo(63)).toBe("lluvia");
    expect(fromWmo(73)).toBe("nieve");
    expect(fromWmo(95)).toBe("lluvia");
  });
});

describe("tarjetas y diario en la partida", () => {
  it("descarta fichas y entradas manipuladas", async () => {
    const { cleanList } = await import("../src/save");
    const ok = { id: "cd_1", deck: "bio", front: "q", back: "r", box: 2, due: "2026-12-21", reviews: 1, lapses: 0 };
    expect(cleanList("cards", [ok, { ...ok, box: 9 }, { ...ok, due: "mañana" }, { ...ok, front: "x".repeat(301) }, "basura"])).toHaveLength(1);
    expect(cleanList("journal", [{ day: "2026-12-21", mood: 3, text: "" }, { day: "2026-12-21", mood: 7, text: "" }, { day: "x", mood: 3, text: "" }])).toHaveLength(1);
  });
});

describe("cuentas atrás en la partida", () => {
  it("descarta fechas y títulos manipulados", () => {
    expect(cleanList("countdowns", [{ id: "cu_1", title: "bio", day: "2027-01-10" }, { id: "x", title: "y".repeat(61), day: "2027-01-10" }, { id: "x", title: "z", day: "<script>" }])).toHaveLength(1);
  });
});

describe("exportar", () => {
  it("el CSV del diario no abre fórmulas y escapa comillas", async () => {
    const { journalToCsv, notesToMarkdown } = await import("../src/exportText");
    const csv = journalToCsv([{ day: "2026-12-21", mood: 4, text: '=HYPERLINK("x")' }, { day: "2026-12-22", mood: 2, text: 'dijo "hola"' }]);
    expect(csv).toContain(`"'=HYPERLINK(""x"")"`);
    expect(csv).toContain(`"dijo ""hola"""`);
    expect(notesToMarkdown([{ id: "1", title: "", body: "texto", label: "bio", updatedAt: 0 }])).toContain("## bio\n\n### sin título\n\ntexto");
  });
});

describe("plan del día en el paquete", () => {
  it("descarta bloques con hora, día o tipo inválidos", async () => {
    const { cleanList } = await import("../src/save");
    const out = cleanList("blocks", [
      { id: "a", day: "2026-12-21", start: 600, mins: 60, title: "ok", kind: "estudio", done: false },
      { id: "b", day: "2026-12-21", start: 1500, mins: 60, title: "x", kind: "estudio", done: false },
      { id: "c", day: "ayer", start: 60, mins: 60, title: "x", kind: "estudio", done: false },
      { id: "d", day: "2026-12-21", start: 60, mins: 60, title: "x", kind: "malo", done: false },
    ]);
    expect(out.map((b: { id: string }) => b.id)).toEqual(["a"]);
  });
});

describe("registro de sueño en el paquete", () => {
  it("descarta entradas con día, horas o sensación inválidos", async () => {
    const { cleanList } = await import("../src/save");
    const out = cleanList("sleepLog", [{ day: "2026-12-20", hours: 7, feel: 2 }, { day: "x", hours: 7, feel: 2 }, { day: "2026-12-19", hours: 30, feel: 2 }, { day: "2026-12-18", hours: 7, feel: 5 }]);
    expect(out).toHaveLength(1);
  });
  it("un paquete que se hincha al descomprimir se corta (no llena la memoria)", async () => {
    const big = new TextEncoder().encode(`{"pet":"${"a".repeat(30_000_000)}"}`);
    const z = new Uint8Array(await new Response(new Blob([big]).stream().pipeThrough(new CompressionStream("deflate-raw"))).arrayBuffer());
    let bin = ""; for (const b of z) bin += String.fromCharCode(b);
    const code = HANDOFF_PREFIX + btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    expect(code.length).toBeLessThan(200_000); expect(await decodeHandoff(code)).toBeNull();
  });
});
