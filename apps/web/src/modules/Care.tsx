import { dayKey, ternura, xpForLevel } from "@nko/core";
import { Empty } from "../components/Empty";
import { useStore } from "../store";
import { Night } from "./Night";
import { content } from "../content";
import { react } from "../components/PetStage";

const STATS = [
  ["hunger", "hambre"],
  ["energy", "energía"],
  ["mood", "ánimo"],
  ["hygiene", "higiene"],
] as const;

export function Care() {
  const pet = useStore((s) => s.pet)!;
  const dispatch = useStore((s) => s.dispatch);
  const say = useStore((s) => s.say);
  const today = dayKey(new Date());
  const food = content.shop.filter((i) => (pet.inventory[i.id] ?? 0) > 0 && i.kind !== "cosmetic");
  const t = ternura(pet.build, pet.level, content);
  const xpNeed = xpForLevel(pet.level);

  const act = (type: "play" | "clean" | "sleep" | "wake") => {
    if (dispatch({ type: "care", action: { type } })) {
      if (type === "play") { react("jump"); say("¡Otra! ¡Otra!", 2000); }
      if (type === "clean") { react("pet"); say("Huelo a nuevo.", 2000); }
      if (type === "sleep") say("Buenas noches…", 2000);
    }
  };

  return (
    <div className="module-enter">
      <header>
        <h1 className="h1">Lo básico, cada día.</h1>
        <p className="lede">Las necesidades bajan con el tiempo real, también con la app cerrada. Cuidarla da ventaja en combate: más batería, primer turno completo y menos glitches.</p>
      </header>

      {(pet.build.attributePoints > 0 || pet.build.perkPoints > 0) && (
        <button className="card hover sel" style={{ textAlign: "left", width: "100%" }} onClick={() => useStore.getState().setModule("deck")}>
          <div className="card-head"><span className="card-title">Tienes {pet.build.attributePoints} puntos de atributo y {pet.build.perkPoints} de perk</span><span className="tag">cyberdeck →</span></div>
          <div className="muted small">Repártelos antes de pelear: definen su rol (netrunner, solo, samurai…).</div>
        </button>
      )}

      <section className="readout" aria-label="estado">
        {STATS.map(([k, label]) => {
          const v = Math.round(pet.care.stats[k]);
          return (
            <div key={k} className={`meter ${v < 25 ? "low" : ""}`} style={{ marginTop: k === "hunger" ? 0 : 12 }}>
              <span className="mono">{label}</span>
              <div className="bar" role="meter" aria-valuenow={v} aria-valuemin={0} aria-valuemax={100} aria-label={label}><div className="fill" style={{ ["--v" as string]: Math.max(0, Math.min(1, (v) / 100)) }} /></div>
              <span className="mono num" style={{ textAlign: "right" }}>{v}</span>
            </div>
          );
        })}
        <div className="meter" style={{ marginTop: 12 }}>
          <span className="mono">ternura</span>
          <div className="bar"><div className="fill" style={{ ["--v" as string]: Math.max(0, Math.min(1, (t) / 100)), ["--c" as string]: "#d98f8a" }} /></div>
          <span className="mono num" style={{ textAlign: "right" }}>{t}</span>
        </div>
      </section>

      <section>
        <h2 className="h2">Acciones</h2>
        <div className="grid2 actions">
          <button className="btn" onClick={() => act("play")} disabled={pet.care.sleeping}><span>jugar</span><span className="hint">+ánimo −energía</span></button>
          <button className="btn" onClick={() => act("clean")}><span>bañar</span><span className="hint">+higiene</span></button>
          {pet.care.sleeping
            ? <button className="btn" onClick={() => act("wake")}><span>despertar</span><span className="hint">sigue con el día</span></button>
            : <button className="btn" onClick={() => act("sleep")}><span>dormir</span><span className="hint">+energía con el tiempo</span></button>}
          <button className="btn" disabled={pet.lastDaily === today} onClick={() => dispatch({ type: "daily", day: today }) && say("¡Paga del día! Gracias.", 2500)}>
            <span>{pet.lastDaily === today ? "paga cobrada" : "cobrar paga diaria"}</span><span className="hint">{pet.lastDaily === today ? "vuelve mañana" : "+créditos"}</span>
          </button>
        </div>
      </section>

      <Night />

      <section>
        <div className="card-head"><h2 className="h2">Despensa</h2><span className="tag">{food.length} {food.length === 1 ? "tipo" : "tipos"}</span></div>
        {food.length === 0 && <Empty art="bowl" action={<button className="btn sm" onClick={() => useStore.getState().setModule("shop")}>ir a la tienda</button>}>La despensa está vacía.</Empty>}
        <div className="grid2">
          {food.map((i) => (
            <button key={i.id} className="card hover" style={{ textAlign: "left" }} disabled={pet.care.sleeping}
              onClick={() => { if (dispatch({ type: "use", itemId: i.id })) react(i.kind === "food" || i.kind === "treat" ? "eat" : "jump"); }}>
              <div className="card-head"><span className="card-title">{i.name}</span><span className="mono num">×{pet.inventory[i.id]}</span></div>
              <div className="muted small">{Object.entries(i.effect).map(([k, v]) => `${v! > 0 ? "+" : ""}${v} ${LABEL[k] ?? k}`).join(" · ")}</div>
            </button>
          ))}
        </div>
      </section>

      <section className="card">
        <div className="card-head"><span className="card-title">Nivel {pet.level}</span><span className="mono num">{pet.xp}/{xpNeed} xp</span></div>
        <div className="meter" style={{ gridTemplateColumns: "1fr", marginTop: 10 }}><div className="bar"><div className="fill" style={{ ["--v" as string]: Math.max(0, Math.min(1, ((pet.xp / xpNeed) * 100) / 100)) }} /></div></div>
        <div className="row mono" style={{ marginTop: 12, color: "var(--ink-2)" }}>
          <span>{pet.wallet.credits} créditos</span><span>{pet.wallet.scrap} chatarra</span><span>{pet.wallet.blueprints} planos</span>
          <span className="spacer" /><span>{pet.stats.battlesWon}v · {pet.stats.battlesLost}d</span>
        </div>
      </section>
    </div>
  );
}

const LABEL: Record<string, string> = { hunger: "hambre", energy: "energía", mood: "ánimo", hygiene: "higiene", ternura: "ternura" };
