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
      includeAssets: ["icon.svg"],
      manifest: {
        name: "NKo",
        short_name: "NKo",
        description: "Mascota de escritorio y móvil, cute y cyberpunk, con builds, historia y herramientas de enfoque.",
        theme_color: "#121416",
        background_color: "#121416",
        display: "standalone",
        icons: [{ src: "icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any maskable" }],
      },
    }),
  ],
  server: { port: 5173, strictPort: true },
  build: { target: "es2022", sourcemap: false },
});
