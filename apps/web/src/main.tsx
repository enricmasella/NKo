import { StrictMode, Suspense, lazy } from "react";
import { createRoot } from "react-dom/client";
import "./styles/app.css";
import "./styles/stage.css";
import { App } from "./App";
import { Overlay } from "./Overlay";

const isOverlay = location.hash.startsWith("#overlay");
document.documentElement.dataset.mode = isOverlay ? "overlay" : "app";
// Solo en desarrollo: en el build de producción ni siquiera se genera.
const GalleryLazy = import.meta.env.DEV ? lazy(() => import("./Gallery").then((m) => ({ default: m.Gallery }))) : () => null;
const isGallery = import.meta.env.DEV && location.hash.startsWith("#gallery");
createRoot(document.getElementById("root")!).render(<StrictMode>{isOverlay ? <Overlay /> : isGallery ? <Suspense fallback={null}><GalleryLazy /></Suspense> : <App />}</StrictMode>);

// Service worker solo en web (http/https); en Electron (app://) y Capacitor no hace falta.
if ("serviceWorker" in navigator && location.protocol === "https:" && !isOverlay && !import.meta.env.VITE_NO_SW) {
  void import("virtual:pwa-register").then(({ registerSW }) => registerSW({ immediate: true }));
}
