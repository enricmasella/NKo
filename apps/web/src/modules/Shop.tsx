import { useState } from "react";
import { tabKeys } from "../components/tabs";
import { useStore } from "../store";
import { content } from "../content";
import { SLOT } from "./Deck";

type Tab = "supplies" | "ware" | "hacks" | "wear";
const RAR: Record<string, string> = { common: "común", rare: "rara", epic: "épica", legendary: "legendaria", prototype: "prototipo" };

export function Shop() {
  const pet = useStore((s) => s.pet)!;
  const dispatch = useStore((s) => s.dispatch);
  const toast = useStore((s) => s.toast);
  const [tab, setTab] = useState<Tab>("supplies");
  const w = pet.wallet;
  const buy = (ok: boolean, name: string) => { if (ok) toast(`comprado: ${name}`, "ok"); };

  return (
    <div className="module-enter">
      <header>
        <span className="tag">módulo 06 · mercado de chatarra</span>
        <h1 className="h1">Tienda.</h1>
        <p className="lede">Todo se consigue jugando: créditos por cuidarla, por enfocarte y por ganar. Lo épico y legendario pide planos.</p>
        <div className="row mono" style={{ marginTop: 12 }}><span className="chip">{w.credits} créditos</span><span className="chip">{w.scrap} chatarra</span><span className="chip">{w.blueprints} planos</span></div>
      </header>
      <div className="tabstrip" role="tablist" onKeyDown={tabKeys}>
        {([["supplies", "provisiones"], ["ware", "cyberdoc"], ["hacks", "hacks"], ["wear", "ropa"]] as const).map(([k, l]) => (
          <button key={k} role="tab" aria-selected={tab === k} className="tab" tabIndex={tab === k ? 0 : -1} onClick={() => setTab(k)}>{l}</button>
        ))}
      </div>

      {tab === "supplies" && (
        <div className="grid2">
          {content.shop.filter((i) => i.kind !== "cosmetic").map((i) => (
            <div key={i.id} className="card hover">
              <div className="card-head"><span className="card-title">{i.name}</span><span className="mono num">{i.price}c</span></div>
              <p className="muted small" style={{ margin: "4px 0 10px" }}>{i.description}</p>
              <div className="row"><span className="mono muted">tienes {pet.inventory[i.id] ?? 0}</span><span className="spacer" /><button className="btn sm" disabled={w.credits < i.price} onClick={() => buy(dispatch({ type: "buy", itemId: i.id }), i.name)}>comprar</button></div>
            </div>
          ))}
        </div>
      )}

      {tab === "ware" && (
        <div style={{ display: "grid", gap: 8 }}>
          {content.implants.filter((i) => i.rarity !== "prototype").sort((a, b) => a.price - b.price).map((i) => {
            const owned = (pet.inventory[i.id] ?? 0) > 0;
            const bp = i.rarity === "epic" ? 1 : i.rarity === "legendary" ? 3 : 0;
            return (
              <div key={i.id} className="card hover" style={{ display: "grid", gridTemplateColumns: "1fr auto", gap: 10, alignItems: "center" }}>
                <div>
                  <div className="row" style={{ gap: 8 }}><span className="card-title">{i.name}</span><span className={`chip rar rar-${i.rarity}`}>{RAR[i.rarity]}</span><span className="chip">{SLOT[i.slot]}</span></div>
                  <div className="muted small" style={{ marginTop: 4 }}>{i.description} · coste {i.cost} · ternura −{i.ternura}</div>
                </div>
                <button className="btn sm" disabled={owned || w.credits < i.price || w.blueprints < bp} onClick={() => buy(dispatch({ type: "buyImplant", implantId: i.id }), i.name)}>
                  {owned ? "tuyo" : `${i.price}c${bp ? ` + ${bp}p` : ""}`}
                </button>
              </div>
            );
          })}
        </div>
      )}

      {tab === "hacks" && (
        <div className="grid2">
          {content.hacks.map((h) => {
            const owned = (pet.inventory[h.id] ?? 0) > 0;
            return (
              <div key={h.id} className="card hover">
                <div className="card-head"><span className="card-title">{h.name}</span><span className="chip">{h.ram} ram</span></div>
                <p className="muted small" style={{ margin: "4px 0 10px" }}>{h.description}</p>
                <div className="row"><span className="tag">{h.kind}</span><span className="spacer" /><button className="btn sm" disabled={owned || w.credits < h.price} onClick={() => buy(dispatch({ type: "buyHack", hackId: h.id }), h.name)}>{owned ? "tuyo" : `${h.price}c`}</button></div>
              </div>
            );
          })}
        </div>
      )}

      {tab === "wear" && (
        <div className="grid2">
          {content.shop.filter((i) => i.kind === "cosmetic").map((i) => {
            const owned = (pet.inventory[i.id] ?? 0) > 0;
            return (
              <div key={i.id} className="card hover">
                <div className="card-head"><span className="card-title">{i.name}</span><span className="mono num">{i.price}c</span></div>
                <p className="muted small" style={{ margin: "4px 0 10px" }}>{i.description}</p>
                <div className="row"><span className="spacer" /><button className="btn sm" disabled={owned || w.credits < i.price} onClick={() => buy(dispatch({ type: "buy", itemId: i.id }), i.name)}>{owned ? "tuyo · póntelo en estilo" : "comprar"}</button></div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
