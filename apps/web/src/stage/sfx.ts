/** Sonidos cortos hechos al momento con Web Audio (sin archivos): golpes, guardia, hacks y finales. Respetan el ajuste de sonido. */
import { useStore } from "../store";

let ctx: AudioContext | null = null, buf: AudioBuffer | null = null;
function on(): AudioContext | null {
  if (!useStore.getState().settings.sound || typeof AudioContext === "undefined") return null;
  ctx ??= new AudioContext(); if (ctx.state === "suspended") void ctx.resume();
  if (!buf) { buf = ctx.createBuffer(1, ctx.sampleRate * 0.6, ctx.sampleRate); const d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  return ctx;
}
function env(c: AudioContext, vol: number, dur: number, at = 0, attack = 0.004) { const g = c.createGain(), t = c.currentTime + at; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); g.connect(c.destination); return g; }
function noise(c: AudioContext, vol: number, dur: number, type: BiquadFilterType, f0: number, f1: number, at = 0) { const s = c.createBufferSource(), f = c.createBiquadFilter(), t = c.currentTime + at; s.buffer = buf; f.type = type; f.Q.value = 0.9; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur); s.connect(f).connect(env(c, vol, dur, at)); s.start(t, Math.random() * 0.2, dur + 0.05); }
function tone(c: AudioContext, vol: number, dur: number, f0: number, f1: number, type: OscillatorType = "sine", at = 0) { const o = c.createOscillator(), t = c.currentTime + at; o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur); o.connect(env(c, vol, dur, at)); o.start(t); o.stop(t + dur + 0.02); }

export const sfx = {
  whoosh() { const c = on(); if (c) noise(c, 0.09, 0.2, "bandpass", 500, 2400); },
  hit(big = false) { const c = on(); if (!c) return; noise(c, big ? 0.32 : 0.2, big ? 0.2 : 0.1, "lowpass", big ? 2600 : 3400, 300); tone(c, big ? 0.42 : 0.24, big ? 0.32 : 0.16, big ? 150 : 190, big ? 42 : 70); },
  guard() { const c = on(); if (!c) return; tone(c, 0.12, 0.26, 1180, 1120, "triangle"); tone(c, 0.07, 0.2, 1770, 1700, "triangle", 0.01); },
  parry() { const c = on(); if (!c) return; tone(c, 0.16, 0.4, 1560, 1480, "triangle"); tone(c, 0.1, 0.34, 2340, 2260, "triangle", 0.03); noise(c, 0.1, 0.07, "highpass", 3000, 5000); },
  shatter() { const c = on(); if (!c) return; for (let i = 0; i < 5; i++) tone(c, 0.05, 0.16, 1400 + Math.random() * 2200, 900, "triangle", i * 0.028); noise(c, 0.18, 0.26, "highpass", 1800, 5200); },
  hack() { const c = on(); if (!c) return; [620, 930, 760, 1240, 990].forEach((f, i) => tone(c, 0.045, 0.06, f, f * 1.04, "square", i * 0.055)); },
  zap() { const c = on(); if (!c) return; tone(c, 0.09, 0.22, 900, 110, "sawtooth"); noise(c, 0.07, 0.16, "bandpass", 3600, 700); },
  power() { const c = on(); if (!c) return; tone(c, 0.12, 0.5, 180, 720, "triangle"); tone(c, 0.05, 0.5, 270, 1080, "sine", 0.04); },
  miss() { const c = on(); if (c) noise(c, 0.07, 0.16, "bandpass", 1800, 600); },
  tap() { const c = on(); if (c) tone(c, 0.05, 0.05, 520, 430, "triangle"); },
  ko() { const c = on(); if (!c) return; tone(c, 0.4, 0.8, 130, 34); noise(c, 0.2, 0.5, "lowpass", 900, 120); },
  win() { const c = on(); if (c) [523, 659, 784, 1047].forEach((f, i) => tone(c, 0.1, 0.34, f, f, "triangle", i * 0.11)); },
  lose() { const c = on(); if (c) [392, 330, 262].forEach((f, i) => tone(c, 0.09, 0.42, f, f * 0.98, "triangle", i * 0.18)); },
  munch() { const c = on(); if (!c) return; noise(c, 0.13, 0.09, "bandpass", 1500, 600); tone(c, 0.07, 0.07, 240, 150, "triangle"); },
  scrub() { const c = on(); if (c) noise(c, 0.045, 0.13, "bandpass", 3200, 4600); },
  water() { const c = on(); if (!c) return; noise(c, 0.2, 0.58, "lowpass", 2400, 700); noise(c, 0.16, 0.58, "lowpass", 1900, 500, 0.45); },
  boing() { const c = on(); if (c) tone(c, 0.13, 0.17, 260, 620, "triangle"); },
  /** Sílabas al hablar, con el timbre de cada quien. */
  talk(pitch = 1) { const c = on(); if (c) tone(c, 0.03, 0.055, (250 + Math.random() * 90) * pitch, 210 * pitch, "triangle"); },
};
