# CLAUDE.md — flujo multi-hilo

> Generado desde la plantilla de NK (`~/.claude/templates/project/`). Las reglas globales de `~/.claude/CLAUDE.md` siguen aplicando.

## Proyecto

- **Nombre**: NKo
- **Objetivo**: mascota cute cyberpunk open source (escritorio + móvil) que también es juego de estrategia con builds, historia y PvP
- **Stack real**: React + Vite + three.js, Electron, Capacitor, Supabase (sin proyecto creado aún) (ver `docs/pm/ARCHITECTURE.md`, `docs/pm/GAME_DESIGN.md`)
- **Comandos**: dev `pnpm dev` · escritorio `pnpm desktop` · build `pnpm build` · test `pnpm test` · tipos `pnpm typecheck`
- **Despliegue**: …

## Roles

- **Hilo padre (PM)**: planifica, divide en features, detecta dependencias, revisa informes y mantiene los docs. No implementa features enteras por su cuenta; sí puede analizar, auditar y revisar.
- **Hilo de feature**: una sesión = una feature, con su propia rama `feat/<nombre>` (o `git worktree`, si hay varias en paralelo). No amplía el alcance; las mejoras que vea las apunta como propuesta para el PM.

## Fuente de verdad

Los docs del repo y el código real. Nunca el historial de un chat.

```
docs/pm/
  STATE.md         estado: hecho / en curso / pendiente / bloqueado + últimos cambios
  ROADMAP.md       orden, prioridades y dependencias (tabla origen → dependiente, motivo, estado)
  ARCHITECTURE.md  stack, estructura, sistemas compartidos, convenciones
  DECISIONS.md     fecha · problema · opciones · decisión · impacto
  features/<nombre>.md   objetivo, alcance, criterios de aceptación, archivos, estado, informe final
```

Actualiza solo los docs afectados y no repitas información entre ellos. El historial de cambios lo da git (commits claros).

## Flujo de una feature

1. **Leer**: `STATE.md`, `ROADMAP.md`, `ARCHITECTURE.md`, su `features/<nombre>.md` y solo el código relacionado.
2. **Dependencias**: comprueba en el código si lo que necesita existe de verdad (no basta con que esté "planificado"). Si falta, marca **BLOCKED** en `STATE.md` y en su doc, di qué falta y para. Nada de parches provisionales sin avisar.
3. **Plan** (plan mode, 5-10 líneas): qué haces, qué archivos tocas, riesgos. Si está dentro del alcance, sigue sin pedir permiso.
4. **Implementar**: respeta la arquitectura, reutiliza, no toques archivos ajenos ni hagas refactors que no tocan. Si es web/visual, sigue el stack de NK (concept → lore → art-direction → awwwards + creative-coding → impeccable / `/gesso-critique`).
5. **Validar**: ejecuta test/build/lint del proyecto. Si es UI, haz QA con Playwright a 1440 y 390. Para features grandes, revisa con un subagente que no haya escrito el código. Separa lo probado, lo no probado y los límites del entorno. Sin validar, no está COMPLETED.
6. **Cerrar**: rellena el informe en `features/<nombre>.md`, actualiza `STATE.md` (y `ROADMAP.md`/`DECISIONS.md` si cambió algo) y haz commit en la rama.

### Informe de cierre (corto)

```
Estado: COMPLETED | PARTIAL | BLOCKED | CANCELLED
Hecho: 2-4 líneas de qué hace ahora.
Archivos: lista con 1 línea cada uno.
Validación: qué se probó y con qué resultado; qué no se pudo probar.
Desbloquea / afecta: qué features pueden seguir y qué deben saber.
Pendiente / riesgos: lo que queda.
```

## Pedir aprobación a NK antes de

- Cambiar la arquitectura, la tecnología principal o interfaces compartidas.
- Ampliar o cambiar el alcance de una feature.
- Borrar sistemas existentes o cambiar decisiones visuales o funcionales ya aprobadas.
- Mergear a `main`.

Formato: problema → recomendación → pros/contras → impacto. Y esperar.

Todo lo demás (detalles de implementación, refactors locales, optimizaciones pequeñas) lo decides tú.

## Tareas del PM

- **Feature nueva**: ¿existe ya algo parecido? → alcance, criterios de aceptación y dependencias → prioridad y orden → crear `features/<nombre>.md` con el contexto justo para su hilo.
- **Al recibir un informe**: comprobar que se validó, detectar conflictos con otras ramas, actualizar `STATE.md`/`ROADMAP.md` y decidir qué se desbloquea.
- **Antes de mergear**: revisar que no choque con ramas abiertas.

## Reglas cortas

- Una feature por hilo y por rama.
- No asumas: compruébalo en el código o en los docs.
- No ocultes errores ni pendientes.
- Si un chat antiguo y el código no cuadran, manda el código y avisa de la diferencia.
- Respuestas e informes cortos.
