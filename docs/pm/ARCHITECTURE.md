# Arquitectura — NKo

> Estado: **plan v2, aprobado por NK** (2026-12-20). El estado del código está en [`STATE.md`](STATE.md).
> Diseño del juego (builds, implantes, hacks, historia, batallas): [`GAME_DESIGN.md`](GAME_DESIGN.md). Orden de trabajo: [`ROADMAP.md`](ROADMAP.md).

NKo es una mascota virtual **cute cyberpunk**, gratuita y de código abierto, que además es un **juego de estrategia con builds**:

- **PC**: la mascota vive suelta por el escritorio, pasea y te habla. Desde ahí abres el juego completo.
- **Móvil**: el mismo juego y la misma mascota.
- **Sync**: una sola mascota y una sola partida en todos tus dispositivos.
- **Juego**: cyberware, roles (Netrunner, Solo, Street Samurai, Techie, Ghost), hacks, modo historia y batallas con amigos.
- **Tienda y personalización** con monedas del juego. Sin dinero real.

---

## 1. Principios

1. **Una sola interfaz web (React) para todo.** HTML/CSS/JS en PC, móvil y navegador. Electron y Capacitor solo la envuelven.
2. **Un núcleo puro compartido.** Las reglas (cuidado, combate, economía, builds) están en `packages/core`, en TypeScript sin dependencias de plataforma. Lo usan los clientes **y el servidor**.
3. **Determinista.** `estado(t) = f(último_estado, eventos, t)`. El combate usa semilla: mismas entradas ⇒ mismo resultado. Así el servidor puede comprobar cualquier batalla re-simulándola.
4. **Local-first.** Se puede jugar (cuidado y modo historia) sin cuenta y sin internet. La cuenta sirve para sync, amigos y PvP.
5. **El servidor manda en lo competitivo.** Monedas, compras, regalos y resultados de PvP los valida el servidor.
6. **Coste cero.** Todo debe caber en planes gratuitos y poder autoalojarse.
7. **Privacidad.** La mascota de escritorio no lee el contenido de tu pantalla. Solo hora, inactividad y si hay algo a pantalla completa, todo desactivable.
8. **Contenido como datos y original.** Implantes, hacks, ramas, frases e historia son JSON / Ink en el repo, aportables por PR. Nada copiado de otros juegos (ver aviso en `GAME_DESIGN.md`).

---

## 2. Vista general

```
                ┌────────────────────────────────────────┐
                │ packages/core  (TypeScript puro)       │
                │ cuidado · builds · combate · economía  │
                │ eventos · RNG con semilla · esquemas   │
                └───────┬───────────────┬────────────┬───┘
                        │               │            │
                ┌───────▼───────────────▼──┐   ┌─────▼──────────────────┐
                │ packages/ui (React+Vite) │   │ apps/server (Supabase) │
                │ pantallas del juego,     │   │ Postgres + Auth +      │
                │ mascota animada, combate │   │ Realtime + Edge        │
                └──┬─────────────┬──────┬──┘   │ Functions (validan con │
                   │             │      │      │ el mismo core)         │
        ┌──────────▼───┐ ┌───────▼────┐ ┌▼──────────┐ └──────▲─────────────┘
        │ apps/desktop │ │ apps/mobile│ │ apps/web  │        │
        │ Electron     │ │ Capacitor  │ │ PWA       │        │
        │ + overlay    │ │ iOS/Android│ │ (pruebas) │        │
        └──────┬───────┘ └─────┬──────┘ └─────┬─────┘        │
               └───────────────┴──────────────┴── HTTPS + WebSocket
                     almacenamiento local (SQLite / IndexedDB) + cola de eventos
```

---

## 3. Stack

| Pieza | Elección | Por qué |
|---|---|---|
| Lenguaje | **TypeScript** en todo | Un lenguaje para núcleo, UI y servidor. |
| UI | **React + Vite** | Lo que pidió NK: HTML/CSS/JS con React. |
| Estilos | **CSS Modules + variables CSS** (tokens de color neón, tipografías) | Control total del look cyberpunk sin depender de un kit genérico. |
| Estado UI | **Zustand** | Simple y ligero. |
| PC | **Electron** (elegido por NK) | Ventana-mascota transparente + ventana del juego. Mismo código React. |
| Móvil | **Capacitor** | Envuelve la misma web React en iOS/Android. Expo/React Native obligaría a reescribir la UI en componentes nativos, y NK quiere HTML/CSS. |
| Navegador | **PWA** (`apps/web`) | Sale gratis del mismo código; sirve para probar y para jugar sin instalar. |
| Servidor | **Supabase, plan gratuito** | Postgres + login + tiempo real + funciones en el servidor, open source y autoalojable. NK no tiene servidor y así no hay que mantener ninguno. |
| Funciones de servidor | **Supabase Edge Functions** (TypeScript) | Importan `packages/core` para validar compras y batallas. |
| Datos locales | **SQLite** (Electron: `better-sqlite3`; móvil: `@capacitor-community/sqlite`) · IndexedDB en web | Partida offline y cola de eventos. |
| Animación de la mascota ❓ | **Rive** (vector animado con máquinas de estado) | Encaja con el estilo cute no pixel art, funciona en React y pesa poco. Se confirma cuando NK pase la imagen de referencia. Alternativa: SVG + CSS/Lottie. |
| Efectos de combate | **PixiJS** (canvas 2D) dentro de React | Partículas, glitches, neón, sin cargar la UI. |
| Historia | **Ink** (`inkjs`) | Lenguaje abierto para diálogos con decisiones. |
| Validación | **Zod** | Mismos esquemas en cliente, servidor y contenido. |
| Monorepo | **pnpm + Turborepo** | Estándar y rápido. |
| Tests | **Vitest** (core) · **Playwright** (UI) | El núcleo puro se testea a fondo; equilibrado de builds con simulaciones masivas. |
| CI/CD | **GitHub Actions**: tests, validación de contenido, builds de Electron (Windows primero) y Android | Gratis en repos públicos. |
| Distribución | GitHub Releases (PC), APK + Google Play, App Store más adelante | iOS necesita cuenta de Apple de pago (99 $/año): se deja para el final. |
| Licencia | **MIT** código · **CC BY-SA 4.0** arte y textos (propuesta) | |

**Límites del plan gratuito de Supabase a tener en cuenta:** base de datos pequeña y el proyecto se pausa si pasa una semana sin uso. Para empezar sobra; si NKo crece, se puede autoalojar o pasar a pago.

---

## 4. Estructura de carpetas

```
NKo/
├─ apps/
│  ├─ desktop/      Electron: proceso main, overlay de la mascota, bandeja, ventana del juego
│  ├─ mobile/       Capacitor: proyecto iOS/Android que carga packages/ui
│  ├─ web/          PWA
│  └─ server/       Supabase: migraciones SQL, RLS, edge functions
├─ packages/
│  ├─ core/         reglas puras: cuidado, builds, implantes, hacks, combate, economía, eventos
│  ├─ ui/           React: pantallas, componentes, tema neón, escena de combate
│  ├─ pet/          mascota animada (Rive) + comportamientos y frases
│  ├─ content/      JSON de implantes, hacks, ramas, ítems, frases; historia en Ink; validador
│  ├─ sync/         cola de eventos, cliente Supabase, resolución de conflictos
│  └─ platform/     interfaz común (almacenamiento, notificaciones) con implementación por app
├─ assets/          arte y sonido (CC BY-SA)
└─ docs/pm/         documentación
```

---

## 5. Sistemas técnicos

### 5.1 Núcleo (`packages/core`)

- **Eventos**: todo lo que hace el jugador es un evento (`feed`, `equipImplant`, `allocPoint`, `buy`, `battleAction`…) con `id`, `deviceId`, `timestamp` y `payload`.
- **Reducers puros**: `applyEvent(estado, evento)` y `advance(estado, ahora)`.
- **Módulos**: `care` (stats y decaimiento), `build` (atributos, ventajas, ranuras, carga, Ternura), `combat` (motor por turnos con RNG de semilla), `economy`, `story` (progreso y banderas).
- **Simulador de equilibrio**: script que enfrenta miles de builds entre sí y saca tasas de victoria, para detectar builds rotas antes de publicar.

### 5.2 Mascota de escritorio (`apps/desktop`)

- **Overlay**: `BrowserWindow` transparente, sin marco, siempre encima, sin icono en la barra de tareas.
- **Click-through**: `setIgnoreMouseEvents(true, { forward: true })`; se desactiva al pasar el ratón por encima de la mascota (hit-test en el renderer) para poder acariciarla o arrastrarla.
- **Comportamientos**: pasear por encima de la barra de tareas, subirse a ventanas, dormir si no usas el PC, esconderse con juegos o vídeos a pantalla completa, reaccionar al ratón.
- **Habla**: bocadillos según contexto (hora, stats, Ternura, progreso de historia, retos de amigos). Frases en `packages/content`, en varios idiomas.
- **Bandeja**: alimentar, abrir juego, modo "no molestar", salir. Arranque con Windows opcional.
- **Ventana del juego**: la app React completa (historia, taller, combate, amigos, tienda).
- Windows primero; macOS y Linux después.

### 5.3 Móvil (`apps/mobile`)

- La misma UI React adaptada a pantalla táctil.
- Notificaciones locales calculadas por el núcleo (hambre, fin de mejora en el taller, reto recibido) y push para retos de amigos.
- Widget de pantalla de inicio más adelante (requiere algo de código nativo).

### 5.4 Sincronización

1. Cada dispositivo guarda sus eventos en una cola local.
2. Con red, los sube; el servidor valida los que tocan economía, los ordena y guarda un snapshot.
3. Los demás dispositivos lo reciben por Realtime y recalculan.
4. Si el servidor rechaza un evento (p. ej. compra sin saldo), el cliente lo deshace.
5. **"Llévatela"**: la mascota está en un sitio a la vez (`location`: escritorio / móvil / de visita / en combate). Puedes mandarla del PC al móvil y verla salir andando de la pantalla.

### 5.5 Batallas

- **Asíncronas (primero)**: el retado no necesita estar conectado. El cliente del retador juega contra el "fantasma" del rival (su build + estrategia configurada). Sube semilla y acciones; una Edge Function re-simula con `core` y confirma el resultado.
- **En directo (después)**: canal de Supabase Realtime por batalla. Cada acción se envía al servidor, que la valida y la reparte. Tiempo límite por turno.
- **Anti-trampas**: el cliente nunca decide el resultado; solo propone acciones.

### 5.6 Social

Amigos por código (`NKO-7F3K`), visitas de mascota al escritorio del amigo, regalos con límite diario, retos y ranking entre amigos. Sin chat libre al principio: frases y emotes predefinidos. Bloquear y reportar desde el primer día.

---

## 6. Modelo de datos (servidor, borrador)

```
profiles       id, username, friend_code, created_at
pets           id, owner_id, species, name, location, snapshot jsonb, snapshot_at
pet_events     id, pet_id, device_id, type, payload jsonb, client_ts, server_ts
builds         pet_id, attributes jsonb, perks jsonb, implants jsonb, deck jsonb, strategy jsonb
wallets        owner_id, bits, scrap, blueprints
inventory      owner_id, item_id, qty, level
story_progress owner_id, chapter, node, flags jsonb
friendships    a_id, b_id, status
battles        id, a_id, b_id, mode, seed, actions jsonb, winner_id, status, created_at
seasons        id, starts_at, ends_at
ratings        owner_id, season_id, rating
gifts          id, from_id, to_id, payload jsonb, status
reports        id, reporter_id, target_id, reason
```

Row Level Security en todas: cada jugador solo lee y escribe lo suyo; lo compartido pasa por funciones.

---

## 7. Convenciones

- Conventional Commits (`feat:`, `fix:`, `docs:`…). Una feature por rama `feat/<nombre>`.
- `packages/core` no importa nada de React, Electron, Capacitor ni Supabase.
- Todo contenido nuevo pasa el validador de `packages/content` en CI.

## 8. Integraciones

- GitHub: https://github.com/enricmasella/NKo
- Supabase: se crea el proyecto en la fase 3 (cuenta gratuita de NK).
