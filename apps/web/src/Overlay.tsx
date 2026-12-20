import { useEffect, useRef, useState } from "react";
import { createRng, currentMood, pickPhrase, ternura, type SlotId } from "@nko/core";
import { useStore } from "./store";
import { content, coatOf } from "./content";
import { Pet } from "./components/Pet";
import { Spring, prefersReducedMotion } from "./hooks/spring";
import { bridge } from "./bridge";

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
  const [facing, setFacing] = useState(1);
  const [walking, setWalking] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const x = useRef(new Spring(300, 14, 9));
  const yDrag = useRef<number | null>(null);
  const drag = useRef<{ dx: number; moved: boolean } | null>(null);
  const interactive = useRef(false);
  const size = 150 * (look.size || 1);

  useEffect(() => {
    document.body.style.background = "transparent";
    document.documentElement.style.background = "transparent";
    document.body.style.overflow = "hidden";
  }, []);

  // Paseo: elige destinos al azar; velocidad limitada para que ande, no que vuele.
  useEffect(() => {
    const reduce = prefersReducedMotion();
    let raf = 0, last = performance.now(), nextWander = last + 3000;
    const frame = (t: number) => {
      const dt = Math.min(0.033, (t - last) / 1000);
      last = t;
      const st = useStore.getState().pet;
      const sleeping = !st || st.care.sleeping || st.care.away;
      const W = window.innerWidth;
      if (!drag.current && !sleeping && !reduce && t > nextWander) {
        const target = Math.max(size / 2, Math.min(W - size / 2, x.current.value + (Math.random() * 2 - 1) * W * 0.35));
        x.current.target = target;
        setFacing(target >= x.current.value ? 1 : -1);
        nextWander = t + 6000 + Math.random() * 12000;
      }
      if (!drag.current) {
        const before = x.current.value;
        x.current.step(dt);
        // Limita la velocidad de paseo a ~90 px/s.
        const maxStep = 90 * dt;
        if (Math.abs(x.current.value - before) > maxStep) { x.current.value = before + Math.sign(x.current.value - before) * maxStep; x.current.velocity = Math.sign(x.current.velocity) * 90; }
        const moving = Math.abs(x.current.value - x.current.target) > 2;
        setWalking((w) => (w !== moving ? moving : w));
      }
      if (box.current) {
        const bob = walking && !reduce ? Math.abs(Math.sin(t / 140)) * -5 : 0;
        const y = yDrag.current ?? 0;
        box.current.style.transform = `translate3d(${(x.current.value - size / 2).toFixed(1)}px, ${(y + bob).toFixed(1)}px, 0)`;
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [size, walking]);

  // Click-through: solo es interactiva cuando el cursor está sobre la mascota.
  useEffect(() => {
    const b = bridge();
    const onMove = (e: MouseEvent) => {
      const r = box.current?.getBoundingClientRect();
      const inside = !!r && e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top - (bubble ? 80 : 0) && e.clientY <= r.bottom;
      if (inside !== interactive.current || drag.current) {
        interactive.current = inside || !!drag.current;
        b?.setInteractive(interactive.current);
      }
    };
    window.addEventListener("mousemove", onMove);
    return () => window.removeEventListener("mousemove", onMove);
  }, [bubble]);

  // Charla espontánea.
  useEffect(() => {
    const rng = createRng(Date.now() >>> 0);
    let t: ReturnType<typeof setTimeout>;
    const loop = () => {
      const s = useStore.getState();
      const gap = [0, 240_000, 100_000, 45_000][s.settings.talkative] ?? 100_000;
      if (gap && s.pet && s.focus.phase !== "focus") {
        setBubble(pickPhrase(content, s.pet.care, { hour: new Date().getHours(), ternura: ternura(s.pet.build, s.pet.level, content), rng, name: s.pet.name }));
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

  if (!pet || pet.care.away) return null;
  const coat = coatOf(pet.species, pet.coat);
  const cyber: Partial<Record<SlotId, boolean>> = {};
  for (const [slot, ids] of Object.entries(pet.build.implants)) if (ids?.length) cyber[slot as SlotId] = true;

  const down = (e: React.PointerEvent) => {
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    drag.current = { dx: e.clientX - x.current.value, moved: false };
  };
  const move = (e: React.PointerEvent) => {
    if (!drag.current) return;
    const nx = e.clientX - drag.current.dx;
    if (Math.abs(nx - x.current.value) > 3) drag.current.moved = true;
    x.current.value = x.current.target = nx;
    yDrag.current = Math.min(0, e.clientY - (window.innerHeight - size / 2));
  };
  const up = () => {
    const d = drag.current;
    drag.current = null;
    yDrag.current = null;
    if (d && !d.moved) {
      setReaction("pet"); setPoke((p) => p + 1); setTimeout(() => setReaction(null), 650);
      bridge()?.action({ type: "pet" });
    } else { setReaction("jump"); setPoke((p) => p + 1); setTimeout(() => setReaction(null), 400); }
  };

  return (
    <div style={{ position: "fixed", inset: 0, pointerEvents: "none" }}>
      <div ref={box} style={{ position: "absolute", left: 0, bottom: 0, width: size, height: size, pointerEvents: "auto", cursor: "grab" }}
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onDoubleClick={() => bridge()?.openApp()} onContextMenu={(e) => { e.preventDefault(); bridge()?.showMenu(); }}>
        {bubble && <div className="bubble" style={{ bottom: size - 6, position: "absolute", whiteSpace: "normal", width: "max-content", maxWidth: 260 }}>{bubble}</div>}
        <div style={{ transform: `scaleX(${facing})`, transition: "transform 240ms var(--ease-out)" }}>
          <Pet species={pet.species} fur={coat.fur} belly={coat.belly} accent={coat.accent} coatId={coat.id} mood={currentMood(pet.care)} look={look} cyber={cyber} poke={poke} reaction={reaction} size={size} />
        </div>
      </div>
    </div>
  );
}
