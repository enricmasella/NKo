import { dayKey, needsBreak } from "@nko/core";
import type { useStore } from "./store";

type S = ReturnType<typeof useStore.getState>;

/** Pausas activas que propone la mascota. Cortas, sin material, se hacen en la silla. */
export const EXERCISES = [
  { id: "ojos", name: "Ojos 20-20-20", how: "Mira algo lejano, a unos seis metros, durante 20 segundos. Parpadea despacio.", secs: 20 },
  { id: "cuello", name: "Cuello", how: "Inclina la oreja hacia el hombro, despacio. 15 segundos por lado.", secs: 30 },
  { id: "hombros", name: "Hombros", how: "Súbelos hacia las orejas, aguanta tres segundos y suelta. Diez veces.", secs: 30 },
  { id: "gato", name: "Estírate como un gato", how: "De pie, brazos arriba y espalda larga. Respira hondo tres veces.", secs: 20 },
  { id: "manos", name: "Muñecas y manos", how: "Gira las muñecas hacia los dos lados y abre y cierra las manos.", secs: 20 },
  { id: "agua", name: "Agua", how: "Levántate, ve a por un vaso de agua y bébetelo sin pantalla.", secs: 40 },
] as const;
export type ExerciseId = (typeof EXERCISES)[number]["id"];
export const exercise = (id: string) => EXERCISES.find((e) => e.id === id) ?? EXERCISES[0];

const hm = (ms: number) => { const d = new Date(ms); return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`; };

/**
 * Algo útil que decir ahora (agenda, tareas que vencen, racha, agua, descanso) o null.
 * La usa el bocadillo de la mascota de escritorio antes que las frases sueltas.
 */
export function usefulLine(s: S, now: number): string | null {
  const today = dayKey(new Date(now));
  const soon = s.reminders.find((r) => !r.notified && r.at > now && r.at - now < 2 * 3_600_000);
  if (soon) return `A las ${hm(soon.at)}: ${soon.text}.`;
  const due = s.tasks.filter((t) => !t.done && t.due === today);
  if (due.length) return due.length === 1 ? `Hoy vence «${due[0]!.title}».` : `Hoy vencen ${due.length} tareas. ¿Empezamos por «${due[0]!.title}»?`;
  const late = s.tasks.filter((t) => !t.done && t.due !== null && t.due < today).length;
  if (late) return `Tienes ${late} ${late === 1 ? "tarea atrasada" : "tareas atrasadas"}. Un pomodoro y fuera.`;
  if (needsBreak(s.wellbeing, now) && s.focus.phase !== "focus") return "Llevas un buen rato. ¿Hacemos una pausa activa?";
  const hour = new Date(now).getHours();
  const focusedToday = s.sessions.some((x) => dayKey(new Date(x.start)) === today);
  if (!focusedToday && hour >= 17) {
    const y = new Date(now); y.setDate(y.getDate() - 1);
    if (s.sessions.some((x) => dayKey(new Date(x.start)) === dayKey(y))) return "Aún no hemos hecho foco hoy. Un bloque y la racha sigue.";
  }
  const water = s.wellbeing.water[today] ?? 0;
  if (hour >= 12 && water < Math.floor(s.wellbeing.waterGoal / 3)) return `Solo ${water} ${water === 1 ? "vaso" : "vasos"} de agua hoy. Bebe un poco.`;
  return null;
}
