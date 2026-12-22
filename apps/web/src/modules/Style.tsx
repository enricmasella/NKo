import { Fragment, useState, useEffect } from "react";
import { Empty } from "../components/Empty";
import { useStore } from "../store";
import { shot, tabKeys } from "../components/tabs";
import { content, speciesById, coatOf } from "../content";
import { COSMETIC_SLOT, FIELDS, FIELD_NAMES, LED_COLORS, type Look, type RoomLook, ROOM_PROPS, TEMPERS, type Temper, DYES, IRIS, MARKS, MAX_OUTFITS, SLOTS, type Dye, type Iris, type Mark } from "../look";
import { Pet, Stagger } from "../components/Pet";

const ROOM_OPTS: [keyof RoomLook, string, [string, string][]][] = [
  ["view", "tras el shoji", [["ciudad", "ciudad"], ["bambu", "bambú"], ["luna", "luna"]]],
  ["lantern", "farolillo", [["papel", "papel"], ["bermellon", "bermellón"], ["anil", "añil"]]],
  ["scroll", "pergamino", [["enso", "ensō"], ["monte", "monte"], ["ola", "ola"], ["luna", "luna y hierba"]]],
  ["cushion", "cojín", [["anil", "añil"], ["bermellon", "bermellón"], ["matcha", "matcha"], ["ninguno", "sin cojín"]]],
  ["floor", "suelo", [["tatami", "tatami"], ["madera", "madera"]]],
  ["wood", "madera", [["cedro", "cedro"], ["fresno", "fresno"], ["nogal", "nogal"], ["ebano", "ébano"]]],
  ["light", "luz", [["real", "la de tu hora"], ["manana", "mañana"], ["tarde", "tarde"], ["noche", "noche"]]],
  ["screen", "monitor", [["verde", "verde"], ["ambar", "ámbar"], ["azul", "azul"]]],
];

/** Conjuntos: guarda lo que lleva puesto y cámbialo de un toque. */
function Outfits() {
  const s = useStore(), pet = s.pet!, [name, setName] = useState("");
  const coat = coatOf(pet.species, pet.coat), dressed = SLOTS.some((k) => s.look[k]);
  return (
    <div className="outfits">
      <h3 className="outfits-h">Conjuntos</h3>
      {s.outfits.length > 0 && (
        <div className="outfit-list">
          {s.outfits.map((o, i) => {
            const on = SLOTS.every((k) => s.look[k] === o[k]) && JSON.stringify(s.look.dye) === JSON.stringify(o.dye);
            return (
              <div key={o.id} className="outfit" data-on={on || undefined}>
                <button className="outfit-go" onClick={() => s.wearOutfit(o.id)} aria-pressed={on}>
                  <span className="outfit-pic" aria-hidden><Stagger i={i}><Pet ambient="#efe9df" species={pet.species} fur={coat.fur} belly={coat.belly} accent={coat.accent} coatId={coat.id} mood="happy" look={{ ...s.look, hat: o.hat, neck: o.neck, eyes: o.eyes, body: o.body, ears: o.ears, dye: o.dye }} cyber={{}} size={92} still frozen /></Stagger></span>
                  <span className="small">{o.name}</span>
                </button>
                <button className="outfit-x" onClick={() => s.removeOutfit(o.id)} aria-label={`borrar conjunto ${o.name}`}>×</button>
              </div>
            );
          })}
        </div>
      )}
      <form className="row" onSubmit={(e) => { e.preventDefault(); s.saveOutfit(name); setName(""); }}>
        <input className="input" style={{ flex: "1 1 140px", minWidth: 0 }} placeholder="nombre del conjunto" value={name} maxLength={24} onChange={(e) => setName(e.target.value)} aria-label="nombre del conjunto" />
        <button className="btn" type="submit" disabled={!dressed || s.outfits.length >= MAX_OUTFITS}>guardar lo puesto</button>
      </form>
    </div>
  );
}

type StyleTab = "pet" | "wear" | "room" | "settings";
const STYLE_TITLE: Record<StyleTab, [string, string]> = {
  pet: ["Hazla tuya.", "Los cambios se ven al momento."], wear: ["Armario.", "Ropa, tintes y conjuntos. Más ropa en la tienda."],
  room: ["Su habitación.", "Es la portada de la app: cámbiala a tu gusto."], settings: ["Ajustes.", "Avisos, sonido y cuánto habla."],
};

const PROP_NAME: Record<string, string> = { furin: "furin", bonsai: "bonsái", libros: "libros", maneki: "maneki-neko", radiador: "radiador", tetera: "tetera", potos: "potos colgante", cintas: "cintas de casete" };

const SLOT_LABEL: Record<string, string> = { hat: "cabeza", neck: "cuello", eyes: "ojos", body: "cuerpo", ears: "orejas" };

export function Style() {
  const [tab, setTab] = useState<StyleTab>(() => { const h = sessionStorage.getItem("nko:style-tab"); sessionStorage.removeItem("nko:style-tab"); return h === "settings" || h === "wear" || h === "room" ? h : "pet"; });
  // Decorando, la cámara se aparta para ver la habitación entera.
  useEffect(() => { shot(tab === "room" ? "wide" : null); return () => shot(null); }, [tab]);
  const pet = useStore((s) => s.pet)!;
  const look = useStore((s) => s.look);
  const setLook = useStore((s) => s.setLook);
  const dispatch = useStore((s) => s.dispatch);
  const settings = useStore((s) => s.settings);
  const setSettings = useStore((s) => s.setSettings);
  const [name, setName] = useState(pet.name);
  const sp = speciesById(pet.species);
  const owned = content.shop.filter((i) => i.kind === "cosmetic" && (pet.inventory[i.id] ?? 0) > 0);

  return (
    <div className="module-enter">
      <div className="tabstrip fit" role="tablist" onKeyDown={tabKeys}>
        {([["pet", "mascota"], ["wear", "ropa"], ["room", "habitación"], ["settings", "ajustes"]] as const).map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} className="tab" tabIndex={tab === k ? 0 : -1} onClick={() => setTab(k)}>{l}</button>)}
      </div>
      <header className="tab-head" key={tab}>
        <h1 className="h1">{STYLE_TITLE[tab][0]}</h1>
        <p className="lede">{STYLE_TITLE[tab][1]}</p>
      </header>

      {tab === "pet" && <>
      <section>
        <h2 className="h2">Nombre</h2>
        <form className="row" onSubmit={(e) => { e.preventDefault(); dispatch({ type: "rename", name }); }}>
          <input className="input" value={name} maxLength={20} onChange={(e) => setName(e.target.value)} aria-label="nombre" />
          <button className="btn" type="submit" disabled={name.trim() === pet.name}>guardar</button>
        </form>
      </section>

      <section>
        <div className="card-head"><h2 className="h2">Pelaje</h2><span className="tag">{sp.name}</span></div>
        <div className="grid3">
          {sp.coats.map((c, i) => (
            <button key={c.id} className={`card hover ${pet.coat === c.id ? "sel" : ""}`} onClick={() => dispatch({ type: "recolor", coat: c.id })} aria-pressed={pet.coat === c.id} style={{ display: "grid", justifyItems: "center", gap: 4, padding: 10 }}>
              <span style={{ height: 84 }}><Stagger i={i}><Pet ambient="#efe9df" species={pet.species} fur={c.fur} belly={c.belly} accent={c.accent} coatId={c.id} mood="happy" look={{ ...look, hat: null, neck: null, eyes: null, body: null, ears: null }} cyber={{}} size={84} still frozen /></Stagger></span>
              <span className="small">{c.name}</span>
            </button>
          ))}
        </div>
      </section>

      <section className="grid2">
        <div>
          <h2 className="h2">Ojos</h2>
          <div className="row">
            {(["round", "sleepy", "sparkle"] as Look["eyeShape"][]).map((e) => (
              <button key={e} className={`btn sm ${look.eyeShape === e ? "primary" : ""}`} onClick={() => setLook({ eyeShape: e })}>{{ round: "redondos", sleepy: "dormilones", sparkle: "brillantes" }[e]}</button>
            ))}
          </div>
          <label className="row small" style={{ marginTop: 12 }}><input type="checkbox" checked={look.blush} onChange={(e) => setLook({ blush: e.target.checked })} /> rubor en las mejillas</label>
          <div className="row iris" role="radiogroup" aria-label="color de ojos" style={{ marginTop: 14 }}>
            <button className="swatch" role="radio" aria-checked={!look.iris} aria-pressed={!look.iris} aria-label="ojos negros" title="negros" style={{ background: "#231c1a" }} onClick={() => setLook({ iris: null })} />
            {(Object.keys(IRIS) as Iris[]).map((k) => <button key={k} className="swatch" role="radio" aria-checked={look.iris === k} aria-pressed={look.iris === k} aria-label={`ojos ${k}`} title={k} style={{ background: IRIS[k] }} onClick={() => setLook({ iris: k })} />)}
          </div>
        </div>
        <div>
          <h2 className="h2">Tamaño</h2>
          <input type="range" min={0.8} max={1.25} step={0.05} value={look.size} onChange={(e) => setLook({ size: Number(e.target.value) })} style={{ width: "100%" }} aria-label="tamaño" />
          <div className="mono muted num">{Math.round(look.size * 100)} %</div>
          <h2 className="h2" style={{ marginTop: 18 }}>Marca</h2>
          <div className="row">
            <button className={`btn sm ${!look.mark ? "primary" : "ghost"}`} aria-pressed={!look.mark} onClick={() => setLook({ mark: null })}>ninguna</button>
            {(Object.keys(MARKS) as Mark[]).map((k) => <button key={k} className={`btn sm ${look.mark === k ? "primary" : "ghost"}`} aria-pressed={look.mark === k} onClick={() => setLook({ mark: k })}>{MARKS[k]}</button>)}
          </div>
        </div>
      </section>

      <section>
        <div className="card-head"><h2 className="h2">Carácter</h2><span className="tag">cambia sus gestos y cómo pasea</span></div>
        <div className="tempers" role="radiogroup" aria-label="carácter">
          {TEMPERS.map((t) => (
            <button key={t.id} role="radio" aria-checked={look.temper === t.id} className="temper" onClick={() => { if (look.temper !== t.id) useStore.getState().say(TEMPER_LINE[t.id], 4000); setLook({ temper: t.id }); }}>
              <TemperGlyph id={t.id} />
              <span className="temper-name">{t.name}</span>
              <span className="small">{t.hint}</span>
            </button>
          ))}
        </div>
      </section>

      </>}

      {tab === "wear" && <>
      <section>
        <h2 className="h2">Ropa y accesorios</h2>
        {owned.length === 0 && <Empty art="hanger" action={<button className="btn sm" onClick={() => useStore.getState().setModule("shop")}>ver ropa</button>}>Aún no tienes ropa. Hay gorros, bufandas, gafas y visores en la tienda.</Empty>}
        <ul className="wardrobe">
          {owned.map((i) => {
            const slot = COSMETIC_SLOT[i.id];
            if (!slot) return null;
            const on = look[slot] === i.id, dye = look.dye[slot];
            const paint = (d: Dye | null) => { const { [slot]: _, ...rest } = look.dye; void _; setLook({ dye: d ? { ...rest, [slot]: d } : rest }); };
            return (
              <li key={i.id} data-on={on || undefined}>
                <button className="wear" onClick={() => { const { [slot]: _, ...dye } = look.dye; void _; setLook({ [slot]: on ? null : i.id, dye }); }} aria-pressed={on}><span className="card-title">{i.name}</span><span className="small muted">{on ? "puesto, toca para quitar" : SLOT_LABEL[slot]}</span></button>
                {on && (
                  <div className="dyes" role="radiogroup" aria-label={`color de ${i.name}`}>
                    <button className="dye" role="radio" aria-checked={!dye} aria-label="color original" title="original" onClick={() => paint(null)}><i /></button>
                    {(Object.keys(DYES) as Dye[]).map((d) => <button key={d} className="dye" role="radio" aria-checked={dye === d} aria-label={DYES[d].name} title={DYES[d].name} onClick={() => paint(d)}><i style={{ background: DYES[d].show }} /></button>)}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
        {owned.length > 0 && <Outfits />}
      </section>

      <section>
        <div>
          <h2 className="h2">LEDs del cyberware</h2>
          <div className="row">
            {LED_COLORS.map((c) => <button key={c} className="swatch" style={{ background: c }} aria-pressed={look.led === c} aria-label={`led ${c}`} onClick={() => setLook({ led: c })} />)}
          </div>
          <label className="row small" style={{ marginTop: 12 }}><input type="checkbox" checked={look.showCyberware} onChange={(e) => setLook({ showCyberware: e.target.checked })} /> mostrar cyberware</label>
        </div>
      </section>

      </>}

      {tab === "room" && (
      <section>
        <div className="deco">
          <span className="small muted">pared</span>
          <div className="row">{(Object.keys(FIELDS) as Look["field"][]).map((f) => <button key={f} className={`btn sm ${look.field === f ? "primary" : "ghost"}`} onClick={() => setLook({ field: f })}><i className="dot" style={{ background: FIELDS[f] }} />{FIELD_NAMES[f]}</button>)}</div>
          {ROOM_OPTS.map(([key, label, opts]) => (
            <Fragment key={key}>
              <span className="small muted">{label}</span>
              <div className="row">{opts.map(([v, n]) => <button key={v} className={`btn sm ${look.room[key] === v ? "primary" : "ghost"}`} aria-pressed={look.room[key] === v} onClick={() => setLook({ room: { ...look.room, [key]: v } })}>{n}</button>)}</div>
            </Fragment>
          ))}
          <span className="small muted">objetos</span>
          <div className="row">{ROOM_PROPS.map((v) => { const on = look.room.props.includes(v); return <button key={v} className={`btn sm ${on ? "primary" : "ghost"}`} aria-pressed={on} onClick={() => setLook({ room: { ...look.room, props: on ? look.room.props.filter((x) => x !== v) : [...look.room.props, v] } })}>{PROP_NAME[v]}</button>; })}</div>
        </div>
      </section>

      )}

      {tab === "settings" && (
      <section>
        <div style={{ display: "grid", gap: 10 }}>
          <label className="row small"><input type="checkbox" checked={settings.realWeather} onChange={(e) => { if (e.target.checked) localStorage.removeItem("nko:weather"); setSettings({ realWeather: e.target.checked }); }} /> tiempo real tras el shoji (pide tu ubicación aproximada; se redondea a unos 11 km y solo se consulta a Open-Meteo)</label>
          <label className="row small"><input type="checkbox" checked={settings.notifications} onChange={(e) => setSettings({ notifications: e.target.checked })} /> notificaciones (pomodoro, descansos)</label>
          <label className="row small"><input type="checkbox" checked={settings.sound} onChange={(e) => setSettings({ sound: e.target.checked })} /> sonido</label>
          <label className="small" style={{ display: "grid", gap: 4 }}>cuánto habla
            <input type="range" min={0} max={3} step={1} value={settings.talkative} onChange={(e) => setSettings({ talkative: Number(e.target.value) })} aria-label="cuánto habla" />
            <span className="mono muted">{["nada", "poco", "normal", "mucho"][settings.talkative]}</span>
          </label>
        </div>
      </section>
      )}
    </div>
  );
}

const TEMPER_LINE: Record<Temper, string> = { tranquila: "Vale. Con calma.", inquieta: "¡Vamos, vamos, vamos!", dormilona: "Mmm… cinco minutos más.", curiosa: "¿Qué es eso? ¿Y eso de ahí?" };

/** Un gesto pequeño por carácter, en tinta: se mueve al pasar por encima y en el elegido. */
function TemperGlyph({ id }: { id: Temper }) {
  return (
    <svg className="temper-g" data-t={id} viewBox="0 0 32 20" width="32" height="20" aria-hidden>
      {id === "tranquila" && <path className="tg-wave" d="M2 12 Q9 6 16 12 T30 12" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />}
      {id === "inquieta" && <g className="tg-hop"><circle cx="16" cy="12" r="4" fill="currentColor" /><path d="M6 18 H26" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></g>}
      {id === "dormilona" && <g className="tg-z" fill="currentColor" fontFamily="var(--mono)"><text x="6" y="17" fontSize="10">z</text><text x="14" y="12" fontSize="8">z</text><text x="21" y="7" fontSize="6">z</text></g>}
      {id === "curiosa" && <g className="tg-eyes"><circle cx="10" cy="10" r="5" fill="none" stroke="currentColor" strokeWidth="1.6" /><circle cx="22" cy="10" r="5" fill="none" stroke="currentColor" strokeWidth="1.6" /><g className="tg-pupils"><circle cx="10" cy="10" r="2" fill="currentColor" /><circle cx="22" cy="10" r="2" fill="currentColor" /></g></g>}
    </svg>
  );
}
