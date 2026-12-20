import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./styles/app.css";
import { App } from "./App";
import { Overlay } from "./Overlay";

const isOverlay = location.hash.startsWith("#overlay");
document.documentElement.dataset.mode = isOverlay ? "overlay" : "app";
createRoot(document.getElementById("root")!).render(<StrictMode>{isOverlay ? <Overlay /> : <App />}</StrictMode>);
