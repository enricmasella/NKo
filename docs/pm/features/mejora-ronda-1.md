# FEATURE — mejora ronda 1

- **Estado**: COMPLETED (a falta de que NK lo revise)
- **Rama**: feat/mejora-ronda-1
- **Objetivo**: equilibrio, diseño menos genérico, mascotas fieles a las referencias, funciones de estudio, personalización y auditoría de seguridad.
- **Decisiones**: ver DECISIONS.md (mascotas calcadas, paleta DOSI, la habitación es la interfaz).

## Informe de cierre
Estado: COMPLETED
Hecho: mascotas calcadas de las hojas de referencia y más rechonchas; paleta crema/madera; la habitación es la interfaz (cada objeto abre su módulo en una puerta corredera); agenda con calendario y avisos, apuntes, estadísticas (racha, 12 semanas, por asignatura); cinta hachimaki en modo foco; habitación personalizable y 4 prendas japonesas; auditoría de seguridad.
Archivos:
- `apps/web/src/components/Room.tsx`: habitación, objetos, cuerdas con física, decoración.
- `apps/web/src/App.tsx`: layout de habitación + fusuma + HUD.
- `apps/web/src/modules/Study.tsx`, `Focus.tsx`: pestañas reloj/tareas/agenda/apuntes/estadísticas.
- `apps/web/src/save.ts`: validación Zod de partidas (carga e importación).
- `apps/web/src/store.ts`: `panel`, notas, recordatorios, copia de partidas inválidas.
- `apps/web/src/components/Pet.tsx`: sprites calcados, hachimaki, prendas nuevas.
- `apps/desktop/src/main.ts`, `package.json`: endurecimiento y fusibles de Electron.
- `apps/server/supabase/migrations/20261221000000_hardening.sql`, `functions/battle`: RLS y límite atómico.
- `pnpm-workspace.yaml`: overrides de seguridad.
Validación: tests core 38/38, contenido OK, typecheck web/desktop OK, build OK. QA Playwright 1440 y 390 en todas las pantallas; anti-slop sin hallazgos que bloqueen. Frames: p95 16,8 ms al mover el ratón y abrir paneles; reduced-motion sin cuerdas ni transiciones. Electron: prueba de humo y `.exe` empaquetado (win-unpacked) arrancan; con el fusible, `ELECTRON_RUN_AS_NODE` ya no da una consola Node. `pnpm audit`: 27 avisos → 0.
No probado: Supabase real (no hay proyecto), APK en dispositivo, instalador NSIS.
Auditoría de seguridad (hallazgos y arreglos):
- Supabase: quien recibía una petición de amistad podía reescribir la columna `a` y fabricar una amistad aceptada con cualquiera (acceso a su fantasma y PvP) → solo puede cambiar `status`. Perfil: solo `handle`. `pets.state` sin límite de tamaño → 64 KB. `are_friends` permitía sondear amistades ajenas → solo sobre uno mismo. Límite de peticiones con carrera → función atómica.
- Electron: enlaces externos limitados a github.com/supabase.com, módulos validados en IPC, sin `<webview>`, fusibles de producción.
- Web: una partida importada o manipulada podía meter tipos inválidos → validación Zod; si falla, se guarda en `nko:v1:backup`.
Desbloquea / afecta: el onboarding sigue con la escena antigua (no es la habitación-interfaz); el overlay de escritorio no cambia.
Pendiente / riesgos: llevar el onboarding al mismo lenguaje de la habitación; más prendas dibujadas también para el renderer vectorial de reserva; probar recordatorios nativos en Android.
