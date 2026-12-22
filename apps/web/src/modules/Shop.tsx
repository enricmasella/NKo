import { getNode } from "@nko/core";
import { useEffect, useState } from "react";
import { tabKeys } from "../components/tabs";
import { useStore } from "../store";
import { content, coatOf } from "../content";
import { COSMETIC_SLOT } from "../look";
import { Pet, Stagger } from "../components/Pet";
import { shot } from "../components/tabs";
import { SLOT } from "./Deck";

type Tab = "supplies" | "ware" | "hacks" | "wear";
const RAR: Record<string, string> = { common: "común", rare: "rara", epic: "épica", legendary: "legendaria", prototype: "prototipo" };

export function Shop() {
  const pet = useStore((s) => s.pet)!;
  const dispatch = useStore((s) => s.dispatch);
  const toast = useStore((s) => s.toast);
  const [tab, setTab] = useState<Tab>("supplies");
  const w = pet.wallet;
  const openTale = useStore((s) => s.openTale), atStall = useStore((s) => !!s.pet && getNode(content, s.pet.story.chapter, s.pet.story.node)?.type === "shop");
  const look = useStore((s) => s.look), setLook = useStore((s) => s.setLook), trying = useStore((s) => s.trying), tryOn = useStore((s) => s.tryOn);
  const coat = coatOf(pet.species, pet.coat);
  // En ropa, la cámara va a la mascota: hace de probador.
  useEffect(() => { shot(tab === "wear" || tab === "ware" ? "style" : null); tryOn(null); }, [tab]);
  useEffect(() => () => { shot(null); tryOn(null); }, []);
  const buy = (ok: boolean, name: string) => { if (ok) toast(`comprado: ${name}`, "ok"); };

  return (
    <div className="module-enter">
      <header>
        {atStall && <button className="btn sm story-back" onClick={openTale}>volver a la historia</button>}
        <h1 className="h1">Mercado de chatarra.</h1>
        <p className="lede">Todo se consigue jugando. Lo épico y legendario pide planos.</p>
        <div className="row mono" style={{ marginTop: 12 }}><span className="chip">{w.credits} créditos</span><span className="chip">{w.scrap} chatarra</span><span className="chip">{w.blueprints} planos</span></div>
      </header>
      <div className="tabstrip" role="tablist" onKeyDown={tabKeys}>
        {([["supplies", "provisiones"], ["ware", "cyberdoc"], ["hacks", "hacks"], ["wear", "ropa"]] as const).map(([k, l]) => (
          <button key={k} role="tab" aria-selected={tab === k} className="tab" tabIndex={tab === k ? 0 : -1} onClick={(e) => { setTab(k); e.currentTarget.scrollIntoView({ block: "nearest", inline: "nearest" }); }}>{l}</button>
        ))}
      </div>

      {tab === "supplies" && (
        <div className="shelf">
          {content.shop.filter((i) => i.kind !== "cosmetic").map((i) => (
            <div key={i.id} className="shelf-item">
              <ItemGlyph kind={i.kind} />
              <div className="shelf-text">
                <span className="card-title">{i.name}{(pet.inventory[i.id] ?? 0) > 0 && <span className="owned-n mono"> ×{pet.inventory[i.id]}</span>}</span>
                <span className="muted small">{i.description}</span>
              </div>
              <Price price={i.price} name={i.name} onBuy={() => buy(dispatch({ type: "buy", itemId: i.id }), i.name)} />
            </div>
          ))}
        </div>
      )}

      {tab === "ware" && <>
        <p className="small muted shelf-tip">Toca una pieza para ver cómo le queda.</p>
        <div className="shelf one">
          {content.implants.filter((i) => i.rarity !== "prototype").sort((a, b) => a.price - b.price).map((i, n) => {
            const on = trying === i.id;
            const bp = i.rarity === "epic" ? 1 : i.rarity === "legendary" ? 3 : 0;
            return (
              <div key={i.id} className="shelf-item wearable" data-on={on || undefined}>
                <button className="try" aria-pressed={on} onClick={() => tryOn(on ? null : i.id)}>
                  <span className="try-pic" aria-hidden><Stagger i={n}><Pet ambient="#efe9df" species={pet.species} fur={coat.fur} belly={coat.belly} accent={coat.accent} coatId={coat.id} mood="happy" look={{ ...look, hat: null, neck: null, eyes: null, body: null, ears: null, showCyberware: true }} cyber={{ [i.slot]: i.rarity }} size={84} still frozen /></Stagger></span>
                  <span className="shelf-text">
                  <span className="card-title">{i.name}</span>
                  <span className="muted small">{i.description}</span>
                  <span className="shelf-meta mono"><span className={`rar-ink rar-${i.rarity}`}>{RAR[i.rarity]}</span><span>{SLOT[i.slot]}</span><span>ocupa {i.cost}</span><span>ternura −{i.ternura}</span></span>
                  </span>
                </button>
                <Price price={i.price} plans={bp} owned={(pet.inventory[i.id] ?? 0) > 0} name={i.name} onBuy={() => buy(dispatch({ type: "buyImplant", implantId: i.id }), i.name)} />
              </div>
            );
          })}
        </div>
      </>}

      {tab === "hacks" && (
        <div className="shelf one">
          {content.hacks.map((h) => (
            <div key={h.id} className="shelf-item plain">
              <div className="shelf-text">
                <span className="card-title">{h.name}</span>
                <span className="muted small">{h.description}</span>
                <span className="shelf-meta mono"><span>{HACK_KIND[h.kind] ?? h.kind}</span><span>{h.ram} de ram</span></span>
              </div>
              <Price price={h.price} owned={(pet.inventory[h.id] ?? 0) > 0} name={h.name} onBuy={() => buy(dispatch({ type: "buyHack", hackId: h.id }), h.name)} />
            </div>
          ))}
        </div>
      )}

      {tab === "wear" && <>
        <p className="small muted shelf-tip">Toca una prenda para probársela.</p>
        <div className="shelf one">
          {content.shop.filter((i) => i.kind === "cosmetic").map((i, n) => {
            const slot = COSMETIC_SLOT[i.id], owned = (pet.inventory[i.id] ?? 0) > 0, on = trying === i.id;
            if (!slot) return null;
            return (
              <div key={i.id} className="shelf-item wearable" data-on={on || undefined}>
                <button className="try" aria-pressed={on} onClick={() => tryOn(on ? null : i.id)}>
                  <span className="try-pic" aria-hidden><Stagger i={n}><Pet ambient="#efe9df" species={pet.species} fur={coat.fur} belly={coat.belly} accent={coat.accent} coatId={coat.id} mood="happy" look={{ ...look, hat: null, neck: null, eyes: null, body: null, ears: null, dye: {}, [slot]: i.id }} cyber={{}} size={84} still frozen /></Stagger></span>
                  <span className="shelf-text"><span className="card-title">{i.name}</span><span className="muted small">{i.description}</span></span>
                </button>
                {owned ? <button className="btn sm" onClick={() => { tryOn(null); setLook({ [slot]: look[slot] === i.id ? null : i.id }); }}>{look[slot] === i.id ? "quitar" : "poner"}</button>
                  : <Price price={i.price} name={i.name} onBuy={() => { if (dispatch({ type: "buy", itemId: i.id })) { tryOn(null); setLook({ [slot]: i.id }); toast(`comprado y puesto: ${i.name}`, "ok"); } }} />}
              </div>
            );
          })}
        </div>
      </>}
    </div>
  );
}

/** Etiqueta de precio, igual en toda la tienda. Si no llega, dice cuánto falta en vez de apagarse sin más. */
function Price({ price, plans = 0, owned = false, name, onBuy }: { price: number; plans?: number; owned?: boolean; name: string; onBuy: () => void }) {
  const w = useStore((s) => s.pet!.wallet);
  if (owned) return <span className="price-own small">tuyo</span>;
  const c = price - w.credits, p = plans - w.blueprints, short = c > 0 || p > 0;
  return (
    <span className="price">
      <button className="price-tag" disabled={short} onClick={onBuy} aria-label={`comprar ${name} por ${price} créditos${plans ? ` y ${plans} planos` : ""}`}><span className="num">{price}</span>c{plans ? ` + ${plans}p` : ""}</button>
      {short && <span className="price-short">{c > 0 ? `faltan ${c}c` : `faltan ${p} ${p === 1 ? "plano" : "planos"}`}</span>}
    </span>
  );
}
const HACK_KIND: Record<string, string> = { recon: "reconocimiento", damage: "daño", control: "control", defense: "defensa", ultimate: "definitivo" };

const ink = "currentColor";
/** Dibujo a línea del tipo de provisión: la balda se lee de un vistazo sin iconos genéricos. */
function ItemGlyph({ kind }: { kind: string }) {
  const p = { fill: "none", stroke: ink, strokeWidth: 2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  return (
    <svg className="item-glyph" viewBox="0 0 36 36" width="36" height="36" aria-hidden>
      {kind === "food" && <><path d="M5 18 Q5 30 18 30 Q31 30 31 18 Z" {...p} /><path d="M24 5 L29 15 M28 4 L33 13" {...p} /></>}
      {kind === "treat" && <><rect x="9" y="10" width="18" height="18" rx="4" {...p} /><path d="M9 15 L3 11 M9 23 L3 27 M27 15 L33 11 M27 23 L33 27" {...p} /></>}
      {kind === "toy" && <><circle cx="18" cy="18" r="11" {...p} /><path d="M7 18 Q18 10 29 18 M18 7 Q12 18 18 29" {...p} /></>}
      {kind === "soap" && <><rect x="6" y="15" width="22" height="13" rx="5" {...p} /><circle cx="26" cy="9" r="3" {...p} /><circle cx="31" cy="15" r="2" {...p} /></>}
    </svg>
  );
}
