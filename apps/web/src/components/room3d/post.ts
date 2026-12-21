/**
 * Revelado de la imagen: oclusión, haces de luz de la ventana, halo del farol, desenfoque por distancia, bloom y etalonado.
 * Escrito a medida (sin EffectComposer): una pasada a media resolución hace oclusión y volumen a la vez, así cabe en una gráfica integrada.
 */
import * as THREE from "three";

const VS = /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const COMMON = /* glsl */ `
  precision highp float; varying vec2 vUv;
  float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }`;

/** r: oclusión · g: haz de la ventana · b: halo del farol · a: distancia (para ampliar respetando bordes) */
const HALF = /* glsl */ `${COMMON}
  uniform sampler2D tDepth; uniform mat4 invProj, invView, proj; uniform vec2 res; uniform float near, far, time;
  uniform vec3 sunDir, camPos, lampPos; uniform vec4 win; uniform float winZ;
  vec3 viewAt(vec2 uv) { float d = texture2D(tDepth, uv).x; vec4 p = invProj * vec4(vec3(uv, d) * 2.0 - 1.0, 1.0); return p.xyz / p.w; }
  float inBeam(vec3 p) {
    float t = (winZ - p.z) / sunDir.z; if (t < 0.0) return 0.0;
    vec3 q = p + sunDir * t; float s = 0.012 + t * 0.022;
    vec2 a = smoothstep(win.xy - s, win.xy + s, q.xy) * (1.0 - smoothstep(win.zw - s, win.zw + s, q.xy));
    vec2 g = abs(fract((q.xy - win.xy) / (win.zw - win.xy) * vec2(4.0, 5.0) + 0.5) - 0.5);
    float bars = smoothstep(0.0, 0.05 + t * 0.09, min(g.x, g.y) + 0.02 * t);
    return a.x * a.y * mix(0.45, 1.0, bars);
  }
  void main() {
    vec3 P = viewAt(vUv); vec2 px = 1.0 / res;
    vec3 r = viewAt(vUv + vec2(px.x, 0.0)) - P, l = P - viewAt(vUv - vec2(px.x, 0.0)), u = viewAt(vUv + vec2(0.0, px.y)) - P, d = P - viewAt(vUv - vec2(0.0, px.y));
    vec3 N = normalize(cross(abs(r.z) < abs(l.z) ? r : l, abs(u.z) < abs(d.z) ? u : d));
    float n = hash(gl_FragCoord.xy), occ = 0.0; const float R = 0.42;
    float rad = R * proj[1][1] * 0.5 / -P.z;
    for (int i = 0; i < 12; i++) {
      float k = (float(i) + 0.5) / 12.0, a = (n + float(i) * 0.381966) * 6.2831853;
      vec3 v = viewAt(vUv + vec2(cos(a) * res.y / res.x, sin(a)) * rad * k) - P; float vv = dot(v, v), vn = dot(v, N) - 0.012;
      occ += max(0.0, vn / sqrt(vv + 0.0004)) * smoothstep(R * R, R * R * 0.15, vv);
    }
    float ao = clamp(1.0 - occ / 12.0 * 1.9, 0.0, 1.0);
    vec3 W = (invView * vec4(P, 1.0)).xyz, ray = W - camPos; float L = length(ray); ray /= L;
    float beam = 0.0, from = max(0.0, L - 6.0); float st = (L - from) / 20.0;
    for (int i = 0; i < 20; i++) { vec3 p = camPos + ray * (from + (float(i) + n) * st); beam += inBeam(p) * exp(-0.22 * (p.z - winZ)) * (0.75 + 0.25 * sin(p.x * 5.0 + time * 0.13 + sin(p.y * 4.0 - time * 0.09) * 1.6)); }
    vec3 q = camPos - lampPos; float b = dot(ray, q), h = sqrt(max(0.012, dot(q, q) - b * b));
    float glow = (atan((L + b) / h) - atan(b / h)) / h;
    gl_FragColor = vec4(ao, beam * st, glow, -P.z);
  }`;

const DOF = /* glsl */ `${COMMON}
  uniform sampler2D tColor, tHalf; uniform vec2 res; uniform float focus, range, amount;
  float coc(float z) { return clamp((abs(z - focus) - range * 0.35) / range, 0.0, 1.0); }
  void main() {
    float z = texture2D(tHalf, vUv).a, c = coc(z); vec3 sum = texture2D(tColor, vUv).rgb; float w = 1.0; float n = hash(gl_FragCoord.xy) * 6.28;
    float R = c * amount * res.y;
    if (R > 0.6) for (int i = 0; i < 22; i++) {
      float k = sqrt((float(i) + 0.5) / 22.0), a = float(i) * 2.399963 + n; vec2 uv = vUv + vec2(cos(a), sin(a)) * k * R / res;
      float zz = texture2D(tHalf, uv).a; float ww = zz > z - 0.25 ? 1.0 : coc(zz); vec3 s = min(texture2D(tColor, uv).rgb, vec3(6.0));
      ww *= 1.0 + dot(s, vec3(0.2)); sum += s * ww; w += ww;
    }
    gl_FragColor = vec4(sum / w, smoothstep(0.02, 0.2, c));
  }`;

const DOWN = /* glsl */ `${COMMON}
  uniform sampler2D tColor; uniform vec2 px; uniform float cut;
  void main() {
    vec3 c = texture2D(tColor, vUv).rgb * 4.0;
    c += texture2D(tColor, vUv + px).rgb + texture2D(tColor, vUv - px).rgb + texture2D(tColor, vUv + vec2(px.x, -px.y)).rgb + texture2D(tColor, vUv + vec2(-px.x, px.y)).rgb;
    c *= 0.125; if (cut > 0.0) { float m = max(c.r, max(c.g, c.b)); c *= smoothstep(cut, cut * 2.2, m); c = min(c, vec3(5.0)); }
    gl_FragColor = vec4(c, 1.0);
  }`;
const UP = /* glsl */ `${COMMON}
  uniform sampler2D tColor, tBase; uniform vec2 px; uniform float mixK;
  void main() {
    vec3 c = vec3(0.0); for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) c += texture2D(tColor, vUv + vec2(float(x), float(y)) * px).rgb * (x == 0 ? 2.0 : 1.0) * (y == 0 ? 2.0 : 1.0);
    gl_FragColor = vec4(texture2D(tBase, vUv).rgb + c / 16.0 * mixK, 1.0);
  }`;

const FINAL = /* glsl */ `${COMMON}
  uniform sampler2D tColor, tHalf, tDof, tBloom, tDepth; uniform mat4 invProj; uniform vec2 halfPx, center; uniform float time, expo, aoK, shaftK, glowK, bloomK, vig, fade, grain, aspect, useDof;
  uniform vec3 shade, sunCol, lampCol;
  vec3 neutral(vec3 c) { float s = 0.76, d = 0.15; float x = min(c.r, min(c.g, c.b)); float o = x < 0.08 ? x - 6.25 * x * x : 0.04; c -= o; float p = max(c.r, max(c.g, c.b)); if (p < s) return c; float k = 1.0 - s; float np = 1.0 - k * k / (p + k - s); c *= np / p; float g = 1.0 - 1.0 / (d * (p - np) + 1.0); return mix(c, vec3(np), g); }
  vec4 half4(vec2 uv, float z) {
    vec4 s = vec4(0.0); float w = 0.0;
    for (int x = -2; x <= 2; x++) for (int y = -2; y <= 2; y++) { vec4 t = texture2D(tHalf, uv + vec2(float(x), float(y)) * halfPx); float k = 1.0 / (0.02 + abs(t.a - z)); s += t * k; w += k; }
    return s / w;
  }
  void main() {
    float d = texture2D(tDepth, vUv).x; vec4 p = invProj * vec4(vec3(vUv, d) * 2.0 - 1.0, 1.0); float z = -p.z / p.w;
    vec4 h = half4(vUv, z); vec3 c = texture2D(tColor, vUv).rgb;
    if (useDof > 0.5) { vec4 b = texture2D(tDof, vUv); c = mix(c, b.rgb, b.a); }
    float ao = mix(1.0, h.r, aoK); c *= mix(shade * 0.9 + 0.1, vec3(1.0), ao);
    c += sunCol * h.g * shaftK + lampCol * h.b * glowK + texture2D(tBloom, vUv).rgb * bloomK;
    vec2 q = (vUv - center) * vec2(min(aspect, 1.6), 1.0); float v = smoothstep(0.32, 1.12, length(q)) * vig; c *= mix(vec3(1.0), shade * 0.55, v);
    c = neutral(c * expo);
    float y = dot(c, vec3(0.2126, 0.7152, 0.0722));
    c = mix(c, c * c * (3.0 - 2.0 * c), 0.22); c += shade * 0.10 * (1.0 - smoothstep(0.0, 0.45, y)) * (1.0 - v * 0.6);
    c = mix(vec3(0.0104, 0.0076, 0.0062), c, fade);
    c = mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
    c += (hash(gl_FragCoord.xy + fract(time) * 91.7) - 0.5) * grain;
    gl_FragColor = vec4(c, 1.0);
  }`;

export type Grade = { sun: THREE.Color; dir: THREE.Vector3; shaft: number; lampPos: THREE.Vector3; lamp: THREE.Color; glow: number; shade: THREE.Color; expo: number; focus: number; range: number; blur: number; vig: number; fade: number; center: [number, number]; time: number };

export class Post {
  /** 2: todo · 1: sin desenfoque y a menos resolución · 0: solo etalonado */
  quality = 2;
  private quad: THREE.Mesh; private scn = new THREE.Scene(); private cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private main: THREE.WebGLRenderTarget; private half: THREE.WebGLRenderTarget; private dof: THREE.WebGLRenderTarget; private down: THREE.WebGLRenderTarget[]; private up: THREE.WebGLRenderTarget[];
  private m: Record<"half" | "dof" | "down" | "up" | "final", THREE.ShaderMaterial>;
  constructor(private r: THREE.WebGLRenderer, win: { x0: number; y0: number; x1: number; y1: number; z: number }, samples = 4) {
    const rt = (o: THREE.RenderTargetOptions = {}) => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, ...o });
    this.main = rt({ depthBuffer: true, samples }); this.main.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
    this.half = rt({ minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); this.dof = rt(); this.down = [rt(), rt(), rt(), rt()]; this.up = [rt(), rt(), rt()];
    const mk = (fs: string, u: Record<string, unknown>) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, depthTest: false, depthWrite: false, toneMapped: false, uniforms: Object.fromEntries(Object.entries(u).map(([k, value]) => [k, { value }])) });
    const v2 = () => new THREE.Vector2(), m4 = () => new THREE.Matrix4(), v3 = () => new THREE.Vector3();
    this.m = {
      half: mk(HALF, { tDepth: this.main.depthTexture, invProj: m4(), invView: m4(), proj: m4(), res: v2(), near: 0, far: 0, time: 0, sunDir: v3(), camPos: v3(), lampPos: v3(), win: new THREE.Vector4(win.x0, win.y0, win.x1, win.y1), winZ: win.z }),
      dof: mk(DOF, { tColor: this.main.texture, tHalf: this.half.texture, res: v2(), focus: 5, range: 3, amount: 0.01 }),
      down: mk(DOWN, { tColor: null, px: v2(), cut: 0 }), up: mk(UP, { tColor: null, tBase: null, px: v2(), mixK: 1 }),
      final: mk(FINAL, { tColor: this.main.texture, tHalf: this.half.texture, tDof: this.dof.texture, tBloom: null, tDepth: this.main.depthTexture, invProj: m4(), halfPx: v2(), center: v2(), time: 0, expo: 1, aoK: 1, shaftK: 0, glowK: 0, bloomK: 0.5, vig: 1, fade: 1, grain: 0.018, aspect: 1, useDof: 1, shade: new THREE.Color(), sunCol: new THREE.Color(), lampCol: new THREE.Color() }),
    };
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.m.final); this.quad.frustumCulled = false; this.scn.add(this.quad);
  }
  setSize(w: number, h: number) {
    const W = Math.max(2, Math.round(w)), H = Math.max(2, Math.round(h)); this.main.setSize(W, H);
    const s = (d: number): [number, number] => [Math.max(2, Math.ceil(W / d)), Math.max(2, Math.ceil(H / d))];
    this.half.setSize(...s(2)); this.dof.setSize(...s(2)); this.down.forEach((t, i) => t.setSize(...s(4 << i))); this.up.forEach((t, i) => t.setSize(...s(4 << i)));
  }
  private pass(m: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null) { this.quad.material = m; this.r.setRenderTarget(to); this.r.render(this.scn, this.cam); }
  render(scene: THREE.Scene, cam: THREE.PerspectiveCamera, g: Grade) {
    const { half, dof, down, up, final } = this.m; const set = (m: THREE.ShaderMaterial, o: Record<string, unknown>) => { for (const k in o) m.uniforms[k]!.value = o[k]; };
    this.r.setRenderTarget(this.main); this.r.render(scene, cam);
    // Las pasadas de pantalla no deben rehacer sombras.
    set(half, { invProj: cam.projectionMatrixInverse, invView: cam.matrixWorld, proj: cam.projectionMatrix, camPos: cam.position, sunDir: g.dir, lampPos: g.lampPos, time: g.time });
    (half.uniforms.res!.value as THREE.Vector2).set(this.half.width, this.half.height); this.pass(half, this.half);
    const useDof = this.quality > 1 && g.blur > 0;
    if (useDof) { set(dof, { focus: g.focus, range: g.range, amount: g.blur }); (dof.uniforms.res!.value as THREE.Vector2).set(this.dof.width, this.dof.height); this.pass(dof, this.dof); }
    if (this.quality > 0) {
      let src = this.main; this.down.forEach((t, i) => { set(down, { tColor: src.texture, cut: i ? 0 : 0.95 }); (down.uniforms.px!.value as THREE.Vector2).set(1 / src.width, 1 / src.height); this.pass(down, t); src = t; });
      for (let i = 2; i >= 0; i--) { set(up, { tColor: src.texture, tBase: this.down[i]!.texture }); (up.uniforms.px!.value as THREE.Vector2).set(1 / src.width, 1 / src.height); this.pass(up, this.up[i]!); src = this.up[i]!; }
    }
    set(final, { tBloom: this.up[0]!.texture, invProj: cam.projectionMatrixInverse, time: g.time, expo: g.expo, shaftK: g.shaft, glowK: g.glow, vig: g.vig, fade: g.fade, shade: g.shade, sunCol: g.sun, lampCol: g.lamp, useDof: useDof ? 1 : 0, bloomK: this.quality ? 0.32 : 0, aspect: this.main.width / this.main.height });
    (final.uniforms.halfPx!.value as THREE.Vector2).set(1 / this.half.width, 1 / this.half.height); (final.uniforms.center!.value as THREE.Vector2).set(...g.center);
    this.pass(final, null);
  }
  dispose() { for (const t of [this.main, this.half, this.dof, ...this.down, ...this.up]) t.dispose(); this.main.depthTexture?.dispose(); for (const m of Object.values(this.m)) m.dispose(); this.quad.geometry.dispose(); }
}
