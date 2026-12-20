/** Muelle crítico-amortiguado simple (semi-implícito). Sin dependencias. */
export class Spring {
  value: number;
  target: number;
  velocity = 0;
  constructor(v = 0, public stiffness = 170, public damping = 18, public mass = 1) {
    this.value = v;
    this.target = v;
  }
  step(dt: number) {
    const f = -this.stiffness * (this.value - this.target) - this.damping * this.velocity;
    this.velocity += (f / this.mass) * dt;
    this.value += this.velocity * dt;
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
