import { useEffect, useRef, useState, type ReactNode } from "react";
import { Spring, prefersReducedMotion } from "../hooks/spring";
import { shade } from "./color";
import type { Look } from "../look";

/** Escena con 3 capas de parallax (fondo, medio, suelo) que siguen al puntero con muelles. */
export function Scene({ look, field, children }: { look: Look; field: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const layers = useRef<(HTMLDivElement | null)[]>([]);
  const [hour] = useState(() => new Date().getHours());
  const night = hour >= 20 || hour < 7;

  useEffect(() => {
    const reduce = prefersReducedMotion();
    const sx = new Spring(0, 40, 12), sy = new Spring(0, 40, 12);
    let raf = 0, last = performance.now();
    const onMove = (e: PointerEvent) => {
      const el = ref.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      sx.target = ((e.clientX - r.left) / r.width - 0.5) * 2;
      sy.target = ((e.clientY - r.top) / r.height - 0.5) * 2;
    };
    const frame = (t: number) => {
      const dt = Math.min(0.033, (t - last) / 1000);
      last = t;
      sx.step(dt); sy.step(dt);
      const drift = reduce ? 0 : Math.sin(t / 6000) * 0.15;
      layers.current.forEach((l, i) => {
        if (!l) return;
        const depth = [6, 14, 26][i] ?? 0;
        l.style.transform = `translate3d(${(-(sx.value + drift) * depth).toFixed(2)}px, ${(-sy.value * depth * 0.5).toFixed(2)}px, 0)`;
      });
      raf = requestAnimationFrame(frame);
    };
    if (!reduce) {
      window.addEventListener("pointermove", onMove, { passive: true });
      raf = requestAnimationFrame(frame);
    }
    return () => { cancelAnimationFrame(raf); window.removeEventListener("pointermove", onMove); };
  }, []);

  const d1 = shade(field, -0.12), d2 = shade(field, -0.24), d3 = shade(field, -0.42), l1 = shade(field, 0.25);
  const win = night ? shade(field, -0.55) : l1;
  const lit = night ? "#f3dc9a" : shade(field, -0.3);

  return (
    <div ref={ref} style={{ position: "absolute", inset: 0 }}>
      {/* Fondo */}
      <div className="layer" ref={(e) => { layers.current[0] = e; }}>
        <svg width="100%" height="100%" viewBox="0 0 800 600" preserveAspectRatio="xMidYMid slice" aria-hidden style={{ overflow: "visible" }}>
          {look.scene === "room" && (
            <g>
              {/* Ventana: todo dentro de la franja central x 160-640, visible en vertical y en horizontal */}
              <rect x="420" y="80" width="190" height="220" rx="6" fill={win} />
              <g fill={d3} opacity={night ? 0.95 : 0.55}>
                <rect x="428" y="200" width="34" height="100" /><rect x="466" y="160" width="30" height="140" /><rect x="500" y="214" width="40" height="86" /><rect x="544" y="146" width="26" height="154" /><rect x="574" y="196" width="30" height="104" />
              </g>
              <g fill={lit} opacity={night ? 0.9 : 0.35}>
                {[[472, 176], [482, 198], [550, 164], [556, 190], [582, 210], [438, 218], [514, 230]].map(([x, y]) => <rect key={`${x}-${y}`} x={x} y={y} width="5" height="7" />)}
              </g>
              <rect x="420" y="80" width="190" height="220" rx="6" fill="none" stroke={d3} strokeWidth="10" />
              <path d="M515 80 V300 M420 190 H610" stroke={d3} strokeWidth="6" />
              {/* Póster */}
              <rect x="292" y="118" width="74" height="96" rx="3" fill={d1} stroke={d2} strokeWidth="3" />
              <circle cx="329" cy="156" r="18" fill={d2} />
              <path d="M306 192 H352 M306 202 H338" stroke={d2} strokeWidth="4" strokeLinecap="round" />
              {/* Lámpara colgante */}
              <path d="M228 0 V142" stroke={d3} strokeWidth="3" />
              {night && <ellipse cx="228" cy="190" rx="70" ry="46" fill="#f3dc9a" opacity="0.12" />}
              <path d="M208 142 H248 L262 168 H194 Z" fill={d3} />
              <circle cx="228" cy="172" r="7" fill={night ? "#f3dc9a" : l1} />
            </g>
          )}
          {look.scene === "rooftop" && (
            <g>
              <rect width="800" height="600" fill={night ? shade(field, -0.5) : l1} />
              <g fill={d3} opacity={0.75}>
                {[0, 70, 130, 210, 290, 360, 450, 520, 600, 680, 740].map((x, i) => <rect key={x} x={x} y={200 + ((i * 47) % 140)} width={60 + ((i * 13) % 30)} height="400" />)}
              </g>
              <g fill={lit} opacity={night ? 0.85 : 0.25}>
                {Array.from({ length: 40 }, (_, i) => <rect key={i} x={(i * 97) % 780 + 10} y={260 + ((i * 53) % 220)} width="5" height="7" />)}
              </g>
              {night && <circle cx="640" cy="110" r="34" fill="#efe6cf" opacity="0.9" />}
            </g>
          )}
          {look.scene === "lab" && (
            <g>
              <rect x="80" y="70" width="640" height="300" fill={d1} />
              <g fill={d2}>{Array.from({ length: 160 }, (_, i) => <circle key={i} cx={100 + (i % 20) * 32} cy={90 + Math.floor(i / 20) * 34} r="3" />)}</g>
              <rect x="470" y="110" width="160" height="110" rx="8" fill={d3} />
              <rect x="482" y="122" width="136" height="86" rx="4" fill={night ? "#2c3f3a" : shade(field, -0.5)} />
              <path d="M494 150 H560 M494 166 H600 M494 182 H540" stroke={field} strokeWidth="4" opacity="0.6" />
            </g>
          )}
        </svg>
      </div>
      {/* Medio */}
      <div className="layer" ref={(e) => { layers.current[1] = e; }}>
        <svg width="100%" height="100%" viewBox="0 0 800 600" preserveAspectRatio="xMidYMid slice" aria-hidden style={{ overflow: "visible" }}>
          {look.scene !== "rooftop" && (
            <g>
              <rect x="176" y="300" width="200" height="12" rx="2" fill={d3} />
              <rect x="190" y="256" width="30" height="44" rx="4" fill={d2} />
              <path d="M205 256 C197 230 180 232 185 216 M205 256 C211 226 228 224 226 208 M205 256 C209 238 199 224 207 212" stroke={d3} strokeWidth="4" fill="none" strokeLinecap="round" />
              <rect x="238" y="264" width="56" height="36" rx="3" fill={d2} />
              <rect x="245" y="271" width="42" height="21" rx="2" fill={night ? "#3a4f49" : l1} />
              <rect x="310" y="278" width="50" height="22" rx="3" fill={d2} />
              <rect x="318" y="270" width="34" height="8" rx="2" fill={d3} />
            </g>
          )}
          {look.scene === "rooftop" && (
            <g fill={d3}>
              <rect x="80" y="230" width="90" height="150" rx="8" /><rect x="96" y="380" width="8" height="60" /><rect x="146" y="380" width="8" height="60" />
              <path d="M640 380 V200 M610 230 H670 M620 260 H660" stroke={d3} strokeWidth="5" />
              <circle cx="640" cy="196" r="6" fill={lit} />
            </g>
          )}
        </svg>
      </div>
      {/* Suelo */}
      <div className="layer" ref={(e) => { layers.current[2] = e; }}>
        <svg width="100%" height="100%" viewBox="0 0 800 600" preserveAspectRatio="xMidYMid slice" aria-hidden style={{ overflow: "visible" }}>
          <rect x="-50" y="455" width="900" height="200" fill={d1} />
          <path d="M-50 455 H850" stroke={d2} strokeWidth="3" />
          {look.scene === "room" && <path d="M500 478 C530 462 570 490 610 474 S670 482 720 470" stroke={d3} strokeWidth="5" fill="none" strokeLinecap="round" />}
          {/* Luz que entra por la ventana y cae en el suelo, detrás de la mascota */}
          <path d="M470 455 L640 455 L560 600 L300 600 Z" fill={l1} opacity={night ? 0.06 : 0.22} />
          <ellipse cx="400" cy="548" rx="170" ry="22" fill={d2} opacity="0.35" />
        </svg>
      </div>
      {children}
    </div>
  );
}
