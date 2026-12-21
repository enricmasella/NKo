import { describe, expect, it } from "vitest";
import { weekReview } from "../src/study";

const now = new Date("2026-12-21T18:00:00");
const at = (day: string, h = 10) => new Date(`${day}T${String(h).padStart(2, "0")}:00:00`).getTime();

describe("weekReview", () => {
  it("cuenta solo los últimos 7 días y compara con los 7 anteriores", () => {
    const r = weekReview({
      sessions: [{ start: at("2026-12-21"), minutes: 25 }, { start: at("2026-12-15"), minutes: 50 }, { start: at("2026-12-14"), minutes: 100 }, { start: at("2026-12-01"), minutes: 999 }],
      tasks: [{ doneAt: at("2026-12-20") }, { doneAt: null }, { doneAt: at("2026-12-10") }],
      habits: [{ days: [0, 1, 2, 3, 4, 5, 6], log: ["2026-12-21", "2026-12-20"] }],
      journal: [{ day: "2026-12-21", mood: 4, text: "" }, { day: "2026-12-19", mood: 2, text: "" }],
      sleepLog: [{ day: "2026-12-21", hours: 8, feel: 2 }],
    }, now);
    expect(r.now.focusMin).toBe(75);
    expect(r.prev.focusMin).toBe(100);
    expect(r.now.tasksDone).toBe(1);
    expect(r.prev.tasksDone).toBe(1);
    expect(r.now.habitPct).toBe(29);
    expect(r.now.mood).toBe(3);
    expect(r.now.sleep).toBe(8);
  });
  it("sin datos no inventa medias y da un consejo", () => {
    const r = weekReview({ sessions: [], tasks: [], habits: [], journal: [], sleepLog: [] }, now);
    expect(r.now.habitPct).toBeNull(); expect(r.now.mood).toBeNull(); expect(r.tip.length).toBeGreaterThan(10);
  });
  it("si se duerme poco, el consejo va por ahí", () => {
    const r = weekReview({ sessions: [], tasks: [], habits: [], journal: [], sleepLog: [{ day: "2026-12-20", hours: 5.5, feel: 1 }] }, now);
    expect(r.tip).toMatch(/Duermes 5.5 h/);
  });
});
