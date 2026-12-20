/** Funciones nativas opcionales (Capacitor). En web/Electron no hacen nada. */
type Cap = { isNativePlatform(): boolean; Plugins: Record<string, any> };
const cap = (): Cap | undefined => (globalThis as unknown as { Capacitor?: Cap }).Capacitor;

export const isNative = () => !!cap()?.isNativePlatform();

export async function vibrate(ms = 12) {
  const c = cap();
  if (c?.isNativePlatform()) await c.Plugins.Haptics?.impact?.({ style: "LIGHT" }).catch(() => {});
  else if ("vibrate" in navigator) navigator.vibrate?.(ms);
}

/** Programa un aviso local (fin del pomodoro) aunque la app esté en segundo plano. */
export async function scheduleLocal(id: number, title: string, body: string, at: Date) {
  const ln = cap()?.Plugins.LocalNotifications;
  if (!ln) return;
  const perm = await ln.requestPermissions().catch(() => null);
  if (perm?.display !== "granted") return;
  await ln.schedule({ notifications: [{ id, title, body, schedule: { at } }] }).catch(() => {});
}

export async function cancelLocal(id: number) {
  await cap()?.Plugins.LocalNotifications?.cancel({ notifications: [{ id }] }).catch(() => {});
}
