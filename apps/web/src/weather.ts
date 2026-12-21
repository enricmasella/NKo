import { useEffect, useState } from "react";
import { useStore } from "./store";
import { weatherOf, type WeatherKind } from "./components/Room";

/**
 * Tiempo real opcional (desactivado por defecto).
 * - La ubicación se pide solo al activarlo y se redondea a 0,1° (~11 km) antes de salir del aparato.
 * - Open-Meteo: gratis, sin clave, sin cuenta ni cookies. No se guardan coordenadas: solo el resultado (lluvia, nieve…).
 * - Caché de 30 min; sin red o sin permiso, vuelve al tiempo inventado por fecha.
 */
const KEY = "nko:weather";
const TTL = 30 * 60_000;

export function fromWmo(code: number): WeatherKind {
  if (code === 45 || code === 48) return "niebla";
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return "nieve";
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82) || code >= 95) return "lluvia";
  return "despejado";
}

const round = (n: number) => Math.round(n * 10) / 10;

async function fetchWeather(): Promise<WeatherKind | null> {
  if (!("geolocation" in navigator)) return null;
  const pos = await new Promise<GeolocationPosition | null>((ok) =>
    navigator.geolocation.getCurrentPosition(ok, () => ok(null), { enableHighAccuracy: false, maximumAge: 3_600_000, timeout: 10_000 }));
  if (!pos) return null;
  const lat = round(pos.coords.latitude), lon = round(pos.coords.longitude);
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=weather_code`;
  const res = await fetch(url, { credentials: "omit", referrerPolicy: "no-referrer" }).catch(() => null);
  if (!res?.ok) return null;
  const data = (await res.json().catch(() => null)) as { current?: { weather_code?: unknown } } | null;
  const code = data?.current?.weather_code;
  return typeof code === "number" && Number.isFinite(code) ? fromWmo(code) : null;
}

/** El tiempo que se ve tras el shoji. */
export function useWeather(): WeatherKind {
  const on = useStore((s) => s.settings.realWeather);
  const [kind, setKind] = useState<WeatherKind>(() => weatherOf(new Date()));
  useEffect(() => {
    if (!on) { setKind(weatherOf(new Date())); return; }
    let dead = false;
    const run = async () => {
      try {
        const c = JSON.parse(localStorage.getItem(KEY) ?? "null") as { at: number; kind: WeatherKind } | null;
        if (c && Date.now() - c.at < TTL && ["despejado", "lluvia", "nieve", "niebla"].includes(c.kind)) { setKind(c.kind); return; }
      } catch { /* caché rota: se ignora */ }
      const k = await fetchWeather();
      if (dead || !k) return;
      localStorage.setItem(KEY, JSON.stringify({ at: Date.now(), kind: k }));
      setKind(k);
    };
    void run();
    const t = setInterval(run, TTL);
    return () => { dead = true; clearInterval(t); };
  }, [on]);
  return kind;
}
