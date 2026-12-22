import { useEffect, useRef, useState } from "react";
import { createRng, currentMood, pickPhrase, ternura } from "@nko/core";
import { useStore } from "./store";
import { content, coatOf } from "./content";
import { Pet } from "./components/Pet";
import { installed, wareOf } from "./ware";
import { Spring, prefersReducedMotion, power, nextFrame } from "./hooks/spring";
import { bridge } from "./bridge";
import { usefulLine, watchBlocks, watchNight } from "./coach";

/**
 * Mascota de escritorio: ventana transparente a pantalla completa, click-through salvo sobre la mascota.
 * Pasea por la parte baja de la pantalla, habla, se puede acariciar y arrastrar.
 */
export function Overlay() {
  const pet = useStore((s) => s.pet);
  const look = useStore((s) => s.look);
  const [bubble, setBubble] = useState<string | null>(null);
  const [poke, setPoke] = useState(0);
  const [reaction, setReaction] = useState<"pet" | "jump" | null>(null);
  const [walking, setWalking] = useState(false);
  const [held, setHeld] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const ground = useRef<HTMLDivElement>(null);
  const [day, setDay] = useState(() => dayLight());
  useEffect(() => { const id = setInterval(() => setDay(dayLight()), 10 * 60_000); return () => clearInterval(id); }, []);
  const x = useRef(new Spring(300, 14, 9));
  const yDrag = useRef<number | null>(null);
  // Altura sobre el suelo (negativa = arriba) y su velocidad: al soltarla cae con gravedad y rebota un poco.
  // Al arrancar entra cayendo desde arriba.
  const air = useRef(prefersReducedMotion() ? { y: 0, vy: 0, falling: false } : { y: -window.innerHeight * 0.75, vy: 0, falling: true });
  const dangle = useRef(new Spring(0, 90, 7));
  const lastDragX = useRef<{ x: number; t: number } | null>(null);
  const drag = useRef<{ dx: number; moved: boolean; x0: number; y0: number } | null>(null);
  const interactive = useRef(false);
  const lastActive = useRef(performance.now());
  const size = 150 * (look.size || 1);

  useEffect(() => {
    document.body.style.background = "transparent";
    document.documentElement.style.background = "transparent";
    document.body.style.overflow = "hidden";
  }, []);

  // Paseo: elige destinos al azar. Control de velocidad con aceleración limitada:
  // arranca y frena con suavidad (sin el tirón del muelle recortado), balanceo y pasos según la velocidad.
  const walkingRef = useRef(false);
  const dayRef = useRef(day.side); dayRef.current = day.side;
  const turn = useRef(new Spring(1, 120, 16));
  useEffect(() => {
    const reduce = prefersReducedMotion();
    const ACC = 160;
    // Carácter: velocidad, frecuencia de paseo y de asomarse.
    const T = () => { const t = useStore.getState().look.temper; return t === "inquieta" ? { max: 120, gap: 0.55, peek: 0.18 } : t === "dormilona" ? { max: 55, gap: 1.8, peek: 0.08 } : t === "curiosa" ? { max: 90, gap: 0.9, peek: 0.4 } : { max: 90, gap: 1, peek: 0.18 }; };
    let MAX = 90;
    const onLand = () => { setReaction("jump"); setPoke((p) => p + 1); setTimeout(() => setReaction(null), 380); };
    let peeking = false, peekFace = 1;
    const unpeek = () => { peeking = false; };
    window.addEventListener("nko:unpeek", unpeek);
    let stop: () => void = () => {}, last = performance.now(), nextWander = last + 3000, v = 0, phase = 0, face = 1;
    const frame = (t: number) => {
      const dt = Math.min(0.033, (t - last) / 1000);
      last = t;
      const st = useStore.getState().pet;
      const sleeping = !st || st.care.sleeping || st.care.away;
      const W = window.innerWidth;
      const pos = x.current;
      if (!drag.current && !sleeping && !reduce && t > nextWander) {
        const tp = T(); MAX = tp.max;
        if (peeking) {
          // Vuelve a salir del borde hacia dentro.
          peeking = false;
          pos.target = pos.value < W / 2 ? size * 0.9 : W - size * 0.9;
          nextWander = t + 5000 + Math.random() * 8000;
        } else if (Math.random() < tp.peek) {
          // Se esconde tras el borde de la pantalla más cercano y se asoma mirando hacia dentro.
          peeking = true;
          const left = pos.value < W / 2;
          pos.target = left ? size * 0.12 : W - size * 0.12;
          peekFace = left ? 1 : -1;
          nextWander = t + 9000 + Math.random() * 6000;
        } else {
          pos.target = Math.max(size / 2, Math.min(W - size / 2, pos.value + (Math.random() * 2 - 1) * W * 0.35));
          nextWander = t + (6000 + Math.random() * 12000) * tp.gap;
        }
      }
      if (!drag.current) {
        const d = pos.target - pos.value;
        // Velocidad deseada: la que permite frenar justo en el destino.
        const want = Math.abs(d) < 0.5 ? 0 : Math.sign(d) * Math.min(MAX, Math.sqrt(2 * ACC * Math.abs(d)));
        v += Math.max(-ACC * dt, Math.min(ACC * dt, want - v));
        pos.value += v * dt;
        // Llegada: si está casi en el destino y despacio, se planta (sin oscilar alrededor del punto).
        if (Math.abs(pos.target - pos.value) < 2 && Math.abs(v) < 20) { pos.value = pos.target; v = 0; }
        if (Math.abs(v) > 4) face = Math.sign(v);
        else if (peeking && Math.abs(pos.target - pos.value) < 3) face = peekFace;
        const moving = Math.abs(v) > 6;
        // Ahorro: quieta y sin ratón encima 4 s, a 15 fps; dormida, a 8 fps. Al caminar o tocarla, 60.
        const idle = !moving && !interactive.current && t - lastActive.current > 4_000;
        power.fps = sleeping ? 8 : idle ? 15 : 60;
        if (moving) lastActive.current = t;
        if (moving !== walkingRef.current) { walkingRef.current = moving; setWalking(moving); }
      } else { v = 0; lastActive.current = t; }
      // Caída: gravedad, un rebote corto y aplastarse al tocar el suelo.
      const a = air.current;
      if (!drag.current && a.falling) {
        a.vy += 2600 * dt; a.y += a.vy * dt;
        if (a.y >= 0) {
          a.y = 0;
          if (a.vy > 380 && !reduce) { a.vy = -a.vy * 0.28; onLand(); } else { a.vy = 0; a.falling = false; }
        }
        lastActive.current = t;
      }
      dangle.current.step(dt);
      if (drag.current || a.falling || Math.abs(dangle.current.value) > 0.2) power.fps = 60;
      turn.current.target = face;
      turn.current.step(dt);
      const speed = Math.abs(v) / MAX;
      phase += dt * (4 + speed * 5);
      if (box.current) {
        const bob = reduce ? 0 : -Math.abs(Math.sin(phase * Math.PI)) * 2 * speed; // el paso lo dan las piernas
        const lean = reduce ? 0 : (v / MAX) * 4;
        const y = yDrag.current ?? a.y;
        const swing = reduce ? 0 : dangle.current.value;
        box.current.style.transform = `translate3d(${(pos.value - size / 2).toFixed(1)}px, ${(y + bob).toFixed(1)}px, 0) rotate(${(lean + swing).toFixed(2)}deg)`;
        box.current.style.transformOrigin = drag.current ? "50% 12%" : "50% 100%";
        box.current.style.setProperty("--turn", turn.current.value.toFixed(3));
        // La sombra se queda en el suelo: cuanto más alta está, más pequeña, tenue y desplazada por la luz.
        if (ground.current) { const up = Math.min(1, -Math.min(0, y + bob) / 420), g = ground.current.style; g.transform = `translate3d(${(pos.value - size / 2 + dayRef.current * (10 + up * 90)).toFixed(1)}px, 0, 0) scale(${(1 - up * 0.55).toFixed(3)}, ${(1 - up * 0.4).toFixed(3)})`; g.opacity = (1 - up * 0.75).toFixed(3); }
      }
      stop = nextFrame(frame);
    };
    stop = nextFrame(frame);
    return () => { stop(); window.removeEventListener("nko:unpeek", unpeek); };
  }, [size]);

  // Click-through: solo es interactiva cuando el cursor está sobre la mascota.
  useEffect(() => {
    const b = bridge();
    const onMove = (e: MouseEvent) => {
      const r = box.current?.getBoundingClientRect();
      const inside = !!r && e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top - (bubble ? 80 : 0) && e.clientY <= r.bottom;
      if (inside) lastActive.current = performance.now();
      if (inside !== interactive.current || drag.current) {
        interactive.current = inside || !!drag.current;
        b?.setInteractive(interactive.current);
      }
    };
    window.addEventListener("mousemove", onMove);
    return () => window.removeEventListener("mousemove", onMove);
  }, [bubble]);

  // Cursor desde Electron → evento que la mascota escucha igual que pointermove.
  useEffect(() => bridge()?.onCursor?.((c) => window.dispatchEvent(new CustomEvent("nko:cursor", { detail: c }))), []);

  // Plan del día: la mascota de escritorio avisa al empezar cada bloque.
  useEffect(() => watchBlocks(useStore.getState, (t) => { setBubble(t); setTimeout(() => setBubble(null), 7000); }), []);

  // Rutina de noche: avisa y, a la hora, se duerme (la acción va a la ventana principal, que es la que guarda).
  useEffect(() => watchNight(useStore.getState, (t, kind) => { setBubble(t); setTimeout(() => setBubble(null), 8000); if (kind === "bed") bridge()?.action({ type: "sleep" }); }), []);

  // Charla espontánea.
  useEffect(() => {
    const rng = createRng(Date.now() >>> 0);
    let t: ReturnType<typeof setTimeout>;
    const loop = () => {
      const s = useStore.getState();
      const gap = ([0, 240_000, 100_000, 45_000][s.settings.talkative] ?? 100_000) * (s.look.temper === "inquieta" ? 0.7 : s.look.temper === "dormilona" ? 1.4 : 1);
      if (gap && s.pet && s.focus.phase !== "focus") {
        // Primero lo útil (agenda, tareas, racha, agua, descanso); si no hay nada, una frase suya.
        const useful = rng.chance(0.6) ? usefulLine(s, Date.now()) : null;
        setBubble(useful ?? pickPhrase(content, s.pet.care, { hour: new Date().getHours(), ternura: ternura(s.pet.build, s.pet.level, content), rng, name: s.pet.name }));
        setTimeout(() => setBubble(null), 5500);
      }
      t = setTimeout(loop, (gap || 60_000) * (0.6 + Math.random() * 0.8));
    };
    t = setTimeout(loop, 4000);
    return () => clearTimeout(t);
  }, []);

  // Mensajes de la ventana principal (bocadillos del pomodoro, etc.).
  useEffect(() => {
    let prev = useStore.getState().bubble?.text;
    return useStore.subscribe((s) => {
      if (s.bubble && s.bubble.text !== prev) { prev = s.bubble.text; setBubble(s.bubble.text); setTimeout(() => setBubble(null), 5000); }
    });
  }, []);

  if (!pet || pet.care.away || pet.location === "mobile") return null;
  const coat = coatOf(pet.species, pet.coat);
  const cyber = wareOf(installed(pet.build));

  const down = (e: React.PointerEvent) => {
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    drag.current = { dx: e.clientX - x.current.value, moved: false, x0: e.clientX, y0: e.clientY };
    air.current.falling = false; air.current.vy = 0;
    window.dispatchEvent(new Event("nko:unpeek"));
    lastDragX.current = { x: e.clientX, t: performance.now() };
  };
  const move = (e: React.PointerEvent) => {
    if (!drag.current) return;
    const nx = e.clientX - drag.current.dx;
    const d = drag.current; if (!d.moved && Math.hypot(e.clientX - d.x0, e.clientY - d.y0) > 5) { d.moved = true; setHeld(true); }
    x.current.value = x.current.target = nx;
    // Cuelga de la nuca: se balancea en sentido contrario al movimiento, como un gato cogido en brazos.
    const now = performance.now(), l = lastDragX.current;
    if (l && now > l.t) { const vx = (e.clientX - l.x) / ((now - l.t) / 1000); dangle.current.target = Math.max(-22, Math.min(22, -vx * 0.02)); }
    lastDragX.current = { x: e.clientX, t: now };
    yDrag.current = Math.min(0, e.clientY - (window.innerHeight - size / 2));
  };
  const up = () => {
    const d = drag.current;
    drag.current = null; setHeld(false);
    dangle.current.target = 0;
    if (yDrag.current !== null && yDrag.current < -4) { air.current = { y: yDrag.current, vy: 0, falling: true }; }
    yDrag.current = null;
    if (d && !d.moved) {
      setReaction("pet"); setPoke((p) => p + 1); setTimeout(() => setReaction(null), 650);
      bridge()?.action({ type: "pet" });
    } else if (!air.current.falling) { setReaction("jump"); setPoke((p) => p + 1); setTimeout(() => setReaction(null), 400); }
  };

  return (
    <div style={{ position: "fixed", inset: 0, pointerEvents: "none" }}>
      <div ref={ground} className="ground-shadow" style={{ width: size, height: size * 0.16 }} aria-hidden />
      <div ref={box} className="overlay-pet" style={{ position: "absolute", left: 0, bottom: 0, width: size, height: size, pointerEvents: "auto", cursor: "grab" }}
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onDoubleClick={() => bridge()?.openApp()} onContextMenu={(e) => { e.preventDefault(); bridge()?.showMenu(); }}>
        {bubble && <div className="bubble" style={{ bottom: size - 6, position: "absolute", whiteSpace: "normal", width: "max-content", maxWidth: 260 }}>{bubble}</div>}
        {(pet.care.sleeping) && <div className="zzz" aria-hidden><span>z</span><span>z</span><span>z</span></div>}
        <div style={{ transform: "scaleX(var(--turn, 1))", transformOrigin: "50% 100%", filter: day.filter }}>
          <Pet ambient="#7d8a86" species={pet.species} fur={coat.fur} belly={coat.belly} accent={coat.accent} coatId={coat.id} mood={currentMood(pet.care)} look={look} cyber={cyber} poke={poke} reaction={reaction} act={held ? "cheer" : walking ? "walk" : null} mien={held ? "shock" : null} dir={1} size={size} />
        </div>
      </div>
    </div>
  );
}

/** Luz del escritorio según la hora: de qué lado cae la sombra (−1…1) y tinte de la mascota (cálida al atardecer, apagada de noche). */
function dayLight(d = new Date()): { side: number; filter: string } {
  const h = d.getHours() + d.getMinutes() / 60, side = Math.max(-1, Math.min(1, (h - 13) / 6));
  return { side, filter: h < 6.5 || h >= 21 ? "brightness(.9) saturate(.94)" : h < 8.5 || h >= 17 ? "sepia(.1) saturate(1.06)" : "none" };
}
