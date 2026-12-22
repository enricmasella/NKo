import { BOND_LEVELS, BOND_NAMES, bondLevel, bondOf, bondProgress, dayKey, giftOf, tasteOf, ternura, xpForLevel, type PetState } from "@nko/core";
import { useStore, type CareMode } from "../store";
import { Night } from "./Night";
import { content } from "../content";
import { ItemArt } from "../components/ItemArt";
import { react } from "../components/PetStage";

const STATS = [["hunger", "hambre"], ["energy", "energía"], ["mood", "ánimo"], ["hygiene", "higiene"]] as const;
type Need = { title: string; lede: string; go: string; mode?: CareMode; act?: "sleep" | "wake" };

/** Qué le pasa ahora mismo, con una sola cosa que hacer. */
function needOf(p: PetState): Need {
  const s = p.care.stats, low = Math.min(s.hunger, s.energy, s.hygiene, s.mood);
  if (p.care.sleeping) return { title: "Está durmiendo.", lede: `Energía al ${Math.round(s.energy)}. Se despierta sola cuando esté llena.`, go: "despertarla", act: "wake" };
  if (low >= 72) return { title: "Está de maravilla.", lede: "Comida, limpia y con ganas. Buen momento para jugar un rato o pelear.", go: "jugar con ella", mode: "play" };
  if (low === s.hunger) return { title: s.hunger < 25 ? "Tiene mucha hambre." : "Le ruge la barriga.", lede: "Bien comida empieza las peleas con más RAM.", go: "darle de comer", mode: "eat" };
  if (low === s.energy) return { title: s.energy < 25 ? "Se cae de sueño." : "Empieza a bostezar.", lede: "Con poca energía pierde una acción al empezar a pelear.", go: "que duerma", act: "sleep" };
  if (low === s.hygiene) return { title: s.hygiene < 25 ? "Huele a contenedor." : "Le vendría bien un baño.", lede: "Sucia, sus implantes dan más fallos.", go: "bañarla", mode: "bath" };
  return { title: s.mood < 25 ? "Está tristona." : "Se aburre un poco.", lede: "Contenta acierta más golpes críticos.", go: "jugar con ella", mode: "play" };
}
const DO: { mode: CareMode; name: string; hint: string; scene: string }[] = [{ mode: "eat", name: "comer", hint: "con tu mano", scene: "mesa" }, { mode: "bath", name: "bañar", hint: "frotando", scene: "bano" }, { mode: "play", name: "jugar", hint: "dos juegos", scene: "patio" }];

export function Care() {
  const pet = useStore((s) => s.pet)!, dispatch = useStore((s) => s.dispatch), say = useStore((s) => s.say), open = useStore((s) => s.openCare), tasted = useStore((s) => s.tasted);
  const today = dayKey(new Date()), need = needOf(pet), food = content.shop.filter((i) => (pet.inventory[i.id] ?? 0) > 0 && i.kind !== "cosmetic"), t = ternura(pet.build, pet.level, content), xpNeed = xpForLevel(pet.level);
  const points = bondOf(pet), lv = bondLevel(points), gift = giftOf(pet, today), edible = content.shop.filter((i) => i.kind === "food" || i.kind === "treat");
  const rest = (type: "sleep" | "wake") => { if (dispatch({ type: "care", action: { type } })) say(type === "sleep" ? "Buenas noches…" : "¿Ya es de día?", 2200); };

  return (
    <div className="module-enter">
      <header>
        <h1 className="h1">{need.title}</h1>
        <p className="lede">{need.lede}</p>
        <div className="row care-now"><button className="btn primary" onClick={() => (need.mode ? open(need.mode) : rest(need.act!))}>{need.go}</button>{!pet.care.sleeping && need.act !== "sleep" && <button className="btn" onClick={() => rest("sleep")}>que duerma</button>}</div>
      </header>

      <section className="readout" aria-label="estado">
        {[...STATS.map(([k, label]) => [label, Math.round(pet.care.stats[k]), undefined] as const), ["ternura", t, "#d98f8a"] as const].map(([label, v, c], i) => (
          <div key={label} className={`meter ${v < 25 && !c ? "low" : ""}`} style={{ marginTop: i ? 12 : 0 }}>
            <span className="mono">{label}</span>
            <div className="bar" role="meter" aria-valuenow={v} aria-valuemin={0} aria-valuemax={100} aria-label={label}><div className="fill" style={{ ["--v" as string]: Math.max(0, Math.min(1, v / 100)), ...(c ? { ["--c" as string]: c } : {}) }} /></div>
            <span className="mono num" style={{ textAlign: "right" }}>{v}</span>
          </div>
        ))}
      </section>

      <section className="doings" aria-label="cuidarla">
        {DO.map((d) => <button key={d.mode} className="doing" disabled={pet.care.sleeping || pet.care.away} onClick={() => open(d.mode)}><span className="doing-pic" aria-hidden style={{ backgroundImage: `url(${import.meta.env.BASE_URL}scenes/${d.scene}-thumb.webp)` }} /><strong>{d.name}</strong><small>{d.hint}</small></button>)}
      </section>

      <section className="bond">
        <div className="card-head"><h2 className="h2">Vínculo</h2><span className="mono">nivel {lv} de {BOND_LEVELS.length - 1}</span></div>
        <p className="bond-name">{pet.name} {lv === 0 ? "y tú os estáis conociendo" : lv === 5 ? "y tú sois familia" : BOND_NAMES[lv]}.</p>
        <div className="meter bond-bar"><div className="bar" role="meter" aria-label="vínculo" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(bondProgress(points) * 100)}><div className="fill" style={{ ["--v" as string]: bondProgress(points), ["--c" as string]: "#c8553d" }} /></div></div>
        {gift ? <button className="gift" onClick={() => { if (dispatch({ type: "gift", day: today })) { react("jump"); say(`Toma: ${gift.text}.`, 5000); useStore.getState().toast(gift.credits ? `+${gift.credits} créditos` : gift.scrap ? `+${gift.scrap} chatarra` : gift.blueprints ? "+1 plano" : `+1 ${content.shop.find((i) => i.id === gift.item)?.name}`, "ok"); } }}><strong>Te ha guardado algo.</strong><span>Tócalo para ver qué es</span></button>
          : <p className="muted small">{lv < 2 ? "Crece al darle de comer, bañarla y jugar, un poco cada día. En el nivel 2 empezará a guardarte cosas." : "Hoy ya te ha dado su regalo. Mañana, otro."}</p>}
        <ul className="tastes" aria-label="gustos">{edible.map((i) => { const k = tasted.includes(i.id) ? tasteOf(pet.id, i, content) : null; return <li key={i.id} data-t={k ?? "no"}><ItemArt id={i.id} size={38} /><span>{k === "love" ? "le encanta" : k === "meh" ? "ni fu ni fa" : k ? "le gusta" : "sin probar"}</span></li>; })}</ul>
      </section>

      <section>
        <div className="card-head"><h2 className="h2">Despensa</h2><button className="linkish" onClick={() => useStore.getState().setModule("shop")}>ir a la tienda</button></div>
        {food.length === 0 && <p className="muted">Vacía. Unas croquetas cuestan 10 créditos.</p>}
        <div className="pantry">
          {food.map((i) => (
            <button key={i.id} className="pantry-item" disabled={pet.care.sleeping} aria-label={`usar ${i.name}, quedan ${pet.inventory[i.id]}`} onClick={() => { if (dispatch({ type: "use", itemId: i.id })) { react(i.kind === "food" || i.kind === "treat" ? "eat" : "jump"); if (i.kind === "food" || i.kind === "treat") useStore.getState().learnTaste(i.id); } }}>
              <ItemArt id={i.id} size={46} /><span><strong>{i.name}</strong><small>{Object.entries(i.effect).map(([k, v]) => `${v! > 0 ? "+" : "−"}${Math.abs(v!)} ${LABEL[k] ?? k}`).join(", ")}</small></span><b className="mono num">{pet.inventory[i.id]}</b>
            </button>
          ))}
        </div>
      </section>

      <Night />

      <section className="card">
        <div className="card-head"><span className="card-title">Nivel {pet.level}</span><span className="mono num">{pet.xp}/{xpNeed} xp</span></div>
        <div className="meter" style={{ gridTemplateColumns: "1fr", marginTop: 10 }}><div className="bar"><div className="fill" style={{ ["--v" as string]: Math.max(0, Math.min(1, pet.xp / xpNeed)) }} /></div></div>
        <div className="row mono" style={{ marginTop: 12, color: "var(--ink-2)" }}><span>{pet.wallet.credits} créditos</span><span>{pet.wallet.scrap} chatarra</span><span>{pet.wallet.blueprints} planos</span><span className="spacer" /><span>{pet.stats.battlesWon} ganados, {pet.stats.battlesLost} perdidos</span></div>
        <div className="row" style={{ marginTop: 14 }}>
          <button className="btn sm" disabled={pet.lastDaily === today} onClick={() => dispatch({ type: "daily", day: today }) && say("¡Paga del día! Gracias.", 2500)}>{pet.lastDaily === today ? "paga de hoy cobrada" : "cobrar la paga de hoy"}</button>
          {(pet.build.attributePoints > 0 || pet.build.perkPoints > 0) && <button className="btn sm" onClick={() => useStore.getState().setModule("deck")}>repartir {pet.build.attributePoints + pet.build.perkPoints} puntos</button>}
        </div>
      </section>
    </div>
  );
}

const LABEL: Record<string, string> = { hunger: "hambre", energy: "energía", mood: "ánimo", hygiene: "higiene", ternura: "ternura" };
