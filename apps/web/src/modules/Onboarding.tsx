import { useState } from "react";
import type { SpeciesId } from "@nko/core";
import { useStore } from "../store";
import { content } from "../content";
import { Pet } from "../components/Pet";
import { Scene } from "../components/Scene";
import { FIELDS } from "../look";

export function Onboarding() {
  const adopt = useStore((s) => s.adopt);
  const look = useStore((s) => s.look);
  const [species, setSpecies] = useState<SpeciesId>("bear");
  const sp = content.species.find((s) => s.id === species)!;
  const [coat, setCoat] = useState(sp.coats[0]!.id);
  const [name, setName] = useState("");
  const c = sp.coats.find((x) => x.id === coat) ?? sp.coats[0]!;

  return (
    <div className="onb">
      <div className="onb-left">
        <div className="row"><b style={{ fontSize: 19, letterSpacing: "-0.03em" }}>NKo</b><span className="tag">dispositivo rescatado · nº 07</span></div>
        <h1 className="onb-title">Alguien vive<br />dentro de este aparato.</h1>
        <p className="lede" style={{ fontSize: 17 }}>Una mascota de escritorio y móvil que te acompaña mientras trabajas, te recuerda descansar, y por la noche se instala cyberware para pelear en la Red. Elige quién sale del contenedor.</p>

        <section>
          <span className="tag">01 · especie</span>
          <div className="row" style={{ marginTop: 10, gap: 8 }}>
            {content.species.map((s) => (
              <button key={s.id} className={`card hover ${species === s.id ? "sel" : ""}`} style={{ padding: 6, display: "grid", justifyItems: "center" }} aria-pressed={species === s.id}
                onClick={() => { setSpecies(s.id); setCoat(s.coats[0]!.id); }}>
                <Pet ambient="#efe9df" species={s.id} fur={s.coats[0]!.fur} belly={s.coats[0]!.belly} accent={s.coats[0]!.accent} coatId={s.coats[0]!.id} mood="happy" look={look} cyber={{}} size={72} still />
                <span className="small">{s.name}</span>
              </button>
            ))}
          </div>
          <p className="muted small" style={{ marginTop: 8 }}>{sp.trait}.</p>
        </section>

        <section>
          <span className="tag">02 · pelaje</span>
          <div className="row" style={{ marginTop: 10 }}>
            {sp.coats.map((x) => (
              <button key={x.id} className="swatch" aria-pressed={coat === x.id} aria-label={x.name} title={x.name} onClick={() => setCoat(x.id)}
                style={{ background: `linear-gradient(135deg, ${x.fur} 55%, ${x.belly} 55%)` }} />
            ))}
            <span className="muted small">{c.name}</span>
          </div>
        </section>

        <form onSubmit={(e) => { e.preventDefault(); adopt(name || sp.name, species, coat); }}>
          <span className="tag">03 · nombre</span>
          <div className="row" style={{ marginTop: 10 }}>
            <input className="input" style={{ flex: 1, maxWidth: 320 }} value={name} maxLength={20} placeholder={sp.name.toLowerCase()} onChange={(e) => setName(e.target.value)} aria-label="nombre de la mascota" autoFocus />
            <button className="btn primary" type="submit">sacarla del contenedor</button>
          </div>
        </form>
        <p className="mono muted">código abierto · gratis · sin anuncios · tus datos se quedan en tu dispositivo</p>
      </div>
      <div className="screen" style={{ margin: 16, background: FIELDS[look.field], minHeight: 420 }}>
        <Scene look={look} field={FIELDS[look.field]}>
          <div className="pet-stage" style={{ cursor: "default" }}>
            <Pet ambient="#efe9df" species={species} fur={c.fur} belly={c.belly} accent={c.accent} coatId={c.id} mood="happy" look={look} cyber={{}} size={280} />
          </div>
        </Scene>
        <div className="screen-hud tl">[contenedor 7]<div className="screen-name">{name || sp.name}</div></div>
        <div className="screen-hud tr">{sp.name.toLowerCase()} · {c.name.toLowerCase()}</div>
      </div>
    </div>
  );
}
