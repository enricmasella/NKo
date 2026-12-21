import type { JournalEntry } from "@nko/core";
import type { Note } from "./store";

/** Descarga un texto como archivo. Todo ocurre en el aparato: no se sube a ningún sitio. */
export function downloadText(name: string, text: string, type = "text/plain") {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type: `${type};charset=utf-8` }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

const stamp = () => new Date().toISOString().slice(0, 10);

/** Apuntes en un solo Markdown, agrupados por asignatura. */
export function notesToMarkdown(notes: Note[]): string {
  const groups = new Map<string, Note[]>();
  for (const n of notes) { const k = n.label.trim() || "sin asignatura"; (groups.get(k) ?? groups.set(k, []).get(k)!).push(n); }
  let out = `# Apuntes · ${stamp()}\n`;
  for (const [label, list] of [...groups.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
    out += `\n## ${label}\n`;
    for (const n of list) out += `\n### ${n.title.trim() || "sin título"}\n\n${n.body.trim()}\n`;
  }
  return out;
}

/** Celda CSV segura: comillas escapadas y sin fórmulas (= + - @ al principio abren fórmulas en las hojas de cálculo). */
export function csvCell(s: string): string {
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function journalToCsv(list: JournalEntry[]): string {
  const rows = [["fecha", "animo", "nota"], ...list.map((j) => [j.day, String(j.mood), j.text])];
  return "\ufeff" + rows.map((r) => r.map(csvCell).join(",")).join("\r\n");
}

export const fileStamp = stamp;
