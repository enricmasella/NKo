/**
 * Sonido de fondo para concentrarse, generado en el momento con Web Audio: sin archivos, sin red.
 * lluvia: ruido rosa filtrado + gotas sueltas · marrón: ruido grave y uniforme · ventilador: zumbido del CRT.
 */
export type Ambient = "lluvia" | "marron" | "ventilador";
export const AMBIENTS: { id: Ambient; label: string }[] = [
  { id: "lluvia", label: "lluvia en el shoji" },
  { id: "marron", label: "ruido marrón" },
  { id: "ventilador", label: "ventilador del CRT" },
];

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let nodes: AudioNode[] = [];
let drops: number | null = null;

function noise(c: AudioContext, kind: "pink" | "brown"): AudioBufferSourceNode {
  const len = c.sampleRate * 4, buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
  let b0 = 0, b1 = 0, b2 = 0, last = 0;
  for (let i = 0; i < len; i++) {
    const w = Math.random() * 2 - 1;
    if (kind === "brown") { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; }
    else { b0 = 0.997 * b0 + w * 0.029591; b1 = 0.985 * b1 + w * 0.032534; b2 = 0.95 * b2 + w * 0.048056; d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.6; }
  }
  const src = c.createBufferSource();
  src.buffer = buf; src.loop = true;
  return src;
}

export function stopAmbient() {
  if (drops !== null) { clearInterval(drops); drops = null; }
  if (master && ctx) { const g = master, t = ctx.currentTime; g.gain.setTargetAtTime(0, t, 0.25); const old = nodes; setTimeout(() => old.forEach((n) => { try { (n as AudioScheduledSourceNode).stop?.(); } catch { /* ya parado */ } n.disconnect(); }), 1200); }
  nodes = []; master = null;
}

export function setAmbientVolume(v: number) {
  if (master && ctx) master.gain.setTargetAtTime(Math.max(0, Math.min(1, v)) * 0.5, ctx.currentTime, 0.1);
}

export function playAmbient(kind: Ambient, volume: number) {
  stopAmbient();
  ctx ??= new AudioContext();
  void ctx.resume();
  const c = ctx;
  master = c.createGain();
  master.gain.value = 0;
  master.connect(c.destination);
  const out = master;
  if (kind === "lluvia") {
    const n = noise(c, "pink"), hp = c.createBiquadFilter(), lp = c.createBiquadFilter();
    hp.type = "highpass"; hp.frequency.value = 400; lp.type = "lowpass"; lp.frequency.value = 6000;
    n.connect(hp).connect(lp).connect(out); n.start();
    nodes.push(n, hp, lp);
    // Gotas: chasquidos cortos y filtrados a intervalos irregulares, como en el papel del shoji.
    drops = window.setInterval(() => {
      if (Math.random() < 0.45) return;
      const o = c.createBufferSource(), g = c.createGain(), bp = c.createBiquadFilter();
      const len = Math.floor(c.sampleRate * 0.03), b = c.createBuffer(1, len, c.sampleRate), d = b.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3;
      o.buffer = b; bp.type = "bandpass"; bp.frequency.value = 1800 + Math.random() * 2600; bp.Q.value = 3;
      g.gain.value = 0.25 + Math.random() * 0.4;
      o.connect(bp).connect(g).connect(out); o.start(); o.onended = () => { o.disconnect(); bp.disconnect(); g.disconnect(); };
    }, 90);
  } else if (kind === "marron") {
    const n = noise(c, "brown"), lp = c.createBiquadFilter();
    lp.type = "lowpass"; lp.frequency.value = 900;
    n.connect(lp).connect(out); n.start();
    nodes.push(n, lp);
  } else {
    const n = noise(c, "pink"), bp = c.createBiquadFilter(), hum = c.createOscillator(), hg = c.createGain(), lfo = c.createOscillator(), lg = c.createGain();
    bp.type = "bandpass"; bp.frequency.value = 520; bp.Q.value = 0.7;
    hum.frequency.value = 50; hum.type = "sine"; hg.gain.value = 0.05;
    lfo.frequency.value = 0.18; lg.gain.value = 60; lfo.connect(lg).connect(bp.frequency);
    n.connect(bp).connect(out); hum.connect(hg).connect(out);
    n.start(); hum.start(); lfo.start();
    nodes.push(n, bp, hum, hg, lfo, lg);
  }
  setAmbientVolume(volume);
}
