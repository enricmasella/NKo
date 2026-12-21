/* Tarjetas de estudio (sistema Leitner) y diario de ánimo. Lógica pura, sin estado global. */

export interface Card { id: string; deck: string; front: string; back: string; box: number; due: string; reviews: number; lapses: number }
export interface JournalEntry { day: string; mood: 1 | 2 | 3 | 4 | 5; text: string }

/** Días hasta el siguiente repaso según la caja (1-5). La caja 5 se repasa al mes. */
export const BOX_DAYS = [0, 1, 2, 4, 9, 30] as const;
export const MAX_BOX = 5;

const addDays = (day: string, n: number) => {
  const d = new Date(day + "T12:00:00");
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

export function newCard(id: string, deck: string, front: string, back: string, today: string): Card {
  return { id, deck: deck.trim().slice(0, 40) || "general", front: front.trim().slice(0, 300), back: back.trim().slice(0, 600), box: 1, due: today, reviews: 0, lapses: 0 };
}

/** Acierto: sube una caja. Fallo: vuelve a la 1 y toca hoy otra vez (se repite al final de la sesión). */
export function reviewCard(c: Card, knew: boolean, today: string): Card {
  const box = knew ? Math.min(MAX_BOX, c.box + 1) : 1;
  return { ...c, box, due: knew ? addDays(today, BOX_DAYS[box]!) : today, reviews: c.reviews + 1, lapses: c.lapses + (knew ? 0 : 1) };
}

/** Tarjetas que tocan hoy (o atrasadas), primero las de caja baja y las más atrasadas. */
export function dueCards(cards: Card[], today: string, deck?: string): Card[] {
  return cards
    .filter((c) => c.due <= today && (!deck || c.deck === deck))
    .sort((a, b) => a.box - b.box || a.due.localeCompare(b.due));
}

export function deckStats(cards: Card[], today: string) {
  const m = new Map<string, { total: number; due: number; mastered: number }>();
  for (const c of cards) {
    const s = m.get(c.deck) ?? { total: 0, due: 0, mastered: 0 };
    s.total++;
    if (c.due <= today) s.due++;
    if (c.box >= 4) s.mastered++;
    m.set(c.deck, s);
  }
  return [...m.entries()].map(([deck, s]) => ({ deck, ...s })).sort((a, b) => b.due - a.due || a.deck.localeCompare(b.deck));
}

/** Importar tarjetas desde texto: una por línea, "pregunta ; respuesta" (también tabulador o " - "). */
export function parseCardLines(text: string, max = 500): { front: string; back: string }[] {
  const out: { front: string; back: string }[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const m = line.split(/\t|\s;\s|;|\s-\s/);
    if (m.length < 2) continue;
    const front = m[0]!.trim(), back = m.slice(1).join(" ").trim();
    if (front && back) out.push({ front, back });
    if (out.length >= max) break;
  }
  return out;
}

/** Guarda la entrada del día (una por día; la última gana). Mantiene como mucho 2 años. */
export function upsertJournal(list: JournalEntry[], e: JournalEntry): JournalEntry[] {
  const next = list.filter((x) => x.day !== e.day);
  next.push({ day: e.day, mood: e.mood, text: e.text.trim().slice(0, 280) });
  return next.sort((a, b) => a.day.localeCompare(b.day)).slice(-730);
}

/** Media de ánimo de los últimos n días con entrada, o null. */
export function moodAverage(list: JournalEntry[], today: string, days = 7): number | null {
  const from = addDays(today, -(days - 1));
  const xs = list.filter((x) => x.day >= from && x.day <= today);
  return xs.length ? xs.reduce((a, x) => a + x.mood, 0) / xs.length : null;
}

/* ---------- Cuentas atrás (exámenes, entregas) ---------- */
export interface Countdown { id: string; title: string; day: string }

/** Días enteros de hoy a la fecha (0 = hoy, negativo = ya pasó). */
export function daysUntil(day: string, today: string): number {
  const a = new Date(today + "T12:00:00").getTime(), b = new Date(day + "T12:00:00").getTime();
  return Math.round((b - a) / 864e5);
}

/** Las que quedan (hoy incluido), de la más cercana a la más lejana. */
export function upcomingCountdowns(list: Countdown[], today: string): (Countdown & { days: number })[] {
  return list.map((c) => ({ ...c, days: daysUntil(c.day, today) })).filter((c) => c.days >= 0).sort((a, b) => a.days - b.days);
}

export function editCard(c: Card, front: string, back: string): Card {
  return { ...c, front: front.trim().slice(0, 300) || c.front, back: back.trim().slice(0, 600) || c.back };
}
