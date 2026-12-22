import { isNative } from "../native";
import { useEffect, useMemo, useRef, useState } from "react";
import { bondLevel, bondOf, currentMood, type SlotId } from "@nko/core";
import { useStore } from "../store";
import { COSMETIC_SLOT, FIELDS } from "../look";
import { shade } from "./color";
import { coatOf } from "../content";
import { installed, wareOf } from "../ware";
import { Pet } from "./Pet";
import { Spring, prefersReducedMotion } from "../hooks/spring";
import { vibrate } from "../native";

/** La mascota en su escena: caricias, arrastre con inercia y doble clic para saltar. */
export function PetStage({ size: maxSize = 240 }: { size?: number }) {
  const [size, setSize] = useState(maxSize);
  const pet = useStore((s) => s.pet)!;
  const own = useStore((s) => s.look), trying = useStore((s) => s.trying);
  // Probador de la tienda: se ve puesta sin tocar lo que lleva de verdad.
  const look = useMemo(() => { const slot = trying ? COSMETIC_SLOT[trying] : undefined; return slot ? { ...own, [slot]: trying, dye: {} } : trying ? { ...own, showCyberware: true } : own; }, [own, trying]);
  const focusing = useStore((s) => s.focus.phase === "focus");
  const ambient = shade(FIELDS[look.field], -0.12);
  const dispatch = useStore((s) => s.dispatch);
  const say = useStore((s) => s.say);
  const [poke, setPoke] = useState(0);
  const [reaction, setReaction] = useState<"eat" | "pet" | "hit" | "jump" | "notice" | null>(null);
  const lastNotice = useRef(0);
  // Al pasar el cursor por encima se da cuenta (como mucho cada 4 s, para que no sea un tic).
  const onEnter = () => {
    const now = Date.now();
    if (now - lastNotice.current < 4000 || reaction) return;
    lastNotice.current = now;
    setReaction("notice");
    setPoke((v) => v + 1);
    setTimeout(() => setReaction((r) => (r === "notice" ? null : r)), 400);
  };
  // Al cambiarse de ropa da un saltito (no al cargar).
  const outfit = [look.hat, look.neck, look.eyes, look.body, look.ears].join(), worn = useRef(outfit);
  useEffect(() => { if (worn.current === outfit) return; worn.current = outfit; setReaction("jump"); setPoke((v) => v + 1); const t = setTimeout(() => setReaction(null), 420); return () => clearTimeout(t); }, [outfit]);
  // Al volver a la app te saluda: más efusiva cuanto mayor es el vínculo.
  const [hello, setHello] = useState<"wave" | "cheer" | null>(null);
  useEffect(() => {
    if (sessionStorage.getItem("nko:hello") || pet.care.sleeping || pet.care.away) return; const lv = bondLevel(bondOf(pet));
    const a = setTimeout(() => { sessionStorage.setItem("nko:hello", "1"); setHello(lv >= 3 ? "cheer" : "wave"); }, 2600), b = setTimeout(() => setHello(null), 4600); return () => { clearTimeout(a); clearTimeout(b); };
  }, []);
  const stage = useRef<HTMLDivElement>(null);
  const x = useRef(new Spring(0, 90, 11));
  const drag = useRef<{ startX: number; base: number; moved: boolean; lastX: number; lastT: number; v: number } | null>(null);
  const lastPet = useRef(0);

  const coat = coatOf(pet.species, pet.coat);
  const mood = currentMood(pet.care);
  const cyber = useMemo(() => ({ ...wareOf(installed(pet.build)), ...(trying ? wareOf([trying]) : {}) }), [pet.build, trying]);

  // Tamaño según la pantalla disponible (móvil vs escritorio).
  useEffect(() => {
    const parent = stage.current?.parentElement;
    if (!parent) return;
    const ro = new ResizeObserver(([e]) => {
      const h = e!.contentRect.height, w = e!.contentRect.width;
      const v = Math.round(Math.max(120, Math.min(maxSize * 1.25, h * 0.5, w * 0.6)));
      setSize(v);
      parent.closest<HTMLElement>(".screen, .room")?.style.setProperty("--pet-h", `${Math.round(v * 0.92)}px`);
    });
    ro.observe(parent);
    return () => ro.disconnect();
  }, [maxSize]);

  useEffect(() => {
    let raf = 0, last = performance.now();
    const frame = (t: number) => {
      const dt = Math.min(0.033, (t - last) / 1000);
      last = t;
      if (!drag.current) x.current.step(dt);
      if (stage.current) stage.current.style.transform = `translateX(calc(-50% + ${x.current.value.toFixed(1)}px))`;
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, []);

  // Reacciones externas (comer, jugar…) disparadas desde los módulos.
  useEffect(() => {
    const onReact = (e: Event) => {
      const r = (e as CustomEvent<"eat" | "pet" | "hit" | "jump">).detail;
      setReaction(r);
      setPoke((p) => p + 1);
      setTimeout(() => setReaction(null), r === "eat" ? 900 : 700);
    };
    window.addEventListener("nko:react", onReact);
    return () => window.removeEventListener("nko:react", onReact);
  }, []);

  const onDown = (e: React.PointerEvent) => {
    (e.target as Element).setPointerCapture?.(e.pointerId);
    drag.current = { startX: e.clientX, base: x.current.value, moved: false, lastX: e.clientX, lastT: performance.now(), v: 0 };
  };
  const onMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.startX;
    if (Math.abs(dx) > 4) d.moved = true;
    const max = (stage.current?.parentElement?.clientWidth ?? 600) / 2 - size / 2.4;
    const v = d.base + dx;
    x.current.value = Math.max(-max, Math.min(max, v));
    const now = performance.now();
    d.v = (e.clientX - d.lastX) / Math.max(1, now - d.lastT) * 1000;
    d.lastX = e.clientX; d.lastT = now;
  };
  const onUp = () => {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    if (d.moved) {
      const max = (stage.current?.parentElement?.clientWidth ?? 600) / 2 - size / 2.4;
      x.current.velocity = prefersReducedMotion() ? 0 : d.v * 0.4;
      x.current.target = Math.max(-max, Math.min(max, x.current.value + d.v * 0.12));
      return;
    }
    const now = Date.now();
    void vibrate(10);
    setReaction("pet");
    setPoke((p) => p + 1);
    setTimeout(() => setReaction(null), 650);
    if (now - lastPet.current > 1500) {
      lastPet.current = now;
      dispatch({ type: "care", action: { type: "pet" } });
      if (Math.random() < 0.35) say(["Mmm, ahí, justo ahí.", "Prrr… ¿eso es un abrazo?", "Otra vez. Otra vez."][Math.floor(Math.random() * 3)]!, 2500);
    }
  };
  const onDouble = () => {
    setReaction("jump");
    setPoke((p) => p + 1);
    setTimeout(() => setReaction(null), 500);
  };

  const elsewhere = (pet.location === "mobile" && !isNative()) || (pet.location === "desktop" && isNative());
  if (elsewhere) {
    return (
      <div className="pet-stage" style={{ cursor: "default", bottom: "24%" }}>
        <div className="away-note">
          <span className="mono">[fuera]</span>
          <p>{pet.name} se ha ido contigo en el {pet.location === "mobile" ? "móvil" : "ordenador"}. Cuando vuelva, pega su paquete en la radio.</p>
          <button className="btn sm" onClick={() => useStore.getState().setModule("net")}>abrir la radio</button>
        </div>
      </div>
    );
  }
  if (pet.care.away) {
    return (
      <div className="pet-stage" style={{ cursor: "default", bottom: "30%" }}>
        <div className="card" style={{ maxWidth: 280 }}>
          <div className="mono" style={{ color: "var(--ink-3)" }}>[de viaje]</div>
          <p style={{ margin: "6px 0 12px" }}>{pet.name} se ha ido de viaje porque llevaba mucho sin cuidados. Nunca muere: llámala y volverá.</p>
          <button className="btn primary" onClick={() => dispatch({ type: "care", action: { type: "callBack" } })}>llamar a {pet.name}</button>
        </div>
      </div>
    );
  }

  return (
    <div ref={stage} className="pet-stage" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} onPointerEnter={onEnter} onDoubleClick={onDouble}
      role="button" tabIndex={0} aria-label={`acariciar a ${pet.name}`} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onUp(); } }}>
      {look.room.cushion !== "ninguno" && <Zabuton color={look.room.cushion} w={size * look.size * 0.95} />}
      <Pet species={pet.species} fur={coat.fur} belly={coat.belly} accent={coat.accent} coatId={coat.id} mood={mood} look={look} cyber={cyber} poke={poke} reaction={reaction} act={hello} size={size * look.size} title={pet.name} ambient={ambient} light={1} grade={0.12} focusing={focusing} />
    </div>
  );
}

export const react = (r: "eat" | "pet" | "hit" | "jump") => window.dispatchEvent(new CustomEvent("nko:react", { detail: r }));

const CUSHION = { anil: ["#8592a6", "#5f6c82"], bermellon: ["#b8674f", "#8a4a37"], matcha: ["#9aa77a", "#6c7a52"] } as const;
/** Zabuton: cojín cuadrado visto en perspectiva, con el botón de tela del centro. Va debajo de la mascota. */
function Zabuton({ color, w }: { color: keyof typeof CUSHION; w: number }) {
  const [c, d] = CUSHION[color];
  return (
    <svg className="zabuton" viewBox="0 0 200 60" width={w * 0.8} height={w * 0.24} aria-hidden>
      <path d="M18 18 Q100 4 182 18 Q194 38 182 50 Q100 60 18 50 Q6 38 18 18 Z" fill={d} />
      <path d="M18 14 Q100 0 182 14 Q192 30 182 42 Q100 54 18 42 Q8 30 18 14 Z" fill={c} stroke="#2b2521" strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M40 22 Q100 14 160 22" stroke="#ffffff" strokeWidth="2" fill="none" opacity="0.18" strokeLinecap="round" />
    </svg>
  );
}
