import { writeFileSync } from "node:fs";
import { app, BrowserWindow, ipcMain, Menu, nativeImage, net, protocol, screen, session, shell, Tray, type IpcMainEvent } from "electron";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

/**
 * NKo escritorio.
 * - Ventana principal (la app) que se oculta al cerrar y vive en la bandeja.
 * - Ventana overlay transparente a pantalla completa, siempre encima y click-through
 *   salvo cuando el cursor está sobre la mascota.
 * Seguridad: contextIsolation + sandbox, sin nodeIntegration, protocolo propio app://,
 * navegación y ventanas nuevas bloqueadas, permisos denegados salvo notificaciones,
 * IPC con lista blanca y comprobación del remitente.
 */

const here = path.dirname(fileURLToPath(import.meta.url));
const DEV_URL = process.env.NKO_DEV_URL && !app.isPackaged ? process.env.NKO_DEV_URL : null;
const WEB_ROOT = path.join(here, "../web");
const ORIGIN = DEV_URL ? new URL(DEV_URL).origin : "app://nko";
const PRELOAD = path.join(here, "../src/preload.cjs");

protocol.registerSchemesAsPrivileged([{ scheme: "app", privileges: { standard: true, secure: true, supportFetchAPI: true } }]);

if (!app.requestSingleInstanceLock()) app.quit();

let main: BrowserWindow | null = null;
let overlay: BrowserWindow | null = null;
let tray: Tray | null = null;
let quitting = false;

const pageUrl = (hash = "") => (DEV_URL ? `${DEV_URL}/${hash}` : `app://nko/index.html${hash}`);

const webPrefs = (): Electron.WebPreferences => ({
  preload: PRELOAD,
  contextIsolation: true,
  sandbox: true,
  nodeIntegration: false,
  webSecurity: true,
  spellcheck: false,
  backgroundThrottling: false,
});

/** Solo se abren fuera enlaces https a hosts conocidos (repo, Supabase). */
const EXTERNAL_HOSTS = ["github.com", "supabase.com"];
function isSafeExternal(url: string) {
  try {
    const u = new URL(url);
    return u.protocol === "https:" && EXTERNAL_HOSTS.some((h) => u.hostname === h || u.hostname.endsWith("." + h));
  } catch { return false; }
}
const MODULES = ["care", "focus", "deck", "battle", "story", "shop", "style", "net"];
const moduleArg = (m: unknown) => (typeof m === "string" && MODULES.includes(m) ? m : undefined);

function harden(win: BrowserWindow) {
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (isSafeExternal(url)) void shell.openExternal(url);
    return { action: "deny" };
  });
  win.webContents.on("will-navigate", (e, url) => {
    if (new URL(url).origin !== ORIGIN) e.preventDefault();
  });
}

function createMain() {
  main = new BrowserWindow({
    width: 1280, height: 820, minWidth: 380, minHeight: 600,
    title: "NKo", icon: path.join(WEB_ROOT, "icon-192.png"), backgroundColor: "#14100d", show: false, autoHideMenuBar: true,
    webPreferences: webPrefs(),
  });
  harden(main);
  void main.loadURL(pageUrl());
  main.once("ready-to-show", () => main?.show());
  // Escondida en la bandeja o minimizada, la app deja de dibujar la habitación (los temporizadores siguen).
  const seen = (on: boolean) => () => { if (main && !main.isDestroyed()) main.webContents.send("nko:visible", on); };
  main.on("hide", seen(false)); main.on("minimize", seen(false)); main.on("show", seen(true)); main.on("restore", seen(true));
  main.on("close", (e) => {
    if (!quitting) { e.preventDefault(); main?.hide(); }
  });
}

function createOverlay() {
  const { workArea } = screen.getPrimaryDisplay();
  overlay = new BrowserWindow({
    x: workArea.x, y: workArea.y, width: workArea.width, height: workArea.height,
    transparent: true, frame: false, resizable: false, movable: false, hasShadow: false,
    skipTaskbar: true, focusable: false, alwaysOnTop: true, fullscreenable: false, show: false,
    backgroundColor: "#00000000",
    webPreferences: webPrefs(),
  });
  harden(overlay);
  overlay.setAlwaysOnTop(true, "floating");
  overlay.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: false });
  overlay.setIgnoreMouseEvents(true, { forward: true });
  void overlay.loadURL(pageUrl("#overlay"));
  overlay.once("ready-to-show", () => overlay?.showInactive());
  // Posición del cursor para que la mascota lo mire en toda la pantalla (la ventana es click-through
  // y en algunos sistemas no recibe el ratón). Solo números, solo hacia el overlay, solo si cambió y está visible.
  let lastCursor = "";
  const cursorTimer = setInterval(() => {
    if (!overlay || overlay.isDestroyed() || !overlay.isVisible()) return;
    const p = screen.getCursorScreenPoint(), b = overlay.getBounds();
    const key = p.x + "," + p.y;
    if (key === lastCursor) return;
    lastCursor = key;
    overlay.webContents.send("nko:cursor", { x: p.x - b.x, y: p.y - b.y });
  }, 66);
  overlay.on("closed", () => clearInterval(cursorTimer));
  screen.on("display-metrics-changed", () => {
    const wa = screen.getPrimaryDisplay().workArea;
    overlay?.setBounds(wa);
  });
}

function openMain(module?: string) {
  if (!main) createMain();
  main!.show();
  main!.focus();
  if (module) main!.webContents.send("nko:action", { type: "open", module });
}

function toggleOverlay() {
  if (!overlay) return createOverlay();
  if (overlay.isVisible()) overlay.hide();
  else overlay.showInactive();
  buildTray();
}

function buildTray() {
  const icon = nativeImage.createFromPath(path.join(WEB_ROOT, "icon-192.png"));
  if (!tray) {
    tray = new Tray(icon.isEmpty() ? nativeImage.createEmpty() : icon.resize({ width: 16, height: 16 }));
    tray.setToolTip("NKo");
    tray.on("click", () => openMain());
  }
  const login = app.getLoginItemSettings().openAtLogin;
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: "Abrir NKo", click: () => openMain() },
    { label: "Enfoque", click: () => openMain("focus") },
    { label: "Dar de comer", click: () => send({ type: "feed" }) },
    { label: "Empezar / parar foco", click: () => send({ type: "focus" }) },
    { type: "separator" },
    { label: overlay?.isVisible() ? "Esconder mascota del escritorio" : "Mostrar mascota en el escritorio", click: toggleOverlay },
    { label: "Abrir al iniciar el ordenador", type: "checkbox", checked: login, click: (i) => { app.setLoginItemSettings({ openAtLogin: i.checked }); } },
    { type: "separator" },
    { label: "Salir", click: () => { quitting = true; app.quit(); } },
  ]));
}

function send(a: { type: string; module?: string }) {
  main?.webContents.send("nko:action", a);
}

/** Solo aceptamos IPC de nuestras propias páginas. */
function trusted(e: IpcMainEvent | Electron.IpcMainInvokeEvent) {
  const url = e.senderFrame?.url;
  return !!url && new URL(url).origin === ORIGIN;
}

app.whenReady().then(() => {
  if (!DEV_URL) {
    protocol.handle("app", (req) => {
      const { host, pathname } = new URL(req.url);
      if (host !== "nko") return new Response("not found", { status: 404 });
      const file = path.resolve(WEB_ROOT, "." + decodeURIComponent(pathname));
      const rel = path.relative(WEB_ROOT, file);
      if (!rel || rel.startsWith("..") || path.isAbsolute(rel)) return new Response("bad request", { status: 400 });
      return net.fetch(pathToFileURL(file).toString());
    });
  }

  // Sin <webview> ni ventanas hijas no previstas en ningún webContents.
  app.on("web-contents-created", (_e, wc) => {
    wc.on("will-attach-webview", (ev) => ev.preventDefault());
  });

  // Permisos: solo notificaciones.
  // Solo avisos y, si la persona activa el tiempo real, ubicación aproximada; y solo para la propia app.
  const ALLOWED = new Set(["notifications", "geolocation"]);
  const ours = (url?: string) => !!url && url.startsWith("app://nko/");
  session.defaultSession.setPermissionRequestHandler((wc, permission, cb, details) => cb(ALLOWED.has(permission) && ours(details.requestingUrl ?? wc.getURL())));
  session.defaultSession.setPermissionCheckHandler((_wc, permission, origin) => ALLOWED.has(permission) && (origin ?? "").startsWith("app://nko"));
  // Descargas: solo las exportaciones que genera la propia app (blob: de app://nko) y solo .json, .md o .csv.
  // Electron pide dónde guardarlas; cualquier otra descarga se cancela.
  session.defaultSession.on("will-download", (e, item, wc) => {
    const okSource = item.getURL().startsWith("blob:app://nko") && ours(wc.getURL());
    const okName = /^[\w.-]{1,80}\.(json|md|csv)$/.test(item.getFilename());
    if (!okSource || !okName) { e.preventDefault(); return; }
    item.setSaveDialogOptions({ title: "Guardar exportación de NKo", defaultPath: app.getPath("documents") + "/" + item.getFilename() });
  });

  ipcMain.on("nko:interactive", (e, on: unknown) => {
    if (!trusted(e) || !overlay || e.sender !== overlay.webContents) return;
    overlay.setIgnoreMouseEvents(!on, { forward: true });
  });
  ipcMain.on("nko:open", (e, module: unknown) => { if (trusted(e)) openMain(moduleArg(module)); });
  ipcMain.on("nko:action", (e, a: unknown) => {
    if (!trusted(e) || !a || typeof a !== "object") return;
    const { type, module } = a as { type?: unknown; module?: unknown };
    if (typeof type !== "string" || !["pet", "open", "feed", "focus", "sleep"].includes(type)) return;
    send({ type, module: moduleArg(module) });
  });
  ipcMain.on("nko:menu", (e) => {
    if (!trusted(e)) return;
    Menu.buildFromTemplate([
      { label: "Abrir NKo", click: () => openMain() },
      { label: "Dar de comer", click: () => send({ type: "feed" }) },
      { label: "Empezar / parar foco", click: () => send({ type: "focus" }) },
      { label: "Esconder", click: toggleOverlay },
    ]).popup();
  });
  ipcMain.handle("nko:workArea", (e) => (trusted(e) ? screen.getPrimaryDisplay().workAreaSize : null));

  createMain();
  createOverlay();
  buildTray();

  // Prueba de humo: NKO_SMOKE=1 carga las dos ventanas, informa y sale.
  if (process.env.NKO_SMOKE && !app.isPackaged) {
    for (const [name, w] of [["main", main], ["overlay", overlay]] as const) {
      w?.webContents.on("console-message", (ev) => { if (ev.level === "error") console.log(`[${name}] error: ${ev.message}`); });
      w?.webContents.on("did-fail-load", (_e, code, desc) => console.log(`[${name}] fail ${code} ${desc}`));
      w?.webContents.once("did-finish-load", () => console.log(`[${name}] loaded ${w.webContents.getURL()}`));
    }
    setTimeout(async () => {
      const n = await main?.webContents.executeJavaScript("document.querySelector('#root')?.children.length ?? 0");
      console.log(`[smoke] root children: ${n}`);
      // NKO_SMOKE_SHOT=ruta.png guarda una captura de la ventana principal.
      if (process.env.NKO_SMOKE_SHOT && main) writeFileSync(process.env.NKO_SMOKE_SHOT, (await main.webContents.capturePage()).toPNG());
      quitting = true;
      app.quit();
    }, 6000);
  }
});

app.on("second-instance", () => openMain());
app.on("before-quit", () => { quitting = true; });
app.on("window-all-closed", () => { /* vive en la bandeja */ });
app.on("web-contents-created", (_e, wc) => {
  wc.on("will-attach-webview", (ev) => ev.preventDefault());
});
