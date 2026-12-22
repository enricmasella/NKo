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

  const PAPER = "#f8f2e6", WOOD = "#b8916a", WOOD_D = "#8a6649", INK = "#2b2521", SEAL = "#c8553d", LEAF = "#7f9466", TATAMI = "#ddd6b4", TATAMI_D = "#b9b089";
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
              {/* Shoji: marco de madera y papel; de noche brilla cálido */}
              <rect x="420" y="76" width="196" height="228" rx="3" fill={night ? "#f1d9a8" : PAPER} />
              {night && <rect x="420" y="76" width="196" height="228" rx="3" fill="#f3c77a" opacity="0.25" />}
              <g stroke={WOOD} strokeWidth="3" opacity="0.9">
                {[469, 518, 567].map((x) => <path key={x} d={`M${x} 76 V304`} />)}
                {[133, 190, 247].map((y) => <path key={y} d={`M420 ${y} H616`} />)}
              </g>
              <rect x="420" y="76" width="196" height="228" rx="3" fill="none" stroke={WOOD_D} strokeWidth="9" />
              {/* Rama que se ve a contraluz */}
              <path d="M616 120 C580 128 556 150 540 176 M572 136 C566 124 556 118 546 118 M556 158 C548 150 538 148 528 150" stroke={WOOD_D} strokeWidth="3" fill="none" strokeLinecap="round" opacity={night ? 0.5 : 0.28} />
              {/* Kakejiku con ensō */}
              <rect x="296" y="104" width="70" height="8" rx="2" fill={WOOD_D} />
              <rect x="302" y="112" width="58" height="118" fill={PAPER} stroke={d1} strokeWidth="2" />
              <path d="M343 147 A17 17 0 1 0 349 158" stroke={INK} strokeWidth="4.5" fill="none" strokeLinecap="round" opacity="0.85" />
              <rect x="343" y="206" width="8" height="8" fill={SEAL} />
              <rect x="296" y="230" width="70" height="7" rx="2" fill={WOOD_D} />
              {/* Farolillo de papel */}
              <path d="M228 0 V120" stroke={WOOD_D} strokeWidth="2" />
              {night && <ellipse cx="228" cy="156" rx="78" ry="56" fill="#f3c77a" opacity="0.16" />}
              <rect x="216" y="118" width="24" height="6" rx="2" fill={WOOD_D} />
              <ellipse cx="228" cy="152" rx="24" ry="29" fill={night ? "#f6dca4" : PAPER} stroke={d1} strokeWidth="2" />
              <g stroke={d1} strokeWidth="1.5" fill="none" opacity="0.8">{[-16, -6, 4, 14].map((dy) => <path key={dy} d={`M${206 + Math.abs(dy) * 0.25} ${152 + dy} Q228 ${156 + dy} ${250 - Math.abs(dy) * 0.25} ${152 + dy}`} />)}</g>
              <rect x="218" y="180" width="20" height="5" rx="2" fill={WOOD_D} />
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
              {/* Balda de madera: bonsái, terminal y tetera */}
              <rect x="176" y="300" width="200" height="10" rx="2" fill={WOOD} />
              <rect x="176" y="308" width="200" height="4" rx="1" fill={WOOD_D} />
              <path d="M188 282 H222 L218 300 H192 Z" fill={SEAL} opacity="0.85" />
              <path d="M205 282 C204 270 210 262 218 258" stroke={WOOD_D} strokeWidth="3" fill="none" strokeLinecap="round" />
              <ellipse cx="200" cy="262" rx="16" ry="9" fill={LEAF} /><ellipse cx="221" cy="254" rx="12" ry="7" fill={LEAF} opacity="0.85" />
              <rect x="238" y="264" width="56" height="36" rx="4" fill={d2} />
              <rect x="245" y="271" width="42" height="21" rx="2" fill={night ? "#2f4a41" : "#cfd9c8"} />
              <path d="M250 279 H270 M250 285 H262" stroke={night ? "#9fd9c3" : "#6f8a73"} strokeWidth="2" strokeLinecap="round" />
              <path d="M314 300 Q312 280 334 280 Q356 280 354 300 Z" fill={d2} />
              <path d="M354 288 Q364 286 364 278" stroke={d2} strokeWidth="3" fill="none" strokeLinecap="round" />
              <path d="M326 280 Q334 270 342 280" stroke={WOOD_D} strokeWidth="2.5" fill="none" />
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
          <rect x="-50" y="455" width="900" height="200" fill={look.scene === "room" ? TATAMI : d1} />
          {look.scene === "room" && (
            <g>
              <g stroke={TATAMI_D} strokeWidth="1" opacity="0.3">{Array.from({ length: 14 }, (_, i) => <path key={i} d={`M-50 ${462 + i * 10} H850`} />)}</g>
              <path d="M-50 520 H850" stroke={WOOD_D} strokeWidth="6" opacity="0.55" />
              <path d="M250 455 V520 M560 520 V640" stroke={WOOD_D} strokeWidth="6" opacity="0.55" />
            </g>
          )}
          <path d="M-50 455 H850" stroke={look.scene === "room" ? WOOD_D : d2} strokeWidth={look.scene === "room" ? 8 : 3} />
                    {/* Luz que entra por la ventana y cae en el suelo, detrás de la mascota */}
          <path d="M470 455 L640 455 L560 600 L300 600 Z" fill={l1} opacity={night ? 0.06 : 0.22} />
          <ellipse cx="400" cy="548" rx="170" ry="22" fill={d2} opacity="0.35" />
        </svg>
      </div>
      {children}
    </div>
  );
}
