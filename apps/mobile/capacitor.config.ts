import type { CapacitorConfig } from "@capacitor/cli";

/** La app móvil empaqueta el mismo build web (apps/web/dist). */
const config: CapacitorConfig = {
  appId: "dev.nko.app",
  appName: "NKo",
  webDir: "../web/dist",
  backgroundColor: "#121416",
  android: { allowMixedContent: false },
  server: { androidScheme: "https" },
  plugins: {
    LocalNotifications: { smallIcon: "ic_stat_nko", iconColor: "#a9d4c1" },
  },
};

export default config;
