import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  // Rutas relativas: el mismo build sirve para web, Electron (file://) y Capacitor.
  base: "./",
  plugins: [
    react(),
    VitePWA({
      registerType: "autoUpdate",
      injectRegister: false,
      includeAssets: ["icon-192.png", "icon-512.png", "scenes/*.webp"],
      manifest: {
        name: "NKo",
        short_name: "NKo",
        description: "Mascota de escritorio y móvil, cute y cyberpunk, con builds, historia y herramientas de enfoque.",
        theme_color: "#14100d",
        background_color: "#14100d",
        display: "standalone",
        icons: [{ src: "icon-192.png", sizes: "192x192", type: "image/png" }, { src: "icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" }],
      },
    }),
  ],
  server: { port: 5173, strictPort: true },
  build: { target: "es2022", sourcemap: false },
});
