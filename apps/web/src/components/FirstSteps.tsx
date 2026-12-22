import { FIRST_STEPS, useStore, type FirstStep } from "../store";

const STEPS: Record<FirstStep, { title: string; hint: string; go: () => void }> = {
  comer: { title: "Dale de comer", hint: "Tiene croquetas en la despensa. Toca su cuenco.", go: () => useStore.getState().setModule("care") },
  foco: { title: "Haz un bloque de foco", hint: "25 minutos contigo. Gana créditos mientras trabajas.", go: () => { sessionStorage.setItem("nko:focus-tab", "clock"); window.dispatchEvent(new CustomEvent("nko:focus-tab", { detail: "clock" })); useStore.getState().setModule("focus"); } },
  apuntar: { title: "Apunta una tarea", hint: "Escribe lo que sea, por ejemplo «comprar pilas».", go: () => window.dispatchEvent(new Event("nko:quick")) },
  estilo: { title: "Hazla tuya", hint: "Pelaje, ojos, carácter y su habitación.", go: () => useStore.getState().setModule("style") },
};

/** Primeros pasos: solo el siguiente, en una nota al pie de la habitación. Se tachan al hacerlos de verdad, no al pulsar aquí. */
export function FirstSteps() {
  const first = useStore((s) => s.first), hide = useStore((s) => s.panel || s.focus.phase !== "idle"), close = useStore((s) => s.closeFirst);
  const next = FIRST_STEPS.find((k) => !first.done.includes(k));
  if (first.closed || !next || hide) return null;
  const s = STEPS[next];
  return (
    <aside className="first" aria-label="primeros pasos" key={next}>
      <div className="first-beads" role="img" aria-label={`${first.done.length} de ${FIRST_STEPS.length} hechos`}>{FIRST_STEPS.map((k) => <i key={k} data-s={first.done.includes(k) ? "done" : k === next ? "now" : undefined} />)}</div>
      <h2 className="first-h">{s.title}</h2>
      <p className="first-p">{s.hint}</p>
      <div className="row" style={{ gap: 6 }}><button className="btn sm primary" onClick={s.go}>vamos</button><button className="btn sm ghost" onClick={close}>ya me apaño</button></div>
    </aside>
  );
}
