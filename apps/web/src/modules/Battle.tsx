import { useStore } from "../store";
import { content, coatOf } from "../content";
import { wareOf } from "../ware";
import { Pet, Stagger } from "../components/Pet";
import { DEFAULT_LOOK } from "../look";
import { sceneOf, type SceneId } from "../stage/Set";
import { MEDALS, Medal } from "./Fight";

const STYLE = { aggressive: "pega fuerte", defensive: "espera y devuelve", hacker: "netrunner", balanced: "de todo un poco" } as const;
const PLACE: Partial<Record<SceneId, string>> = { dojo: "dojo", mercado: "mercado", torre: "torre", servidores: "subsuelo", azotea: "azotea" };

/** Lista de rivales de la arena. La pelea en sí va a pantalla completa (Fight.tsx). */
export function Battle() {
  const pet = useStore((s) => s.pet)!, start = useStore((s) => s.startBattle), arena = useStore((s) => s.arena), out = pet.care.sleeping || pet.care.away;
  const rivals = content.enemies.filter((e) => !e.story), won = rivals.reduce((n, e) => n + MEDALS.filter(([, bit]) => (arena[e.id]?.medals ?? 0) & bit).length, 0);
  return (
    <div className="module-enter">
      <header>
        <h1 className="h1">Elige rival.</h1>
        <p className="lede">Ves el primer golpe que prepara. Respóndele bien y ganas impulso para el remate.</p>
        <p className="mono arena-count">{won} de {rivals.length * MEDALS.length} medallas</p>
      </header>
      {out && <p className="muted small">{pet.care.sleeping ? "Está durmiendo: despiértala antes de pelear." : "Está de viaje."}</p>}
      <div className="rivals">
        {rivals.map((e, i) => {
          const c = coatOf(e.species, e.coat ?? content.species.find((s) => s.id === e.species)!.coats[2]!.id), far = e.level > pet.level + 3, sc = sceneOf(e.scene), m = arena[e.id]?.medals ?? 0;
          return (
            <button key={e.id} className="rival" data-far={far || undefined} onClick={() => start(e.id)} disabled={out}>
              <span className="rival-pic" aria-hidden style={{ backgroundImage: `url(${import.meta.env.BASE_URL}scenes/${sc}-thumb.webp)` }}><Stagger i={i}><Pet ambient="#4a382c" species={e.species} fur={c.fur} belly={c.belly} accent={c.accent} coatId={c.id} mood="ok" look={{ ...DEFAULT_LOOK, blush: false, ...e.wear }} cyber={wareOf(e.implants)} mien="stern" size={132} still frozen /></Stagger></span>
              <span className="rival-lv mono">nv {e.level}</span>
              <span className="rival-medals" role="img" aria-label={`${MEDALS.filter(([, bit]) => m & bit).length} de 3 medallas`}>{MEDALS.map(([t, bit]) => <span key={bit} data-on={(m & bit) > 0 || undefined}><Medal /></span>)}</span>
              <span className="rival-name">{e.name}</span>
              <span className="rival-kind">{far ? "aún te queda grande" : `${STYLE[e.strategy ?? "balanced"]}, en ${sc === "torre" || sc === "azotea" ? "la" : "el"} ${PLACE[sc]}`}</span>
            </button>
          );
        })}
      </div>
      <p className="muted small arena-foot">¿Contra amigos? Pega su código de fantasma en <button className="linkish" onClick={() => useStore.getState().setModule("net")}>red</button>.</p>
    </div>
  );
}
