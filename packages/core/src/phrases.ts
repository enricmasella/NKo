import { currentMood, type CareState } from "./care";
import type { ContentBundle } from "./schemas";
import type { Rng } from "./rng";

type Ctx = keyof ContentBundle["phrases"];

/** Elige una frase para el bocadillo según contexto. */
export function pickPhrase(content: ContentBundle, care: CareState, opts: { hour: number; ternura: number; rng: Rng; name: string }): string {
  const mood = currentMood(care);
  let ctx: Ctx = "idle";
  if (mood === "away") ctx = "away";
  else if (mood === "hungry") ctx = "hungry";
  else if (mood === "sleepy" || mood === "sleeping") ctx = "sleepy";
  else if (mood === "dirty") ctx = "dirty";
  else if (opts.ternura < 35 && opts.rng.chance(0.6)) ctx = "lowTernura";
  else if (opts.hour >= 23 || opts.hour < 6) ctx = "night";
  else if (mood === "happy" && opts.rng.chance(0.5)) ctx = "happy";
  else if (opts.rng.chance(0.3)) ctx = "bored";
  const list = content.phrases[ctx] ?? content.phrases.idle ?? ["..."];
  return opts.rng.pick(list).replaceAll("{name}", opts.name);
}
