import { useEffect, useRef, type CSSProperties } from "react";
import type { Mood, SlotId, SpeciesId } from "@nko/core";
import { Spring, prefersReducedMotion } from "../hooks/spring";
import type { Look } from "../look";
import { luminance, shade } from "./color";

export interface PetProps {
  species: SpeciesId;
  fur: string;
  belly: string;
  accent: string;
  coatId: string;
  mood: Mood;
  look: Look;
  /** Ranuras con cyberware equipado (para dibujarlo). */
  cyber: Partial<Record<SlotId, boolean>>;
  /** Cambia para provocar una reacción (clic, comer…). */
  poke?: number;
  /** "eat" hincha mofletes, "pet" cierra los ojos de gusto, "hit" encoge. */
  reaction?: "eat" | "pet" | "hit" | "jump" | null;
  size?: number;
  className?: string;
  style?: CSSProperties;
  /** Desactiva seguir el cursor (miniaturas). */
  still?: boolean;
  title?: string;
}

const GILLS: Record<string, string> = { leucistico: "#ee8fa1", salvaje: "#9c7a55", dorado: "#f3a37e", melanico: "#6a5b78", cobre: "#d77f6a" };
const INK = "#1d1b1e";

/** Mascota vectorial paramétrica con física de muelles (mirada, respiración, squash & stretch, parpadeo). */
export function Pet(p: PetProps) {
  const root = useRef<SVGGElement>(null);
  const head = useRef<SVGGElement>(null);
  const eyes = useRef<SVGGElement>(null);
  const lids = useRef<SVGGElement>(null);
  const shadow = useRef<SVGEllipseElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const tail = useRef<SVGGElement>(null);
  const cheeks = useRef<SVGGElement>(null);
  const state = useRef({ reaction: p.reaction, mood: p.mood });
  state.current.reaction = p.reaction;
  state.current.mood = p.mood;

  const springs = useRef({
    gx: new Spring(0, 120, 16), gy: new Spring(0, 120, 16),
    sq: new Spring(1, 260, 14), hop: new Spring(0, 200, 16), tilt: new Spring(0, 90, 12),
    cheek: new Spring(1, 220, 12), tail: new Spring(0, 40, 4),
  });

  // Reacción al "poke".
  useEffect(() => {
    if (!p.poke) return;
    const s = springs.current;
    const r = state.current.reaction;
    if (r === "hit") { s.sq.kick(-3); s.tilt.kick(-80); }
    else if (r === "eat") { s.cheek.kick(9); s.sq.kick(-1.5); }
    else { s.sq.kick(-4.5); s.hop.kick(-260); s.tilt.kick(40 * (Math.random() > 0.5 ? 1 : -1)); }
  }, [p.poke]);

  useEffect(() => {
    const reduce = prefersReducedMotion();
    const s = springs.current;
    let raf = 0;
    let last = performance.now();
    let nextBlink = last + 1500 + Math.random() * 3000;
    let blinkUntil = 0;
    let lastPointer = last;
    let wander = { x: 0, y: 0, until: 0 };
    let nextHop = last + 4000;
    let px = 0, py = 0;

    const onMove = (e: PointerEvent) => {
      if (p.still || !svg.current) return;
      const r = svg.current.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height * 0.38;
      const dx = e.clientX - cx, dy = e.clientY - cy;
      const d = Math.hypot(dx, dy) || 1;
      const k = Math.min(1, d / 260);
      px = (dx / d) * k;
      py = (dy / d) * k;
      lastPointer = performance.now();
    };
    window.addEventListener("pointermove", onMove, { passive: true });

    const frame = (t: number) => {
      const dt = Math.min(0.033, (t - last) / 1000);
      last = t;
      const mood = state.current.mood;
      const sleeping = mood === "sleeping";

      // Mirada: cursor, o vagabundeo si llevas rato sin moverlo.
      let tx = px, ty = py;
      if (p.still || t - lastPointer > 3500) {
        if (t > wander.until) wander = { x: (Math.random() * 2 - 1) * 0.8, y: (Math.random() * 2 - 1) * 0.4, until: t + 1200 + Math.random() * 2600 };
        tx = wander.x; ty = wander.y;
      }
      if (sleeping) { tx = 0; ty = 0.3; }
      s.gx.target = tx; s.gy.target = ty;
      s.tilt.target = sleeping ? 6 : tx * 7;

      // Saltitos de alegría.
      if (!reduce && mood === "happy" && t > nextHop) { s.hop.kick(-140); s.sq.kick(-2); nextHop = t + 5000 + Math.random() * 6000; }

      for (const sp of Object.values(s)) sp.step(dt);

      const breath = reduce ? 0 : Math.sin(t / (sleeping ? 900 : 520)) * (sleeping ? 0.025 : 0.014);
      const sq = s.sq.value;
      const sy = sq + breath;
      const sx = 1 + (1 - sq) * 0.6 - breath * 0.5;
      const hop = Math.min(0, s.hop.value * 0.1);
      root.current?.setAttribute("transform", `translate(100 ${190 + hop}) scale(${sx.toFixed(4)} ${sy.toFixed(4)}) translate(-100 -190)`);
      head.current?.setAttribute("transform", `rotate(${s.tilt.value.toFixed(2)} 100 120) translate(${(s.gx.value * 3).toFixed(2)} ${(s.gy.value * 2).toFixed(2)})`);
      eyes.current?.setAttribute("transform", `translate(${(s.gx.value * 5).toFixed(2)} ${(s.gy.value * 4).toFixed(2)})`);
      const sh = 1 + hop / 60;
      shadow.current?.setAttribute("transform", `translate(100 196) scale(${(sx * sh).toFixed(3)} ${sh.toFixed(3)}) translate(-100 -196)`);
      cheeks.current?.setAttribute("transform", `translate(100 100) scale(${s.cheek.value.toFixed(3)}) translate(-100 -100)`);
      if (tail.current && !reduce) tail.current.setAttribute("transform", `rotate(${(Math.sin(t / 700) * 6 + s.tail.value).toFixed(2)} 140 170)`);

      // Parpadeo (a veces doble).
      if (!sleeping && t > nextBlink) { blinkUntil = t + 110; nextBlink = t + (Math.random() < 0.2 ? 220 : 2200 + Math.random() * 4200); }
      const closed = sleeping || t < blinkUntil || state.current.reaction === "pet";
      lids.current?.setAttribute("data-closed", closed ? "1" : "0");

      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("pointermove", onMove); };
  }, [p.still]);

  const { species, fur, belly, accent, look, mood, cyber } = p;
  const line = shade(fur, luminance(fur) > 0.75 ? -0.45 : -0.38);
  const inner = species === "hamster" ? "#f2b7b5" : belly;
  const led = look.led;
  const metal = "#9aa3a8";
  const sw = 3;
  const stroke = { stroke: line, strokeWidth: sw, strokeLinejoin: "round" as const, strokeLinecap: "round" as const };
  const darkFur = luminance(fur) < 0.3;
  const eyeColor = darkFur ? "#0d0c0e" : INK;
  const dirty = mood === "dirty";
  const sleeping = mood === "sleeping";

  return (
    <svg ref={svg} viewBox="-10 -10 220 220" width={p.size ?? 220} height={p.size ?? 220} className={p.className} style={p.style} role="img" aria-label={p.title ?? "mascota"}>
      <defs>
        <radialGradient id="pet-led" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#fff" />
          <stop offset="45%" stopColor={led} />
          <stop offset="100%" stopColor={led} stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse ref={shadow} cx="100" cy="196" rx="52" ry="7" fill="#000" opacity="0.22" />
      <g ref={root}>
        {/* Cola */}
        <g ref={tail}>
          {species === "monkey" && <path d="M138 168 C172 170 186 140 170 122 C158 110 144 124 156 134" fill="none" {...stroke} stroke={line} strokeWidth="9" />}
          {species === "monkey" && <path d="M138 168 C172 170 186 140 170 122 C158 110 144 124 156 134" fill="none" stroke={fur} strokeWidth="5" strokeLinecap="round" />}
          {species === "otter" && <path d="M136 176 C168 186 190 176 196 160 C182 170 160 170 140 162 Z" fill={fur} {...stroke} />}
          {species === "axolotl" && <path d="M134 172 C164 182 186 172 194 150 C176 162 156 164 138 158 Z" fill={fur} {...stroke} />}
          {species === "bear" && <circle cx="142" cy="172" r="8" fill={fur} {...stroke} />}
          {species === "hamster" && <ellipse cx="144" cy="176" rx="6" ry="4" fill={fur} {...stroke} />}
          {cyber.tail && look.showCyberware && (
            <g>
              <path d="M148 166 L176 136" stroke={metal} strokeWidth="3" strokeLinecap="round" />
              <circle cx="178" cy="133" r="4" fill={metal} stroke={shade(metal, -0.4)} strokeWidth="1.5" />
              <circle cx="178" cy="133" r="6" fill="url(#pet-led)" className="led-pulse" />
            </g>
          )}
        </g>

        {/* Cuerpo */}
        <ellipse cx="100" cy="152" rx={species === "hamster" ? 52 : 46} ry="40" fill={fur} {...stroke} />
        <ellipse cx="100" cy="160" rx={species === "hamster" ? 36 : 30} ry="26" fill={belly} />
        {species === "bear" && <path d="M86 140 Q100 152 114 140 Q100 147 86 140 Z" fill={shade(belly, 0.35)} />}
        {cyber.integumentary && look.showCyberware && <path d="M72 150 L80 146 M120 146 L128 150 M96 178 L104 178" stroke={shade(fur, -0.5)} strokeWidth="1.5" strokeLinecap="round" opacity="0.8" />}
        {look.body === "chaqueta-reflectante" && (
          <g>
            <path d="M58 140 Q100 120 142 140 L146 178 Q100 194 54 178 Z" fill="#2c3236" stroke="#15181a" strokeWidth="2.5" strokeLinejoin="round" />
            <path d="M100 128 L100 190" stroke="#15181a" strokeWidth="2" />
            <path d="M57 162 Q100 176 143 162" stroke="#d9e0e3" strokeWidth="4" fill="none" opacity="0.9" />
          </g>
        )}
        {/* Piedra de la nutria */}
        {species === "otter" && <ellipse cx="100" cy="170" rx="11" ry="8" fill="#8e9399" stroke="#5e6267" strokeWidth="2" />}

        {/* Brazos */}
        <ellipse cx="60" cy="156" rx="10" ry="15" transform="rotate(18 60 156)" fill={fur} {...stroke} />
        {cyber.arms && look.showCyberware ? (
          <g transform="rotate(-18 140 156)">
            <rect x="130" y="142" width="20" height="30" rx="8" fill={metal} stroke={shade(metal, -0.45)} strokeWidth="2.5" />
            <path d="M133 156 H147" stroke={shade(metal, -0.35)} strokeWidth="1.5" />
            <circle cx="140" cy="149" r="2.2" fill={led} />
          </g>
        ) : (
          <ellipse cx="140" cy="156" rx="10" ry="15" transform="rotate(-18 140 156)" fill={fur} {...stroke} />
        )}

        {/* Pies */}
        {[76, 124].map((x) => (
          <g key={x}>
            <ellipse cx={x} cy="188" rx="15" ry="8" fill={cyber.legs && look.showCyberware ? metal : fur} {...stroke} stroke={cyber.legs && look.showCyberware ? shade(metal, -0.45) : line} />
            {cyber.legs && look.showCyberware && <circle cx={x} cy="186" r="2" fill={led} />}
          </g>
        ))}

        {/* Bufanda */}
        {look.neck === "bufanda-neon" && (
          <g>
            <path d="M62 120 Q100 136 138 120 L136 132 Q100 148 64 132 Z" fill="#c25b5b" stroke="#7c3434" strokeWidth="2.5" strokeLinejoin="round" />
            <path d="M118 132 L124 160 L134 156 L128 128" fill="#c25b5b" stroke="#7c3434" strokeWidth="2.5" strokeLinejoin="round" />
            <path d="M68 128 Q100 142 132 128" stroke={led} strokeWidth="1.5" fill="none" opacity="0.9" />
          </g>
        )}

        {/* Cabeza */}
        <g ref={head}>
          {/* Orejas */}
          {species === "bear" && [58, 142].map((x) => <g key={x}><circle cx={x} cy="46" r="17" fill={fur} {...stroke} /><circle cx={x} cy="46" r="8.5" fill={inner} /></g>)}
          {species === "hamster" && [64, 136].map((x) => <g key={x}><circle cx={x} cy="44" r="12" fill={fur} {...stroke} /><circle cx={x} cy="44" r="6" fill={inner} /></g>)}
          {species === "otter" && [60, 140].map((x) => <circle key={x} cx={x} cy="58" r="8" fill={fur} {...stroke} />)}
          {species === "monkey" && [46, 154].map((x) => <g key={x}><circle cx={x} cy="88" r="16" fill={fur} {...stroke} /><circle cx={x} cy="88" r="8" fill={belly} /></g>)}
          {species === "axolotl" && [-1, 1].map((d) => (
            <g key={d} fill="none" stroke={GILLS[p.coatId] ?? "#ee8fa1"} strokeWidth="7" strokeLinecap="round">
              <path d={`M${100 + d * 44} 66 L${100 + d * 64} 50`} />
              <path d={`M${100 + d * 48} 80 L${100 + d * 72} 74`} />
              <path d={`M${100 + d * 46} 94 L${100 + d * 68} 100`} />
            </g>
          ))}

          <ellipse cx="100" cy="86" rx={species === "axolotl" ? 54 : 50} ry={species === "axolotl" ? 44 : 47} fill={fur} {...stroke} />

          {/* Máscaras faciales */}
          {species === "monkey" && <path d="M100 78 C86 58 58 66 64 94 C68 116 88 124 100 122 C112 124 132 116 136 94 C142 66 114 58 100 78 Z" fill={belly} />}
          {species === "otter" && <ellipse cx="100" cy="106" rx="24" ry="15" fill={belly} />}
          {species === "bear" && <ellipse cx="100" cy="106" rx="18" ry="13" fill={shade(belly, 0.15)} />}

          {/* Mofletes (hámster) y rubor */}
          <g ref={cheeks}>
            {species === "hamster" && [56, 144].map((x) => <ellipse key={x} cx={x} cy="102" rx="17" ry="14" fill={belly} {...stroke} />)}
            {look.blush && [70, 130].map((x) => <ellipse key={x} cx={x} cy="104" rx="7" ry="4" fill="#f08c8c" opacity={darkFur ? 0.55 : 0.4} />)}
          </g>

          {/* Ojos */}
          <g ref={eyes}>
            <g ref={lids} className="pet-eyes">
              {[82, 118].map((x) => (
                <g key={x} className="eye-open">
                  <ellipse cx={x} cy="88" rx="6.5" ry={look.eyeShape === "sleepy" ? 5.5 : 8} fill={eyeColor} />
                  <circle cx={x + 2} cy={look.eyeShape === "sleepy" ? 86 : 84.5} r="2.4" fill="#fff" />
                  {look.eyeShape === "sparkle" && <circle cx={x - 2.2} cy="91" r="1.2" fill="#fff" />}
                  {look.eyeShape === "sleepy" && <path d={`M${x - 8} 84 L${x + 8} 84`} stroke={line} strokeWidth="2.5" strokeLinecap="round" />}
                </g>
              ))}
              {[82, 118].map((x) => (
                <path key={x} className="eye-closed" d={p.reaction === "pet" && !sleeping ? `M${x - 7} 90 Q${x} 82 ${x + 7} 90` : `M${x - 7} 88 Q${x} 93 ${x + 7} 88`} fill="none" stroke={eyeColor} strokeWidth="3" strokeLinecap="round" />
              ))}
            </g>
          </g>

          {/* Nariz y boca */}
          {species !== "axolotl" && <ellipse cx="100" cy="100" rx={species === "otter" ? 6 : 4.5} ry="3.4" fill={eyeColor} />}
          {species === "otter" && <g stroke={line} strokeWidth="1.5" strokeLinecap="round">{[-1, 1].map((d) => <g key={d}><path d={`M${100 + d * 14} 104 L${100 + d * 34} 100`} /><path d={`M${100 + d * 14} 108 L${100 + d * 34} 110`} /></g>)}</g>}
          <Mouth mood={mood} species={species} color={eyeColor} eating={p.reaction === "eat"} />

          {/* Suciedad */}
          {dirty && <g fill={shade(fur, -0.55)} opacity="0.5"><circle cx="74" cy="66" r="3" /><circle cx="128" cy="112" r="2.5" /><circle cx="118" cy="62" r="1.8" /></g>}

          {/* Cyberware de cabeza */}
          {look.showCyberware && cyber.os && (
            <g>
              <rect x="138" y="70" width="12" height="16" rx="3" fill={metal} stroke={shade(metal, -0.45)} strokeWidth="2" />
              <circle cx="144" cy="78" r="5" fill="url(#pet-led)" className="led-pulse" />
            </g>
          )}
          {look.showCyberware && cyber.ocular && (
            <g>
              <circle cx="118" cy="88" r="11" fill="none" stroke={metal} strokeWidth="3" />
              <circle cx="118" cy="88" r="11" fill={led} opacity="0.18" />
              <path d="M129 88 L140 88" stroke={metal} strokeWidth="2.5" />
            </g>
          )}
          {look.showCyberware && cyber.cortex && <path d="M88 46 L88 54 M100 44 L100 53 M112 46 L112 54" stroke={shade(fur, -0.45)} strokeWidth="2" strokeLinecap="round" />}

          {/* Accesorios */}
          {look.ears === "auriculares-gato" && (
            <g>
              <path d="M52 78 Q100 20 148 78" fill="none" stroke="#2c3236" strokeWidth="6" strokeLinecap="round" />
              {[52, 148].map((x) => <rect key={x} x={x - 9} y="72" width="18" height="24" rx="7" fill="#2c3236" stroke="#15181a" strokeWidth="2" />)}
              {[52, 148].map((x) => <circle key={x} cx={x} cy="84" r="3" fill={led} />)}
            </g>
          )}
          {look.hat === "gorro-led" && (
            <g>
              <path d="M54 66 Q100 4 146 66 Z" fill="#3a4a55" stroke="#1f2a31" strokeWidth="2.5" strokeLinejoin="round" />
              <rect x="50" y="60" width="100" height="12" rx="5" fill="#2b3840" stroke="#1f2a31" strokeWidth="2.5" />
              {[64, 82, 100, 118, 136].map((x) => <circle key={x} cx={x} cy="66" r="2" fill={led} className="led-pulse" />)}
            </g>
          )}
          {look.eyes === "gafas-visor" && (
            <g>
              <rect x="66" y="78" width="68" height="18" rx="7" fill={led} opacity="0.35" stroke="#2c3236" strokeWidth="3" />
              <path d="M72 82 L84 82" stroke="#fff" strokeWidth="2" strokeLinecap="round" opacity="0.8" />
            </g>
          )}
        </g>
      </g>
      {sleeping && (
        <g className="zzz" fill="none" stroke={led} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M150 40 h10 l-10 10 h10" />
          <path d="M166 22 h7 l-7 7 h7" opacity="0.7" />
        </g>
      )}
    </svg>
  );
}

function Mouth({ mood, species, color, eating }: { mood: Mood; species: SpeciesId; color: string; eating: boolean }) {
  const y = species === "axolotl" ? 102 : 107;
  if (eating) return <ellipse cx="100" cy={y + 3} rx="5" ry="4" fill={color} />;
  if (mood === "hungry") return <ellipse cx="100" cy={y + 3} rx="4" ry="5" fill={color} />;
  if (mood === "sad" || mood === "dirty") return <path d={`M92 ${y + 5} Q100 ${y} 108 ${y + 5}`} fill="none" stroke={color} strokeWidth="2.6" strokeLinecap="round" />;
  if (mood === "sleepy" || mood === "sleeping") return <path d={`M95 ${y + 2} H105`} stroke={color} strokeWidth="2.6" strokeLinecap="round" />;
  if (species === "axolotl") return <path d={`M80 ${y} Q100 ${y + 12} 120 ${y}`} fill="none" stroke={color} strokeWidth="2.8" strokeLinecap="round" />;
  return <path d={`M91 ${y} Q95.5 ${y + 5} 100 ${y} Q104.5 ${y + 5} 109 ${y}`} fill="none" stroke={color} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />;
}
