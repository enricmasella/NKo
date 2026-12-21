/**
 * Luz de la habitación según la hora: el sol entra por la ventana del fondo (contraluz) y cae sobre el cojín.
 * Fotogramas clave por hora; entre dos, se interpola. De noche manda el farol y entra luna azul.
 */
import * as THREE from "three";

type Key = {
  h: number; sun: string; sunI: number; /** altura y giro del sol, en radianes */ el: number; az: number;
  sky: string; ground: string; amb: number; fill: string; fillI: number; lamp: number;
  top: string; low: string; /** cielo de la ventana */ view: number; shaft: number; expo: number; shade: string; pet: string;
};
const K: Key[] = [
  { h: 0, sun: "#8fa8d8", sunI: 1.5, el: 0.62, az: 0.5, sky: "#5f6c8c", ground: "#4a3524", amb: 0.66, fill: "#8a7a78", fillI: 0.12, lamp: 6.4, top: "#1d2740", low: "#4a5270", view: 0.75, shaft: 0.3, expo: 1.08, shade: "#1a1520", pet: "brightness(.86) saturate(.92)" },
  { h: 5.6, sun: "#8fa8d8", sunI: 1.3, el: 0.5, az: 0.5, sky: "#66718c", ground: "#4a3524", amb: 0.7, fill: "#8a7a78", fillI: 0.15, lamp: 5.6, top: "#27324c", low: "#6d6a80", view: 0.8, shaft: 0.3, expo: 1.08, shade: "#1c1620", pet: "brightness(.88) saturate(.94)" },
  { h: 7, sun: "#ffc9a0", sunI: 4.2, el: 0.42, az: 0.62, sky: "#d9cfd6", ground: "#c2a27c", amb: 1.6, fill: "#f6e4da", fillI: 0.9, lamp: 1.4, top: "#a9bccb", low: "#f6d3b4", view: 1.35, shaft: 0.85, expo: 1.02, shade: "#2c2024", pet: "brightness(.98)" },
  { h: 10, sun: "#fff0d8", sunI: 5.4, el: 0.62, az: 0.52, sky: "#fbf4ea", ground: "#d8bf97", amb: 2.2, fill: "#fff4e4", fillI: 1.25, lamp: 0.3, top: "#bcd3da", low: "#f3ead8", view: 1.6, shaft: 0.7, expo: 1, shade: "#33271f", pet: "none" },
  { h: 14, sun: "#fff3df", sunI: 5.4, el: 0.7, az: 0.5, sky: "#fdf6ec", ground: "#d8bf97", amb: 2.25, fill: "#fff4e4", fillI: 1.3, lamp: 0.3, top: "#bcd3da", low: "#f3ead8", view: 1.6, shaft: 0.62, expo: 1, shade: "#33271f", pet: "none" },
  { h: 17.5, sun: "#ffb873", sunI: 6.4, el: 0.48, az: 0.52, sky: "#f3dfca", ground: "#d2ac7c", amb: 1.7, fill: "#ffe0bd", fillI: 1.0, lamp: 1.0, top: "#c9bfae", low: "#ffcf94", view: 1.75, shaft: 1.15, expo: 1.03, shade: "#2f1f1a", pet: "brightness(1) sepia(.08)" },
  { h: 19.3, sun: "#e88f7a", sunI: 2.6, el: 0.34, az: 0.55, sky: "#a59aae", ground: "#8a6246", amb: 0.8, fill: "#c9a596", fillI: 0.3, lamp: 4.6, top: "#5d6484", low: "#e8a88c", view: 1.2, shaft: 0.7, expo: 1.05, shade: "#241a22", pet: "brightness(.93)" },
  { h: 21, sun: "#8fa8d8", sunI: 1.5, el: 0.55, az: 0.5, sky: "#5f6c8c", ground: "#4a3524", amb: 0.68, fill: "#8a7a78", fillI: 0.13, lamp: 6.4, top: "#1d2740", low: "#4a5270", view: 0.75, shaft: 0.3, expo: 1.08, shade: "#1a1520", pet: "brightness(.87) saturate(.93)" },
  { h: 24, sun: "#8fa8d8", sunI: 1.5, el: 0.62, az: 0.5, sky: "#5f6c8c", ground: "#4a3524", amb: 0.66, fill: "#8a7a78", fillI: 0.12, lamp: 6.4, top: "#1d2740", low: "#4a5270", view: 0.75, shaft: 0.3, expo: 1.08, shade: "#1a1520", pet: "brightness(.86) saturate(.92)" },
];

export type Light = { sun: THREE.Color; sunI: number; dir: THREE.Vector3; sky: THREE.Color; ground: THREE.Color; amb: number; fill: THREE.Color; fillI: number; lamp: number; top: THREE.Color; low: THREE.Color; view: number; shaft: number; expo: number; shade: THREE.Color; pet: string; dark: boolean };

export function lightAt(hour: number): Light {
  const h = ((hour % 24) + 24) % 24; let i = 0; while (i < K.length - 2 && K[i + 1]!.h <= h) i++;
  const a = K[i]!, b = K[i + 1]!, t = (h - a.h) / (b.h - a.h), s = t * t * (3 - 2 * t);
  const n = (x: number, y: number) => x + (y - x) * s, c = (x: string, y: string) => new THREE.Color(x).lerp(new THREE.Color(y), s);
  const el = n(a.el, b.el), az = n(a.az, b.az);
  return {
    sun: c(a.sun, b.sun), sunI: n(a.sunI, b.sunI), dir: new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)),
    sky: c(a.sky, b.sky), ground: c(a.ground, b.ground), amb: n(a.amb, b.amb), fill: c(a.fill, b.fill), fillI: n(a.fillI, b.fillI), lamp: n(a.lamp, b.lamp),
    top: c(a.top, b.top), low: c(a.low, b.low), view: n(a.view, b.view), shaft: n(a.shaft, b.shaft), expo: n(a.expo, b.expo), shade: c(a.shade, b.shade),
    pet: s < 0.5 ? a.pet : b.pet, dark: n(a.lamp, b.lamp) > 4.5,
  };
}
