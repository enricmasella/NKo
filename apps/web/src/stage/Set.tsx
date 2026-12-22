/** Decorado de peleas e historia: fondo, actores y primer término, con una cámara que los mueve a distinta velocidad. */
import { useEffect, useImperativeHandle, useRef, type ReactNode, type Ref } from "react";
import { Spring, prefersReducedMotion } from "../hooks/spring";
import { Fx } from "./fx";

export const SCENES = ["dojo", "mercado", "torre", "servidores", "azotea", "bano", "patio", "mesa"] as const;
export type SceneId = (typeof SCENES)[number];
export const sceneOf = (id: string | undefined, or: SceneId = "dojo"): SceneId => ((SCENES as readonly string[]).includes(id ?? "") ? (id as SceneId) : or);
const url = (id: SceneId, k: "back" | "front") => `${import.meta.env.BASE_URL}scenes/${id}-${k}.webp`;

export interface Camera {
  /** x, y en fracción del ancho y alto (0 = centro); zoom 1 = plano general. */
  to(x: number, y: number, zoom: number, snap?: boolean): void;
  shake(power: number): void;
  fx: Fx | null;
  size(): { w: number; h: number };
}

export function Set({ id, cam, children, className }: { id: SceneId; cam: Ref<Camera>; children?: ReactNode; className?: string }) {
  const box = useRef<HTMLDivElement>(null), back = useRef<HTMLImageElement>(null), mid = useRef<HTMLDivElement>(null), front = useRef<HTMLImageElement>(null), cv = useRef<HTMLCanvasElement>(null), fx = useRef<Fx | null>(null);
  const s = useRef({ x: new Spring(0, 46, 12), y: new Spring(0, 46, 12), z: new Spring(1, 46, 12), k: 0, run: false, raf: 0, last: 0 });
  const tick = useRef<() => void>(() => {});
  useEffect(() => {
    const c = s.current, el = box.current!; fx.current = new Fx(cv.current!); const fit = () => fx.current?.fit(el.clientWidth, el.clientHeight); fit(); const ro = new ResizeObserver(fit); ro.observe(el);
    const draw = (t: number) => {
      const dt = Math.min(0.04, (t - c.last) / 1000 || 0.016); c.last = t; c.x.step(dt); c.y.step(dt); c.z.step(dt); c.k *= Math.exp(-dt * 9);
      const w = el.clientWidth, h = el.clientHeight, sx = c.k > 0.2 ? (Math.random() * 2 - 1) * c.k : 0, sy = c.k > 0.2 ? (Math.random() * 2 - 1) * c.k * 0.7 : 0, z = c.z.value;
      const layer = (e: HTMLElement | null, d: number) => { if (e) e.style.transform = `translate3d(${(-c.x.value * w * d * z + sx * d).toFixed(2)}px, ${(-c.y.value * h * d * z + sy * d).toFixed(2)}px, 0) scale(${(1 + (z - 1) * d).toFixed(4)})`; };
      layer(back.current, 0.55); layer(mid.current, 1); layer(front.current, 1.7);
      if (c.x.settled && c.y.settled && c.z.settled && c.k < 0.2) { c.run = false; return; }
      c.raf = requestAnimationFrame(draw);
    };
    tick.current = () => { if (!c.run) { c.run = true; c.last = performance.now(); c.raf = requestAnimationFrame(draw); } }; tick.current();
    return () => { cancelAnimationFrame(c.raf); c.run = false; ro.disconnect(); fx.current?.stop(); };
  }, []);
  useImperativeHandle(cam, () => ({
    to(x, y, zoom, snap) { const c = s.current, calm = prefersReducedMotion(); c.x.target = calm ? 0 : x; c.y.target = calm ? 0 : y; c.z.target = calm ? 1 : zoom; if (snap || calm) for (const k of [c.x, c.y, c.z]) { k.value = k.target; k.velocity = 0; } tick.current(); },
    shake(power) { if (!prefersReducedMotion()) { s.current.k = Math.max(s.current.k, power); tick.current(); } },
    get fx() { return fx.current; }, size: () => ({ w: box.current?.clientWidth ?? 1, h: box.current?.clientHeight ?? 1 }),
  }), []);
  return (
    <div ref={box} className={`set ${className ?? ""}`} data-set={id}>
      <img ref={back} className="set-back" src={url(id, "back")} alt="" draggable={false} />
      <div ref={mid} className="set-mid">{children}<canvas ref={cv} className="set-fx" aria-hidden /></div>
      <img ref={front} className="set-front" src={url(id, "front")} alt="" draggable={false} />
      <div className="set-grade" aria-hidden />
    </div>
  );
}
/** Carga las dos capas antes de abrir el telón. */
export const preloadScene = (id: SceneId) => Promise.all((["back", "front"] as const).map((k) => { const i = new Image(); i.src = url(id, k); return i.decode().catch(() => undefined); }));
