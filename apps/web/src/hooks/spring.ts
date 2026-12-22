/** Muelle crítico-amortiguado simple (semi-implícito). Sin dependencias. */
export class Spring {
  value: number;
  target: number;
  velocity = 0;
  constructor(v = 0, public stiffness = 170, public damping = 18, public mass = 1) {
    this.value = v;
    this.target = v;
  }
  /** Avanza en subpasos fijos de 1/240 s: el movimiento es idéntico a 60, 120 o 144 Hz y estable aunque caiga un frame. */
  step(dt: number) {
    let left = Math.min(dt, 0.05);
    while (left > 1e-6) {
      const h = Math.min(left, 1 / 240);
      const f = -this.stiffness * (this.value - this.target) - this.damping * this.velocity;
      this.velocity += (f / this.mass) * h;
      this.value += this.velocity * h;
      left -= h;
    }
    return this.value;
  }
  kick(v: number) {
    this.velocity += v;
  }
  get settled() {
    return Math.abs(this.velocity) < 0.001 && Math.abs(this.value - this.target) < 0.001;
  }
}

export const prefersReducedMotion = () => typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Presupuesto de fotogramas compartido. La mascota de escritorio lo baja cuando nadie interactúa
 * (15 fps quieta, 8 fps dormida) para no gastar batería; vuelve a 60 al moverse o al pasar el ratón.
 */
export const power = { fps: 60, /** hay una pelea o una escena a pantalla completa: la mascota de la habitación no se dibuja */ covered: false };
export function nextFrame(cb: FrameRequestCallback): () => void {
  if (power.fps >= 60) { const id = requestAnimationFrame(cb); return () => cancelAnimationFrame(id); }
  let id = 0;
  const t = window.setTimeout(() => { id = requestAnimationFrame(cb); }, 1000 / power.fps);
  return () => { clearTimeout(t); cancelAnimationFrame(id); };
}
if (import.meta.env.DEV) (globalThis as unknown as { __power: typeof power }).__power = power;
