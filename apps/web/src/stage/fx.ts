/** Efectos de golpes y hacks en un solo lienzo. Formas planas con contorno, como el resto del dibujo; solo se pinta mientras hay algo vivo. */
import { prefersReducedMotion } from "../hooks/spring";

type Draw = (c: CanvasRenderingContext2D, k: number, t: number) => void;
interface Live { at: number; dur: number; draw: Draw; hold?: () => boolean }
const INK = "#2b1d18", TAU = Math.PI * 2;
const out = (k: number) => 1 - (1 - k) ** 3, rnd = (a: number, b: number) => a + Math.random() * (b - a);

export class Fx {
  private live: Live[] = []; private raf = 0; private c: CanvasRenderingContext2D; private w = 1; private h = 1; private d = 1;
  constructor(private cv: HTMLCanvasElement) { this.c = cv.getContext("2d")!; }
  fit(w: number, h: number) { this.d = Math.min(2, devicePixelRatio || 1); this.w = w; this.h = h; this.cv.width = Math.round(w * this.d); this.cv.height = Math.round(h * this.d); }
  stop() { cancelAnimationFrame(this.raf); this.raf = 0; this.live = []; this.c.clearRect(0, 0, this.cv.width, this.cv.height); }
  private add(dur: number, draw: Draw, delay = 0) { this.live.push({ at: performance.now() + delay, dur, draw }); if (!this.raf) this.raf = requestAnimationFrame(this.frame); }
  private frame = (t: number) => {
    const { c } = this; c.setTransform(this.d, 0, 0, this.d, 0, 0); c.clearRect(0, 0, this.w, this.h); c.lineJoin = c.lineCap = "round";
    this.live = this.live.filter((l) => t < l.at + l.dur);
    for (const l of this.live) if (t >= l.at) { c.save(); l.draw(c, Math.min(1, (t - l.at) / l.dur), t); c.restore(); }
    this.raf = this.live.length ? requestAnimationFrame(this.frame) : 0; if (!this.raf) c.clearRect(0, 0, this.w, this.h);
  };

  /** Estrella de impacto con trazos y trozos que saltan. */
  hit(x: number, y: number, r: number, col: string, dir: number, big = false) {
    const n = big ? 11 : 8, a0 = rnd(0, TAU), spikes = Array.from({ length: n * 2 }, (_, i) => (i % 2 ? rnd(0.36, 0.46) : rnd(0.86, 1.15)));
    this.add(big ? 340 : 240, (c, k) => {
      const s = r * (k < 0.3 ? out(k / 0.3) : 1), f = k < 0.45 ? 1 : 1 - (k - 0.45) / 0.55; c.translate(x, y); c.rotate(a0 + k * 0.25); c.globalAlpha = f;
      const star = (q: number, fill: string, line = 0) => { c.beginPath(); spikes.forEach((v, i) => { const a = (i / spikes.length) * TAU, d = s * v * q; c.lineTo(Math.cos(a) * d, Math.sin(a) * d); }); c.closePath(); c.fillStyle = fill; c.fill(); if (line) { c.strokeStyle = INK; c.lineWidth = line; c.stroke(); } };
      star(1, col, Math.max(3, r * 0.05)); star(0.62, "#fff8e6");
    });
    if (prefersReducedMotion()) return;
    const rays = Array.from({ length: big ? 16 : 9 }, () => ({ a: rnd(0, TAU), l: rnd(0.5, 1.1), d: rnd(1, 1.35) }));
    this.add(big ? 420 : 300, (c, k) => { c.translate(x, y); c.strokeStyle = "#fff3d8"; c.lineWidth = Math.max(2, r * 0.045 * (1 - k)); c.globalAlpha = 1 - k; for (const q of rays) { const a = r * q.d * (0.8 + out(k) * 0.9), b = a + r * q.l * (1 - k); c.beginPath(); c.moveTo(Math.cos(q.a) * a, Math.sin(q.a) * a); c.lineTo(Math.cos(q.a) * b, Math.sin(q.a) * b); c.stroke(); } });
    this.chips(x, y, big ? 14 : 7, [col, "#fff3d8"], r * 0.1, dir);
  }
  /** Trozos planos con contorno que vuelan y caen. */
  chips(x: number, y: number, n: number, cols: string[], size: number, dir = 0, dur = 720) {
    if (prefersReducedMotion()) return;
    const p = Array.from({ length: n }, (_, i) => ({ vx: rnd(-1, 1) * 260 + dir * 190, vy: rnd(-420, -90), r: rnd(0, TAU), w: rnd(-9, 9), s: size * rnd(0.6, 1.3), c: cols[i % cols.length]!, q: i % 3 }));
    this.add(dur, (c, k) => { const t = (k * dur) / 1000; for (const o of p) { c.save(); c.translate(x + o.vx * t, y + o.vy * t + 720 * t * t); c.rotate(o.r + o.w * t); c.globalAlpha = k > 0.7 ? (1 - k) / 0.3 : 1; c.fillStyle = o.c; c.strokeStyle = INK; c.lineWidth = 2; c.beginPath(); if (o.q === 0) { c.moveTo(-o.s, o.s * 0.8); c.lineTo(0, -o.s); c.lineTo(o.s, o.s * 0.8); c.closePath(); } else if (o.q === 1) c.rect(-o.s * 0.8, -o.s * 0.5, o.s * 1.6, o.s); else c.arc(0, 0, o.s * 0.6, 0, TAU); c.fill(); c.stroke(); c.restore(); } });
  }
  /** Rastro de velocidad detrás de quien se lanza. */
  dash(x0: number, x1: number, y: number, h: number, col: string) {
    const l = Array.from({ length: 9 }, () => ({ y: y + rnd(-h / 2, h / 2), a: rnd(0, 0.35), w: rnd(2, 6), l: rnd(0.35, 0.8) }));
    this.add(300, (c, k) => { c.strokeStyle = col; for (const q of l) { const s = Math.max(0, k - q.a * 0.4), hx = x0 + (x1 - x0) * Math.min(1, out(s) * 1.1), tx = hx - (x1 - x0) * q.l * (1 - k); c.globalAlpha = 0.75 * (1 - k); c.lineWidth = q.w * (1 - k); c.beginPath(); c.moveTo(tx, q.y); c.lineTo(hx, q.y); c.stroke(); } });
  }
  dust(x: number, y: number, s: number) {
    if (prefersReducedMotion()) return;
    const p = Array.from({ length: 6 }, (_, i) => ({ d: (i % 2 ? 1 : -1) * rnd(0.3, 1), r: rnd(0.5, 1) }));
    this.add(480, (c, k) => { c.fillStyle = "#efe0c6"; c.globalAlpha = 0.5 * (1 - k); for (const q of p) { c.beginPath(); c.ellipse(x + q.d * s * (0.4 + out(k)), y - out(k) * s * 0.18 * q.r, s * 0.2 * q.r * (0.5 + k), s * 0.12 * q.r * (0.5 + k), 0, 0, TAU); c.fill(); } });
  }
  /** Código viajando por el aire de uno a otro. */
  stream(x0: number, y0: number, x1: number, y1: number, col: string, dur = 520) {
    const n = 26, g = Array.from({ length: n }, (_, i) => ({ o: (i / n) * 0.45, y: rnd(-1, 1), s: rnd(5, 12), t: Math.floor(rnd(0, 5)), f: rnd(0, TAU) })), top = Math.min(y0, y1) - Math.abs(x1 - x0) * 0.16;
    const at = (k: number): [number, number] => { const u = 1 - k; return [u * u * x0 + 2 * u * k * ((x0 + x1) / 2) + k * k * x1, u * u * y0 + 2 * u * k * top + k * k * y1]; };
    this.add(dur, (c, k) => {
      c.strokeStyle = col; c.lineWidth = 2.5; c.globalAlpha = 0.5 * Math.sin(Math.PI * k); c.beginPath(); for (let i = 0; i <= 24; i++) { const [x, y] = at((i / 24) * Math.min(1, k * 1.6)); i ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke();
      for (const q of g) { const p = (k * 1.45 - q.o) / 1; if (p <= 0 || p >= 1) continue; const [x, y] = at(p), j = Math.sin(q.f + p * 9) * 10 + q.y * 9; c.globalAlpha = Math.min(1, Math.sin(Math.PI * p) * 1.8); glyph(c, x, y + j, q.s, q.t, col); }
    });
  }
  /** Interferencia sobre quien recibe un hack. */
  glitch(x: number, y: number, s: number, col: string, dur = 420) {
    this.add(dur, (c, k, t) => { if (Math.floor(t / 45) % 3 === 2) return; c.globalAlpha = 0.85 * (1 - k); for (let i = 0; i < 7; i++) { const yy = y - s * 0.5 + Math.random() * s, w = rnd(0.2, 0.9) * s; c.fillStyle = i % 3 === 0 ? "#ff9c84" : i % 3 === 1 ? col : "#fff8e6"; c.fillRect(x - w / 2 + rnd(-12, 12), yy, w, rnd(3, 9)); } });
    this.burst(x, y, s * 0.5, col, 12);
  }
  /** Símbolos que saltan en todas direcciones. */
  burst(x: number, y: number, r: number, col: string, n = 10) {
    if (prefersReducedMotion()) return;
    const p = Array.from({ length: n }, (_, i) => ({ a: (i / n) * TAU + rnd(-0.2, 0.2), d: rnd(0.7, 1.3), s: rnd(5, 11), t: Math.floor(rnd(0, 5)) }));
    this.add(560, (c, k) => { c.globalAlpha = 1 - k * k; for (const q of p) glyph(c, x + Math.cos(q.a) * r * q.d * (0.4 + out(k)), y + Math.sin(q.a) * r * q.d * (0.4 + out(k)), q.s * (1 - k * 0.5), q.t, col); });
  }
  ring(x: number, y: number, r: number, col: string, dur = 560, flat = false) { this.add(dur, (c, k) => { c.translate(x, y); if (flat) c.scale(1, 0.3); c.globalAlpha = 1 - k; c.strokeStyle = col; c.lineWidth = 10 * (1 - k) + 1; c.beginPath(); c.arc(0, 0, r * (0.3 + out(k)), 0, TAU); c.stroke(); }); }
  /** Escudo de hexágonos delante de quien se protege. */
  shield(x: number, y: number, r: number, col: string, dur = 700) {
    const cells: [number, number][] = [], q = r * 0.24; for (let a = -4; a <= 4; a++) for (let b = -4; b <= 4; b++) { const px = q * 1.732 * (a + b / 2), py = q * 1.5 * b; if (Math.hypot(px, py) < r) cells.push([px, py]); }
    this.add(dur, (c, k) => { const f = k < 0.18 ? k / 0.18 : k > 0.7 ? (1 - k) / 0.3 : 1; c.translate(x, y); c.strokeStyle = col; c.fillStyle = col; c.lineWidth = 2.5; for (const [px, py] of cells) { const e = Math.max(0, Math.min(1, (f * r * 1.5 - Math.hypot(px, py)) / (r * 0.5))); if (e <= 0) continue; hex(c, px, py, q * 0.92 * e); c.globalAlpha = 0.16 * e; c.fill(); c.globalAlpha = 0.85 * e; c.stroke(); } });
  }
  shatter(x: number, y: number, r: number, col: string) { this.chips(x, y, 16, [col, "#fff8e6"], r * 0.13, 0, 820); this.ring(x, y, r, col); }
  embers(x: number, y: number, s: number, col = "#ff9f5e") {
    const p = Array.from({ length: 12 }, () => ({ x: rnd(-0.5, 0.5), o: rnd(0, 0.4), s: rnd(3, 8), w: rnd(0, TAU) }));
    this.add(820, (c, k) => { for (const q of p) { const t = Math.max(0, (k - q.o) / (1 - q.o)); if (!t) continue; c.globalAlpha = Math.sin(Math.PI * t); c.fillStyle = col; c.beginPath(); c.arc(x + q.x * s + Math.sin(q.w + t * 7) * 8, y - t * s * 1.1, q.s * (1 - t * 0.6), 0, TAU); c.fill(); } });
  }
  heal(x: number, y: number, s: number, col = "#9fd98a") {
    const p = Array.from({ length: 9 }, () => ({ x: rnd(-0.5, 0.5), o: rnd(0, 0.45), s: rnd(6, 12) }));
    this.add(900, (c, k) => { for (const q of p) { const t = Math.max(0, (k - q.o) / (1 - q.o)); if (!t) continue; c.globalAlpha = Math.sin(Math.PI * t); c.fillStyle = col; const X = x + q.x * s, Y = y - t * s, z = q.s; c.fillRect(X - z / 2, Y - z / 6, z, z / 3); c.fillRect(X - z / 6, Y - z / 2, z / 3, z); } });
  }
  hearts(x: number, y: number, s: number, col = "#e2694c") {
    const p = Array.from({ length: 9 }, () => ({ x: rnd(-0.5, 0.5), o: rnd(0, 0.42), z: rnd(9, 17), f: rnd(0, TAU) }));
    this.add(1500, (c, k) => { for (const q of p) { const t = Math.max(0, (k - q.o) / (1 - q.o)); if (!t) continue; const z = q.z * Math.min(1, t * 5); c.save(); c.translate(x + q.x * s + Math.sin(q.f + t * 5) * 9, y - t * s * 0.75); c.globalAlpha = t > 0.7 ? (1 - t) / 0.3 : 1; c.scale(z / 10, z / 10); c.beginPath(); c.moveTo(0, 9); c.bezierCurveTo(-15, -1, -10, -12, -3, -9); c.quadraticCurveTo(0, -8, 0, -4); c.quadraticCurveTo(0, -8, 3, -9); c.bezierCurveTo(10, -12, 15, -1, 0, 9); c.fillStyle = col; c.fill(); c.lineWidth = 2; c.strokeStyle = INK; c.stroke(); c.restore(); } });
  }
  /** Cubo de agua: una lámina que cae y salpica. */
  pour(x: number, w: number, floor: number) {
    const l = Array.from({ length: 15 }, (_, i) => ({ x: (i / 14 - 0.5) * w, o: rnd(0, 0.18), w: rnd(0.05, 0.1) * w, v: rnd(0.9, 1.2) }));
    this.add(1300, (c, k) => { for (const pass of [0, 1]) { c.strokeStyle = pass ? "#bfe6ea" : "#6fa9b5"; for (const q of l) { const t = Math.max(0, k - q.o) * q.v * 1.7, a = Math.max(0, t - 0.62) * floor * 1.5, b = Math.min(floor, t * floor * 1.6); if (b <= a) continue; c.lineWidth = q.w + (pass ? 0 : 6); c.globalAlpha = 0.8; c.beginPath(); c.moveTo(x + q.x, a - 10); c.lineTo(x + q.x * 1.12, b); c.stroke(); } } });
    for (let i = 0; i < 4; i++) setTimeout(() => this.drops(x, floor - 8, w * 0.55), 330 + i * 190);
  }
  drops(x: number, y: number, s: number) {
    if (prefersReducedMotion()) return; const p = Array.from({ length: 14 }, () => ({ a: rnd(-2.9, -0.25), v: rnd(0.8, 1.7), r: rnd(3, 7) }));
    this.add(640, (c, k) => { const t = k * 0.64; for (const q of p) { c.globalAlpha = 1 - k; c.beginPath(); c.arc(x + Math.cos(q.a) * q.v * s * t * 2, y + Math.sin(q.a) * q.v * s * t * 2 + 700 * t * t, q.r, 0, TAU); c.fillStyle = "#bfe6ea"; c.fill(); c.lineWidth = 2; c.strokeStyle = "#5f96a2"; c.stroke(); } });
  }
  sparkle(x: number, y: number, s: number) {
    const p = Array.from({ length: 9 }, (_, i) => ({ a: (i / 9) * TAU, d: rnd(0.7, 1.15), o: rnd(0, 0.5), r: rnd(9, 19) }));
    this.add(1300, (c, k) => { for (const q of p) { const t = Math.max(0, Math.min(1, (k - q.o) / 0.5)); if (!t || t >= 1) continue; const r = q.r * Math.sin(Math.PI * t); c.save(); c.translate(x + Math.cos(q.a) * s * q.d, y + Math.sin(q.a) * s * q.d); c.beginPath(); for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4, d = i % 2 ? r * 0.3 : r; c.lineTo(Math.cos(a) * d, Math.sin(a) * d); } c.closePath(); c.fillStyle = "#fffbe8"; c.fill(); c.lineWidth = 2; c.strokeStyle = "#8fb0a8"; c.stroke(); c.restore(); } });
  }
  /** Papelitos al ganar. */
  confetti(w: number, h: number) {
    if (prefersReducedMotion()) return;
    const cols = ["#c8553d", "#f3e2c0", "#7fe0c8", "#e2b34a", "#f2b6c0"], p = Array.from({ length: 70 }, (_, i) => ({ x: rnd(0, w), v: rnd(0.35, 0.8), o: rnd(-0.6, 0), s: rnd(5, 11), w: rnd(2, 6), f: rnd(0, TAU), c: cols[i % 5]! }));
    this.add(4200, (c, k, t) => { for (const q of p) { const y = (q.o + k * q.v * 2.1) * h; if (y < -20 || y > h) continue; c.save(); c.translate(q.x + Math.sin(t / 420 + q.f) * 22, y); c.rotate(Math.sin(t / 300 + q.f)); c.scale(1, Math.cos((t / 1000) * q.w + q.f)); c.globalAlpha = k > 0.85 ? (1 - k) / 0.15 : 1; c.fillStyle = q.c; c.fillRect(-q.s / 2, -q.s * 0.35, q.s, q.s * 0.7); c.restore(); } });
  }
}
function hex(c: CanvasRenderingContext2D, x: number, y: number, r: number) { c.beginPath(); for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3 + Math.PI / 6; c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } c.closePath(); }
/** Cinco signos sencillos de «código»: bloque, corchetes, cruz, raya y punto. */
function glyph(c: CanvasRenderingContext2D, x: number, y: number, s: number, t: number, col: string) {
  c.fillStyle = c.strokeStyle = col; c.lineWidth = Math.max(1.6, s * 0.28);
  if (t === 0) { c.fillRect(x - s / 2, y - s / 2, s, s); return; }
  if (t === 4) { c.beginPath(); c.arc(x, y, s * 0.4, 0, TAU); c.fill(); return; }
  c.beginPath(); if (t === 1) { c.moveTo(x - s * 0.2, y - s * 0.6); c.lineTo(x - s * 0.6, y); c.lineTo(x - s * 0.2, y + s * 0.6); c.moveTo(x + s * 0.2, y - s * 0.6); c.lineTo(x + s * 0.6, y); c.lineTo(x + s * 0.2, y + s * 0.6); } else if (t === 2) { c.moveTo(x - s / 2, y); c.lineTo(x + s / 2, y); c.moveTo(x, y - s / 2); c.lineTo(x, y + s / 2); } else { c.moveTo(x - s * 0.6, y); c.lineTo(x + s * 0.6, y); } c.stroke();
}
