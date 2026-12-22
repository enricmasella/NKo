/**
 * Apuntar rápido: una línea de texto se convierte en una sola acción.
 * Puro y sin efectos: decide qué hacer; quien llama lo ejecuta.
 *
 *   «nota idea para el TFG»          → nota
 *   «10:30 repasar tema 4 45min»     → bloque de hoy (30 min si no se dice)
 *   «recuérdame en 20 min la ropa»   → recordatorio
 *   «foco» / «foco leer»             → empieza un pomodoro
 *   «ir a tienda»                    → abre ese módulo
 *   «hoy» / «mi día»                 → la nota con lo de hoy
 *   «regar cada día»                 → tarea que se repite (cada día, entre semana, cada semana)
 *   cualquier otra cosa              → tarea
 */
import type { BlockKind, Repeat } from "@nko/core";

export type QuickModule = "care" | "focus" | "deck" | "battle" | "story" | "shop" | "style" | "net";

export type QuickAction =
  | { kind: "task"; title: string; repeat?: Repeat }
  | { kind: "brief" }
  | { kind: "note"; title: string; body: string }
  | { kind: "block"; start: number; mins: number; title: string; block: BlockKind }
  | { kind: "reminder"; text: string; inMin: number }
  | { kind: "focus"; label: string }
  | { kind: "open"; module: QuickModule };

export const QUICK_MAX = 200;

const OPEN: Record<string, QuickModule> = {
  cuidado: "care", enfoque: "focus", foco: "focus", cyberdeck: "deck", deck: "deck", combate: "battle",
  historia: "story", tienda: "shop", estilo: "style", ajustes: "style", opciones: "style", red: "net", amigos: "net",
};

const KIND_WORDS: [RegExp, BlockKind][] = [
  [/\b(estudi\w*|repas\w*|examen|tema|apuntes|leer|lectura|clase)\b/i, "estudio"],
  [/\b(trabaj\w*|reuni[oó]n|informe|correo|llamada|proyecto)\b/i, "trabajo"],
  [/\b(descans\w*|siesta|paseo|comer|cena|almuerzo|deporte|gimnasio)\b/i, "descanso"],
];

const clean = (s: string) => s.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim();

export function parseQuick(raw: string): QuickAction | null {
  const text = clean(raw).slice(0, QUICK_MAX);
  if (!text) return null;

  if (/^(hoy|mi d[ií]a|qu[eé] tengo hoy\??)$/i.test(text)) return { kind: "brief" };

  const note = /^nota[:\s]\s*(.+)$/i.exec(text);
  if (note) { const body = note[1]!.trim(); return { kind: "note", title: body.slice(0, 60), body }; }

  const open = /^(?:ir a|abrir|abre)\s+(\p{L}+)$/iu.exec(text);
  if (open && OPEN[open[1]!.toLowerCase()]) return { kind: "open", module: OPEN[open[1]!.toLowerCase()]! };

  const rem = /^(?:recu[eé]rdame|recordar|aviso)\s+en\s+(\d{1,3})\s*(min|minutos?|h|horas?)\s+(.+)$/i.exec(text);
  if (rem) {
    const n = Number(rem[1]); const mins = /^h/i.test(rem[2]!) ? n * 60 : n;
    if (mins >= 1 && mins <= 24 * 60) return { kind: "reminder", text: rem[3]!.trim(), inMin: mins };
  }

  const focus = /^foco(?:\s+(.+))?$/i.exec(text);
  if (focus) return { kind: "focus", label: (focus[1] ?? "").trim().slice(0, 60) };

  const block = /^(\d{1,2})(?:[:.h](\d{2}))?\s+(.+)$/i.exec(text);
  if (block) {
    const h = Number(block[1]), m = Number(block[2] ?? 0);
    if (h <= 23 && m <= 59) {
      let title = block[3]!; let mins = 30;
      const dur = /\s+(\d{1,3})\s*(min|h)$/i.exec(title);
      if (dur) { const n = Number(dur[1]); const d = dur[2]!.toLowerCase() === "h" ? n * 60 : n; if (d >= 5 && d <= 600) { mins = Math.round(d / 5) * 5; title = title.slice(0, dur.index); } }
      title = title.trim();
      if (title) return { kind: "block", start: h * 60 + Math.round(m / 5) * 5, mins, title: title.slice(0, 80), block: KIND_WORDS.find(([r]) => r.test(title))?.[1] ?? "personal" };
    }
  }

  const rep = /^(.+?)[,\s]+(cada d[ií]a|todos los d[ií]as|a diario|entre semana|cada semana|semanalmente)$/i.exec(text);
  if (rep) return { kind: "task", title: rep[1]!.trim().slice(0, 140), repeat: /^entre/i.test(rep[2]!) ? "weekdays" : /seman/i.test(rep[2]!) ? "weekly" : "daily" };
  return { kind: "task", title: text.slice(0, 120) };
}
