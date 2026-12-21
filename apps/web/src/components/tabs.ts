import type { KeyboardEvent } from "react";

/** Pestañas accesibles: flechas izquierda/derecha (e Inicio/Fin) mueven y activan la pestaña. */
export function tabKeys(e: KeyboardEvent<HTMLElement>) {
  const tabs = [...e.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]')];
  const i = tabs.indexOf(document.activeElement as HTMLButtonElement);
  if (i < 0) return;
  const n = tabs.length;
  const j = e.key === "ArrowRight" ? (i + 1) % n : e.key === "ArrowLeft" ? (i - 1 + n) % n : e.key === "Home" ? 0 : e.key === "End" ? n - 1 : -1;
  if (j < 0) return;
  e.preventDefault();
  tabs[j]!.focus();
  tabs[j]!.click();
  tabs[j]!.scrollIntoView({ block: "nearest", inline: "nearest" });
}
