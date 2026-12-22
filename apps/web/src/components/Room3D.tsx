/**
 * Habitación en 3D (modelo hecho en Blender: scripts/room3d/build_room.py → public/room/room.glb).
 * Las mascotas siguen en 2D: se colocan sobre el cojín proyectando su punto 3D a la pantalla.
 *
 * - Cámara baja (tatami) con un plano por sección (room3d/shots.ts): al abrir un módulo se acerca a su objeto y lo centra en el hueco que deja el panel.
 * - Luz según la hora (room3d/light.ts): el sol entra por la ventana y cae sobre el cojín; de noche manda el farol.
 * - Revelado propio (room3d/post.ts): oclusión, haces de luz, desenfoque, bloom y etalonado. Si va justo, baja calidad por pasos.
 * - Las sombras solo se recalculan cuando algo cambia; en reposo dibuja a 30 fps (polvo, furin) y se para con la pestaña oculta.
 * - Si no hay WebGL o falla la carga, quien lo usa vuelve a la habitación en SVG (onFail).
 */
import { useEffect, useRef, type ReactNode } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Module } from "../store";
import { FIELDS, type Look, type RoomLook } from "../look";
import { MODULE_NAMES, MODULE_ORDER } from "./Room";
import { lightAt, type Light } from "./room3d/light";
import { ARRIVAL, HOME, HOME_TALL, ROOM_WIDE, SHOTS, type Shot } from "./room3d/shots";
import { Post } from "./room3d/post";
import { buildWeather, WEATHER_LIGHT } from "./room3d/weather";
import { useWeather } from "../weather";
import type { WeatherKind } from "./Room";
import { block, buildDust, buildSet, WINDOW } from "./room3d/set";

/** Tinte de la madera sobre la textura de cedro, y color de luz del monitor. */
const WOOD = { cedro: [1, 1, 1], fresno: [1.32, 1.42, 1.6], nogal: [0.5, 0.4, 0.34], ebano: [0.2, 0.18, 0.19] } as const;
const SCREEN = { verde: "#9fd9b9", ambar: "#f2b45c", azul: "#8fbdf0" } as const;
const FIXED = { manana: 9, tarde: 17.4, noche: 22 } as const;

type Props = { active: Module | null; onOpen: (m: Module) => void; night: boolean; focusing: boolean; alert: Partial<Record<Module, boolean>>; deco: RoomLook; field: Look["field"]; children?: ReactNode; still?: boolean; /** bienvenida: caja en penumbra; al sellar se enciende la luz */ arrival?: "wait" | "open"; onFail: () => void };

type State = Omit<Props, "children" | "onFail" | "onOpen"> & { weather: WeatherKind };

const LANTERN = { papel: "#fbf5e8", bermellon: "#e48a6f", anil: "#9fb0c8" } as const;
const CUSHION = { anil: "#7f8fa8", bermellon: "#c8836e", matcha: "#9aa77a" } as const;

/** Vista de la ventana: cielo de la hora, bruma por capas y el paisaje elegido. */
function drawView(ctx: CanvasRenderingContext2D, view: RoomLook["view"], l: Light) {
  const { width: w, height: h } = ctx.canvas, css = (c: THREE.Color) => `#${c.getHexString()}`;
  const g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, css(l.top)); g.addColorStop(0.85, css(l.low));
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  const sx = w * 0.7, sy = h * 0.3, r = w * (view === "luna" ? 0.12 : 0.06), halo = ctx.createRadialGradient(sx, sy, r * 0.5, sx, sy, r * 6);
  halo.addColorStop(0, l.dark ? "rgba(243,234,210,.35)" : "rgba(255,246,226,.8)"); halo.addColorStop(1, "rgba(255,246,226,0)");
  ctx.fillStyle = halo; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = l.dark ? "#f3ead2" : "#fffaf0"; ctx.beginPath(); ctx.arc(sx, sy, r, 0, Math.PI * 2); ctx.fill();
  const ink = new THREE.Color(l.dark ? "#141926" : "#7d7468");
  let s = 7; const rnd = () => (s = (s * 9301 + 49297) % 233280) / 233280;
  for (let layer = 0; layer < 3; layer++) {
    const near = (layer + 1) / 3, tone = css(l.low.clone().lerp(ink, 0.25 + near * 0.5)); ctx.fillStyle = tone;
    if (view === "ciudad") {
      let x = -w * 0.05;
      while (x < w) {
        const bw = w * (0.07 + rnd() * 0.09), bh = h * (0.5 - near * 0.24 + rnd() * 0.24); ctx.fillStyle = tone; ctx.fillRect(x, h - bh, bw - 3, bh);
        if (rnd() > 0.6) ctx.fillRect(x + bw * 0.45, h - bh - h * 0.05, 2, h * 0.05);
        if (l.dark || l.lamp > 1) for (let y = h - bh + 8; y < h - 6; y += 13) for (let c = x + 6; c < x + bw - 9; c += 10) if (rnd() > (l.dark ? 0.62 : 0.88)) { ctx.fillStyle = rnd() > 0.88 ? "#e0806a" : "#f0c983"; ctx.globalAlpha = 0.35 + near * 0.5; ctx.fillRect(c, y, 4, 5); ctx.globalAlpha = 1; }
        x += bw;
      }
    } else if (view === "bambu") {
      for (let i = 0; i < 6; i++) { const x = w * rnd(), t = w * (0.008 + near * 0.016); ctx.fillRect(x, 0, t, h); ctx.fillStyle = css(l.low); for (let y = h * rnd() * 0.2; y < h; y += h * 0.17) ctx.fillRect(x, y, t, 2); ctx.fillStyle = tone; }
    } else {
      const y = h * (0.5 + layer * 0.14); ctx.beginPath(); ctx.moveTo(0, h); ctx.lineTo(0, y + h * 0.1 * rnd()); for (let i = 1; i <= 6; i++) ctx.quadraticCurveTo(w * (i - 0.5) / 6, y - h * 0.16 * rnd(), w * i / 6, y + h * 0.08 * rnd()); ctx.lineTo(w, h); ctx.fill();
    }
    const fog = ctx.createLinearGradient(0, h * 0.5, 0, h), lo = l.low.clone(); fog.addColorStop(0, `rgba(${[lo.r, lo.g, lo.b].map((v) => Math.round(Math.pow(v, 1 / 2.2) * 255)).join()},0)`); fog.addColorStop(1, `rgba(${[lo.r, lo.g, lo.b].map((v) => Math.round(Math.pow(v, 1 / 2.2) * 255)).join()},${0.4 - layer * 0.12})`);
    ctx.fillStyle = fog; ctx.fillRect(0, 0, w, h);
  }
}

/** Pergamino del tokonoma: un trazo de tinta. */
function drawScroll(ctx: CanvasRenderingContext2D, kind: RoomLook["scroll"]) {
  const { width: w, height: h } = ctx.canvas;
  ctx.fillStyle = "#f6efdf"; ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = "#2b2521"; ctx.fillStyle = "#2b2521"; ctx.lineCap = "round";
  if (kind === "enso") { ctx.lineWidth = w * 0.07; ctx.beginPath(); ctx.arc(w / 2, h * 0.42, w * 0.3, 0.3, Math.PI * 1.85); ctx.stroke(); }
  else if (kind === "monte") { ctx.beginPath(); ctx.moveTo(w * 0.1, h * 0.6); ctx.lineTo(w * 0.5, h * 0.25); ctx.lineTo(w * 0.9, h * 0.6); ctx.closePath(); ctx.fill(); ctx.fillStyle = "#f6efdf"; ctx.beginPath(); ctx.moveTo(w * 0.38, h * 0.35); ctx.lineTo(w * 0.5, h * 0.25); ctx.lineTo(w * 0.62, h * 0.35); ctx.closePath(); ctx.fill(); }
  else if (kind === "ola") { ctx.lineWidth = w * 0.045; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(w * (0.3 + i * 0.2), h * (0.45 + i * 0.05), w * 0.16, Math.PI, Math.PI * 1.9); ctx.stroke(); } }
  else { ctx.beginPath(); ctx.arc(w / 2, h * 0.4, w * 0.22, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = "#f6efdf"; ctx.beginPath(); ctx.arc(w * 0.58, h * 0.37, w * 0.2, 0, Math.PI * 2); ctx.fill(); }
  ctx.fillStyle = "#c8553d"; ctx.fillRect(w * 0.7, h * 0.82, w * 0.1, w * 0.1);
}

const LEVEL = "nko:3d", WEEK2 = 14 * 86_400_000;
/** Calidad que aguantó este aparato la última vez (caduca a las dos semanas, por si solo estaba ocupado). */
function readLevel(): { quality: number; scale: number } {
  try { const v = JSON.parse(localStorage.getItem(LEVEL) ?? "null") as { q?: unknown; s?: unknown; t?: unknown } | null; if (v && [0, 1, 2].includes(v.q as number) && [0.65, 1].includes(v.s as number) && Date.now() - Number(v.t) < WEEK2) return { quality: v.q as number, scale: v.s as number }; } catch { /* dato roto: calidad completa */ }
  return { quality: 2, scale: 1 };
}
function saveLevel(q: number, s: number) { try { localStorage.setItem(LEVEL, JSON.stringify({ q, s, t: Date.now() })); } catch { /* sin almacenamiento */ } }

/** Lo que mide la mascota en la habitación (m). */
const PET_M = 0.86;

/** Caja de madera en la que llega: tablas, listones y un sello. La mascota (2D) asoma por encima del borde. */
function buildCrate(wood: THREE.MeshStandardMaterial | null) {
  const g = new THREE.Group(), mat = (wood ?? new THREE.MeshStandardMaterial({ color: "#c39a70" })).clone(); mat.color.multiplyScalar(0.95);
  const W = 0.92, D = 0.62, H = 0.34;
  for (let i = 0; i < 3; i++) { const y = 0.1 + i * 0.112; for (const z of [-D / 2, D / 2]) g.add(block([W, 0.1, 0.022], [0, y, z], mat)); for (const x of [-W / 2, W / 2]) g.add(block([0.022, 0.1, D], [x, y, 0], mat)); }
  for (const x of [-W / 2 + 0.05, W / 2 - 0.05]) g.add(block([0.06, H, 0.02], [x, 0.05 + H / 2, D / 2 + 0.02], mat));
  g.position.set(0, 0, -0.02); g.name = "crate"; g.visible = false; return g;
}

export function Room3D({ active, onOpen, night, focusing, alert, deco, field, children, still = false, arrival, onFail }: Props) {
  const weather = useWeather();
  const host = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const labels = useRef<HTMLDivElement>(null);
  const api = useRef<{ update: (p: State) => void } | null>(null);
  const openRef = useRef(onOpen); openRef.current = onOpen;
  const failRef = useRef(onFail); failRef.current = onFail;

  useEffect(() => {
    const el = host.current!, cv = canvas.current!;
    let renderer: THREE.WebGLRenderer;
    try { renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: false, depth: false, powerPreference: "high-performance" }); } catch { failRef.current(); return; }
    // Sin tarjeta gráfica (render por software) el 3D va a tirones: mejor la habitación de siempre.
    try {
      const gl = renderer.getContext(), info = gl.getExtension("WEBGL_debug_renderer_info");
      const name = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : "";
      if (/swiftshader|llvmpipe|software|basic render|microsoft basic/i.test(name)) { renderer.dispose(); failRef.current(); return; }
    } catch { /* sin información: se prueba */ }
    renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.NoToneMapping;
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
    // Pantalla táctil: menos píxeles y sombras más ligeras (a ese tamaño no se nota). El nivel que aguanta el aparato se recuerda.
    const touch = window.matchMedia("(pointer: coarse)").matches, saved = readLevel();
    const post = new Post(renderer, WINDOW, touch ? 2 : 4); const DPR = Math.min(window.devicePixelRatio || 1, touch ? 1.6 : 2); let scale = saved.scale; post.quality = saved.quality;

    const scene = new THREE.Scene(); scene.background = new THREE.Color("#0d0a08");
    const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 40);
    const hemi = new THREE.HemisphereLight("#fff8ec", "#e6d9b8", 1); scene.add(hemi);
    // Sol: por la ventana del fondo, con su celosía proyectada en el tatami.
    const sun = new THREE.DirectionalLight("#fff1dc", 1); sun.castShadow = true;
    sun.shadow.mapSize.setScalar(touch ? 2048 : 3072); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.012; sun.shadow.radius = 3;
    Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 4, bottom: -4, near: 0.5, far: 16 });
    scene.add(sun); scene.add(sun.target);
    // Cielo abierto desde la galería (delante, derecha): da volumen a lo que queda a contraluz.
    const fill = new THREE.DirectionalLight("#f6e9d6", 0.9); fill.position.set(3.2, 3.0, 4.6); fill.castShadow = true;
    fill.shadow.mapSize.set(1024, 1024); fill.shadow.bias = -0.0008; fill.shadow.normalBias = 0.03; fill.shadow.radius = 6;
    Object.assign(fill.shadow.camera, { left: -3.4, right: 3.4, top: 2.8, bottom: -2.8, near: 0.5, far: 12 }); scene.add(fill);
    const lamp = new THREE.PointLight("#ffbf80", 0, 9, 1.7); lamp.castShadow = true; lamp.shadow.mapSize.set(512, 512); lamp.shadow.bias = -0.004; lamp.shadow.normalBias = 0.04; lamp.shadow.radius = 5; lamp.shadow.camera.near = 0.24; scene.add(lamp);
    const screen = new THREE.PointLight("#9fe0c0", 0.5, 1.8, 2); screen.position.set(-1.5, 0.66, -0.42); scene.add(screen);

    const reduce = still || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const mods = new Map<Module, { g: THREE.Object3D; meshes: THREE.Mesh[]; base: THREE.Vector3; lift: number; t: number; tag: HTMLButtonElement; at: THREE.Vector3; under: boolean; w: number; h: number }>();
    const props = new Map<string, THREE.Object3D>();
    let petSpot: THREE.Object3D | null = null, viewTex: THREE.CanvasTexture | null = null, scrollTex: THREE.CanvasTexture | null = null;
    let furin: THREE.Object3D | null = null, lanternMat: THREE.MeshStandardMaterial | null = null, cushion: THREE.Object3D | null = null;
    const floorMats: THREE.Mesh[] = [];
    let wallMat: THREE.MeshStandardMaterial | null = null, woodMat: THREE.MeshStandardMaterial | null = null, viewMat: THREE.MeshBasicMaterial | null = null;
    const dust = buildDust(); scene.add(dust); const dustU = (dust.material as THREE.ShaderMaterial).uniforms;
    // La mascota es 2D, pero su sombra no: un cuerpo invisible la proyecta en la habitación.
    const ghost = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.3, 6, 14), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })); ghost.castShadow = true; scene.add(ghost);
    const pmrem = new THREE.PMREMGenerator(renderer); let env: THREE.WebGLRenderTarget | null = null, relight = false;
    const woods: THREE.MeshStandardMaterial[] = [], screens: THREE.MeshStandardMaterial[] = []; let outside: THREE.Mesh | null = null;
    let light = lightAt(12), lit = 1, crate: THREE.Object3D | null = null;
    let state: State = { active, night, focusing, alert, deco, field, still, arrival, weather };
    let hovered: Module | null = null, dirty = true, alive = true, raf = 0, last = 0, drawn = 0, shadows = true;
    // cámara: paralaje del puntero (muelle) y plano actual, que persigue al de la sección abierta
    const cam = { x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0 };
    // [mirada x,y,z · giro · altura · distancia (log) · desplazamiento x,y · desenfoque]; «goal» suaviza la salida, así la cámara arranca y frena sin tirones
    const now = new Float64Array(9), vel = new Float64Array(9), goal = new Float64Array(9), want = new Float64Array(9); let first = true, pan = 0;
    const look = new THREE.Vector3(), dirV = new THREE.Vector3();
    let shift = { x: 0, y: 0 }, W0 = 1, H0 = 1, tagsOn = true, stageH = 0;
    const measure = () => { tagsOn = !!labels.current?.offsetParent; for (const o of mods.values()) { o.w = o.tag.offsetWidth; o.h = o.tag.offsetHeight; } };
    let tall = false;

    const label = (m: Module) => {
      const b = document.createElement("button");
      b.className = "tag3d"; b.type = "button"; b.dataset.m = m; b.setAttribute("aria-label", `${MODULE_NAMES[m]}${m === "care" ? "" : ""}`);
      b.innerHTML = `<span class="n">${String(MODULE_ORDER.indexOf(m) + 1).padStart(2, "0")}</span>${MODULE_NAMES[m]}<i aria-hidden="true"></i>`;
      b.addEventListener("click", () => openRef.current(m));
      // Flechas para ir de objeto en objeto, como en la habitación de siempre.
      b.addEventListener("keydown", (e) => {
        if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
        e.preventDefault(); const all = [...labels.current!.querySelectorAll<HTMLButtonElement>(".tag3d")];
        const i = all.indexOf(b); all[(i + (e.key === "ArrowRight" ? 1 : -1) + all.length) % all.length]?.focus();
      });
      b.addEventListener("focus", () => { hovered = m; dirty = true; });
      b.addEventListener("blur", () => { if (hovered === m) hovered = null; dirty = true; });
      b.addEventListener("pointerenter", () => { hovered = m; dirty = true; });
      b.addEventListener("pointerleave", () => { if (hovered === m) hovered = null; dirty = true; });
      labels.current!.appendChild(b);
      return b;
    };

    const hourNow = () => { const d = new Date(); return d.getHours() + d.getMinutes() / 60; };
    // Hora y foco que se están viendo: persiguen a los de verdad, así cambiar de luz es un paso del día a cámara rápida y no un corte.
    const seen = { h: -1, from: 0, span: 0, t: 1, f: 0 }; let sig = "", viewN = 0;
    /** Luz, tiempo de fuera y sombras para la hora que se ve. */
    const paint = (full: boolean) => {
      const s = state, waiting = s.arrival === "wait", fk = seen.f;
      light = lightAt(seen.h); const l = light;
      // El tiempo de fuera: con lluvia o niebla el sol casi no entra y todo se enfría un poco.
      const wk = s.arrival ? "despejado" : s.weather, wl = WEATHER_LIGHT[wk], grey = new THREE.Color(l.dark ? "#39415a" : "#b9c2c6");
      l.sunI *= wl.sun; l.shaft *= wl.shaft; l.amb *= wl.amb; for (const c of [l.sun, l.top, l.low, l.sky, l.fill]) c.lerp(grey, wl.grey); l.ground.lerp(grey, wl.grey * 0.35);
      if (outside) { const u = (outside.material as THREE.ShaderMaterial).uniforms; outside.visible = wk !== "despejado"; u.rain!.value = wk === "lluvia" ? 1 : 0; u.snow!.value = wk === "nieve" ? 1 : 0; u.fog!.value = wk === "niebla" ? 1 : 0; (u.tint!.value as THREE.Color).copy(l.low).lerp(new THREE.Color("#ffffff"), wk === "nieve" ? 0.85 : 0.45).multiplyScalar(l.view); }
      const study = l.dark ? 1 : 1 - 0.38 * fk;
      hemi.color.copy(l.sky); hemi.groundColor.copy(l.ground); hemi.intensity = l.amb * study * (waiting ? 0.7 : 1);
      sun.color.copy(l.sun); sun.intensity = l.sunI * study; sun.position.set(0.3, 0.6, -0.6).addScaledVector(l.dir, 8); sun.target.position.set(0.3, 0.6, -0.6); sun.target.updateMatrixWorld();
      fill.color.copy(l.fill); fill.intensity = l.fillI * study;
      // Con foco en marcha la habitación baja y el farol se queda con la escena.
      lamp.intensity = waiting ? 3.2 : l.lamp + (Math.max(6, l.lamp) - l.lamp) * fk; screen.intensity = l.dark ? 0.7 : 0.25 + 0.45 * fk;
      if (lanternMat) { lanternMat.color.set(LANTERN[s.deco.lantern]); lanternMat.emissive.set(LANTERN[s.deco.lantern]).lerp(new THREE.Color("#ffb060"), 0.45); lanternMat.emissiveIntensity = 0.2 + lamp.intensity * 0.15; }
      // En pleno cambio de hora, la vista se redibuja uno de cada tres fotogramas.
      if (viewTex && (full || viewN++ % 3 === 0)) { drawView(viewTex.image.getContext("2d")!, s.deco.view, l); viewTex.needsUpdate = true; viewMat!.color.setScalar(l.view); }
      dustU.sunDir!.value = l.dir; dustU.color!.value = l.sun; dustU.k!.value = 0.5 * l.shaft;
      el.style.setProperty("--pet-light", s.focusing && !l.dark ? "brightness(.94) sepia(.08)" : l.pet); el.closest(".room-app")?.toggleAttribute("data-dark", l.dark);
      dirty = shadows = true; if (full) relight = true;
    };
    const apply = () => {
      const s = state;
      for (const [m, o] of mods) { o.tag.toggleAttribute("data-on", s.active === m); o.tag.toggleAttribute("data-alert", !!s.alert[m]); }
      dirty = true;
      const to = s.arrival ? 20.1 : s.deco.light === "real" ? hourNow() : FIXED[s.deco.light];
      // Abrir una sección no cambia la luz ni la decoración: no se rehace nada de eso.
      const key = JSON.stringify([to.toFixed(2), s.focusing, s.deco, s.field, s.weather, s.arrival, mods.size]); if (key === sig) return; sig = key;
      const tone = WOOD[s.deco.wood]; for (const m of woods) { const b = m.userData.base as number[]; m.color.setRGB(b[0]! * tone[0], b[1]! * tone[1], b[2]! * tone[2]); }
      screen.color.set(SCREEN[s.deco.screen]); for (const m of screens) { m.color.set(SCREEN[s.deco.screen]); m.emissive.set(SCREEN[s.deco.screen]); }
      const wall = new THREE.Color(FIELDS[s.field] ?? FIELDS.kinari).lerp(new THREE.Color("#f4ecdd"), 0.45);
      if (wallMat) wallMat.color.copy(wall);
      for (const [id, o] of props) o.visible = (s.deco.props as string[]).includes(id);
      const wood = s.deco.floor === "madera";
      for (const m of floorMats) m.visible = !wood;
      if (cushion) { cushion.visible = s.deco.cushion !== "ninguno" && !s.arrival; if (s.deco.cushion !== "ninguno") ((cushion as THREE.Mesh).material as THREE.MeshStandardMaterial).color.set(CUSHION[s.deco.cushion]); }
      if (scrollTex) { drawScroll(scrollTex.image.getContext("2d")!, s.deco.scroll); scrollTex.needsUpdate = true; }
      if (crate) crate.visible = !!s.arrival;
      const jump = (to - seen.h + 24) % 24;
      if (reduce || seen.h < 0 || !el.dataset.ready || jump < 0.3) { seen.h = to; seen.t = 1; } else { seen.from = seen.h; seen.span = jump; seen.t = 0; }
      if (reduce || !el.dataset.ready) seen.f = s.focusing ? 1 : 0;
      measure(); paint(true);
    };
    api.current = { update: (p) => { state = p; apply(); } };

    const canvasTex = (w: number, h: number) => { const c = document.createElement("canvas"); c.width = w; c.height = h; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.flipY = false; return t; };

    // Imágenes con <img> (blob:), nunca fetch: así carga también donde la CSP solo deja imágenes blob: y data:.
    const loader = new GLTFLoader();
    loader.register((parser) => { (parser as unknown as { textureLoader: THREE.Loader }).textureLoader = new THREE.TextureLoader(parser.options.manager); return { name: "nko_img" }; });
    const onLoad = (gltf: { scene: THREE.Group }) => {
      if (!alive) return;
      const root = gltf.scene;
      root.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) {
          const m = o as THREE.Mesh; m.castShadow = true; m.receiveShadow = true;
          const mat = m.material as THREE.MeshStandardMaterial;
          if (mat.name === "wall" && !wallMat) wallMat = mat;
          if (mat.name === "wood" && !woodMat) woodMat = mat;
          for (const x of [mat.map]) if (x) x.anisotropy = 8;
          if (m.name.startsWith("tatami") || m.name.startsWith("heri")) floorMats.push(m);
        }
        if (o.name === "pet-spot") { petSpot = o; o.position.z += 0.1; }
        if (o.name === "prop-furin") furin = o;
        if (o.name.startsWith("prop-")) props.set(o.name.slice(5), o);
        if (o.name === "zabuton") cushion = o;
        if (o.name === "lantern") { lanternMat = ((o as THREE.Mesh).material as THREE.MeshStandardMaterial).clone(); (o as THREE.Mesh).material = lanternMat; (o as THREE.Mesh).castShadow = false; }
        if (o.name === "view") { viewTex = canvasTex(768, 768); viewMat = new THREE.MeshBasicMaterial({ map: viewTex }); (o as THREE.Mesh).material = viewMat; (o as THREE.Mesh).castShadow = false; }
        if (o.name === "scroll-art") { scrollTex = canvasTex(256, 512); (o as THREE.Mesh).material = new THREE.MeshStandardMaterial({ map: scrollTex, roughness: 1 }); }
        if (o.name === "shoji-paper") { const pm = (o as THREE.Mesh).material as THREE.MeshStandardMaterial; pm.transparent = true; pm.opacity = 0.16; pm.depthWrite = false; (o as THREE.Mesh).castShadow = false; }
        if (o.name === "zabuton") (o as THREE.Mesh).material = ((o as THREE.Mesh).material as THREE.Material).clone();
        if (o.name.startsWith("mirror-glass")) (o as THREE.Mesh).material = new THREE.MeshStandardMaterial({ color: "#dde7e6", roughness: 0.18, metalness: 0, emissive: "#ffffff", emissiveIntensity: 0.08 });
      });
      // Módulos: cada uno con sus mallas y materiales propios (para aclararlos al pasar).
      for (const m of MODULE_ORDER) {
        const g = root.getObjectByName(`mod-${m}`); if (!g) continue;
        const meshes: THREE.Mesh[] = [];
        g.traverse((o) => { if ((o as THREE.Mesh).isMesh) { const me = o as THREE.Mesh; if (me.name !== "view" && me.name !== "lantern") me.material = (me.material as THREE.Material).clone(); meshes.push(me); me.userData.mod = m; } });
        mods.set(m, { g, meshes, base: g.position.clone(), lift: 0, t: 0, tag: label(m), at: new THREE.Vector3(), under: false, w: 0, h: 0 });
      }
      if (lanternMat) lamp.position.copy(root.getObjectByName("lantern")!.getWorldPosition(new THREE.Vector3()).setY(2.04));
      // Lo estático se une por material: muchas menos llamadas de dibujo.
      root.updateMatrixWorld(true);
      const groups = new Map<THREE.Material, THREE.BufferGeometry[]>(); const drop: THREE.Mesh[] = [];
      root.getObjectByName("room")!.traverse((o) => {
        const me = o as THREE.Mesh;
        if (!me.isMesh || floorMats.includes(me)) return;
        let p: THREE.Object3D | null = me.parent; while (p && p.name !== "room") { if (/^(mod-|prop-|tokonoma)/.test(p.name)) return; p = p.parent; }
        if (me.name === "wall-back") { drop.push(me); return; }
        if (["zabuton", "view", "scroll-art", "shoji-paper"].includes(me.name)) return;
        const geo = me.geometry.clone().applyMatrix4(me.matrixWorld);
        for (const k of Object.keys(geo.attributes)) if (!["position", "normal", "uv"].includes(k)) geo.deleteAttribute(k);
        // Las piezas con textura (madera de cedro, tatami) traen UV; al resto se le da una vacía para poder unirlas.
        if (!geo.attributes.uv) geo.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(geo.attributes.position!.count * 2), 2));
        // La veta de las piezas largas va a lo largo, no de través.
        if (/^(base|kamoi|nageshi)-/.test(me.name)) { const uv = geo.attributes.uv!; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i), uv.getX(i)); }
        const mat = me.material as THREE.Material; (groups.get(mat) ?? groups.set(mat, []).get(mat)!).push(geo); drop.push(me);
      });
      for (const me of drop) me.removeFromParent();
      for (const [mat, geos] of groups) { const g = mergeGeometries(geos); if (!g) continue; const mesh = new THREE.Mesh(g, mat); mesh.castShadow = true; mesh.receiveShadow = true; scene.add(mesh); }
      root.traverse((o) => { if (/^(desk-top|tansu|sill|shoji-frame-[01]|toko-head)/.test(o.name)) { const uv = (o as THREE.Mesh).geometry.attributes.uv; if (uv) for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i), uv.getX(i)); } });
      scene.add(root);
      // Dónde va cada etiqueta: se calcula una vez (medir cajas y maquetación en cada fotograma costaba más que dibujar).
      root.updateMatrixWorld(true);
      for (const [m, o] of mods) {
        const b = new THREE.Box3().setFromObject(o.g), cx = (b.min.x + b.max.x) / 2, cz = (b.min.z + b.max.z) / 2; o.under = m === "focus" || m === "battle" || m === "care";
        if (m === "care") o.at.set(cx, b.min.y, b.min.z - 0.05);
        else if (o.under) { let lo = Infinity; for (const me of o.meshes) if (!/cord|chain/.test(me.name)) lo = Math.min(lo, new THREE.Box3().setFromObject(me).min.y); o.at.set(cx, lo - 0.05, cz); }
        else o.at.set(cx, b.max.y + 0.06, cz);
      }
      if (wallMat && woodMat) scene.add(buildSet(wallMat, woodMat));
      // Farol y saco, torneados con más vueltas: en los planos cortos se les veían las aristas.
      const turn = (name: string, pts: [number, number][], rib = 0) => {
        const o = root.getObjectByName(name) as THREE.Mesh | undefined; if (!o) return;
        const c = new THREE.SplineCurve(pts.map(([x, y]) => new THREE.Vector2(x, y))).getPoints(rib ? 72 : 40).map((q, i) => new THREE.Vector2(Math.max(0.001, q.x + (rib ? Math.abs(Math.sin((i / 72) * Math.PI * 9)) * rib : 0)), q.y));
        o.geometry.dispose(); o.geometry = new THREE.LatheGeometry(c, 56);
      };
      turn("lantern", [[0.075, 1.855], [0.15, 1.89], [0.196, 1.965], [0.206, 2.06], [0.196, 2.15], [0.15, 2.225], [0.075, 2.262]], 0.007);
      turn("bag", [[0.001, 0.75], [0.1, 0.756], [0.165, 0.81], [0.18, 0.93], [0.18, 1.35], [0.18, 1.76], [0.162, 1.88], [0.09, 1.955], [0.001, 1.97]]);
      root.traverse((o) => { if (o.name.startsWith("lantern-rib")) o.visible = false; if (o.name.startsWith("bag-band")) { const m = o as THREE.Mesh; m.geometry.dispose(); m.geometry = new THREE.CylinderGeometry(0.186, 0.186, 0.05, 56); } });
      crate = buildCrate(woodMat); scene.add(crate);
      (petSpot as THREE.Object3D | null)?.getWorldPosition(ghost.position); ghost.position.y += 0.34;
      outside = buildWeather(WINDOW.x1 - WINDOW.x0, WINDOW.y1 - WINDOW.y0); outside.position.set((WINDOW.x0 + WINDOW.x1) / 2, (WINDOW.y0 + WINDOW.y1) / 2, -1.784); scene.add(outside);
      // Maderas y monitor: se guardan con su color de partida para poder teñirlos sin volver a cargar.
      const found = new Set<THREE.Material>(); scene.traverse((o) => { const m = (o as THREE.Mesh).material as THREE.Material | undefined; if (m && !Array.isArray(m)) found.add(m); });
      for (const m of found) { const x = m as THREE.MeshStandardMaterial; if (/^(wood|floor)/.test(x.name)) { x.userData.base = x.color.toArray(); woods.push(x); } else if (x.name === "screen") screens.push(x); }
      apply(); resize(); dirty = true; el.dataset.ready = "1";
    };
    const file = import.meta.env.VITE_ROOM_FILE || "room/room.glb", url = `${import.meta.env.BASE_URL}${file}`;
    if (file.endsWith(".json")) {
      // Alojamientos que no sirven .glb: el mismo GLB en base64 dentro de un JSON de los propios archivos.
      fetch(url).then((r) => r.json()).then((j: { glb: string }) => {
        const bin = atob(j.glb), buf = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
        loader.parse(buf.buffer, "", onLoad, () => failRef.current());
      }).catch(() => failRef.current());
    } else loader.load(url, onLoad, undefined, () => failRef.current());

    // ---- tamaño y cámara (formato ancho o alto) ----
    const resize = () => {
      const w = el.clientWidth, h = el.clientHeight; if (!w || !h) return; W0 = w; H0 = h;
      tall = h > w * 1.1;
      const d = Math.min(DPR * scale, Math.sqrt(3.2e6 / (w * h)));
      renderer.setPixelRatio(d); renderer.setSize(w, h, false); post.setSize(w * d, h * d); dustU.px!.value = h * d * 1.9;
      camera.aspect = w / h; camera.fov = tall ? 40 : 30; dirty = true;
      // Hueco que deja libre el panel: a la izquierda en ancho, arriba en el móvil.
      const sheet = el.closest(".room-app")?.querySelector<HTMLElement>(".fusuma"); const low = !!sheet && sheet.offsetWidth > w * 0.9;
      shift = sheet ? (low ? { x: 0, y: sheet.offsetHeight } : { x: sheet.offsetWidth, y: 0 }) : { x: 0, y: 0 };
      measure();
    };
    const ro = new ResizeObserver(resize); ro.observe(el);
    // La mascota llega después (y cambia de tamaño al personalizarla): se observa en vez de medirla en cada fotograma.
    let stageEl: HTMLElement | null = null; const so = new ResizeObserver(([e]) => { stageH = (e!.target as HTMLElement).offsetHeight; dirty = true; });
    const stage = () => { if (!stageEl?.isConnected) { stageEl = el.querySelector<HTMLElement>(".pet-zone .pet-stage"); so.disconnect(); if (stageEl) { stageH = stageEl.offsetHeight; so.observe(stageEl); } } return stageEl; };
    void document.fonts?.ready.then(() => { if (alive) { measure(); dirty = true; } });

    // ---- puntero: paralaje y raycast ----
    const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
    const pick = (cx: number, cy: number): Module | null => {
      const r = cv.getBoundingClientRect(); ndc.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ndc, camera);
      const all: THREE.Mesh[] = []; for (const o of mods.values()) all.push(...o.meshes);
      const hit = ray.intersectObjects(all, false)[0];
      return (hit?.object.userData.mod as Module) ?? null;
    };
    let down: { x: number; y: number; pan: number } | null = null, touched = performance.now();
    const onMove = (e: PointerEvent) => {
      touched = performance.now();
      if (down && tall && !state.active) { pan = Math.max(-0.85, Math.min(0.85, down.pan - (e.clientX - down.x) / el.clientWidth * 2.4)); dirty = true; return; }
      if (!reduce && e.pointerType === "mouse") { cam.tx = (e.clientX / window.innerWidth - 0.5) * 2; cam.ty = (e.clientY / window.innerHeight - 0.5) * 2; }
      if (e.pointerType === "mouse") { const h = pick(e.clientX, e.clientY); if (h !== hovered) { hovered = h; cv.style.cursor = h ? "pointer" : ""; } }
      dirty = true;
    };
    const onDown = (e: PointerEvent) => { down = { x: e.clientX, y: e.clientY, pan }; };
    const onUp = (e: PointerEvent) => { if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 8) { const m = pick(e.clientX, e.clientY); if (m) openRef.current(m); } down = null; };
    window.addEventListener("pointermove", onMove, { passive: true });
    cv.addEventListener("pointerdown", onDown); cv.addEventListener("pointerup", onUp);
    const onCancel = () => { down = null; }; cv.addEventListener("pointercancel", onCancel);

    // Decorando, plano general; escondida en la bandeja (Electron), parada.
    let ask: Module | "wide" | null = null, away = false;
    const onShot = (e: Event) => { const d = (e as CustomEvent<unknown>).detail; ask = d === "wide" || (typeof d === "string" && Object.hasOwn(SHOTS, d)) ? (d as Module | "wide") : null; dirty = true; }, onAway = (e: Event) => { away = !(e as CustomEvent<boolean>).detail; dirty = true; };
    window.addEventListener("nko:shot", onShot); window.addEventListener("nko:visible", onAway);

    // ---- bucle: solo mientras algo se mueve ----
    const v = new THREE.Vector3();
    const placed: { o: { tag: HTMLButtonElement }; x: number; w: number; y: number; h: number }[] = [];
    const frame = (t: number) => {
      raf = requestAnimationFrame(frame);
      if (document.hidden || away) return;
      const dt = Math.min(0.05, (t - (last || t)) / 1000); last = t;
      // muelle crítico de la cámara
      const k = 26, c = 2 * Math.sqrt(k);
      cam.vx += (k * (cam.tx - cam.x) - c * cam.vx) * dt; cam.x += cam.vx * dt;
      cam.vy += (k * (cam.ty - cam.y) - c * cam.vy) * dt; cam.y += cam.vy * dt;
      let moving = Math.abs(cam.tx - cam.x) > 1e-3 || Math.abs(cam.vx) > 1e-3 || Math.abs(cam.ty - cam.y) > 1e-3 || Math.abs(cam.vy) > 1e-3;
      // plano: distancia justa para encuadrar h × w en el hueco libre
      const open = state.active, far = !!open && ask === "wide", shot: Shot = far ? ROOM_WIDE : open ? SHOTS[ask && ask !== "wide" ? ask : open] : state.arrival ? ARRIVAL : tall ? HOME_TALL : HOME;
      const ox = open ? shift.x : state.arrival && W0 > 760 ? W0 * 0.34 : 0, oy = open ? shift.y : 0;
      const th = Math.tan((camera.fov * Math.PI) / 360), tw = th * camera.aspect, home = !open && !state.arrival;
      // En casa llena la pantalla (la habitación se sale del cuadro); en los planos cortos el objeto cabe entero.
      const dockY = home && tall ? 60 : 0;
      const byH = shot.h / (th * Math.max(0.15, 1 - oy / H0)), byW = shot.w / (tw * Math.max(0.2, 1 - ox / W0));
      const dist = home ? (tall ? byW : Math.min(8.4, Math.max(byW, byH * 0.9))) : Math.max(byH, byW);
      want.set([shot.t[0] + (home ? pan : 0), shot.t[1], shot.t[2], shot.yaw, shot.pitch, Math.log(dist * (state.arrival === "open" ? 0.9 : 1)), ox / 2, (oy + dockY) / 2, far ? 0.15 : open || state.arrival ? 1 : 0]);
      if (first) { first = false; goal.set(want); now.set(want); if (!reduce && !state.arrival) { now[5]! += 0.2; now[4]! += 0.05; now[3]! -= 0.1; } }
      if (reduce) { for (let i = 0; i < 9; i++) if (now[i] !== want[i]) { now.set(want); goal.set(want); vel.fill(0); dirty = true; break; } }
      else { const K2 = down ? 90 : 20, C2 = 2 * Math.sqrt(K2), f = 1 - Math.exp(-dt * (down ? 40 : 7)); for (let i = 0; i < 9; i++) { goal[i]! += (want[i]! - goal[i]!) * f; vel[i]! += (K2 * (goal[i]! - now[i]!) - C2 * vel[i]!) * dt; now[i]! += vel[i]! * dt; if (Math.abs(want[i]! - now[i]!) > (i > 5 && i < 8 ? 0.2 : 5e-4)) moving = true; } }
      const fTo = state.focusing ? 1 : 0;
      if (seen.t < 1 || Math.abs(fTo - seen.f) > 1e-3) {
        const was = seen.t < 1; seen.t = Math.min(1, seen.t + dt / 1.7); const e = seen.t < 0.5 ? 4 * seen.t ** 3 : 1 - (-2 * seen.t + 2) ** 3 / 2;
        if (was) seen.h = (seen.from + seen.span * e) % 24;
        seen.f += (fTo - seen.f) * (1 - Math.exp(-dt * 4)); if (Math.abs(fTo - seen.f) <= 2e-3) seen.f = fTo;
        paint(seen.t === 1 && seen.f === fTo); moving = true;
      }
      const litTo = state.arrival === "wait" ? 0.82 : 1; if (Math.abs(litTo - lit) > 2e-3) { lit += (litTo - lit) * (reduce ? 1 : 1 - Math.exp(-dt * 3.2)); moving = true; }
      for (const [m, o] of mods) {
        const up = hovered === m || state.active === m ? 1 : 0;
        if (Math.abs(o.lift - up) > 1e-3) { o.lift += (up - o.lift) * Math.min(1, dt * 12); moving = shadows = true; }
        o.g.position.y = o.base.y + o.lift * 0.025;
        for (const me of o.meshes) { const mt = me.material as THREE.MeshStandardMaterial; if (me.name !== "lantern" && me.name !== "view") mt.emissive.setRGB(0.09 * o.lift, 0.07 * o.lift, 0.05 * o.lift); }
      }
      // En reposo (polvo, furin) basta con 30 fps; en movimiento, todos.
      const idle = !moving && !dirty; if (idle && (reduce || t - drawn < (touch && t - touched > 15_000 ? 64 : 32))) return;
      if (moving && t - drawn < 200) pace(t - drawn);
      drawn = t; dirty = false; if (!alive) return;
      if (furin?.visible && !reduce) furin.rotation.z = Math.sin(t / 900) * 0.04 + Math.sin(t / 370) * 0.015;
      dustU.time!.value = t / 1000; if (outside?.visible) (outside.material as THREE.ShaderMaterial).uniforms.time!.value = reduce ? 3 : (t / 1000) % 600;
      const yaw = now[3]! - cam.x * 0.045, pitch = now[4]! + cam.y * 0.022, R = Math.exp(now[5]!);
      look.set(now[0]!, now[1]!, now[2]!); dirV.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
      camera.position.copy(look).addScaledVector(dirV, R); camera.position.y = Math.min(2.62, Math.max(0.16, camera.position.y)); camera.lookAt(look);
      camera.setViewOffset(W0, H0, now[6]!, now[7]!, W0, H0); camera.updateMatrixWorld();
      if (shadows) { renderer.shadowMap.needsUpdate = true; shadows = false; }
      if (relight && el.dataset.ready) {
        // Luz rebotada: la propia habitación, vista desde dentro, es el entorno que reflejan cerámica, metal y espejo.
        relight = false; const old = env; scene.environment = null; dust.visible = false; renderer.setRenderTarget(null);
        env = pmrem.fromScene(scene, 0.03, 0.05, 20, { position: new THREE.Vector3(0.2, 1.2, 0.6) }); dust.visible = true;
        scene.environment = env.texture; scene.environmentIntensity = 0.55; old?.dispose();
      }
      const near = now[8]!;
      post.render(scene, camera, { sun: light.sun, dir: light.dir, shaft: 0.42 * light.shaft * (1 - 0.4 * seen.f), lampPos: lamp.position, lamp: lamp.color, glow: 0.0042 * lamp.intensity, shade: light.shade, expo: light.expo * lit, focus: R, range: 1.1 + R * (0.75 - near * 0.3), blur: 0.006 + near * 0.01, vig: 0.62 + (light.dark ? 0.16 : 0.16 * seen.f), fade: 1, center: [0.5 - now[6]! / W0, 0.5 + now[7]! / H0], time: t / 1000 });
      // etiquetas y mascota siguen al 3D
      const W = W0, H = H0;
      if (tagsOn) for (const o of mods.values()) {
        v.copy(o.at); v.y += o.lift * 0.025; v.project(camera);
        const tw = o.w / 2 + 6, lx = Math.min(W - tw, Math.max(tw, (v.x + 1) / 2 * W));
        placed.push({ o, x: lx - tw + 6, w: tw * 2 - 12, y: (1 - v.y) / 2 * H - (o.under ? -4 : o.h), h: o.h });
      }
      // Que no se pisen: de arriba abajo, cada etiqueta baja lo justo para no tocar a las anteriores.
      placed.sort((a, b) => a.y - b.y);
      for (let i = 0; i < placed.length; i++) {
        const a = placed[i]!;
        for (let j = 0; j < i; j++) { const b = placed[j]!; if (a.x < b.x + b.w + 4 && b.x < a.x + a.w + 4 && a.y < b.y + b.h + 3) a.y = b.y + b.h + 3; }
        a.o.tag.style.transform = `translate(${a.x.toFixed(1)}px, ${a.y.toFixed(1)}px)`;
      }
      placed.length = 0;
      if (petSpot) {
        (petSpot as THREE.Object3D).getWorldPosition(v); if (state.arrival) v.y += state.arrival === "open" ? 0.2 : 0.13; v.project(camera);
        el.style.setProperty("--pet-x", `${((v.x + 1) / 2 * W).toFixed(1)}px`);
        const feet = (1 - v.y) / 2 * H;
        // Tamaño de la mascota según la cámara: mide unos 0,8 m en la habitación.
        const y0 = v.y; (petSpot as THREE.Object3D).getWorldPosition(v); v.y += PET_M + (state.arrival ? state.arrival === "open" ? 0.2 : 0.13 : 0); v.project(camera);
        const px = Math.abs(v.y - y0) / 2 * H; el.style.setProperty("--pet-px", px.toFixed(1)); if (state.arrival) { v.set(0, 0.4, 0.31).project(camera); el.style.setProperty("--crate-y", `${((1 - v.y) / 2 * H).toFixed(1)}px`); }
        el.style.setProperty("--pet-y", `${(feet + px * 0.055).toFixed(1)}px`); const st = stage();
        if (st && stageH) { el.style.setProperty("--pet-k", (px / stageH).toFixed(3)); el.style.setProperty("--pet-top", `${Math.max(70, (1 - y0) / 2 * H - px * 0.95).toFixed(1)}px`); }
      }
    };
    // Ritmo real entre fotogramas: si de 45 la mayoría pasa de 24 ms, baja un escalón (desenfoque → resolución → solo color) y, al final, habitación de siempre.
    const beat = { n: 0, slow: 0, skip: 12 };
    const pace = (ms: number) => {
      if (beat.skip > 0) { beat.skip--; return; }
      beat.n++; if (ms > 24) beat.slow++;
      if (beat.n < 45) return;
      if (beat.slow > 25) { if (post.quality === 2) post.quality = 1; else if (scale > 0.7) { scale = 0.65; resize(); } else if (post.quality === 1) post.quality = 0; else { alive = false; failRef.current(); return; } beat.skip = 10; saveLevel(post.quality, scale); }
      beat.n = beat.slow = 0;
    };
    raf = requestAnimationFrame(frame);
    const clockT = setInterval(apply, 5 * 60_000);
    const onVis = () => { dirty = true; };
    document.addEventListener("visibilitychange", onVis);
    const onLost = (e: Event) => { e.preventDefault(); failRef.current(); };
    cv.addEventListener("webglcontextlost", onLost);

    return () => {
      alive = false; cancelAnimationFrame(raf); ro.disconnect(); so.disconnect(); clearInterval(clockT); post.dispose(); env?.dispose(); pmrem.dispose(); delete el.dataset.ready;
      window.removeEventListener("pointermove", onMove); window.removeEventListener("nko:shot", onShot); window.removeEventListener("nko:visible", onAway); document.removeEventListener("visibilitychange", onVis);
      cv.removeEventListener("pointerdown", onDown); cv.removeEventListener("pointerup", onUp); cv.removeEventListener("pointercancel", onCancel); cv.removeEventListener("webglcontextlost", onLost);
      scene.traverse((o) => { const me = o as THREE.Mesh; if (me.isMesh) { me.geometry.dispose(); const mt = me.material as THREE.Material & { map?: THREE.Texture }; mt.map?.dispose(); mt.dispose(); } });
      renderer.dispose(); if (labels.current) labels.current.innerHTML = ""; api.current = null;
    };
  }, []);

  useEffect(() => { api.current?.update({ active, night, focusing, alert, deco, field, still, arrival, weather }); }, [weather, active, night, focusing, alert.battle, alert.deck, deco, field, still, arrival]);

  return (
    <div ref={host} className="room room3d" data-night={night ? "1" : "0"}>
      <canvas ref={canvas} className="room3d-canvas" aria-label="habitación: toca un objeto para abrirlo" />
      <div ref={labels} className="tags3d" aria-label="objetos de la habitación" />
      {children}
    </div>
  );
}
