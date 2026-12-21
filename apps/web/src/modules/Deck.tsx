import { useState } from "react";
import { tabKeys } from "../components/tabs";
import { Empty } from "../components/Empty";
import { capacity, combatStats, deckSize, PERK_TIERS, SLOT_COUNTS, ternura, usedCapacity, type AttributeId, type SlotId } from "@nko/core";
import { useStore } from "../store";
import { content, speciesById } from "../content";

export const ATTR: Record<AttributeId, [string, string]> = {
  body: ["cuerpo", "vida y aguante"],
  reflexes: ["reflejos", "velocidad, esquiva, daño"],
  tech: ["técnica", "capacidad de cyberware"],
  int: ["inteligencia", "RAM y potencia de hack"],
  cool: ["temple", "críticos y resistencia"],
};
export const SLOT: Record<SlotId, string> = {
  os: "sistema operativo", cortex: "córtex frontal", ocular: "ocular", nervous: "nervioso", circulatory: "circulatorio",
  immune: "inmune", integumentary: "tegumentario", skeleton: "esqueleto", hands: "manos", arms: "brazos", legs: "piernas", tail: "cola",
};
const RAR: Record<string, string> = { common: "común", rare: "rara", epic: "épica", legendary: "legendaria", prototype: "prototipo" };

export function Deck() {
  const pet = useStore((s) => s.pet)!;
  const dispatch = useStore((s) => s.dispatch);
  const [tab, setTab] = useState<"attr" | "ware" | "hacks">("attr");
  const b = pet.build;
  const cs = combatStats(b, pet.level, content, speciesById(pet.species).bonus);
  const cap = capacity(b, pet.level, content), used = usedCapacity(b, content);
  const t = ternura(b, pet.level, content);
  const owned = content.implants.filter((i) => (pet.inventory[i.id] ?? 0) > 0);
  const hacks = content.hacks.filter((h) => (pet.inventory[h.id] ?? 0) > 0);
  const dsize = deckSize(b, content);

  return (
    <div className="module-enter">
      <header>
        <span className="tag">módulo 03 · cyberdeck</span>
        <h1 className="h1">Tu build.</h1>
        <p className="lede">Atributos, perks de rol, cyberware por sistema del cuerpo y hacks. Cada implante resta Ternura: si baja mucho, se vuelve fría.</p>
      </header>

      <section className="card spec" aria-label="estadísticas de combate">
        {([["vida", cs.hp], ["ataque", cs.attack], ["armadura", cs.armor], ["velocidad", cs.speed], ["ram", cs.ram], ["hack", cs.hackPower], ["crítico", `${Math.round(cs.crit * 100)}%`], ["esquiva", `${Math.round(cs.dodge * 100)}%`], ["acciones", cs.actions]] as const).map(([k, v]) => (
          <div key={k} className="spec-cell"><span className="mono small muted">{k}</span><span className="num spec-v">{v}</span></div>
        ))}
      </section>

      <div className="tabstrip" role="tablist" onKeyDown={tabKeys}>
        {([["attr", "atributos y perks"], ["ware", "cyberware"], ["hacks", "hacks"]] as const).map(([k, l]) => (
          <button key={k} role="tab" aria-selected={tab === k} className="tab" tabIndex={tab === k ? 0 : -1} onClick={(e) => { setTab(k); e.currentTarget.scrollIntoView({ block: "nearest", inline: "nearest" }); }}>{l}</button>
        ))}
      </div>

      {tab === "attr" && (
        <>
          <section>
            <div className="card-head"><h2 className="h2">Atributos</h2><span className="tag">{b.attributePoints} puntos</span></div>
            <div style={{ display: "grid", gap: 8 }}>
              {(Object.keys(ATTR) as AttributeId[]).map((a) => (
                <div key={a} className="card" style={{ display: "grid", gridTemplateColumns: "1fr auto auto", gap: 12, alignItems: "center", padding: "10px 14px" }}>
                  <div><div className="card-title">{ATTR[a][0]}</div><div className="muted small">{ATTR[a][1]}</div></div>
                  <div className="row" style={{ gap: 3 }} aria-label={`${b.attributes[a]} de 20`}>
                    {Array.from({ length: 20 }, (_, i) => <span key={i} style={{ width: 5, height: 14, borderRadius: 1, background: i < b.attributes[a] ? "var(--accent)" : "#e8e1d4", transition: "background-color 300ms" }} />)}
                  </div>
                  <button className="btn sm" disabled={b.attributePoints <= 0 || b.attributes[a] >= 20} onClick={() => dispatch({ type: "alloc", attr: a })} aria-label={`subir ${ATTR[a][0]}`}>+</button>
                </div>
              ))}
            </div>
          </section>
          <section>
            <div className="card-head"><h2 className="h2">Perks</h2><span className="tag">{b.perkPoints} puntos · umbrales {PERK_TIERS.join("/")}</span></div>
            {content.roles.map((r) => (
              <div key={r.id} style={{ marginBottom: 18 }}>
                <div className="row" style={{ marginBottom: 8 }}><span className="card-title">{r.name}</span><span className="muted small">{r.fantasy}</span></div>
                <div className="grid2">
                  {content.perks.filter((p) => p.role === r.id).map((p) => {
                    const has = b.perks.includes(p.id);
                    const ok = b.attributes[r.attribute] >= p.requires;
                    return (
                      <button key={p.id} className={`card hover ${has ? "sel" : ""}`} style={{ textAlign: "left", opacity: ok || has ? 1 : 0.45 }} disabled={has || !ok || b.perkPoints <= 0} onClick={() => dispatch({ type: "perk", perkId: p.id })}>
                        <div className="card-head"><span className="card-title">{p.name}</span><span className="chip">{ATTR[r.attribute][0].slice(0, 3)} {p.requires}</span></div>
                        <div className="muted small">{p.description}</div>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </section>
        </>
      )}

      {tab === "ware" && (
        <section>
          <div className="card" style={{ marginBottom: 12 }}>
            <div className="meter" style={{ gridTemplateColumns: "88px 1fr 60px" }}><span className="mono">capacidad</span><div className={`bar`}><div className="fill" style={{ ["--v" as string]: Math.max(0, Math.min(1, (Math.min(100, (used / cap) * 100)) / 100)), ["--c" as string]: used > cap ? "var(--bad)" : undefined }} /></div><span className="mono num" style={{ textAlign: "right" }}>{used}/{cap}</span></div>
            <div className="meter" style={{ gridTemplateColumns: "88px 1fr 60px", marginTop: 10 }}><span className="mono">ternura</span><div className="bar"><div className="fill" style={{ ["--v" as string]: Math.max(0, Math.min(1, (t) / 100)), ["--c" as string]: "#d98f8a" }} /></div><span className="mono num" style={{ textAlign: "right" }}>{t}</span></div>
            {used > cap && <p className="small" style={{ color: "var(--bad)", margin: "8px 0 0" }}>Sobrecarga: más daño, pero la Ternura cae rápido.</p>}
          </div>
          <div style={{ display: "grid", gap: 8 }}>
            {(Object.keys(SLOT) as SlotId[]).map((slot) => {
              const eq = b.implants[slot] ?? [];
              const avail = owned.filter((i) => i.slot === slot && !eq.includes(i.id));
              return (
                <div key={slot} className="card" style={{ padding: "10px 14px" }}>
                  <div className="card-head"><span className="mono">{SLOT[slot]}</span><span className="tag">{eq.length}/{SLOT_COUNTS[slot]}</span></div>
                  <div className="row" style={{ marginTop: 8 }}>
                    {eq.map((id) => { const i = content.implants.find((x) => x.id === id)!; return (
                      <button key={id} className={`chip rar rar-${i.rarity}`} style={{ background: "none", cursor: "pointer" }} onClick={() => dispatch({ type: "unequip", implantId: id })} title="quitar">{i.name} ×</button>
                    ); })}
                    {avail.map((i) => <button key={i.id} className="btn sm ghost" onClick={() => dispatch({ type: "equip", implantId: i.id })} title={i.description}>+ {i.name} <span className="muted">({i.cost})</span></button>)}
                    {eq.length === 0 && avail.length === 0 && <span className="muted small">vacío</span>}
                  </div>
                </div>
              );
            })}
          </div>
          <p className="muted small">Cada implante muestra su coste de capacidad. Rareza: {Object.values(RAR).join(" · ")}.</p>
        </section>
      )}

      {tab === "hacks" && (
        <section>
          <div className="card-head"><h2 className="h2">Cola de hacks</h2><span className="tag">{b.deck.length}/{dsize} huecos</span></div>
          {dsize === 0 && <p className="muted">Necesitas un sistema operativo tipo cyberdeck en la ranura de SO.</p>}
          <div className="grid2">
            {hacks.map((h) => {
              const loaded = b.deck.includes(h.id);
              return (
                <button key={h.id} className={`card hover ${loaded ? "sel" : ""}`} style={{ textAlign: "left" }} disabled={dsize === 0}
                  onClick={() => dispatch(loaded ? { type: "unloadHack", hackId: h.id } : { type: "loadHack", hackId: h.id })}>
                  <div className="card-head"><span className="card-title">{h.name}</span><span className="chip">{h.ram} ram</span></div>
                  <div className="muted small">{h.description}</div>
                </button>
              );
            })}
          </div>
          {hacks.length === 0 && <Empty art="chip" action={<button className="btn sm" onClick={() => useStore.getState().setModule("shop")}>ver hacks en la tienda</button>}>Aún no tienes quickhacks.</Empty>}
        </section>
      )}
    </div>
  );
}
