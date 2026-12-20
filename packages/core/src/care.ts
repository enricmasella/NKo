/** Cuidado tipo tamagotchi. Simulación por tiempo: no hay ticks, se calcula con el tiempo transcurrido. */

export interface CareStats {
  /** 100 = lleno, 0 = muerto de hambre. */
  hunger: number;
  energy: number;
  mood: number;
  hygiene: number;
}

export interface CareState {
  stats: CareStats;
  sleeping: boolean;
  /** Si está "de viaje" (descuidada mucho tiempo). Nunca muere. */
  away: boolean;
  /** Momento desde el que todas las stats están por debajo del umbral de abandono. */
  neglectedSince: number | null;
  lastUpdate: number;
}

const HOUR = 3_600_000;

/** Puntos que pierde cada stat por hora (despierta). */
export const DECAY_PER_HOUR: CareStats = { hunger: 4, energy: 3, mood: 3, hygiene: 2 };
/** Mientras duerme: la energía sube y el resto baja más despacio. */
export const SLEEP_ENERGY_PER_HOUR = 12;
export const SLEEP_DECAY_FACTOR = 0.4;
export const NEGLECT_THRESHOLD = 10;
export const AWAY_AFTER_MS = 24 * HOUR;

export const clamp = (v: number, min = 0, max = 100) => Math.max(min, Math.min(max, v));

export function newCare(now: number): CareState {
  return { stats: { hunger: 80, energy: 80, mood: 80, hygiene: 80 }, sleeping: false, away: false, neglectedSince: null, lastUpdate: now };
}

/** Avanza el estado hasta `now`. Puro y determinista. */
export function advanceCare(state: CareState, now: number): CareState {
  const dt = Math.max(0, now - state.lastUpdate);
  if (dt === 0) return state;
  const h = dt / HOUR;
  if (state.away) return { ...state, lastUpdate: now };

  const f = state.sleeping ? SLEEP_DECAY_FACTOR : 1;
  let energy = state.sleeping ? state.stats.energy + SLEEP_ENERGY_PER_HOUR * h : state.stats.energy - DECAY_PER_HOUR.energy * h;
  const stats: CareStats = {
    hunger: clamp(state.stats.hunger - DECAY_PER_HOUR.hunger * f * h),
    energy: clamp(energy),
    mood: clamp(state.stats.mood - DECAY_PER_HOUR.mood * f * h),
    hygiene: clamp(state.stats.hygiene - DECAY_PER_HOUR.hygiene * f * h),
  };
  // Se despierta sola con la energía llena.
  const sleeping = state.sleeping && stats.energy < 100;

  const neglected = Object.values(stats).every((v) => v <= NEGLECT_THRESHOLD);
  let neglectedSince = state.neglectedSince;
  if (neglected && neglectedSince === null) {
    // Momento aproximado en que cruzó el umbral (como mínimo, el inicio de este tramo).
    neglectedSince = state.lastUpdate;
  } else if (!neglected) {
    neglectedSince = null;
  }
  const away = neglectedSince !== null && now - neglectedSince >= AWAY_AFTER_MS;
  return { stats, sleeping, away, neglectedSince, lastUpdate: now };
}

export type CareAction =
  | { type: "feed"; amount?: number }
  | { type: "play" }
  | { type: "clean" }
  | { type: "sleep" }
  | { type: "wake" }
  | { type: "callBack" }
  | { type: "pet" };

/** Aplica una acción de cuidado (el estado ya debe estar avanzado a ese momento). */
export function applyCare(state: CareState, action: CareAction): CareState {
  const s = { ...state.stats };
  switch (action.type) {
    case "feed":
      if (state.away || state.sleeping) return state;
      s.hunger = clamp(s.hunger + (action.amount ?? 25));
      s.mood = clamp(s.mood + 3);
      break;
    case "play":
      if (state.away || state.sleeping || s.energy < 10) return state;
      s.mood = clamp(s.mood + 20);
      s.energy = clamp(s.energy - 10);
      s.hunger = clamp(s.hunger - 5);
      s.hygiene = clamp(s.hygiene - 5);
      break;
    case "clean":
      if (state.away) return state;
      s.hygiene = 100;
      s.mood = clamp(s.mood - 2);
      break;
    case "pet":
      if (state.away) return state;
      s.mood = clamp(s.mood + 5);
      break;
    case "sleep":
      if (state.away) return state;
      return { ...state, sleeping: true };
    case "wake":
      return { ...state, sleeping: false };
    case "callBack":
      if (!state.away) return state;
      return { ...state, away: false, neglectedSince: null, stats: { hunger: 50, energy: 50, mood: 40, hygiene: 50 } };
  }
  return { ...state, stats: s };
}

export type Mood = "happy" | "ok" | "hungry" | "sleepy" | "dirty" | "sad" | "sleeping" | "away";

/** Estado de ánimo dominante para animación y frases. */
export function currentMood(state: CareState): Mood {
  if (state.away) return "away";
  if (state.sleeping) return "sleeping";
  const { hunger, energy, mood, hygiene } = state.stats;
  const low = Math.min(hunger, energy, mood, hygiene);
  if (low >= 70) return "happy";
  if (low >= 40) return "ok";
  if (low === hunger) return "hungry";
  if (low === energy) return "sleepy";
  if (low === hygiene) return "dirty";
  return "sad";
}

/** Efecto del cuidado en combate (ver GAME_DESIGN §1). */
export function careCombatMods(stats: CareStats) {
  return {
    /** Fracción de RAM/energía inicial. */
    battery: 0.5 + stats.hunger / 200,
    /** Acciones del primer turno. */
    firstTurnActions: stats.energy < 20 ? 1 : 2,
    /** Bonus de crítico (moral). */
    moraleCrit: (stats.mood - 50) / 1000,
    /** Probabilidad de glitch por turno. */
    glitch: stats.hygiene < 30 ? 0.12 : stats.hygiene < 60 ? 0.05 : 0.01,
  };
}
