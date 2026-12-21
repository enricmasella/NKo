import { useState } from "react";
import type { SpeciesId } from "@nko/core";
import { useStore } from "../store";
import { content } from "../content";
import { Pet } from "../components/Pet";
import { RoomStage } from "../components/Room";
import { isNight } from "../look";

/**
 * Bienvenida: la habitación vacía espera a su inquilina. La adopción es un albarán de entrega
 * (denpyō) que se rellena y se sella con el hanko.
 */
export function Onboarding() {
  const adopt = useStore((s) => s.adopt);
  const look = useStore((s) => s.look);
  const [species, setSpecies] = useState<SpeciesId>("bear");
  const sp = content.species.find((s) => s.id === species)!;
  const [coat, setCoat] = useState(sp.coats[0]!.id);
  const [name, setName] = useState("");
  const [stamped, setStamped] = useState(false);
  const c = sp.coats.find((x) => x.id === coat) ?? sp.coats[0]!;
  const hour = new Date().getHours();

  const seal = (e: React.FormEvent) => {
    e.preventDefault();
    if (stamped) return;
    setStamped(true);
    // En el móvil el sello queda abajo: se sube a ver cómo se enciende la luz.
    (e.currentTarget as HTMLElement).closest(".onb2")?.scrollTo({ top: 0, behavior: "smooth" });
    // El sello cae, y luego la mascota sale de la caja.
    setTimeout(() => adopt(name || sp.name, species, coat), matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 1500);
  };

  return (
    <div className="onb2" data-stamped={stamped ? "1" : undefined}>
      <div className="room-world">
        <RoomStage active={null} onOpen={() => {}} night={isNight("real", hour)} focusing={false} alert={{}} deco={look.room} field={look.field} arrival={stamped ? "open" : "wait"}>
          <div className="onb-pet" aria-hidden>
            <div className="onb-crate"><span className="mono">取扱注意 · frágil</span></div>
            <div className="onb-pet-inner" key={species + coat}>
              <Pet ambient="#efe9df" species={species} fur={c.fur} belly={c.belly} accent={c.accent} coatId={c.id} mood="happy" look={look} cyber={{}} size={230} light={1} grade={0.12} />
            </div>
          </div>
        </RoomStage>
      </div>

      <header className="onb-head">
        <span className="seal">NKo</span>
        <div>
          <div className="mono hud-meta">aparato rescatado · nº 07</div>
          <h1 className="onb-h">Alguien vive aquí dentro.</h1>
        </div>
      </header>

      <form className="slip" onSubmit={seal} data-stamped={stamped ? "1" : undefined}>
        <div className="slip-top mono"><span>albarán de entrega</span><span>nº 0007</span></div>
        <p className="slip-lede">Una mascota de escritorio y móvil que te acompaña mientras estudias, te recuerda descansar y de noche se instala cyberware para pelear en la Red.</p>

        <fieldset className="slip-row">
          <legend className="mono">especie</legend>
          <div className="slip-species">
            {content.species.map((s) => (
              <button type="button" key={s.id} className="slip-pick" aria-pressed={species === s.id} onClick={() => { setSpecies(s.id); setCoat(s.coats[0]!.id); }}>
                <Pet ambient="#f6f0e4" species={s.id} fur={s.coats[0]!.fur} belly={s.coats[0]!.belly} accent={s.coats[0]!.accent} coatId={s.coats[0]!.id} mood="happy" look={look} cyber={{}} size={58} still frozen />
                <span>{s.name}</span>
              </button>
            ))}
          </div>
          <p className="small muted slip-note">{sp.trait}.</p>
        </fieldset>

        <fieldset className="slip-row">
          <legend className="mono">pelaje</legend>
          <div className="row">
            {sp.coats.map((x) => (
              <button type="button" key={x.id} className="swatch" aria-pressed={coat === x.id} aria-label={x.name} title={x.name} onClick={() => setCoat(x.id)}
                style={{ background: `linear-gradient(135deg, ${x.fur} 55%, ${x.belly} 55%)` }} />
            ))}
            <span className="small muted">{c.name}</span>
          </div>
        </fieldset>

        <fieldset className="slip-row">
          <legend className="mono">nombre</legend>
          <input className="slip-input" value={name} maxLength={20} placeholder={sp.name.toLowerCase()} onChange={(e) => setName(e.target.value)} aria-label="nombre de la mascota" />
        </fieldset>

        <div className="slip-foot">
          <span className="small muted slip-legal">Código abierto, gratis y sin anuncios. Tus datos se quedan en tu dispositivo.</span>
          <button className="hanko" type="submit" aria-label="sellar y sacarla de la caja">
            <span className="hanko-face">受領</span>
            <span className="hanko-label mono">sellar</span>
          </button>
        </div>
        <span className="slip-stamp" aria-hidden>受領</span>
      </form>
    </div>
  );
}
