# Decisiones

## 2026-12-20 — Código abierto y gratuito
- Decisión: repo público, MIT. Sin dinero real ni anuncios.
- Impacto: backend gratuito y autoalojable; contenido aportable por la comunidad.

## 2026-12-20 — Interfaz web con React en todas partes (NK)
- Decisión: React + HTML/CSS/JS. PC con **Electron** (elegido por NK).
- Impacto: un solo código de UI.

## 2026-12-20 — Móvil con Capacitor
- Opciones: Expo/React Native, Flutter, Capacitor.
- Decisión: **Capacitor**. NK dejó elegir.
- Por qué: reutiliza la misma web React; las otras obligan a rehacer la UI.

## 2026-12-20 — Servidor Supabase gratuito
- Opciones: Supabase, PocketBase (hay que alojarlo), servidor propio.
- Decisión: **Supabase plan gratuito**. NK no tiene servidor.
- Por qué: login, base de datos, tiempo real y funciones sin mantener máquinas; open source y autoalojable.
- Impacto: el proyecto se pausa tras una semana sin uso; base de datos pequeña.

## 2026-12-20 — Estilo cute cyberpunk, no pixel art (NK)
- Decisión: vector animado. Herramienta propuesta: Rive. Se confirma con la imagen de referencia de NK.

## 2026-12-20 — NKo también es un juego de estrategia (NK)
- Decisión: builds con atributos, ramas, implantes y hacks; modo historia; batallas con amigos.
- Inspirado en el género y en sistemas tipo Cyberpunk 2077, pero **con nombres, objetos y mundo originales** (repo público).

## 2026-12-20 — Plan aprobado y nombres reales del género (NK)
- Decisión: NK aprueba el plan. Quiere nombres reales del género (netrunner, cyberware…) en vez de inventados.
- Impacto: roles Netrunner, Solo, Street Samurai, Techie, Ghost; hacks con nombres de informática real. Se evitan las marcas concretas de Cyberpunk 2077/RED (glosario en `GAME_DESIGN.md` §11). "Netrunner" se usa con aviso: es marca registrada de R. Talsorian.

## 2026-12-20 — 5 especies: oso, hámster, nutria, mono, ajolote (NK)
- Problema: Gemini rechaza "mapache + cyberware" por parecido con un personaje de terceros (Rocket Raccoon). Riesgo de IP en un juego público.
- Decisión: NK sustituye el mapache por la **nutria**. Cada especie tiene 5 pelajes y empieza sin cyberware.

## 2026-12-20 — Sin muerte permanente (decidido por Claude, NK delegó)
- Decisión: si la descuidas, la mascota "se va de viaje" y vuelve al llamarla.
- Por qué: más amable para todas las edades; NK pidió no más preguntas.

## 2026-12-20 — Licencia del arte CC BY-SA 4.0 (decidido por Claude, NK delegó)
- Decisión: código MIT; arte y textos CC BY-SA 4.0.

## Pendientes de NK ❓
1. ~~Aprobar el plan~~ ✔
2. Imagen de referencia del estilo (se generan propuestas con Gemini).
3. ~~Muerte~~ y ~~licencia del arte~~: decididos por Claude (arriba). Revisar a la vuelta.

<!-- Plantilla por decisión:
## AAAA-MM-DD — título
- Problema:
- Opciones:
- Decisión:
- Por qué:
- Impacto:
-->

## 2026-12-20 — Una sola UI para todas las plataformas (Claude, NK delegó)
- Decisión: `apps/web` (React + Vite) es la interfaz de web/PWA, Electron y Capacitor. No hay `packages/ui` ni `packages/pet` separados.
- Por qué: menos código duplicado; Electron y Capacitor solo envuelven el build.

## 2026-12-20 — Mascotas en SVG paramétrico en vez de Rive (Claude)
- Problema: la fase 2 planeaba Rive con arte final; no hay ilustrador y Gemini solo da referencias.
- Decisión: las 5 especies se dibujan en SVG generado por código (`Pet.tsx`) con muelles en JS (mirada, salto, aplastamiento, cola). Pelajes, ojos, accesorios y cyberware visibles son parámetros.
- Impacto: personalización infinita y ligera. Las imágenes de Gemini quedan como referencia (`docs/art`). Se puede pasar a Rive más tarde sin tocar core.

## 2026-12-20 — Historia en JSON propio, no Ink (Claude)
- Decisión: capítulos como grafo de nodos JSON validado con Zod (`chapters.json`).
- Por qué: sin dependencia extra, validable en CI y re-simulable. Ink sigue siendo opción si la narrativa crece.

## 2026-12-20 — Overlay de escritorio de solo lectura (Claude)
- Decisión: la ventana overlay nunca escribe en localStorage; lee del mismo almacenamiento y manda acciones a la ventana principal por IPC con lista blanca.
- Por qué: evita carreras entre dos ventanas escribiendo la misma partida.

## 2026-12-20 — Equilibrio del combate (Claude)
- Decisión: armadura en porcentaje, guardia tras aturdir, IA de hacks por puntuación, habilidades activas separadas de pasivas. Simulador `pnpm balance`: builds puras entre 45 % y 56 %.
- Pendiente: el híbrido Net+Ghost queda muy bajo.

## 2026-12-20 — Productividad como módulo principal (NK: "uso diario, no infantil")
- Decisión: módulo Enfoque con pomodoro (25/5/15), sesiones por asignatura, tareas con prioridad y fecha, hábitos con racha, agua y aviso de descanso. El foco da créditos y experiencia a la mascota.

## 2026-12-20 — Códigos de fantasma para PvP sin servidor (Claude)
- Decisión: la build se exporta como código `NKO1.` (base64url, máx. 8000) validado con `parseGhost` (puntos posibles para el nivel, ids existentes). Sirve offline entre amigos; con Supabase el servidor valida y simula.

## 2026-12-20 — Dirección de arte "dispositivo reparado" (Claude)
- Decisión: ver `docs/art/ART_DIRECTION.md`. Fondo grafito, campos pastel, Bricolage Grotesque + Departure Mono, sombras duras cortas, rejilla LCD solo en la pantalla de la mascota. Sin neón saturado ni violetas.

## 2026-12-20 — Online opcional con Supabase y login por código (Claude)
- Decisión: la app funciona 100 % local; con variables de entorno activa cuenta (OTP por email, sin contraseñas), subir/bajar mascota, amigos y duelos validados en Edge Function. Ver `ONLINE.md`.

## 2026-12-20 — Mascotas calcadas de las referencias (NK aprueba)
- Problema: las mascotas dibujadas a mano en SVG "parecían IA" y no se parecían a las referencias.
- Decisión: vectorizar por capas de color las hojas aprobadas de `docs/art/ref` (`apps/web/scripts/trace-pets`), un JSON por pelaje cargado bajo demanda. La animación (respirar, saltar, parpadeo, cabeza) va encima. Se ensanchan un 12 % para que sean más rechonchas. NK: "muchísimo mejor".
- Impacto: las caras ya no cambian con el ánimo (solo cierran los ojos). La nutria solo tiene hoja base; sus otros 4 pelajes se recolorean.

## 2026-12-20 — Paleta crema y madera clara estilo japonés (petición de NK)
- Decisión: sustituye al fondo grafito. Tokens llevados de DOSI (crema `#f7f4ee`, tinta `#2b2521`, bordes `#e2dcd0`), acentos en marrón claro (`#8b6243`, madera `#b98f66`) y un rojo sello (`#c8553d`) solo para avisos. Fondos de pantalla: crudo, cerezo, matcha, hinoki. Habitación con shoji, kakejiku, farolillo y tatami.
- Impacto: sustituye la decisión "dispositivo reparado" en color; tipografías y rejilla LCD se mantienen.

## 2026-12-21 · La habitación es la interfaz
- **Problema**: NK ve la UI (pantalla + panel de pestañas con tarjetas) "muy AI slop, poco creativa y única".
- **Opciones**: caja bentō (rejilla disfrazada, descartada), cajones de tansu, cuaderno abierto, máquina de tickets, habitación navegable.
- **Decisión**: la habitación ocupa toda la pantalla y cada objeto abre un módulo (cuenco: cuidado, farolillo: enfoque, terminal CRT: cyberdeck, saco: combate, shoji: historia, tansu: tienda, espejo: estilo, radio: red). Etiquetas de manual técnico, cuerdas con física de péndulo, cables reparados. Los módulos se abren en una puerta corredera de papel (fusuma) por la derecha, o desde abajo en el móvil. Teclas 1-8 y Esc. Paleta DOSI y mascotas sin cambios.
- **Impacto**: `App.tsx` (Device), `components/Room.tsx` nuevo, `store.ts` (`panel`, `closePanel`), estilos al final de `app.css`. `Scene.tsx` solo queda para el onboarding.


## 2026-12-21 · Llevarse la mascota sin servidor
- **Problema**: pasar la mascota del PC al móvil sin tener aún Supabase.
- **Opciones**: esperar a la sync online; enlace con datos en la URL; paquete comprimido que se copia o se lee por QR.
- **Decisión**: paquete `NKOGO1.` (JSON → deflate-raw → base64url), QR si cabe (≤2.800 caracteres), validado al recibir (Zod, claves en lista blanca, tamaño máximo) y copia de seguridad antes de sustituir. La mascota queda marcada como fuera en el aparato de origen. Nunca en la URL (acabaría en historiales).
- **Impacto**: `modules/Handoff.tsx`, `save.ts`. La sync por eventos sigue pendiente; esto no la sustituye.

## 2026-12-21 · Herramientas de estudio sin servidor ni archivos
- Problema: NK quiere uso diario (estudio, ánimo, concentración) sin coste ni datos fuera del aparato.
- Opciones: SM-2 tipo Anki · Leitner de 5 cajas · sonidos grabados · sonido generado.
- Decisión: Leitner (1-2-4-9-30 días), más fácil de entender y de dibujar como caja de fichas; sonido generado con
  Web Audio (sin descargas, sin licencias, 0 KB). Fichas y diario validados con Zod como el resto de listas; tope de 2000 fichas.
- Impacto: viajan en el paquete Llévatela; la sync por eventos tendrá que incluirlos.

## 2026-12-21 · Habitación en 3D
- Problema: NK ve la interfaz «muy 2D» y los objetos pobres.
- Opciones: 1) habitación 3D con mascotas 2D · 2) todo en 3D (mascotas incluidas).
- Decisión: NK eligió la 1. Habitación modelada por script en Blender (`apps/web/scripts/room3d/build_room.py`), mejorada a mano en Blender
  con modelos y texturas CC0 de Poly Haven (planta, suculenta, tatami, cedro), exportada a `public/room/room.glb` (≈1,6 MB) y montada con three.js.
  Sin tarjeta gráfica o si va lenta, vuelve la habitación SVG. CSP: `connect-src` admite `blob:` (texturas internas del GLB).
- Impacto: three.js va en un trozo aparte que solo se carga con WebGL; las pruebas de la habitación SVG se lanzan sin WebGL.

## 2026-12-21 · Imagen de cine en la habitación 3D
- Problema: NK pide el diseño «a nivel cinematográfico»; la habitación era una maqueta con luz plana sobre fondo liso.
- Opciones: EffectComposer con pases sueltos · luz horneada en Blender · revelado propio en pocas pasadas.
- Decisión: revelado propio (`room3d/post.ts`): oclusión y haces en una sola pasada a media resolución. La luz horneada no sirve porque cambia con la hora.
  Las sombras solo se recalculan cuando algo cambia. En pantalla estrecha las etiquetas del 3D se cambian por un raíl abajo.
- Impacto: sin dependencias ni descargas nuevas. Los planos de cámara y las horas se ajustan en `shots.ts` y `light.ts`.

## 2026-12-22 · Mascota por piezas
- Problema: accesorios y cyberware iban pegados encima de un dibujo entero; no seguían la forma de cada animal ni se podían mover.
- Opciones: ajustar cada pieza a mano por especie · volver a dibujar las mascotas · cortar el calco aprobado en piezas con anatomía.
- Decisión: cortar el calco (`rig.py`) y dibujar ropa, metal y cara con las medidas de cada especie (`pet/anatomy.ts`). El aspecto aprobado por NK no cambia.
- Impacto: una prenda nueva se dibuja una vez y sirve para las 5 especies. `traced/` es el original; `src/pets` se regenera.
