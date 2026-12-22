import { describe, expect, it } from "vitest";
import { parseQuick } from "../src/quick";

describe("apuntar rápido", () => {
  it("tarea por defecto y vacío", () => {
    expect(parseQuick("   ")).toBeNull();
    expect(parseQuick("comprar pilas")).toEqual({ kind: "task", title: "comprar pilas" });
  });
  it("nota", () => expect(parseQuick("nota: idea para el TFG")).toEqual({ kind: "note", title: "idea para el TFG", body: "idea para el TFG" }));
  it("bloque con hora, duración y tipo", () => {
    expect(parseQuick("10:30 repasar tema 4 45min")).toEqual({ kind: "block", start: 630, mins: 45, title: "repasar tema 4", block: "estudio" });
    expect(parseQuick("9 paseo")).toEqual({ kind: "block", start: 540, mins: 30, title: "paseo", block: "descanso" });
    expect(parseQuick("25:00 algo")?.kind).toBe("task");
  });
  it("recordatorio", () => {
    expect(parseQuick("recuérdame en 20 min la ropa")).toEqual({ kind: "reminder", text: "la ropa", inMin: 20 });
    expect(parseQuick("recuérdame en 2 h llamar")).toEqual({ kind: "reminder", text: "llamar", inMin: 120 });
  });
  it("foco y módulos", () => {
    expect(parseQuick("foco")).toEqual({ kind: "focus", label: "" });
    expect(parseQuick("ir a tienda")).toEqual({ kind: "open", module: "shop" });
    expect(parseQuick("ir a marte")?.kind).toBe("task");
  });
  it("limpia control y corta largo", () => {
    expect(parseQuick("a\u0000b\nc")).toEqual({ kind: "task", title: "a b c" });
    expect((parseQuick("x".repeat(500)) as { title: string }).title.length).toBe(120);
  });
  it("tareas que se repiten y nota del día", () => {
    expect(parseQuick("regar las plantas cada semana")).toEqual({ kind: "task", title: "regar las plantas", repeat: "weekly" });
    expect(parseQuick("inglés entre semana")).toEqual({ kind: "task", title: "inglés", repeat: "weekdays" });
    expect(parseQuick("estirar todos los días")).toEqual({ kind: "task", title: "estirar", repeat: "daily" });
    expect(parseQuick("cada día")).toEqual({ kind: "task", title: "cada día" });
    expect(parseQuick("hoy")).toEqual({ kind: "brief" });
  });
});
