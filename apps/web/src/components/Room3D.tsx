/**
 * Habitación en 3D (modelo hecho en Blender: scripts/room3d/build_room.py → public/room/room.glb).
 * Las mascotas siguen en 2D: se colocan sobre el cojín proyectando su punto 3D a la pantalla.
 *
 * - Cámara con paralaje suave (puntero) y muelle; sin paralaje con «reducir movimiento».
 * - Cada objeto abre su módulo: al pasar se eleva un poco y se aclara; etiquetas siempre visibles.
 * - Se dibuja solo cuando algo se mueve (y a 30 fps como mucho para el furin), y se para con la pestaña oculta.
 * - Si no hay WebGL o falla la carga, quien lo usa vuelve a la habitación en SVG (onFail).
 */
import { useEffect, useRef, type ReactNode } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Module } from "../store";
import { FIELDS, type Look, type RoomLook } from "../look";
import { MODULE_NAMES, MODULE_ORDER } from "./Room";

type Props = { active: Module | null; onOpen: (m: Module) => void; night: boolean; focusing: boolean; alert: Partial<Record<Module, boolean>>; deco: RoomLook; field: Look["field"]; children?: ReactNode; still?: boolean; onFail: () => void };

const LANTERN = { papel: "#fbf5e8", bermellon: "#e48a6f", anil: "#9fb0c8" } as const;
const CUSHION = { anil: "#7f8fa8", bermellon: "#c8836e", matcha: "#9aa77a" } as const;

/** Vista del shoji: cielo según la hora y el paisaje elegido, en tinta suave. */
function drawView(ctx: CanvasRenderingContext2D, view: RoomLook["view"], night: boolean) {
  const { width: w, height: h } = ctx.canvas;
  const g = ctx.createLinearGradient(0, 0, 0, h);
  if (night) { g.addColorStop(0, "#2c3446"); g.addColorStop(1, "#4b4f5e"); } else { g.addColorStop(0, "#cfdde0"); g.addColorStop(1, "#efe3cf"); }
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = night ? "#f3ead2" : "#fbf5e8";
  ctx.beginPath(); ctx.arc(w * 0.72, h * 0.26, view === "luna" ? w * 0.12 : w * 0.06, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = night ? "#232633" : "#b9b6a8";
  if (view === "ciudad") {
    let x = 0; let s = 7;
    while (x < w) { s = (s * 9301 + 49297) % 233280; const bw = w * (0.08 + (s / 233280) * 0.1), bh = h * (0.25 + ((s * 7) % 100) / 100 * 0.35); ctx.fillRect(x, h - bh, bw - 4, bh); if (night) { ctx.fillStyle = "#e9c46a"; for (let y = h - bh + 10; y < h - 10; y += 18) if ((y + x) % 3 < 1.5) ctx.fillRect(x + 8, y, 6, 6); ctx.fillStyle = "#232633"; } x += bw; }
  } else if (view === "bambu") {
    ctx.strokeStyle = night ? "#3a4a3a" : "#8a9a72"; ctx.lineWidth = w * 0.025;
    for (let i = 0; i < 7; i++) { const x = w * (0.08 + i * 0.14); ctx.beginPath(); ctx.moveTo(x, h); ctx.lineTo(x + w * 0.02, 0); ctx.stroke(); for (let y = h * 0.15; y < h; y += h * 0.18) { ctx.fillStyle = ctx.strokeStyle; ctx.fillRect(x - w * 0.015, y, w * 0.03, 3); } }
  } else {
    ctx.beginPath(); ctx.moveTo(0, h * 0.75); ctx.quadraticCurveTo(w * 0.3, h * 0.45, w * 0.55, h * 0.7); ctx.quadraticCurveTo(w * 0.8, h * 0.5, w, h * 0.72); ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.fill();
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

export function Room3D({ active, onOpen, night, focusing, alert, deco, field, children, still = false, onFail }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const labels = useRef<HTMLDivElement>(null);
  const api = useRef<{ update: (p: Omit<Props, "children" | "onFail" | "onOpen">) => void } | null>(null);
  const openRef = useRef(onOpen); openRef.current = onOpen;
  const failRef = useRef(onFail); failRef.current = onFail;

  useEffect(() => {
    const el = host.current!, cv = canvas.current!;
    let renderer: THREE.WebGLRenderer;
    try { renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: "low-power" }); } catch { failRef.current(); return; }
    // Sin tarjeta gráfica (render por software) el 3D va a tirones: mejor la habitación de siempre.
    try {
      const gl = renderer.getContext(), info = gl.getExtension("WEBGL_debug_renderer_info");
      const name = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : "";
      if (/swiftshader|llvmpipe|software|basic render|microsoft basic/i.test(name)) { renderer.dispose(); failRef.current(); return; }
    } catch { /* sin información: se prueba */ }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.NeutralToneMapping;
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 40);
    const hemi = new THREE.HemisphereLight("#fff8ec", "#e6d9b8", 2.1); scene.add(hemi);
    const sun = new THREE.DirectionalLight("#fff1dc", 1.7);
    sun.position.set(2.2, 4.2, -3.2); sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.02; sun.shadow.radius = 4;
    Object.assign(sun.shadow.camera, { left: -3.2, right: 3.2, top: 3.2, bottom: -3.2, near: 0.5, far: 12 });
    scene.add(sun); scene.add(sun.target);
    const fill = new THREE.DirectionalLight("#f6e9d6", 0.9); fill.position.set(1.5, 2.8, 5); scene.add(fill);
    const lamp = new THREE.PointLight("#ffd9a8", 0, 4.5, 1.6); scene.add(lamp);

    const reduce = still || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const mods = new Map<Module, { g: THREE.Object3D; meshes: THREE.Mesh[]; base: THREE.Vector3; lift: number; t: number; tag: HTMLButtonElement }>();
    const props = new Map<string, THREE.Object3D>();
    let petSpot: THREE.Object3D | null = null, viewTex: THREE.CanvasTexture | null = null, scrollTex: THREE.CanvasTexture | null = null;
    let furin: THREE.Object3D | null = null, lanternMat: THREE.MeshStandardMaterial | null = null, cushion: THREE.Object3D | null = null;
    const floorMats: THREE.Mesh[] = [];
    let wallMat: THREE.MeshStandardMaterial | null = null;
    let state: Omit<Props, "children" | "onFail" | "onOpen"> = { active, night, focusing, alert, deco, field, still };
    const perf = { n: 0, slow: 0 };
    let hovered: Module | null = null, dirty = true, alive = true, raf = 0, last = 0;
    // cámara: objetivo + paralaje con muelle
    const cam = { x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0 };
    const look = new THREE.Vector3(-0.05, 1.0, 0.1);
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

    const apply = () => {
      const s = state;
      const wall = new THREE.Color(FIELDS[s.field] ?? FIELDS.kinari).lerp(new THREE.Color("#f4ecdd"), 0.55);
      if (wallMat) wallMat.color.copy(s.night ? wall.clone().multiplyScalar(0.62) : wall);
      scene.background = new THREE.Color(s.night ? "#3b3631" : "#efe6d6");
      hemi.intensity = s.night ? 0.5 : 2.1; sun.intensity = s.night ? 0.25 : 1.7; sun.color.set(s.night ? "#9fb0d0" : "#fff1dc");
      fill.intensity = s.night ? 0.2 : 0.9;
      lamp.intensity = s.night ? 6 : s.focusing ? 2.4 : 0.35;
      if (lanternMat) { lanternMat.color.set(LANTERN[s.deco.lantern]); lanternMat.emissive.set(LANTERN[s.deco.lantern]); lanternMat.emissiveIntensity = s.night ? 1.1 : s.focusing ? 0.8 : 0.35; }
      for (const [id, o] of props) o.visible = (s.deco.props as string[]).includes(id);
      const wood = s.deco.floor === "madera";
      for (const m of floorMats) m.visible = !wood;
      if (cushion) { cushion.visible = s.deco.cushion !== "ninguno"; if (s.deco.cushion !== "ninguno") ((cushion as THREE.Mesh).material as THREE.MeshStandardMaterial).color.set(CUSHION[s.deco.cushion]); }
      if (viewTex) { drawView(viewTex.image.getContext("2d")!, s.deco.view, s.night); viewTex.needsUpdate = true; }
      if (scrollTex) { drawScroll(scrollTex.image.getContext("2d")!, s.deco.scroll); scrollTex.needsUpdate = true; }
      for (const [m, o] of mods) { o.tag.toggleAttribute("data-on", s.active === m); o.tag.toggleAttribute("data-alert", !!s.alert[m]); }
      dirty = true;
    };
    api.current = { update: (p) => { state = p; apply(); } };

    const canvasTex = (w: number, h: number) => { const c = document.createElement("canvas"); c.width = w; c.height = h; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };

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
          if (m.name.startsWith("tatami") || m.name.startsWith("heri")) floorMats.push(m);
        }
        if (o.name === "pet-spot") petSpot = o;
        if (o.name === "prop-furin") furin = o;
        if (o.name.startsWith("prop-")) props.set(o.name.slice(5), o);
        if (o.name === "zabuton") cushion = o;
        if (o.name === "lantern") { lanternMat = ((o as THREE.Mesh).material as THREE.MeshStandardMaterial).clone(); (o as THREE.Mesh).material = lanternMat; (o as THREE.Mesh).castShadow = false; }
        if (o.name === "view") { viewTex = canvasTex(512, 512); (o as THREE.Mesh).material = new THREE.MeshBasicMaterial({ map: viewTex }); (o as THREE.Mesh).castShadow = false; }
        if (o.name === "scroll-art") { scrollTex = canvasTex(256, 512); (o as THREE.Mesh).material = new THREE.MeshStandardMaterial({ map: scrollTex, roughness: 1 }); }
        if (o.name === "shoji-paper") { const pm = (o as THREE.Mesh).material as THREE.MeshStandardMaterial; pm.transparent = true; pm.opacity = 0.42; pm.depthWrite = false; (o as THREE.Mesh).castShadow = false; }
        if (o.name === "zabuton") (o as THREE.Mesh).material = ((o as THREE.Mesh).material as THREE.Material).clone();
        if (o.name.startsWith("mirror-glass")) (o as THREE.Mesh).material = new THREE.MeshStandardMaterial({ color: "#dde7e6", roughness: 0.18, metalness: 0, emissive: "#ffffff", emissiveIntensity: 0.08 });
      });
      // Módulos: cada uno con sus mallas y materiales propios (para aclararlos al pasar).
      for (const m of MODULE_ORDER) {
        const g = root.getObjectByName(`mod-${m}`); if (!g) continue;
        const meshes: THREE.Mesh[] = [];
        g.traverse((o) => { if ((o as THREE.Mesh).isMesh) { const me = o as THREE.Mesh; if (me.name !== "view" && me.name !== "lantern") me.material = (me.material as THREE.Material).clone(); meshes.push(me); me.userData.mod = m; } });
        mods.set(m, { g, meshes, base: g.position.clone(), lift: 0, t: 0, tag: label(m) });
      }
      if (lanternMat) lamp.position.copy(root.getObjectByName("lantern")!.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 0.05, 0)));
      // Lo estático se une por material: muchas menos llamadas de dibujo.
      root.updateMatrixWorld(true);
      const groups = new Map<THREE.Material, THREE.BufferGeometry[]>(); const drop: THREE.Mesh[] = [];
      root.getObjectByName("room")!.traverse((o) => {
        const me = o as THREE.Mesh;
        if (!me.isMesh || floorMats.includes(me)) return;
        let p: THREE.Object3D | null = me.parent; while (p && p.name !== "room") { if (/^(mod-|prop-|tokonoma)/.test(p.name)) return; p = p.parent; }
        if (["zabuton", "view", "scroll-art", "shoji-paper"].includes(me.name)) return;
        const geo = me.geometry.clone().applyMatrix4(me.matrixWorld);
        for (const k of Object.keys(geo.attributes)) if (!["position", "normal", "uv"].includes(k)) geo.deleteAttribute(k);
        // Las piezas con textura (madera de cedro, tatami) traen UV; al resto se le da una vacía para poder unirlas.
        if (!geo.attributes.uv) geo.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(geo.attributes.position!.count * 2), 2));
        const mat = me.material as THREE.Material; (groups.get(mat) ?? groups.set(mat, []).get(mat)!).push(geo); drop.push(me);
      });
      for (const me of drop) me.removeFromParent();
      for (const [mat, geos] of groups) { const g = mergeGeometries(geos); if (!g) continue; const mesh = new THREE.Mesh(g, mat); mesh.castShadow = true; mesh.receiveShadow = true; scene.add(mesh); }
      scene.add(root);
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
      const w = el.clientWidth, h = el.clientHeight; if (!w || !h) return;
      tall = h > w * 1.1;
      renderer.setSize(w, h, false); camera.aspect = w / h;
      camera.fov = tall ? 44 : 30; camera.updateProjectionMatrix(); dirty = true;
    };
    const ro = new ResizeObserver(resize); ro.observe(el);

    // ---- puntero: paralaje y raycast ----
    const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
    const pick = (cx: number, cy: number): Module | null => {
      const r = cv.getBoundingClientRect(); ndc.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ndc, camera);
      const all: THREE.Mesh[] = []; for (const o of mods.values()) all.push(...o.meshes);
      const hit = ray.intersectObjects(all, false)[0];
      return (hit?.object.userData.mod as Module) ?? null;
    };
    const onMove = (e: PointerEvent) => {
      if (!reduce) { cam.tx = (e.clientX / window.innerWidth - 0.5) * 2; cam.ty = (e.clientY / window.innerHeight - 0.5) * 2; }
      if (e.pointerType === "mouse") { const h = pick(e.clientX, e.clientY); if (h !== hovered) { hovered = h; cv.style.cursor = h ? "pointer" : ""; } }
      dirty = true;
    };
    let down: { x: number; y: number } | null = null;
    const onDown = (e: PointerEvent) => { down = { x: e.clientX, y: e.clientY }; };
    const onUp = (e: PointerEvent) => { if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 8) { const m = pick(e.clientX, e.clientY); if (m) openRef.current(m); } down = null; };
    window.addEventListener("pointermove", onMove, { passive: true });
    cv.addEventListener("pointerdown", onDown); cv.addEventListener("pointerup", onUp);

    // ---- bucle: solo mientras algo se mueve ----
    const v = new THREE.Vector3(), box = new THREE.Box3();
    const placed: { o: { tag: HTMLButtonElement }; x: number; w: number; y: number; h: number }[] = [];
    const frame = (t: number) => {
      raf = requestAnimationFrame(frame);
      if (document.hidden) return;
      const dt = Math.min(0.05, (t - (last || t)) / 1000); last = t;
      // muelle crítico de la cámara
      const k = 26, c = 2 * Math.sqrt(k);
      cam.vx += (k * (cam.tx - cam.x) - c * cam.vx) * dt; cam.x += cam.vx * dt;
      cam.vy += (k * (cam.ty - cam.y) - c * cam.vy) * dt; cam.y += cam.vy * dt;
      let moving = Math.abs(cam.tx - cam.x) > 1e-3 || Math.abs(cam.vx) > 1e-3 || Math.abs(cam.ty - cam.y) > 1e-3 || Math.abs(cam.vy) > 1e-3;
      for (const [m, o] of mods) {
        const want = hovered === m || state.active === m ? 1 : 0;
        if (Math.abs(o.lift - want) > 1e-3) { o.lift += (want - o.lift) * Math.min(1, dt * 12); moving = true; }
        o.g.position.y = o.base.y + o.lift * 0.025;
        for (const me of o.meshes) { const mt = me.material as THREE.MeshStandardMaterial; if (me.name !== "lantern" && me.name !== "view") mt.emissive.setRGB(0.09 * o.lift, 0.07 * o.lift, 0.05 * o.lift); }
      }
      const sway = furin?.visible && !reduce;
      if (sway && t - (furin!.userData.t ?? 0) > 33) { furin!.userData.t = t; furin!.rotation.z = Math.sin(t / 900) * 0.04 + Math.sin(t / 370) * 0.015; moving = true; }
      if (!moving && !dirty) return;
      dirty = false;
      const hf = Math.atan(Math.tan((camera.fov * Math.PI) / 360) * camera.aspect), R = Math.max(tall ? 6 : 8.2, (tall ? 2.05 : 2.4) / Math.tan(hf) + 1.6), yaw = (tall ? -0.16 : -0.3) + cam.x * 0.06, pitch = (tall ? 0.34 : 0.24) + cam.y * 0.03;
      look.x = tall ? -0.1 : -0.05;
      camera.position.set(Math.sin(yaw) * Math.cos(pitch) * R * -1 + 0.1, look.y + Math.sin(pitch) * R, Math.cos(yaw) * Math.cos(pitch) * R + look.z);
      camera.lookAt(look);
      const r0 = performance.now(); renderer.render(scene, camera);
      // Los primeros dibujos compilan sombreadores: no cuentan. Si luego más de la mitad de 30 van lentos, habitación de siempre.
      if (perf.n < 40) { perf.n++; if (perf.n > 10 && performance.now() - r0 > 28) perf.slow++; if (perf.n === 40 && perf.slow > 15) { failRef.current(); return; } }
      // etiquetas y mascota siguen al 3D
      const W = el.clientWidth, H = el.clientHeight;
      for (const o of mods.values()) {
        box.setFromObject(o.g); const hang = o.g.name === "mod-focus" || o.g.name === "mod-battle", below = o.g.name === "mod-care";
        if (hang) { let lo = Infinity; for (const me of o.meshes) if (!/cord|chain/.test(me.name)) { const b2 = new THREE.Box3().setFromObject(me); lo = Math.min(lo, b2.min.y); } v.set((box.min.x + box.max.x) / 2, lo - 0.05, (box.min.z + box.max.z) / 2); } else if (below) v.set((box.min.x + box.max.x) / 2, box.min.y, box.min.z - 0.05); else v.set((box.min.x + box.max.x) / 2, box.max.y + 0.06, (box.min.z + box.max.z) / 2);
        v.project(camera);
        const tw = o.tag.offsetWidth / 2 + 6, lx = Math.min(W - tw, Math.max(tw, (v.x + 1) / 2 * W));
        const th = o.tag.offsetHeight, top = (1 - v.y) / 2 * H - (hang || below ? -4 : th);
        placed.push({ o, x: lx - tw + 6, w: tw * 2 - 12, y: top, h: th });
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
        (petSpot as THREE.Object3D).getWorldPosition(v).project(camera);
        el.style.setProperty("--pet-x", `${((v.x + 1) / 2 * W).toFixed(1)}px`);
        el.style.setProperty("--pet-y", `${((1 - v.y) / 2 * H).toFixed(1)}px`);
        // Tamaño de la mascota según la cámara: mide unos 0,8 m en la habitación.
        const y0 = v.y; (petSpot as THREE.Object3D).getWorldPosition(v); v.y += 0.8; v.project(camera);
        const px = Math.max(Math.abs(v.y - y0) / 2 * H, Math.min(W, H) * 0.22), st = el.querySelector<HTMLElement>(".pet-zone .pet-stage");
        if (st?.offsetHeight) { el.style.setProperty("--pet-k", (px / st.offsetHeight).toFixed(3)); el.style.setProperty("--pet-top", `${Math.max(70, (1 - y0) / 2 * H - px * 0.95).toFixed(1)}px`); }
      }
    };
    raf = requestAnimationFrame(frame);
    const onVis = () => { dirty = true; };
    document.addEventListener("visibilitychange", onVis);
    const onLost = (e: Event) => { e.preventDefault(); failRef.current(); };
    cv.addEventListener("webglcontextlost", onLost);

    return () => {
      alive = false; cancelAnimationFrame(raf); ro.disconnect(); delete el.dataset.ready;
      window.removeEventListener("pointermove", onMove); document.removeEventListener("visibilitychange", onVis);
      cv.removeEventListener("pointerdown", onDown); cv.removeEventListener("pointerup", onUp); cv.removeEventListener("webglcontextlost", onLost);
      scene.traverse((o) => { const me = o as THREE.Mesh; if (me.isMesh) { me.geometry.dispose(); const mt = me.material as THREE.Material & { map?: THREE.Texture }; mt.map?.dispose(); mt.dispose(); } });
      renderer.dispose(); if (labels.current) labels.current.innerHTML = ""; api.current = null;
    };
  }, []);

  useEffect(() => { api.current?.update({ active, night, focusing, alert, deco, field, still }); }, [active, night, focusing, alert.battle, alert.deck, deco, field, still]);

  return (
    <div ref={host} className="room room3d" data-night={night ? "1" : "0"}>
      <canvas ref={canvas} className="room3d-canvas" aria-label="habitación: toca un objeto para abrirlo" />
      <div ref={labels} className="tags3d" aria-label="objetos de la habitación" />
      {children}
    </div>
  );
}
