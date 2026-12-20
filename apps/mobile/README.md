# NKo móvil (Capacitor)

Empaqueta `apps/web` como app nativa de Android e iOS.

```bash
pnpm install
pnpm --filter @nko/mobile add:android   # una vez (genera apps/mobile/android)
pnpm --filter @nko/mobile android        # build web + sync + abre Android Studio
```

iOS necesita un Mac con Xcode (`add:ios` y luego `ios`).

En móvil la mascota vive dentro de la app (no hay overlay de escritorio). Las notificaciones del pomodoro usan `@capacitor/local-notifications` y el puente `apps/web/src/native.ts`.
