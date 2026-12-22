/** Lluvia, nieve o niebla al otro lado de la ventana: un solo plano con un sombreador, sin texturas. */
import * as THREE from "three";
import type { WeatherKind } from "../Room";

export function buildWeather(w: number, h: number) {
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, toneMapped: false,
    uniforms: { time: { value: 0 }, rain: { value: 0 }, snow: { value: 0 }, fog: { value: 0 }, tint: { value: new THREE.Color("#fff") }, aspect: { value: w / h } },
    vertexShader: /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      varying vec2 vUv; uniform float time, rain, snow, fog, aspect; uniform vec3 tint;
      float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
      float streaks(vec2 p, float cols, float speed, float len) {
        p.x += p.y * 0.12; float c = floor(p.x * cols), r = hash(vec2(c, cols)); float y = p.y * (1.2 + r * 0.6) + time * speed * (0.8 + r * 0.4) + r * 7.0;
        float x = abs(fract(p.x * cols) - 0.5), k = hash(vec2(c, floor(y))); float t = fract(y);
        return step(0.45, k) * smoothstep(0.16, 0.0, x) * smoothstep(0.0, len, t) * smoothstep(len * 1.15, len, t);
      }
      float flakes(vec2 p, float n, float speed) {
        p.y += time * speed; p.x += sin(p.y * 2.3 + n) * 0.06 + time * 0.015; vec2 g = p * n, i = floor(g), f = fract(g) - 0.5; float r = hash(i + n);
        vec2 o = vec2(hash(i + 3.1), hash(i + 7.7)) * 0.6 - 0.3; return step(0.5, r) * smoothstep(0.09 + r * 0.09, 0.02, length(f - o));
      }
      void main() {
        vec2 p = vec2(vUv.x * aspect, vUv.y);
        float a = rain * (streaks(p, 34.0, 2.6, 0.2) * 0.55 + streaks(p + 3.7, 60.0, 1.9, 0.14) * 0.3 + 0.12);
        a += snow * (flakes(p, 7.0, 0.09) + flakes(p + 1.3, 12.0, 0.065) * 0.8 + flakes(p + 5.1, 20.0, 0.045) * 0.55 + 0.1);
        float n = noise(p * 2.6 + vec2(time * 0.05, 0.0)) * 0.6 + noise(p * 6.0 - vec2(time * 0.03, time * 0.01)) * 0.4;
        a += fog * smoothstep(1.05, 0.1, vUv.y + n * 0.35 - 0.1) * 0.9;
        gl_FragColor = vec4(tint, clamp(a, 0.0, 0.95));
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); mesh.name = "weather"; mesh.visible = false; return mesh;
}

/** Cuánto baja el sol y se enfría la luz con cada tiempo. */
export const WEATHER_LIGHT: Record<WeatherKind, { sun: number; shaft: number; grey: number; amb: number }> = {
  despejado: { sun: 1, shaft: 1, grey: 0, amb: 1 }, lluvia: { sun: 0.14, shaft: 0.25, grey: 0.6, amb: 0.82 }, nieve: { sun: 0.34, shaft: 0.6, grey: 0.4, amb: 1.06 }, niebla: { sun: 0.24, shaft: 1.1, grey: 0.45, amb: 0.95 },
};
