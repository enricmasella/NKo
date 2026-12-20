# Arquitectura — NKo

> Estado: **propuesta**. Las decisiones marcadas con ❓ están pendientes de NK (ver `DECISIONS.md`). No hay código todavía.

NKo es una mascota virtual estilo tamagotchi, **gratuita y de código abierto**:

- **PC**: la mascota vive suelta por el escritorio (encima de las ventanas), camina, duerme, te habla y reacciona.
- **Móvil**: la misma mascota, para cuidarla fuera de casa (comer, jugar, notificaciones, widget).
- **Sync**: es *una sola* mascota. Lo que haces en el móvil se ve en el PC y al revés.
- **Social**: visitar mascotas de amigos, regalos, minijuegos juntos.
- **Personalización y tienda**: ropa, accesorios, muebles, colores. Moneda del juego, **sin dinero real**.

---

## 1. Principios

1. **Local-first.** La app funciona entera sin cuenta y sin internet. La cuenta solo sirve para sincronizar y lo social.
2. **Un núcleo, varias pantallas.** Toda la lógica de la mascota (stats, envejecimiento, economía, reglas) vive en un paquete TypeScript puro compartido. PC y móvil solo dibujan y recogen input.
3. **Simulación por tiempo, no por ticks.** El estado se calcula como `estado(t) = f(último_estado, t − t_último)`. Así la mascota "vive" aunque la app esté cerrada, y el móvil y el PC llegan al mismo resultado sin estar conectados todo el rato.
4. **El servidor manda en lo que importa.** Monedas, compras, regalos e interacciones sociales se validan en el servidor (anti-trampas). Lo cosmético y el estado local pueden ir offline.
5. **Barato de mantener y autoalojable.** Al ser gratis, el backend tiene que caber en un plan gratuito y cualquiera debe poder montarse su propio servidor.
6. **Privacidad.** La mascota de escritorio no lee el contenido de tu pantalla ni de tus ventanas. Solo señales mínimas (hora, inactividad del ratón, si hay una app a pantalla completa) y siempre desactivables.
7. **Contenido abierto.** Ítems, frases y skins son datos (JSON + imágenes) en el repo, para que la comunidad añada cosas con un PR.

---

## 2. Vista general

```
                    ┌─────────────────────────────┐
                    │   packages/core (TS puro)   │
                    │ stats · reloj · economía ·  │
                    │ reglas · eventos · frases   │
                    └──────┬───────────────┬──────┘
                           │               │
        ┌──────────────────▼───┐       ┌───▼──────────────────┐
        │  apps/desktop        │       │  apps/mobile         │
        │  Tauri 2 (Rust + web)│       │  Expo / React Native │
        │  ventana transparente│       │  pantallas, widget,  │
        │  siempre encima      │       │  notificaciones      │
        └──────────┬───────────┘       └───────────┬──────────┘
                   │  SQLite local                 │  SQLite local
                   │  (cola de eventos)            │  (cola de eventos)
                   └──────────────┬────────────────┘
                                  │ HTTPS + WebSocket (opcional, con cuenta)
                       ┌──────────▼───────────┐
                       │  apps/server         │
                       │  Supabase: Postgres, │
                       │  Auth, Realtime,     │
                       │  Edge Functions      │
                       └──────────────────────┘
```

---

## 3. Stack propuesto

| Pieza | Propuesta | Alternativas | Por qué |
|---|---|---|---|
| Lenguaje | **TypeScript** en todo (Rust solo lo mínimo en desktop) | — | Un solo lenguaje para núcleo, PC, móvil y servidor. |
| Monorepo | **pnpm workspaces + Turborepo** | Nx | Simple, rápido, estándar. |
| PC ❓ | **Tauri 2** | Electron | Binario de ~10 MB y poca RAM: importa porque la mascota está abierta todo el día. Soporta ventana transparente, sin bordes, siempre encima y *click-through*. |
| Móvil ❓ | **Expo (React Native)** | Flutter, Tauri móvil | Comparte TS con el núcleo, notificaciones y widgets maduros, builds en la nube gratis (EAS). |
| Gráficos de la mascota ❓ | **Sprites 2D pixel art** + definición de animaciones en JSON | Rive (vector animado), 3D (three.js / glb) | Pixel art es barato de producir, ligero y fácil de aportar por la comunidad. Mismo atlas en PC (PixiJS/canvas) y móvil (react-native-skia). |
| Backend ❓ | **Supabase** (Postgres + Auth + Realtime) | PocketBase, servidor propio (Hono + Postgres) | Open source y autoalojable, plan gratuito generoso, realtime incluido para "mascota de visita" y presencia. |
| Datos locales | **SQLite** (tauri-plugin-sql / expo-sqlite) | — | Estado y cola de eventos offline. |
| Validación de datos | **Zod** en `packages/core` | — | Los mismos esquemas en cliente y servidor. |
| Tests | **Vitest** (núcleo), Playwright (UI) | — | El núcleo es puro y muy testeable. |
| Licencia | **MIT** (código) · **CC BY-SA 4.0** (arte y textos) ❓ | GPL / AGPL | MIT para que se use libremente; CC BY-SA para el arte de la comunidad. |

---

## 4. Estructura de carpetas

```
NKo/
├─ apps/
│  ├─ desktop/        Tauri 2: ventana-mascota + ventana de cuidados/ajustes
│  ├─ mobile/         Expo: app completa + widget + notificaciones
│  └─ server/         Supabase: migraciones SQL, políticas RLS, edge functions
├─ packages/
│  ├─ core/           simulación, reglas, economía, eventos, esquemas Zod
│  ├─ content/        catálogo de ítems, especies, frases (JSON) + validador
│  ├─ render/         carga de atlas y máquina de estados de animación (agnóstica)
│  └─ sync/           cola de eventos, resolución de conflictos, cliente API
├─ assets/            sprites, sonidos (CC BY-SA)
└─ docs/pm/           esta documentación
```

---

## 5. Sistemas

### 5.1 Núcleo de la mascota (`packages/core`)

- **Stats** (0-100): hambre, energía, felicidad, higiene, salud. Cada una decae a su ritmo según tiempo real.
- **Ciclo de vida**: huevo → bebé → joven → adulto. La evolución depende de cómo la cuides (variantes).
- **Sin muerte permanente** ❓: si la descuidas mucho se pone triste/enferma y "se va de viaje"; vuelve cuando la llamas. Más amable para un proyecto abierto a todas las edades.
- **Acciones** = eventos: `feed`, `play`, `clean`, `sleep`, `buy`, `equip`, `gift`… Cada evento lleva `id`, `petId`, `deviceId`, `timestamp` y `payload`.
- **Reducer puro**: `applyEvent(estado, evento) → estado` + `advance(estado, ahora) → estado`. Determinista: mismo historial ⇒ mismo resultado en cualquier dispositivo.

### 5.2 Mascota de escritorio (`apps/desktop`)

- Una **ventana transparente, sin bordes, siempre encima**, del tamaño de la pantalla (o pequeña y que se mueve con la mascota, más eficiente — a decidir en la implementación).
- **Click-through**: los clics pasan a las ventanas de debajo excepto cuando el ratón está encima de la mascota (se alterna con `setIgnoreCursorEvents` según hit-test del sprite).
- **Comportamientos**: pasear por el borde inferior / barra de tareas, sentarse encima de ventanas, dormir cuando no usas el PC, esconderse si hay un juego o vídeo a pantalla completa, arrastrarla con el ratón.
- **Habla**: bocadillos con frases según contexto (hora, stats, eventos, tiempo sin verte, cumpleaños de la mascota). Frases en `packages/content`, con plantillas e idiomas. Más adelante, opcional: IA local o vía API con clave propia del usuario.
- **Icono en la bandeja** con menú: alimentar, abrir panel, silenciar, "modo trabajo" (no molestar), salir.
- **Arranque con el sistema** opcional.
- Plataformas: Windows primero, luego macOS y Linux (Tauri los soporta; en Linux/Wayland la transparencia y el click-through tienen limitaciones).

### 5.3 App móvil (`apps/mobile`)

- Pantalla principal con la mascota, botones de cuidado, tienda, armario, amigos, minijuegos.
- **Notificaciones locales** calculadas por el núcleo ("tendrá hambre a las 18:00"), sin depender del servidor.
- **Widget** de pantalla de inicio con la mascota y sus stats.
- iOS y Android desde el mismo código.

### 5.4 Sincronización PC ↔ móvil (`packages/sync`)

**Modo con cuenta (principal):**

1. Cada dispositivo guarda sus acciones como eventos en una cola local (SQLite).
2. Al tener red, sube los eventos pendientes; el servidor los valida, los ordena por timestamp y guarda un *snapshot* del estado.
3. El resto de dispositivos reciben el cambio por **Supabase Realtime** y recalculan.
4. Conflictos: como el estado es un reducer determinista sobre eventos ordenados, no hay "gana el último" peligroso. Las acciones de economía las confirma el servidor; si una compra no es válida (sin saldo) se revierte en el cliente.

**Modo sin cuenta (opcional, más adelante):** emparejar móvil y PC con un **código QR** en la misma red local y sincronizar directo por LAN.

**Feature estrella — "llévatela"** ❓: la mascota está *en un sitio a la vez*. Desde el PC la mandas al móvil (sale andando de la pantalla y aparece en el teléfono) y al volver a casa vuelve al escritorio. Se implementa con un campo `location` (desktop/mobile/visiting) y presencia en Realtime.

### 5.5 Social (`apps/server` + clientes)

- **Amigos por código** (p. ej. `NKO-7F3K`), sin buscador público.
- **Visitas**: tu mascota va al escritorio/móvil de un amigo un rato y vuelve con un recuerdo. Usa `location = visiting`.
- **Regalos**: enviar ítems o monedas (con límites diarios, validado en servidor).
- **Minijuegos juntos**: por turnos y asíncronos al principio (sin servidor de juego en tiempo real).
- **Seguridad**: sin chat libre al inicio. Las mascotas se comunican con frases y emotes predefinidos. Bloquear y reportar desde el día 1.

### 5.6 Personalización y tienda

- **Moneda del juego** que se gana cuidando, jugando y con logros. **Sin compras con dinero real ni anuncios.**
- **Catálogo** en `packages/content/items/*.json` (id, nombre, tipo, ranura, precio, rareza, sprite). Validado con Zod en CI.
- **Ranuras**: cabeza, cara, cuerpo, accesorio, color/paleta, fondo/habitación.
- Saldo e inventario autoritativos en servidor cuando hay cuenta; en modo local, en SQLite.
- **Skins de comunidad**: packs de sprites con un formato documentado, aportables por PR.

---

## 6. Modelo de datos (servidor, borrador)

```
profiles      id, username, friend_code, created_at
pets          id, owner_id, species, name, stage, location, snapshot jsonb, snapshot_at
pet_events    id, pet_id, device_id, type, payload jsonb, client_ts, server_ts
devices       id, owner_id, platform, last_seen
wallets       owner_id, coins
inventory     owner_id, item_id, qty, equipped
friendships   a_id, b_id, status
visits        id, pet_id, host_id, started_at, ends_at
gifts         id, from_id, to_id, item_id | coins, status
```

Todas las tablas con **Row Level Security**: cada usuario solo lee/escribe lo suyo; lo social pasa por funciones del servidor.

---

## 7. Fases

| Fase | Entrega |
|---|---|
| 0 | Monorepo, CI, `core` con stats y tests, formato de sprites. |
| 1 | **Mascota de escritorio offline** en Windows: camina, habla, se cuida desde la bandeja. |
| 2 | App móvil offline con el mismo núcleo. |
| 3 | Cuentas + sync PC ↔ móvil + "llévatela". |
| 4 | Tienda, armario y personalización. |
| 5 | Amigos, visitas, regalos, minijuegos. |
| 6 | Skins de comunidad, idiomas, macOS/Linux, emparejado por LAN. |

---

## Convenciones

- Commits en formato *Conventional Commits* (`feat:`, `fix:`, `docs:`…).
- Una feature por rama `feat/<nombre>`.
- El núcleo no importa nada de plataforma (ni Tauri, ni React Native, ni Supabase).

## Integraciones

- GitHub: https://github.com/enricmasella/NKo
- Supabase (pendiente de decisión).
