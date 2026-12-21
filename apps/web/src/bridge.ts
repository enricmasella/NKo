/** Puente con Electron (preload). En web/móvil no existe y todo sigue funcionando. */
export interface NkoBridge {
  platform: string;
  setInteractive(on: boolean): void;
  openApp(module?: string): void;
  action(a: { type: string; [k: string]: unknown }): void;
  onAction(cb: (a: { type: string; [k: string]: unknown }) => void): () => void;
  showMenu(): void;
  onCursor?(cb: (c: { x: number; y: number }) => void): () => void;
  onVisible?(cb: (on: boolean) => void): () => void;
  workArea(): Promise<{ width: number; height: number }>;
}
declare global { interface Window { nko?: NkoBridge } }
export const bridge = (): NkoBridge | undefined => (typeof window !== "undefined" ? window.nko : undefined);
