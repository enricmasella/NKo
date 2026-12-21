/** Lo que rodea al decorado para que la cámara esté dentro de la casa: paredes que siguen, techo, suelo de tablas, un marco en primer término y polvo en la luz. */
import * as THREE from "three";

export const WINDOW = { x0: 0.42, y0: 0.88, x1: 1.48, y1: 1.88, z: -1.8 };
const CEDAR = 1 / 1.13;

/** Caja con las UV en metros (la veta sigue el lado largo). */
export function block(size: [number, number, number], at: [number, number, number], mat: THREE.Material, cast = true) {
  const g = new THREE.BoxGeometry(...size), p = g.attributes.position!, n = g.attributes.normal!, uv = g.attributes.uv!;
  const tall = size[1] >= size[0] && size[1] >= size[2];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) + at[0], y = p.getY(i) + at[1], z = p.getZ(i) + at[2];
    let u = Math.abs(n.getX(i)) > 0.5 ? z : x, v = Math.abs(n.getY(i)) > 0.5 ? z : y;
    if (!tall && size[0] >= size[2]) [u, v] = [v, u];
    uv.setXY(i, u * CEDAR, v * CEDAR);
  }
  const m = new THREE.Mesh(g, mat); m.position.set(...at); m.castShadow = cast; m.receiveShadow = true; return m;
}

export function buildSet(wall: THREE.Material, wood: THREE.Material) {
  const g = new THREE.Group(); const H = 2.75, W = WINDOW, F = 7;
  const add = (...a: Parameters<typeof block>) => { const m = block(...a); g.add(m); return m; };
  // Pared del fondo con el hueco de la ventana de verdad (la original es maciza y taparía el sol).
  const zb = -1.84, bw = (x0: number, x1: number, y0: number, y1: number) => add([x1 - x0, y1 - y0, 0.08], [(x0 + x1) / 2, (y0 + y1) / 2, zb], wall);
  bw(-2.4, W.x0, 0, H); bw(W.x1, 2.4, 0, H); bw(W.x0, W.x1, 0, W.y0); bw(W.x0, W.x1, W.y1, H);
  // La izquierda sigue hacia la cámara; a la derecha, la casa dobla la esquina.
  add([0.08, H, F - 1.1], [-2.44, H / 2, (F + 1.1) / 2], wall);
  for (const [y, h] of [[0.06, 0.12], [1.95, 0.05], [2.1, 0.09]] as const) { add([0.05, h, F - 1.1], [-2.39, y, (F + 1.1) / 2], wood); add([4.6, h, 0.05], [4.78, y, -0.31], wood); }
  add([4.6, H, 0.08], [4.78, H / 2, -0.36], wall);
  add([0.12, H, 0.12], [2.46, H / 2, -0.3], wood); add([0.12, H, 0.12], [-2.36, H / 2, 1.14], wood); add([0.1, H, 0.1], [4.1, H / 2, -0.3], wood);
  // Techo de tablas y vigas finas (saobuchi).
  const dark = (wood as THREE.MeshStandardMaterial).clone(); dark.color.multiplyScalar(0.5);
  const roof = add([9.5, 0.05, F + 1.9], [2.35, H + 0.03, (F - 1.9) / 2], dark); roof.name = "roof";
  for (let i = 0; i < 9; i++) add([9.5, 0.045, 0.045], [2.35, H - 0.02, -1.45 + i * 0.62], wood, false);
  // Suelo de tablas (engawa) alrededor del tatami.
  const floor = (wood as THREE.MeshStandardMaterial).clone(); floor.color.multiplyScalar(0.62); floor.roughness = 0.42;
  add([9.5, 0.05, F - 1.1], [2.35, -0.03, (F + 1.1) / 2], floor); add([4.7, 0.05, 1.42], [4.75, -0.03, 0.4], floor);
  g.userData.mats = [dark, floor];
  return g;
}

/** Motas de polvo: solo se ven donde da el sol. */
export function buildDust(count = 170) {
  const pos = new Float32Array(count * 3), seed = new Float32Array(count);
  let s = 11; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < count; i++) { const k = rnd(); pos[i * 3] = 1.3 - k * 1.9 + (rnd() - 0.5) * 1.1; pos[i * 3 + 1] = rnd() * 2; pos[i * 3 + 2] = -1.7 + k * 2.9; seed[i] = rnd(); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("seed", new THREE.BufferAttribute(seed, 1));
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
    uniforms: { time: { value: 0 }, sunDir: { value: new THREE.Vector3(0, 1, -1) }, color: { value: new THREE.Color("#fff") }, k: { value: 1 }, px: { value: 900 }, win: { value: new THREE.Vector4(WINDOW.x0, WINDOW.y0, WINDOW.x1, WINDOW.y1) }, winZ: { value: WINDOW.z } },
    vertexShader: /* glsl */ `attribute float seed; uniform float time, px, winZ; uniform vec3 sunDir; uniform vec4 win; varying float vA;
      void main() {
        vec3 p = position; float a = seed * 43.0;
        p += vec3(sin(time * 0.11 + a) * 0.18, sin(time * 0.07 + a * 1.7) * 0.16 , cos(time * 0.09 + a * 2.3) * 0.16);
        float t = (winZ - p.z) / sunDir.z; vec2 q = (p + sunDir * t).xy, s = vec2(0.08);
        vec2 b = smoothstep(win.xy - s, win.xy + s, q) * (1.0 - smoothstep(win.zw - s, win.zw + s, q));
        vA = b.x * b.y * (0.35 + 0.65 * abs(sin(time * 0.35 + a * 3.1)));
        vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = clamp((0.006 + seed * 0.009) * px / -mv.z, 1.0, 14.0);
      }`,
    fragmentShader: /* glsl */ `uniform vec3 color; uniform float k; varying float vA; void main() { float d = length(gl_PointCoord - 0.5); gl_FragColor = vec4(color * k * vA * smoothstep(0.5, 0.05, d), 1.0); }`,
  });
  const p = new THREE.Points(g, m); p.frustumCulled = false; return p;
}
