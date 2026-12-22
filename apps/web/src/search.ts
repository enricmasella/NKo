/** Buscar en lo que has apuntado: tareas, apuntes, avisos, cuenta atrás, diario y tarjetas. Puro: recibe los datos y devuelve qué abrir. */
export type HitKind = "task" | "note" | "reminder" | "countdown" | "journal" | "card";
export interface Hit { kind: HitKind; id: string; title: string; hint: string; tab: string }
export interface SearchData {
  tasks: { id: string; title: string; done: boolean }[]; notes: { id: string; title: string; body: string; label: string }[]; reminders: { id: string; text: string }[];
  countdowns: { id: string; title: string; day: string }[]; journal: { day: string; text: string }[]; cards: { id: string; deck: string; front: string; back: string }[];
}

export const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** Trozo del texto alrededor de lo encontrado. */
function around(text: string, words: string[]): string {
  const flat = text.replace(/\s+/g, " ").trim(), at = Math.max(0, plain(flat).indexOf(words[0]!)), from = Math.max(0, at - 24);
  return (from ? "…" : "") + flat.slice(from, from + 72) + (flat.length > from + 72 ? "…" : "");
}

export function searchAll(d: SearchData, q: string, max = 6): Hit[] {
  const words = plain(q).split(/\s+/).filter(Boolean); if (!words.length || plain(q).trim().length < 2) return [];
  const out: (Hit & { s: number })[] = [];
  // Todas las palabras tienen que estar; puntúa más si están en el título y al principio.
  const add = (h: Hit, title: string, rest = "", minus = 0) => { const t = plain(title), all = t + " " + plain(rest); if (!words.every((w) => all.includes(w))) return; out.push({ ...h, s: (t.startsWith(words[0]!) ? 3 : 0) + (words.every((w) => t.includes(w)) ? 2 : 0) - minus }); };
  for (const t of d.tasks) add({ kind: "task", id: t.id, title: t.title, hint: t.done ? "tarea hecha" : "tarea", tab: "tasks" }, t.title, "", t.done ? 6 : 0);
  for (const n of d.notes) add({ kind: "note", id: n.id, title: n.title || "sin título", hint: n.body ? around(n.body, words) : "apunte", tab: "notes" }, n.title, `${n.body} ${n.label}`);
  for (const r of d.reminders) add({ kind: "reminder", id: r.id, title: r.text, hint: "aviso", tab: "agenda" }, r.text);
  for (const c of d.countdowns) add({ kind: "countdown", id: c.id, title: c.title, hint: `cuenta atrás, ${c.day}`, tab: "agenda" }, c.title);
  for (const j of d.journal) if (j.text) add({ kind: "journal", id: j.day, title: around(j.text, words), hint: `diario, ${j.day}`, tab: "journal" }, "", j.text);
  for (const c of d.cards) add({ kind: "card", id: c.id, title: c.front, hint: `tarjeta de ${c.deck}`, tab: "cards" }, c.front, `${c.back} ${c.deck}`);
  return out.sort((a, b) => b.s - a.s).slice(0, max).map(({ s: _, ...h }) => { void _; return h; });
}
