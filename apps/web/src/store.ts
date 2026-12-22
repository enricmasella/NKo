import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import {
  advancePet, applyEvent, needsBreak, parseGhost, applyBoons, getNode, createBattle, dayKey, DEFAULT_FOCUS, enemyFighter, focusReward, newFocus, newPet, newTask, setTaskDone, setGoal, goalReached, type Goal, newWellbeing,
  pauseFocus, playRound, resumeFocus, startFocus, stopFocus, tickFocus, toggleHabit,
  type Action, type BattleState, type EventEnvelope, type FighterInput, type FocusSession, type FocusSettings, type FocusState,
  type GhostCard, type Habit, type Card, type JournalEntry, type Countdown, type DayBlock, type SleepEntry, type NightRoutine, DEFAULT_NIGHT, cleanNight, upsertSleep, type BlockKind, BLOCK_KINDS, copyPlan, editCard as editCardCore, newCard, reviewCard as reviewCardCore, upsertJournal, type PetEvent, type PetState, type SpeciesId, type Task, type Wellbeing,
} from "@nko/core";
import { content } from "./content";
import { DEFAULT_LOOK, MAX_OUTFITS, cleanLook, cleanOutfits, type Look, type Outfit } from "./look";
import { uid } from "./ids";
import { cleanList, isValidPet } from "./save";
import { EXERCISES } from "./coach";
import { cancelLocal, scheduleLocal } from "./native";

export interface Note { id: string; title: string; body: string; label: string; updatedAt: number }
export interface Reminder { id: string; text: string; at: number; notified: boolean }
/** Id numérico estable para el aviso nativo de un recordatorio (1 está reservado al pomodoro). */
const nativeId = (id: string) => 1000 + ([...id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 7) >>> 0) % 1_000_000;

export type Module = "care" | "focus" | "deck" | "battle" | "story" | "shop" | "style" | "net";

export interface Toast { id: string; text: string; tone: "ok" | "warn" | "info" }

interface BattleSession { state: BattleState; enemyId: string | null; storyNode: string | null; rewarded: boolean; ghost?: boolean; coat?: string; /** ventaja ganada en la historia */ boon?: string }

/** Escena de cuidado abierta: comer, bañar o jugar. */
export type CareMode = "eat" | "bath" | "play";
const ARCADE_DAILY = 45;

interface Data {
  deviceId: string;
  pet: PetState | null;
  look: Look;
  /** Victorias y medallas (máscara de bits) contra cada rival. */
  arena: Record<string, { won: number; medals: number }>;
  /** Comidas que ya ha probado (y por tanto se sabe si le gustan). */
  tasted: string[];
  /** Juegos del patio: récords y créditos ganados hoy (con tope). */
  arcade: { best: Partial<Record<"ball" | "rain", number>>; day: string; paid: number };
  events: EventEnvelope[];
  focus: FocusState;
  focusSettings: FocusSettings;
  sessions: FocusSession[];
  tasks: Task[];
  habits: Habit[];
  wellbeing: Wellbeing;
  settings: { sound: boolean; reducedMotion: boolean; talkative: number; notifications: boolean; realWeather: boolean };
  rivals: GhostCard[];
  notes: Note[];
  reminders: Reminder[];
  cards: Card[];
  journal: JournalEntry[];
  countdowns: Countdown[];
  blocks: DayBlock[];
  night: NightRoutine;
  sleepLog: SleepEntry[];
  goals: Goal[];
  outfits: Outfit[];
  /** Primeros pasos: lo hecho, y si la nota ya está cerrada. */
  first: { done: FirstStep[]; closed: boolean };
}

export type FirstStep = "comer" | "foco" | "apuntar" | "estilo";
export const FIRST_STEPS: FirstStep[] = ["comer", "foco", "apuntar", "estilo"];

interface UI {
  module: Module;
  /** Panel del módulo abierto (la habitación queda detrás). */
  panel: boolean;
  toasts: Toast[];
  bubble: { text: string; until: number } | null;
  battle: BattleSession | null;
  /** Historia en marcha a pantalla completa (no se guarda; el punto por donde va, sí). */
  tale: boolean;
  careMode: CareMode | null;
  /** Derrotas seguidas en cada pelea de la historia: a la siguiente se empieza con ayuda. */
  stumbles: Record<string, number>;
  /** Pausa activa en curso (no se guarda). */
  coach: { id: string; startedAt: number | null } | null;
  lastCoachOffer: number;
  /** Prenda que se está probando en la tienda (no se guarda). */
  trying: string | null;
}

interface Actions {
  adopt(name: string, species: SpeciesId, coat: string): void;
  dispatch(event: PetEvent): boolean;
  tick(now: number): void;
  setModule(m: Module): void;
  closePanel(): void;
  offerCoach(id?: string): void;
  beginCoach(): void;
  endCoach(done: boolean): void;
  toast(text: string, tone?: Toast["tone"]): void;
  dismissToast(id: string): void;
  say(text: string, ms?: number): void;
  setLook(patch: Partial<Look>): void;
  setSettings(patch: Partial<Data["settings"]>): void;
  // enfoque
  focusStart(label?: string, taskId?: string | null): void;
  focusPause(): void;
  focusResume(): void;
  focusStop(): void;
  setFocusSettings(patch: Partial<FocusSettings>): void;
  tryOn(id: string | null): void;
  firstStep(k: FirstStep): void;
  closeFirst(): void;
  saveOutfit(name: string): void;
  wearOutfit(id: string): void;
  removeOutfit(id: string): void;
  putGoal(label: string, minutes: number): void;
  removeGoal(label: string): void;
  addTask(title: string, extra?: Partial<Task>): void;
  updateTask(id: string, patch: Partial<Task>): void;
  removeTask(id: string): void;
  addHabit(name: string, icon: string): void;
  toggleHabitToday(id: string): void;
  removeHabit(id: string): void;
  addCards(deck: string, items: { front: string; back: string }[]): number;
  reviewCard(id: string, knew: boolean): void;
  removeCard(id: string): void;
  removeDeck(deck: string): void;
  editCard(id: string, front: string, back: string): void;
  addCountdown(title: string, day: string): void;
  removeCountdown(id: string): void;
  addBlock(b: { day: string; start: number; mins: number; title: string; kind: BlockKind }): void;
  toggleBlock(id: string): void;
  removeBlock(id: string): void;
  moveBlock(id: string, start: number): void;
  copyYesterday(day: string, from: string): number;
  setNight(p: Partial<NightRoutine>): void;
  logSleep(e: SleepEntry): void;
  saveJournal(mood: JournalEntry["mood"], text: string): void;
  drinkWater(delta?: number): void;
  tookBreak(): void;
  // combate
  startBattle(enemyId: string, storyNode?: string | null, opponent?: FighterInput, coat?: string): void;
  recordFight(enemyId: string, medals: number): number;
  openCare(m: CareMode): void;
  closeCare(): void;
  learnTaste(id: string): void;
  /** Cierra una partida: ánimo, vínculo y créditos (con tope diario). */
  finishGame(game: "ball" | "rain", score: number): { paid: number; record: boolean };
  openTale(): void;
  closeTale(): void;
  battleRound(actions?: Action[]): void;
  battleAuto(): void;
  endBattle(): void;
  resetAll(): void;
  addRival(card: GhostCard): void;
  removeRival(name: string): void;
  saveNote(note: Partial<Note> & { id?: string }): string;
  removeNote(id: string): void;
  addReminder(text: string, at: number): void;
  removeReminder(id: string): void;
}

export type Store = Data & UI & Actions;

const initialData = (): Data => ({
  deviceId: uid("dev_"),
  pet: null,
  look: DEFAULT_LOOK,
  events: [],
  focus: newFocus(),
  focusSettings: DEFAULT_FOCUS,
  sessions: [],
  tasks: [],
  habits: [],
  wellbeing: newWellbeing(Date.now()),
  arena: {},
  tasted: [],
  arcade: { best: {}, day: "", paid: 0 },
  settings: { sound: true, reducedMotion: false, talkative: 2, notifications: true, realWeather: false },
  rivals: [],
  notes: [],
  reminders: [],
  cards: [],
  journal: [],
  countdowns: [],
  blocks: [],
  night: DEFAULT_NIGHT,
  sleepLog: [],
  goals: [],
  outfits: [],
  first: { done: [], closed: false },
});

const MAX_EVENTS = 1000;
const IS_OVERLAY = typeof location !== "undefined" && location.hash.startsWith("#overlay");
const readOnly: Storage = { getItem: (k) => localStorage.getItem(k), setItem: () => {}, removeItem: () => {}, clear: () => {}, key: () => null, length: 0 };

export const playerFighter = (pet: PetState): FighterInput => ({
  id: pet.id, name: pet.name, species: pet.species, level: pet.level, build: pet.build, care: pet.care.stats, strategy: "balanced",
});

export const useStore = create<Store>()(
  persist(
    (set, get) => ({
      ...initialData(),
      module: "care",
      panel: false,
      toasts: [],
      bubble: null,
      battle: null,
      tale: false,
      careMode: null,
      stumbles: {},
      coach: null,
      lastCoachOffer: Date.now(), trying: null,

      adopt(name, species, coat) {
        const now = Date.now();
        const pet = newPet({ id: uid("pet_"), name: name.trim().slice(0, 20) || "NKo", species, coat, now });
        set({ pet, events: [], module: "care" });
        get().say(`¡Hola! Soy ${pet.name}. Este aparato es ahora nuestra casa.`, 6000);
      },

      dispatch(event) {
        const { pet, deviceId } = get();
        if (!pet) return false;
        const env: EventEnvelope = { id: uid("ev_"), petId: pet.id, deviceId, ts: Date.now(), event };
        const r = applyEvent(pet, env, content);
        if (!r.ok) {
          get().toast(REASONS[r.reason] ?? "no se puede", "warn");
          return false;
        }
        set((s) => ({ pet: r.pet, events: [...s.events, env].slice(-MAX_EVENTS) }));
        if (event.type === "use") get().firstStep("comer");
        if (event.type === "recolor") get().firstStep("estilo");
        return true;
      },

      tick(now) {
        const s = get();
        if (s.pet) set({ pet: advancePet(s.pet, now) });
        const r = tickFocus(s.focus, s.focusSettings, now, () => uid("fs_"));
        if (r.changed) {
          set({ focus: r.state });
          if (r.completed) {
            const done = r.completed;
            const goal = goalReached(s.goals, s.sessions, done, new Date(now));
            set((st) => ({
              sessions: [...st.sessions, done].slice(-2000),
              tasks: st.tasks.map((t) => (t.id === done.taskId ? { ...t, pomos: t.pomos + 1 } : t)),
            }));
            const rw = focusReward(done.minutes);
            get().dispatch({ type: "reward", credits: rw.credits, xp: rw.xp });
            get().dispatch({ type: "care", action: { type: "pet" } });
            emitReact("jump");
            get().say(goal ? `¡Meta de ${goal.label} cumplida! Esta semana, ${Math.round(goal.minutes / 6) / 10} h.` : `¡${done.minutes} min de foco! +${rw.credits} créditos. Toca descanso.`, goal ? 9000 : 7000);
            if (!get().coach) get().offerCoach();
            notify("NKo", `Pomodoro completado. Descansa ${r.state.phase === "longBreak" ? s.focusSettings.longMin : s.focusSettings.shortMin} min.`);
          } else {
            get().say("Descanso terminado. ¿Otro bloque?", 5000);
            notify("NKo", "Se acabó el descanso.");
          }
        }
        const due = s.reminders.filter((x) => !x.notified && x.at <= now);
        if (due.length) {
          set((st) => ({ reminders: st.reminders.map((x) => (due.some((d) => d.id === x.id) ? { ...x, notified: true } : x)) }));
          for (const d of due) { get().say(`Te recuerdo: ${d.text}`, 9000); get().toast(`recordatorio: ${d.text}`, "info"); notify("NKo", d.text); }
        }
        if (!s.coach && s.pet && s.focus.phase === "idle" && now - s.lastCoachOffer > 25 * 60_000 && needsBreak(s.wellbeing, now)) get().offerCoach();
        if (s.bubble && s.bubble.until < now) set({ bubble: null });
      },

      saveNote(n) {
        const id = n.id ?? uid("nt_");
        set((s) => {
          const prev = s.notes.find((x) => x.id === id);
          const note: Note = { id, title: (n.title ?? prev?.title ?? "").slice(0, 80), body: (n.body ?? prev?.body ?? "").slice(0, 20000), label: (n.label ?? prev?.label ?? "").slice(0, 40), updatedAt: Date.now() };
          return { notes: [note, ...s.notes.filter((x) => x.id !== id)].slice(0, 300) };
        });
        return id;
      },
      removeNote: (id) => set((s) => ({ notes: s.notes.filter((x) => x.id !== id) })),
      addReminder(text, at) {
        if (!text.trim() || !Number.isFinite(at)) return;
        const rem: Reminder = { id: uid("rm_"), text: text.trim().slice(0, 120), at, notified: at <= Date.now() };
        set((s) => ({ reminders: [...s.reminders, rem].sort((a, b) => a.at - b.at).slice(-200) }));
        if (!rem.notified) void scheduleLocal(nativeId(rem.id), "NKo", rem.text, new Date(at));
        get().say("Apuntado. Ya te aviso yo.", 3000);
      },
      removeReminder(id) { void cancelLocal(nativeId(id)); set((s) => ({ reminders: s.reminders.filter((x) => x.id !== id) })); },

      setModule: (module) => set({ module, panel: true }),
      closePanel: () => set({ panel: false }),
      offerCoach(id) {
        const pickId = id ?? EXERCISES[Math.floor(Math.random() * EXERCISES.length)]!.id;
        set({ coach: { id: pickId, startedAt: null }, lastCoachOffer: Date.now() });
      },
      beginCoach: () => set((s) => (s.coach ? { coach: { ...s.coach, startedAt: Date.now() } } : {})),
      endCoach(done) {
        const c = get().coach;
        set({ coach: null });
        if (!done || !c) return;
        get().tookBreak();
        if (c.id === "agua") get().drinkWater(1);
        get().dispatch({ type: "reward", xp: 3 });
        emitReact("jump");
        get().say(pick(["¡Así me gusta! Cuerpo y cabeza a la par.", "Hecho. Ya puedo volver a vigilar el reloj.", "Qué bien sienta. Gracias por hacerlo conmigo."]), 4000);
      },
      toast(text, tone = "info") {
        const t = { id: uid("t_"), text, tone };
        set((s) => ({ toasts: [...s.toasts.slice(-3), t] }));
        setTimeout(() => get().dismissToast(t.id), 3200);
      },
      dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
      say: (text, ms = 4500) => set({ bubble: { text, until: Date.now() + ms } }),
      setLook: (patch) => { set((s) => ({ look: { ...s.look, ...patch } })); get().firstStep("estilo"); },
      setSettings: (patch) => set((s) => ({ settings: { ...s.settings, ...patch } })),

      focusStart(label, taskId) {
        set((s) => ({ focus: startFocus(s.focus, Date.now(), { label, taskId }) }));
        void scheduleLocal(1, "NKo", "Pomodoro completado. Toca descanso.", new Date(Date.now() + get().focusSettings.focusMin * 60_000));
        get().say("Modo foco. Me quedo calladita.", 3500);
        get().firstStep("foco");
      },
      focusPause: () => { void cancelLocal(1); set((s) => ({ focus: pauseFocus(s.focus, Date.now()) })); },
      focusResume: () => set((s) => ({ focus: resumeFocus(s.focus, Date.now()) })),
      focusStop: () => { void cancelLocal(1); set((s) => ({ focus: stopFocus(s.focus) })); },
      setFocusSettings: (patch) => set((s) => ({ focusSettings: sanitizeFocus({ ...s.focusSettings, ...patch }) })),
      tryOn: (id) => { if (get().trying !== id) { set({ trying: id }); if (id) emitReact("jump"); } },
      firstStep(k) {
        const f = get().first; if (f.closed || f.done.includes(k)) return;
        const done = [...f.done, k], all = done.length === FIRST_STEPS.length; set({ first: { done, closed: all } });
        if (all) { get().dispatch({ type: "reward", credits: 40, xp: 10 }); setTimeout(() => get().say("Ya te sabes la casa. Toma, 40 créditos para algo bonito.", 7000), 1200); }
      },
      closeFirst: () => set((s) => ({ first: { ...s.first, closed: true } })),
      saveOutfit: (name) => set((s) => { const { hat, neck, eyes, body, ears, dye } = s.look; return { outfits: [...s.outfits, { id: uid("of_"), name: name.trim().slice(0, 24) || `conjunto ${s.outfits.length + 1}`, hat, neck, eyes, body, ears, dye }].slice(-MAX_OUTFITS) }; }),
      // Solo se pone lo que tienes: un conjunto recibido en un paquete no regala ropa.
      wearOutfit: (id) => set((s) => {
        const o = s.outfits.find((x) => x.id === id); if (!o || !s.pet) return s;
        const own = (i: string | null) => (i && (s.pet!.inventory[i] ?? 0) > 0 ? i : null);
        return { look: { ...s.look, hat: own(o.hat), neck: own(o.neck), eyes: own(o.eyes), body: own(o.body), ears: own(o.ears), dye: o.dye } };
      }),
      removeOutfit: (id) => set((s) => ({ outfits: s.outfits.filter((o) => o.id !== id) })),
      putGoal: (label, minutes) => set((s) => ({ goals: setGoal(s.goals, label, minutes) })),
      removeGoal: (label) => set((s) => ({ goals: s.goals.filter((g) => g.label !== label) })),
      addTask(title, extra) {
        if (!title.trim()) return;
        get().firstStep("apuntar");
        set((s) => ({ tasks: [...s.tasks, newTask(uid("tk_"), title, Date.now(), extra)].slice(-500) }));
      },
      updateTask(id, patch) {
        const before = get().tasks.find((t) => t.id === id);
        const { done, ...rest } = patch;
        set((s) => { const tasks = s.tasks.map((t) => (t.id === id ? { ...t, ...rest } : t)); return { tasks: (done === undefined ? tasks : setTaskDone(tasks, id, done, Date.now(), () => uid("tk_"))).slice(-500) }; });
        if (before && !before.done && patch.done) {
          get().dispatch({ type: "reward", credits: 5, xp: 5 });
          emitReact("pet");
          get().say(pick(["¡Una menos!", "Tachada. Qué gusto.", "+5 créditos. Sigue así."]), 3000);
        }
      },
      removeTask: (id) => set((s) => ({ tasks: s.tasks.filter((t) => t.id !== id) })),
      addHabit(name, icon) {
        if (!name.trim()) return;
        set((s) => ({ habits: [...s.habits, { id: uid("hb_"), name: name.trim().slice(0, 40), icon, days: [0, 1, 2, 3, 4, 5, 6], log: [] }].slice(-50) }));
      },
      toggleHabitToday(id) {
        const day = dayKey(new Date());
        const h = get().habits.find((x) => x.id === id);
        const wasDone = h?.log.includes(day);
        set((s) => ({ habits: s.habits.map((x) => (x.id === id ? toggleHabit(x, day) : x)) }));
        if (h && !wasDone) get().dispatch({ type: "reward", credits: 3, xp: 3 });
      },
      removeHabit: (id) => set((s) => ({ habits: s.habits.filter((h) => h.id !== id) })),
      addCards(deck, items) {
        const today = dayKey(new Date());
        const room = Math.max(0, 2000 - get().cards.length); // tope: 2000 tarjetas
        const add = items.slice(0, room).map((x) => newCard(uid("cd_"), deck, x.front, x.back, today)).filter((c) => c.front && c.back);
        if (add.length) set((s) => ({ cards: [...s.cards, ...add] }));
        if (add.length < items.length) get().toast("has llegado al máximo de tarjetas", "warn");
        return add.length;
      },
      reviewCard(id, knew) {
        const today = dayKey(new Date());
        const c = get().cards.find((x) => x.id === id);
        if (!c) return;
        set((s) => ({ cards: s.cards.map((x) => (x.id === id ? reviewCardCore(x, knew, today) : x)) }));
        // Una tarjeta que sube a la caja de dominadas da un poco de experiencia (sin créditos: no se puede farmear).
        if (knew && c.box === 3) get().dispatch({ type: "reward", credits: 0, xp: 1 });
      },
      removeCard: (id) => set((s) => ({ cards: s.cards.filter((c) => c.id !== id) })),
      editCard: (id, front, back) => set((s) => ({ cards: s.cards.map((c) => (c.id === id ? editCardCore(c, front, back) : c)) })),
      addCountdown(title, day) {
        if (!title.trim() || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return;
        set((s) => ({ countdowns: [...s.countdowns, { id: uid("cu_"), title: title.trim().slice(0, 60), day }].slice(-30) }));
      },
      removeCountdown: (id) => set((s) => ({ countdowns: s.countdowns.filter((c) => c.id !== id) })),
      addBlock({ day, start, mins, title, kind }) {
        if (!title.trim() || !/^\d{4}-\d{2}-\d{2}$/.test(day) || !Number.isInteger(start) || start < 0 || start > 1439) return;
        const m = Math.max(5, Math.min(600, Math.round(mins)));
        const k = BLOCK_KINDS.includes(kind) ? kind : "personal";
        // Se guardan los 60 últimos días como mucho (unos 1500 bloques).
        set((s) => ({ blocks: [...s.blocks, { id: uid("bl_"), day, start, mins: Math.min(m, 1440 - start), title: title.trim().slice(0, 60), kind: k, done: false }].slice(-1500) }));
      },
      toggleBlock(id) {
        const b = get().blocks.find((x) => x.id === id);
        if (!b) return;
        set((s) => ({ blocks: s.blocks.map((x) => (x.id === id ? { ...x, done: !x.done } : x)) }));
        if (!b.done && get().pet) get().say(pickDone(b.title));
      },
      removeBlock: (id) => set((s) => ({ blocks: s.blocks.filter((b) => b.id !== id) })),
      moveBlock: (id, start) => set((s) => ({ blocks: s.blocks.map((b) => (b.id === id ? { ...b, start: Math.max(0, Math.min(1440 - b.mins, Math.round(start / 5) * 5)) } : b)) })),
      setNight: (p) => set((s) => ({ night: cleanNight({ ...s.night, ...p }) })),
      logSleep(e) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(e.day) || ![1, 2, 3].includes(e.feel) || !Number.isFinite(e.hours)) return;
        const first = !get().sleepLog.some((x) => x.day === e.day);
        set((s) => ({ sleepLog: upsertSleep(s.sleepLog, e) }));
        if (first && get().pet) get().say(e.feel === 1 ? "Vaya. Hoy vamos con calma, ¿vale?" : e.feel === 3 ? "¡Así da gusto empezar el día!" : "Apuntado. Buenos días.", 4000);
      },
      copyYesterday(day, from) {
        const add = copyPlan(get().blocks, from, day, () => uid("bl_"));
        if (add.length) set((s) => ({ blocks: [...s.blocks, ...add].slice(-1500) }));
        return add.length;
      },
      removeDeck: (deck) => set((s) => ({ cards: s.cards.filter((c) => c.deck !== deck) })),
      saveJournal(mood, text) {
        const day = dayKey(new Date());
        const first = !get().journal.some((j) => j.day === day);
        set((s) => ({ journal: upsertJournal(s.journal, { day, mood, text }) }));
        if (first) {
          get().dispatch({ type: "reward", credits: 2, xp: 2 });
          get().say(mood <= 2 ? pick(["Gracias por contármelo. Hoy vamos despacio.", "Día gris. Me quedo cerca."]) : mood >= 4 ? pick(["¡Así me gusta!", "Apuntado. Buen día."]) : "Apuntado.", 3000);
        }
      },
      drinkWater(delta = 1) {
        const day = dayKey(new Date());
        set((s) => {
          const cur = s.wellbeing.water[day] ?? 0;
          return { wellbeing: { ...s.wellbeing, water: { ...s.wellbeing.water, [day]: Math.max(0, Math.min(30, cur + delta)) } } };
        });
        if (delta > 0) get().say(pick(["Glu glu. Bien hecho.", "Hidratación +1.", "Yo también quiero agua… de refrigerante."]), 2500);
      },
      tookBreak: () => set((s) => ({ wellbeing: { ...s.wellbeing, lastBreak: Date.now() } })),

      startBattle(enemyId, storyNode = null, opponent, coat) {
        const pet = get().pet;
        if (!pet) return;
        if (pet.care.away) return get().toast("está de viaje", "warn");
        if (pet.care.sleeping) return get().toast("está durmiendo", "warn");
        const enemy = content.enemies.find((e) => e.id === enemyId);
        const foe = opponent ?? (enemy ? enemyFighter(enemy, content) : null);
        if (!foe) return;
        const seed = crypto.getRandomValues(new Uint32Array(1))[0]!;
        const nd = storyNode ? getNode(content, pet.story.chapter, storyNode) : undefined, fell = storyNode ? get().stumbles[storyNode] ?? 0 : 0, boons: { give: "momentum" | "revealed" | "shield"; n?: number; text: string }[] = (nd?.boons ?? []).filter((x) => pet.story.flags.includes(x.flag));
        if (fell) boons.push({ give: "momentum", n: Math.min(3, fell), text: "Has aprendido de la última vez: empiezas con impulso." }); if (fell > 1) boons.push({ give: "revealed", text: "Ya le conoces: ves todo lo que prepara." });
        set({ battle: { state: applyBoons(createBattle(playerFighter(pet), foe, seed, content), boons), boon: boons.map((x) => x.text).join(" ") || undefined, enemyId, storyNode, rewarded: false, ghost: !!opponent, coat: coat ?? enemy?.coat }, module: storyNode ? "story" : opponent ? "net" : "battle" });
      },
      battleRound(actions) {
        const b = get().battle;
        if (!b || b.state.done) return;
        const state = playRound(b.state, content, actions ? { a: actions } : {});
        set({ battle: { ...b, state } });
        if (state.done && !b.rewarded) {
          const won = state.winner === 0;
          get().dispatch({ type: "battleResult", won });
          set({ battle: { ...b, state, rewarded: true } });
          emitReact(won ? "jump" : "hit");
          get().say(pick(content.phrases[won ? "battleWin" : "battleLose"] ?? ["gg"]), 4000);
        }
      },
      battleAuto() {
        const b = get().battle;
        if (!b) return;
        let state = b.state;
        while (!state.done) state = playRound(state, content);
        set({ battle: { ...b, state } });
        if (!b.rewarded) {
          const won = state.winner === 0;
          get().dispatch({ type: "battleResult", won });
          set({ battle: { ...b, state, rewarded: true } });
          emitReact(won ? "jump" : "hit");
        }
      },
      endBattle() { const b = get().battle; if (b?.storyNode && b.state.done) { const n = b.storyNode, k = b.state.winner === 0 ? 0 : (get().stumbles[n] ?? 0) + 1; set((s) => ({ stumbles: { ...s.stumbles, [n]: k } })); } set({ battle: null }); },
      openCare(m) { const pet = get().pet; if (!pet) return; if (pet.care.away) return get().toast("está de viaje", "warn"); if (pet.care.sleeping) return get().toast("está durmiendo", "warn"); set({ careMode: m }); },
      closeCare: () => set({ careMode: null }),
      learnTaste: (id) => set((s) => (s.tasted.includes(id) ? s : { tasted: [...s.tasted, id].slice(-40) })),
      finishGame(game, score) {
        const day = dayKey(new Date()), a = get().arcade, had = a.day === day ? a.paid : 0, paid = Math.max(0, Math.min(15, Math.floor(score / 2), ARCADE_DAILY - had)), record = score > (a.best[game] ?? 0);
        set({ arcade: { best: record ? { ...a.best, [game]: score } : a.best, day, paid: had + paid } });
        get().dispatch({ type: "care", action: { type: "play" } }); get().dispatch({ type: "bond", way: "play" }); if (paid) get().dispatch({ type: "reward", credits: paid });
        return { paid, record };
      },
      openTale() { const pet = get().pet; if (!pet) return; if (pet.care.away) return get().toast("está de viaje", "warn"); if (pet.care.sleeping) return get().toast("está durmiendo", "warn"); set({ tale: true, module: "story" }); },
      closeTale: () => set({ tale: false }),
      recordFight(enemyId, medals) {
        const had = get().arena[enemyId] ?? { won: 0, medals: 0 }, fresh = medals & ~had.medals, n = [1, 2, 4].filter((b) => fresh & b).length;
        set((s) => ({ arena: { ...s.arena, [enemyId]: { won: had.won + (medals & 1), medals: had.medals | medals } } }));
        if (n) get().dispatch({ type: "reward", credits: n * 15 });
        return n * 15;
      },
      addRival: (card) => set((s) => ({ rivals: [...s.rivals.filter((r) => r.name !== card.name), card].slice(-30) })),
      removeRival: (name) => set((s) => ({ rivals: s.rivals.filter((r) => r.name !== name) })),
      resetAll: () => set({ ...initialData(), battle: null, bubble: null, module: "care" }),
    }),
    {
      name: "nko:v1",
      version: 1,
      // La ventana overlay solo lee: nunca escribe, para no pisar el estado de la ventana principal.
      storage: createJSONStorage(() => (IS_OVERLAY ? readOnly : localStorage)),
      partialize: (s) => {
        const { module, panel, toasts, bubble, battle, tale, careMode, stumbles, coach, lastCoachOffer, trying, ...rest } = s;
        void trying;
        void module; void panel; void coach; void lastCoachOffer; void toasts; void bubble; void battle; void tale; void careMode; void stumbles;
        return Object.fromEntries(Object.entries(rest).filter(([, v]) => typeof v !== "function")) as unknown as Data;
      },
      merge: (persisted, current) => {
        // Defensa ante datos corruptos o manipulados: solo aceptamos un objeto con la forma esperada.
        const p = persisted as Partial<Data> | null;
        if (!p || typeof p !== "object") return current;
        const safe: Partial<Data> = {};
        if (isValidPet(p.pet) && content.species.some((s) => s.id === p.pet!.species)) safe.pet = p.pet;
        // Partida que no pasa la validación: se guarda aparte para poder recuperarla, nunca se borra sin más.
        else if (p.pet) try { localStorage.setItem("nko:v1:backup", JSON.stringify(persisted)); } catch { /* sin espacio */ }
        if (p.look && typeof p.look === "object") safe.look = cleanLook(p.look);
        if ("outfits" in p) safe.outfits = cleanOutfits(p.outfits);
        if ("night" in p) safe.night = cleanNight(p.night);
        if (Array.isArray(p.events)) safe.events = p.events;
        // Rivales: cada tarjeta pasa las mismas reglas que al importarla (ids reales, puntos posibles…).
        if (Array.isArray(p.rivals)) safe.rivals = p.rivals.filter((r: unknown) => parseGhost(r, content).ok).slice(-30);
        for (const k of ["sessions", "tasks", "habits", "notes", "reminders", "cards", "journal", "countdowns", "blocks", "sleepLog", "goals"] as const) if (Array.isArray(p[k])) (safe as Record<string, unknown>)[k] = cleanList(k, p[k]);
        for (const k of ["focus", "focusSettings", "wellbeing", "settings"] as const) if (p[k] && typeof p[k] === "object") (safe as Record<string, unknown>)[k] = { ...(current[k] as object), ...(p[k] as object) };
        // Quien ya jugaba antes de que existieran no los ve.
        const f = p.first as { done?: unknown; closed?: unknown } | undefined;
        safe.first = f && typeof f === "object" ? { done: FIRST_STEPS.filter((k) => Array.isArray(f.done) && f.done.includes(k)), closed: f.closed === true } : { done: [], closed: !!safe.pet };
        if (typeof p.deviceId === "string") safe.deviceId = p.deviceId;
        return { ...current, ...safe };
      },
    },
  ),
);

// Otra ventana (overlay de escritorio) cambió el estado: lo recargamos.
if (typeof window !== "undefined") {
  window.addEventListener("storage", (e) => {
    if (e.key === "nko:v1") void useStore.persist.rehydrate();
  });
}

function sanitizeFocus(s: FocusSettings): FocusSettings {
  const c = (v: number, min: number, max: number) => Math.max(min, Math.min(max, Math.round(v) || min));
  return { focusMin: c(s.focusMin, 1, 180), shortMin: c(s.shortMin, 1, 60), longMin: c(s.longMin, 1, 90), longEvery: c(s.longEvery, 2, 8), autoStartBreaks: !!s.autoStartBreaks };
}

function pick<T>(list: readonly T[]): T {
  return list[Math.floor(Math.random() * list.length)]!;
}

/** Reacción visible de la mascota (la escucha PetStage). */
const emitReact = (r: "eat" | "pet" | "hit" | "jump") => { if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent("nko:react", { detail: r })); };

function notify(title: string, body: string) {
  const st = useStore.getState().settings;
  if (!st.notifications || typeof Notification === "undefined") return;
  if (Notification.permission === "granted" && document.hidden) new Notification(title, { body, icon: "./icon-192.png", silent: !st.sound });
}

const REASONS: Record<string, string> = {
  "no-credits": "no hay créditos suficientes",
  "not-owned": "no lo tienes",
  owned: "ya lo tienes",
  "slot-full": "esa ranura está llena",
  "deck-full": "el cyberdeck está lleno",
  "no-deck": "necesitas un SO cyberdeck",
  "no-points": "no quedan puntos",
  locked: "atributo insuficiente",
  max: "ya está al máximo",
  away: "está de viaje",
  "already-claimed": "ya cobraste hoy",
  "not-for-sale": "no se vende",
  "bad-name": "nombre no válido",
};

const DONE_LINES = ["Hecho: «%». Uno menos.", "«%» tachado. Respira un poco.", "Bien. «%» ya está."];
function pickDone(t: string) { return DONE_LINES[Math.floor(Math.random() * DONE_LINES.length)]!.replace("%", t.slice(0, 40)); }
