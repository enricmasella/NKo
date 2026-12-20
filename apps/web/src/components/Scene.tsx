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
        <svg width="100%" height="100%" viewBox="0 0 800 600" preserveAspectRatio="xMidYMid slice" aria-hidden>
          {look.scene === "room" && (
            <g>
              <rect x="430" y="80" width="250" height="230" rx="6" fill={win} />
              <g fill={d3} opacity={night ? 0.95 : 0.55}>
                <rect x="440" y="200" width="40" height="110" /><rect x="486" y="160" width="34" height="150" /><rect x="526" y="220" width="52" height="90" /><rect x="584" y="140" width="30" height="170" /><rect x="620" y="190" width="50" height="120" />
              </g>
              <g fill={lit} opacity={night ? 0.9 : 0.35}>
                {[[492, 176], [504, 196], [590, 160], [598, 188], [630, 206], [452, 220], [540, 236]].map(([x, y]) => <rect key={`${x}-${y}`} x={x} y={y} width="5" height="7" />)}
              </g>
              <rect x="430" y="80" width="250" height="230" rx="6" fill="none" stroke={d3} strokeWidth="10" />
              <path d="M555 80 V310 M430 195 H680" stroke={d3} strokeWidth="6" />
              <path d="M90 60 C140 130 60 180 130 250 S110 360 160 420" stroke={d2} strokeWidth="5" fill="none" strokeLinecap="round" />
              <path d="M120 40 C150 120 220 140 210 240" stroke={d2} strokeWidth="3" fill="none" strokeLinecap="round" />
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
        <svg width="100%" height="100%" viewBox="0 0 800 600" preserveAspectRatio="xMidYMid slice" aria-hidden>
          {look.scene !== "rooftop" && (
            <g>
              <rect x="60" y="300" width="230" height="12" rx="2" fill={d3} />
              <rect x="82" y="250" width="34" height="50" rx="4" fill={d2} />
              <path d="M99 250 C90 220 70 222 76 204 M99 250 C106 216 126 214 124 196 M99 250 C104 230 92 214 102 200" stroke={d3} strokeWidth="4" fill="none" strokeLinecap="round" />
              <rect x="150" y="262" width="58" height="38" rx="3" fill={d2} />
              <rect x="158" y="270" width="42" height="22" rx="2" fill={night ? "#3a4f49" : l1} />
              <rect x="226" y="276" width="44" height="24" rx="3" fill={d2} />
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
        <svg width="100%" height="100%" viewBox="0 0 800 600" preserveAspectRatio="xMidYMid slice" aria-hidden>
          <rect x="-50" y="455" width="900" height="200" fill={d1} />
          <path d="M-50 455 H850" stroke={d2} strokeWidth="3" />
          {look.scene === "room" && <path d="M610 455 C640 420 700 470 740 440 S800 460 820 450" stroke={d3} strokeWidth="5" fill="none" strokeLinecap="round" />}
          <ellipse cx="400" cy="540" rx="190" ry="26" fill={d2} opacity="0.6" />
        </svg>
      </div>
      {children}
    </div>
  );
}
