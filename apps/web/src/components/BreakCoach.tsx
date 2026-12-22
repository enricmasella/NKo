import { useStore } from "../store";
import { useNow } from "../hooks/useNow";
import { exercise } from "../coach";

/** Nota de papel con la pausa activa que propone la mascota, con su temporizador. */
export function BreakCoach() {
  const coach = useStore((s) => s.coach);
  const begin = useStore((s) => s.beginCoach);
  const end = useStore((s) => s.endCoach);
  const offer = useStore((s) => s.offerCoach);
  const now = useNow(250);
  if (!coach) return null;
  const ex = exercise(coach.id);
  const left = coach.startedAt ? Math.max(0, ex.secs - (now - coach.startedAt) / 1000) : ex.secs;
  const done = coach.startedAt !== null && left <= 0;

  return (
    <aside className="coach" role="dialog" aria-label="pausa activa">
      <div className="coach-top mono"><span>pausa activa</span><span className="num">{Math.ceil(left)} s</span></div>
      <h3 className="coach-name">{ex.name}</h3>
      <p className="coach-how">{ex.how}</p>
      <div className="coach-bar" aria-hidden><i style={{ ["--v" as string]: 1 - left / ex.secs }} /></div>
      <div className="row" style={{ justifyContent: "space-between" }}>
        <button className="btn sm ghost" onClick={() => end(false)}>ahora no</button>
        <div className="row" style={{ gap: 6 }}>
          {!coach.startedAt && <button className="btn sm ghost" onClick={() => offer()} aria-label="otro ejercicio">otro</button>}
          {!coach.startedAt && <button className="btn sm primary" onClick={begin}>empezar</button>}
          {coach.startedAt && <button className="btn sm primary" disabled={!done} onClick={() => end(true)}>{done ? "hecho" : "en ello…"}</button>}
        </div>
      </div>
    </aside>
  );
}
