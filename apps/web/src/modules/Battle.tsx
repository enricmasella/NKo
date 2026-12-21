import { useEffect, useRef, useState } from "react";
import { ACTIVE_ABILITIES, STATUS_LABEL, type Action, type Fighter, type StatusId } from "@nko/core";
import { useStore } from "../store";
import { content, coatOf } from "../content";
import { Pet, Stagger } from "../components/Pet";
import { DEFAULT_LOOK } from "../look";
import { prefersReducedMotion } from "../hooks/spring";
import type { LogEntry, SlotId } from "@nko/core";

const slotsOf = (ids: string[]) => { const c: Partial<Record<SlotId, boolean>> = {}; for (const id of ids) { const im = content.implants.find((x) => x.id === id); if (im) c[im.slot as SlotId] = true; } return c; };

export function Battle() {
  const battle = useStore((s) => s.battle);
  const pet = useStore((s) => s.pet)!;
  const start = useStore((s) => s.startBattle);
  if (!battle) {
    const arena = content.enemies.filter((e) => !["jefe-chatarra", "jefa-torre", "ia-rescate"].includes(e.id));
    return (
      <div className="module-enter">
        <header>
          <h1 className="h1">Arena de entrenamiento.</h1>
          <p className="lede">Dos acciones por ronda. Ganar da créditos, chatarra y experiencia.</p>
        </header>
        <div className="rivals">
          {arena.map((e, i) => {
            const c = coatOf(e.species, content.species.find((s) => s.id === e.species)!.coats[2]!.id), far = e.level > pet.level + 3;
            return (
              <button key={e.id} className="rival" data-far={far || undefined} onClick={() => start(e.id)} disabled={pet.care.sleeping || pet.care.away}>
                <span className="rival-pic" aria-hidden><Stagger i={i}><Pet ambient="#4a382c" species={e.species} fur={c.fur} belly={c.belly} accent={c.accent} coatId={c.id} mood="ok" look={{ ...DEFAULT_LOOK, eyeShape: "sleepy", blush: false }} cyber={slotsOf(e.implants)} size={132} still frozen /></Stagger></span>
                <span className="rival-lv mono">nv {e.level}</span>
                <span className="rival-name">{e.name}</span>
                <span className="rival-kind">{far ? "aún te queda grande" : e.hacks.length ? `netrunner, ${e.hacks.length} hacks` : e.implants.length ? `cuerpo a cuerpo, ${e.implants.length} implantes` : "cuerpo a cuerpo"}</span>
              </button>
            );
          })}
        </div>
        <p className="muted small arena-foot">¿Contra amigos? Pega su código de fantasma en <button className="linkish" onClick={() => useStore.getState().setModule("net")}>red</button>.</p>
      </div>
    );
  }
  return <Fight />;
}

function Fight() {
  const b = useStore((s) => s.battle)!;
  const round = useStore((s) => s.battleRound);
  const auto = useStore((s) => s.battleAuto);
  const end = useStore((s) => s.endBattle);
  const setModule = useStore((s) => s.setModule);
  const pet = useStore((s) => s.pet)!;
  const [me, foe] = b.state.fighters;
  const slots = b.state.round === 0 ? Math.min(me.firstTurnActions, me.stats.actions) : me.stats.actions - (me.statuses.slow ? 1 : 0);
  const [plan, setPlan] = useState<Action[]>([]);
  const logRef = useRef<HTMLDivElement>(null);
  const beat = useBeats(b.state.log);
  useEffect(() => { logRef.current?.scrollTo({ top: logRef.current.scrollHeight, behavior: "smooth" }); }, [b.state.log.length]);

  const ramUsed = plan.reduce((a, x) => a + (x.type === "hack" ? content.hacks.find((h) => h.id === x.hackId)?.ram ?? 0 : 0), 0);
  const ramAvail = Math.min(me.stats.ram, me.ram + me.stats.ramRegen);
  const add = (a: Action) => setPlan((p) => (p.length < slots ? [...p, a] : p));
  const go = () => { round(plan.length ? plan : undefined); setPlan([]); };
  const hasActive = me.abilities.some((a) => (ACTIVE_ABILITIES as readonly string[]).includes(a));
  const enemy = content.enemies.find((e) => e.id === b.enemyId);
  const myCoat = coatOf(pet.species, pet.coat);
  const foeCoat = coatOf(foe.species, content.species.find((s) => s.id === foe.species)!.coats[2]!.id);

  return (
    <div className="module-enter">
      <header className="row">
        <span className="tag">combate · ronda {b.state.round + 1}</span>
        <span className="spacer" />
        {!b.state.done && <button className="btn sm ghost" onClick={auto}>resolver automático</button>}
      </header>
      <Arena me={me} foe={foe} beat={beat} done={b.state.done} winner={b.state.winner}
        mine={<Pet ambient="#efe9df" species={me.species} fur={myCoat.fur} belly={myCoat.belly} accent={myCoat.accent} coatId={myCoat.id} mood={b.state.done && b.state.winner !== 0 ? "sad" : "happy"} look={useStore.getState().look} cyber={slotsOf(Object.values(pet.build.implants).flat() as string[])} size={120} still />}
        theirs={<Pet ambient="#efe9df" species={foe.species} fur={foeCoat.fur} belly={foeCoat.belly} accent={foeCoat.accent} coatId={foeCoat.id} mood="ok" look={{ ...DEFAULT_LOOK, eyeShape: "sleepy", blush: false }} cyber={slotsOf(enemy?.implants ?? [])} size={120} still />} />

      {!b.state.done ? (
        <section className="card">
          <div className="card-head"><span className="card-title">Tus acciones</span><span className="mono num">{plan.length}/{slots} · ram {ramUsed}/{ramAvail}</span></div>
          {slots === 0 && <p className="muted small">Estás en pantalla azul: pierdes esta ronda.</p>}
          <div className="row" style={{ marginTop: 10 }}>
            <button className="btn sm" onClick={() => add({ type: "attack" })} disabled={plan.length >= slots}>atacar</button>
            <button className="btn sm" onClick={() => add({ type: "defend" })} disabled={plan.length >= slots}>protegerse</button>
            {hasActive && <button className="btn sm" onClick={() => add({ type: "ability" })} disabled={plan.length >= slots || me.usedAbility || plan.some((p) => p.type === "ability")}>habilidad</button>}
            {me.deck.map((id) => {
              const h = content.hacks.find((x) => x.id === id)!;
              const dis = plan.length >= slots || ramUsed + h.ram > ramAvail || !!me.statuses.locked || (h.kind === "ultimate" && me.usedUltimate);
              return <button key={id} className="btn sm" onClick={() => add({ type: "hack", hackId: id })} disabled={dis} title={h.description}>{h.name} <span className="muted">{h.ram}</span></button>;
            })}
          </div>
          <div className="row" style={{ marginTop: 12 }}>
            <span className="mono muted" style={{ flex: 1 }}>{plan.length ? plan.map((a) => (a.type === "hack" ? content.hacks.find((h) => h.id === a.hackId)?.name : a.type === "attack" ? "atacar" : a.type === "defend" ? "proteger" : "habilidad")).join(" → ") : "sin elegir: decide tu mascota"}</span>
            {plan.length > 0 && <button className="btn sm ghost" onClick={() => setPlan([])}>borrar</button>}
            <button className="btn primary" onClick={go}>ejecutar ronda</button>
          </div>
        </section>
      ) : (
        <section className="card" style={{ borderColor: b.state.winner === 0 ? "var(--ok)" : "var(--bad)" }}>
          <div className="h2" style={{ margin: 0 }}>{b.state.winner === 0 ? "Victoria." : "Derrota."}</div>
          <p className="muted small">{b.state.winner === 0 ? "+40 créditos, +2 chatarra, +60 xp." : "+10 créditos, +20 xp. Revisa tu build."}</p>
          <div className="row">
            {b.storyNode ? <button className="btn primary" onClick={() => { const won = b.state.winner === 0; end(); setModule("story"); window.dispatchEvent(new CustomEvent("nko:story-battle", { detail: { won } })); }}>volver a la historia</button>
              : <button className="btn primary" onClick={end}>salir</button>}
          </div>
        </section>
      )}

      <div ref={logRef} className="log" aria-live="polite">
        {b.state.log.map((l, i) => <div key={i} className={l.kind === "end" || l.kind === "info" ? "sys" : l.actor === 0 ? "me" : "them"}><span className="sys">{String(l.round + 1).padStart(2, "0")} </span>{l.text}</div>)}
        {b.state.log.length === 0 && <div className="sys">esperando la primera ronda…</div>}
      </div>
    </div>
  );
}

type Beat = { e: LogEntry; dmg: number | null; n: number } | null;

/** Reproduce las líneas nuevas del registro de una en una (650 ms) para que se vea qué pasa. */
function useBeats(log: LogEntry[]): Beat {
  const [beat, setBeat] = useState<Beat>(null);
  const seen = useRef(log.length);
  const queue = useRef<LogEntry[]>([]);
  const timer = useRef<number | null>(null);
  const n = useRef(0);
  useEffect(() => {
    if (log.length < seen.current) seen.current = 0;
    queue.current.push(...log.slice(seen.current).filter((e) => e.kind !== "info" && e.kind !== "end"));
    seen.current = log.length;
    const step = () => {
      const e = queue.current.shift();
      if (!e) { timer.current = null; setBeat(null); return; }
      const m = /−(\d+)/.exec(e.text);
      setBeat({ e, dmg: m ? Number(m[1]) : null, n: ++n.current });
      timer.current = window.setTimeout(step, prefersReducedMotion() ? 250 : 650);
    };
    if (timer.current === null) step();
  }, [log.length]);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  return beat;
}

/** El dojo: tatami, dos mascotas frente a frente y sus etiquetas de vida colgadas. */
function Arena({ me, foe, beat, mine, theirs, done, winner }: { me: Fighter; foe: Fighter; beat: Beat; mine: React.ReactNode; theirs: React.ReactNode; done: boolean; winner: number | null }) {
  const a = beat?.e.actor ?? null, kind = beat?.e.kind;
  const target = a === null ? null : a === 0 ? 1 : 0;
  const refs = [useRef<HTMLDivElement>(null), useRef<HTMLDivElement>(null)] as const;
  // Cada golpe se anima con WAAPI sobre el contenedor (la mascota no se vuelve a montar).
  useEffect(() => {
    if (!beat || prefersReducedMotion()) return;
    const dir = (side: 0 | 1) => (side === 0 ? 1 : -1);
    const ease = "cubic-bezier(.2,.8,.2,1)";
    if (kind === "attack" && a !== null && target !== null) {
      refs[a].current?.animate([{ transform: "none" }, { transform: `translateX(${dir(a) * 42}px) rotate(${dir(a) * 6}deg)` }, { transform: "none" }], { duration: 420, easing: ease });
      if (beat.dmg) refs[target].current?.animate([{ transform: "none" }, { transform: `translateX(${dir(target) * -14}px) rotate(${dir(target) * -5}deg)`, offset: 0.45 }, { transform: "none" }], { duration: 420, delay: 140, easing: ease });
    }
    if ((kind === "hack" && target !== null) || (kind === "glitch" && a !== null)) {
      const who = kind === "hack" ? target! : a!;
      refs[who].current?.animate([{ filter: "none", transform: "none" }, { filter: "hue-rotate(150deg) saturate(2)", transform: "translateX(3px) skewX(6deg)" }, { filter: "none", transform: "translateX(-3px)" }, { filter: "hue-rotate(90deg)", transform: "skewX(-4deg)" }, { filter: "none", transform: "none" }], { duration: 480, delay: kind === "hack" ? 220 : 0, easing: "steps(5)" });
    }
    if (kind === "ability" && a !== null) refs[a].current?.animate([{ transform: "none" }, { transform: "translateY(-14px) scale(1.06)" }, { transform: "none" }], { duration: 520, easing: ease });
  }, [beat?.n]);
  const cls = (side: 0 | 1) => [
    "arena-fighter",
    a === side && kind === "defend" ? "guard" : "",
    a === side && kind === "ability" ? "overclock" : "",
    done && winner !== null && winner !== side ? "down" : "",
    done && winner === side ? "won" : "",
  ].filter(Boolean).join(" ");
  return (
    <section className="arena" aria-label="combate">
      <Tag f={me} side="me" />
      <Tag f={foe} side="them" />
      <svg className="arena-wire" viewBox="0 0 400 60" preserveAspectRatio="none" aria-hidden>
        {kind === "hack" && <path key={beat!.n} className={`wire ${a === 1 ? "rev" : ""}`} d="M70 40 C150 -10 250 -10 330 40" />}
      </svg>
      <div ref={refs[0]} className={cls(0)} data-side="me">{mine}<svg className="shield" viewBox="0 0 120 130" aria-hidden><path d="M60 4 C100 10 116 40 112 80 C106 112 80 126 60 126 C40 126 14 112 8 80 C4 40 20 10 60 4Z" fill="#7fe0c8" fillOpacity="0.14" stroke="#4fae96" strokeWidth="2.5" strokeDasharray="6 5" /></svg></div>
      <div ref={refs[1]} className={cls(1)} data-side="them"><div className="flip">{theirs}</div><svg className="shield" viewBox="0 0 120 130" aria-hidden><path d="M60 4 C100 10 116 40 112 80 C106 112 80 126 60 126 C40 126 14 112 8 80 C4 40 20 10 60 4Z" fill="#7fe0c8" fillOpacity="0.14" stroke="#4fae96" strokeWidth="2.5" strokeDasharray="6 5" /></svg></div>
      {beat?.dmg != null && <span key={`d${beat.n}`} className="dmg num" data-side={beat.e.text.includes("contraataca") || beat.e.text.includes("devuelve") || beat.e.text.includes("ICE") ? (a === 0 ? "them" : "me") : (target === 0 ? "me" : "them")}>−{beat.dmg}</span>}
      <p className="arena-caption mono" aria-live="polite">{beat ? beat.e.text : done ? (winner === 0 ? "victoria" : "derrota") : "elige tus acciones"}</p>
    </section>
  );
}

function Tag({ f, side }: { f: Fighter; side: "me" | "them" }) {
  const v = Math.max(0, Math.min(1, f.hp / f.stats.hp));
  return (
    <div className="arena-tag" data-side={side}>
      <div className="row" style={{ justifyContent: "space-between", gap: 8 }}><strong>{f.name}</strong><span className="mono num">{Math.max(0, f.hp)}/{f.stats.hp}</span></div>
      <div className="hp" role="meter" aria-label={`vida de ${f.name}`} aria-valuemin={0} aria-valuemax={f.stats.hp} aria-valuenow={Math.max(0, f.hp)}><i style={{ ["--v" as string]: v, background: v < 0.3 ? "var(--bad)" : v < 0.6 ? "var(--warn)" : "var(--ok)" }} /></div>
      <div className="mono small muted">ram {f.ram}/{f.stats.ram}</div>
      <div className="row" style={{ gap: 4, minHeight: 18 }}>{(Object.keys(f.statuses) as StatusId[]).map((s) => <span key={s} className="chip">{STATUS_LABEL[s]} {f.statuses[s]}</span>)}</div>
    </div>
  );
}
