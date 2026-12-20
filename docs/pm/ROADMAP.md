# Roadmap — plan completo

> Estado: **aprobado por NK (2026-12-20)**.
> Cada fase termina con algo que se puede usar y probar. Las fases 1 y 2 pueden ir en paralelo cuando la 0 esté hecha.

## Fase 0 — Base del proyecto
- Monorepo pnpm + Turborepo, TypeScript, lint, Vitest, GitHub Actions.
- `packages/core`: eventos, reducers, stats de cuidado con decaimiento por tiempo, RNG con semilla.
- `packages/content`: esquemas Zod + validador en CI.
- `packages/ui`: app React + Vite vacía con el tema base (colores neón, tipografías) y la PWA.
- **Listo cuando**: `pnpm test` y `pnpm build` pasan en CI y la PWA abre una pantalla con una mascota de prueba que tiene hambre con el tiempo.

## Fase 1 — Mascota de escritorio (Windows, offline)
- Electron: overlay transparente, click-through, bandeja, arranque con Windows.
- `packages/pet`: mascota animada (placeholder hasta tener el arte), pasear, dormir, arrastrar, esconderse con pantalla completa.
- Bocadillos con frases según contexto.
- Panel de cuidados (comer, jugar, limpiar, dormir) con guardado local.
- **Listo cuando**: el instalador `.exe` deja la mascota paseando por el escritorio, sin bloquear clics, y recuerda su estado al reiniciar.

## Fase 2 — Arte y mascota definitiva
- NK pasa la imagen de referencia → dirección de arte (paleta, formas, tipografía).
- Diseño del personaje base y sus estados (feliz, hambre, dormido, glitch, combate).
- Animaciones en Rive (o SVG si encaja mejor) e integración en `packages/pet`.
- **Listo cuando**: la mascota final sustituye al placeholder en PC y web.

## Fase 3 — Builds y combate (offline)
- `core/build`: 5 atributos, 5 ramas con sus árboles, ranuras de implantes, carga, Ternura.
- `core/combat`: motor por turnos determinista, hacks con RAM y cola, estados alterados.
- Contenido inicial: ~40 implantes, ~20 hacks, ~60 ventajas, todo original.
- Pantallas: Taller (implantes), Árbol de ventajas, Deck de hacks, Combate.
- Simulador de equilibrio y primer ajuste de números.
- **Listo cuando**: puedes montar una build y pelear contra enemigos de prueba; el simulador no muestra ninguna build con más de un 65 % de victorias.

## Fase 4 — Modo historia (capítulos 1-2)
- Integración de Ink, mapa de nodos por capítulo, jefes, recompensas, implantes Prototipo.
- Ciudad original (nombre provisional Nekópolis), primeros dos distritos.
- La mascota de escritorio comenta la historia.
- **Listo cuando**: se pueden jugar los capítulos 1 y 2 de principio a fin, offline.

## Fase 5 — App móvil
- Capacitor Android (iOS después), adaptación táctil, notificaciones locales, almacenamiento SQLite.
- **Listo cuando**: el APK instala el juego completo y conserva la partida.

## Fase 6 — Cuentas y sincronización
- Proyecto Supabase gratuito, login (email / Google), tablas con RLS.
- `packages/sync`: cola de eventos, subida, Realtime, deshacer rechazados.
- "Llévatela": mandar la mascota del PC al móvil y al revés.
- **Listo cuando**: cuidas en el móvil y el cambio aparece en el PC en segundos; jugar offline y reconectar no pierde nada.

## Fase 7 — Economía y tienda
- Bits, chatarra y planos validados en servidor. Tienda que rota cada día. Personalización estética (ropa, colores, guarida).
- **Listo cuando**: comprar y fabricar funciona en todos los dispositivos sin poder duplicar monedas.

## Fase 8 — Amigos y batallas
- Amigos por código, visitas, regalos, bloquear/reportar.
- PvP asíncrono contra fantasmas, validado por Edge Function.
- Ranking entre amigos y ligas por temporada.
- Después: PvP en directo por Realtime.
- **Listo cuando**: dos cuentas pueden retarse y el servidor rechaza un resultado manipulado.

## Fase P — Productividad (NK, 2026-12-20)
- Pomodoro, sesiones por asignatura, tareas, hábitos con racha, agua, aviso de descanso, estadísticas semanales. Hecho en `feat/fase-0-base`.
- Siguiente: calendario, notas rápidas, modo no molestar sincronizado con el pomodoro, widgets de móvil.

## Fase 9 — Publicación y comunidad
- Releases firmadas en GitHub, Google Play, guía para aportar contenido, idiomas (es / en), macOS y Linux. App Store si hay cuenta de Apple.
- Capítulos de historia 3+ y atributo ECO.

## Orden de implementación
| # | Feature | Prioridad | Depende de | Estado |
|---|---|---|---|---|
| 0 | Base del proyecto | Alta | — | Hecho (feat/fase-0-base) |
| 1 | Mascota de escritorio | Alta | 0 | Hecho (feat/fase-1-escritorio) |
| 2 | Arte definitivo | Alta | Imagen de NK | Sustituido por SVG paramétrico (ver DECISIONS) |
| 3 | Builds y combate | Alta | 0 | Hecho (en feat/fase-0-base) |
| 4 | Modo historia 1-2 | Media | 3 | Hecho (en feat/fase-0-base) |
| 5 | App móvil | Media | 0 (mejor tras 3) | Hecho, falta probar APK (feat/fase-5-movil) |
| 6 | Cuentas y sync | Media | 1, 5 | Esqueleto (feat/fase-6-8-online) |
| 7 | Economía y tienda | Media | 6 | Tienda local hecha; validación en servidor pendiente |
| 8 | Amigos y batallas | Media | 3, 6 | Fantasmas offline + Edge Function; Realtime pendiente |
| 9 | Publicación | Baja | todo | Pendiente |

## Dependencias
| Origen | Dependiente | Motivo | Estado |
|---|---|---|---|
| Imagen de referencia de NK | Fase 2 | Define el estilo | Esperando |
| core/combat | Historia, PvP | Mismo motor | Pendiente |
| Supabase | Sync, tienda, PvP | Servidor | Pendiente |

## Hitos
- **v0.1**: mascota en el escritorio de Windows (fases 0-1).
- **v0.2**: arte final + builds y combate (2-3).
- **v0.3**: historia + móvil (4-5).
- **v0.4**: online: sync, tienda, amigos y batallas (6-8).
- **v1.0**: publicación (9).
