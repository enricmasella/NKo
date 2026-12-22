// Preload aislado (sandbox): expone solo un puñado de funciones, nunca ipcRenderer entero.
const { contextBridge, ipcRenderer } = require("electron");

const ACTIONS = new Set(["pet", "open", "feed", "focus", "sleep"]);

contextBridge.exposeInMainWorld("nko", {
  platform: process.platform,
  setInteractive: (on) => ipcRenderer.send("nko:interactive", !!on),
  openApp: (module) => ipcRenderer.send("nko:open", typeof module === "string" ? module.slice(0, 20) : undefined),
  action: (a) => {
    if (!a || typeof a.type !== "string" || !ACTIONS.has(a.type)) return;
    ipcRenderer.send("nko:action", { type: a.type, module: typeof a.module === "string" ? a.module.slice(0, 20) : undefined });
  },
  onAction: (cb) => {
    const fn = (_e, a) => cb(a);
    ipcRenderer.on("nko:action", fn);
    return () => ipcRenderer.removeListener("nko:action", fn);
  },
  onCursor: (cb) => {
    const fn = (_e, c) => { if (c && Number.isFinite(c.x) && Number.isFinite(c.y)) cb({ x: +c.x, y: +c.y }); };
    ipcRenderer.on("nko:cursor", fn);
    return () => ipcRenderer.removeListener("nko:cursor", fn);
  },
  onVisible: (cb) => {
    const fn = (_e, on) => cb(on === true);
    ipcRenderer.on("nko:visible", fn);
    return () => ipcRenderer.removeListener("nko:visible", fn);
  },
  showMenu: () => ipcRenderer.send("nko:menu"),
  workArea: () => ipcRenderer.invoke("nko:workArea"),
});
