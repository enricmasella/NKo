import { useEffect, useRef, useState } from "react";
import { ACTIVE_ABILITIES, STATUS_LABEL, type Action, type Fighter, type StatusId } from "@nko/core";
import { useStore } from "../store";
import { content, coatOf } from "../content";
import { Pet } from "../components/Pet";
import { DEFAULT_LOOK } from "../look";

export function Battle() {
  const battle = useStore((s) => s.battle);
  const pet = useStore((s) => s.pet)!;
  const start = useStore((s) => s.startBattle);
  if (!battle) {
    const arena = content.enemies.filter((e) => !["jefe-chatarra", "jefa-torre"].includes(e.id));
    return (
      <div className="module-enter">
        <header>
          <span className="tag">módulo 04 · combate</span>
          <h1 className="h1">Arena de entrenamiento.</h1>
          <p className="lede">Por turnos, dos acciones por ronda. Elige tú o deja que decida tu mascota. Ganar da créditos, chatarra y experiencia; cansa y da hambre.</p>
        </header>
        <div className="grid2">
          {arena.map((e) => (
            <button key={e.id} className="card hover" style={{ textAlign: "left" }} onClick={() => start(e.id)} disabled={pet.care.sleeping || pet.care.away}>
              <div className="card-head"><span className="card-title">{e.name}</span><span className="chip">nv {e.level}</span></div>
              <div className="muted small">{e.hacks.length ? `netrunner · ${e.hacks.length} hacks` : `cuerpo a cuerpo · ${e.implants.length} implantes`}</div>
            </button>
          ))}
        </div>
        <p className="muted small">Duelos con amigos (contra su "fantasma" o en directo) en el módulo red.</p>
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
  const [shake, setShake] = useState<0 | 1 | null>(null);
  const prevHp = useRef([me.hp, foe.hp]);

  useEffect(() => {
    logRef.current?.scrollTo({ top: logRef.current.scrollHeight, behavior: "smooth" });
    const hit = me.hp < prevHp.current[0]! ? 0 : foe.hp < prevHp.current[1]! ? 1 : null;
    prevHp.current = [me.hp, foe.hp];
    if (hit !== null) { setShake(hit); setTimeout(() => setShake(null), 380); }
  }, [b.state.log.length]);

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
      <div className="grid2 fighters">
        <FighterCard f={me} side="me" shaking={shake === 0} pet={<Pet ambient="#2a2f33" species={me.species} fur={myCoat.fur} belly={myCoat.belly} accent={myCoat.accent} coatId={myCoat.id} mood="happy" look={useStore.getState().look} cyber={{}} size={86} still />} />
        <FighterCard f={foe} side="them" shaking={shake === 1} pet={<Pet ambient="#2a2f33" species={foe.species} fur={foeCoat.fur} belly={foeCoat.belly} accent={foeCoat.accent} coatId={foeCoat.id} mood="ok" look={{ ...DEFAULT_LOOK, eyeShape: "sleepy", blush: false }} cyber={{ os: !!enemy?.implants.length, arms: true }} size={86} still />} />
      </div>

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
        <section className="card" style={{ borderColor: b.state.winner === 0 ? "var(--field)" : "var(--bad)" }}>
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

function FighterCard({ f, side, pet, shaking }: { f: Fighter; side: "me" | "them"; pet: React.ReactNode; shaking: boolean }) {
  const pct = Math.max(0, f.hp / f.stats.hp) * 100;
  return (
    <div className={`card ${shaking ? "shake" : ""}`} style={{ display: "grid", gridTemplateColumns: "auto 1fr", gap: 12, alignItems: "center" }}>
      <div style={{ transform: side === "them" ? "scaleX(-1)" : undefined }}>{pet}</div>
      <div style={{ minWidth: 0 }}>
        <div className="card-head"><span className="card-title">{f.name}</span><span className="mono num">{Math.max(0, f.hp)}/{f.stats.hp}</span></div>
        <div className="hp" style={{ marginTop: 6 }}><i style={{ ["--v" as string]: Math.max(0, Math.min(1, (pct) / 100)), background: pct < 30 ? "var(--bad)" : pct < 60 ? "var(--warn)" : "var(--ok)" }} /></div>
        <div className="mono muted" style={{ marginTop: 6 }}>ram {f.ram}/{f.stats.ram}</div>
        <div className="row" style={{ gap: 4, marginTop: 6, minHeight: 20 }}>
          {(Object.keys(f.statuses) as StatusId[]).map((s) => <span key={s} className="chip">{STATUS_LABEL[s]} {f.statuses[s]}</span>)}
        </div>
      </div>
    </div>
  );
}
