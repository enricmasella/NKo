import { useEffect } from "react";
import { power } from "../hooks/spring";

/** Mientras una escena tapa la habitación: se para el 3D y su mascota, y no se puede tocar lo de debajo. */
export function useCover(on: boolean) {
  useEffect(() => {
    if (!on) return; const app = document.querySelector<HTMLElement>(".room-app"); power.covered = true; if (app) app.inert = true; window.dispatchEvent(new CustomEvent("nko:visible", { detail: false }));
    return () => { power.covered = false; if (app) app.inert = false; window.dispatchEvent(new CustomEvent("nko:visible", { detail: true })); };
  }, [on]);
}
