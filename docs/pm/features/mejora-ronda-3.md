# Mejora ronda 3

Rama: `feat/mejora-ronda-3` (sale de `feat/mejora-ronda-2`).

## Modelo de amenazas: paquete "Llévatela" / QR y partidas guardadas

Qué se protege: la partida de la persona (mascota, apuntes, agenda) y la app (que no se rompa ni ejecute nada ajeno).
Qué no: que alguien haga trampas con **su propia** partida. Es un juego local y de código abierto: el estado local
es suyo. Lo competitivo (PvP online) lo valida el servidor (Edge Function `battle`, RLS).

| Amenaza | Vía | Mitigación | Estado |
|---|---|---|---|
| Paquete manipulado para romper la app o inyectar contenido | QR/código de otra persona | Prefijo y versión `NKOGO1.`, tamaño ≤200 KB comprimido y ≤4 MB descomprimido (anti zip-bomb), Zod sobre la mascota, lista blanca de claves, listas validadas elemento a elemento, rivales con las reglas del juego (`parseGhost`). React escapa todo el texto y la CSP no permite scripts en línea | hecho, con tests |
| Repetición (replay): volver a aplicar un paquete viejo y pisar progreso | reusar un código o una foto del QR | id aleatorio por paquete y lista de los últimos 50 aplicados; aviso si el paquete ya se usó, si la mascota local tiene más progreso (nivel/xp) o si el paquete tiene >24 h o fecha futura. La persona decide; antes de aplicar siempre se guarda copia | hecho, con tests |
| Duplicar la mascota en dos aparatos | enviar y no marcar | el origen la marca "fuera" (`location`) y no la muestra ni en el escritorio. Sin servidor no se puede impedir del todo; la sync por eventos lo resolverá | aceptado |
| Ingeniería social: "pega este código" | mensajes | el paquete solo contiene datos de juego; nunca credenciales ni tokens (la sesión de Supabase no viaja) | hecho |
| Fuga de datos por el QR | foto del QR en pantalla | contiene apuntes y agenda: se avisa en la UI de que viajan; el QR solo se genera bajo demanda | hecho |
| Datos en la URL | historiales, referers | el paquete nunca va en la URL; Open-Meteo se llama sin credenciales ni referer | hecho |
| Partida local manipulada o corrupta | localStorage, importar archivo | Zod al cargar; si la mascota no es válida, copia en `nko:v1:backup` y bienvenida; listas filtradas; importar archivo ≤2 MB y copia previa | hecho, con tests |
| Prototype pollution | claves `__proto__` en JSON | `JSON.parse` + spread crean propiedades propias, no tocan el prototipo; Zod descarta tipos inesperados | revisado |
| Ubicación del tiempo real | geolocalización | opt-in, redondeo a 0,1° (~11 km) antes de salir del aparato, no se guarda (solo el resultado), Android solo ubicación aproximada, Electron solo para `app://nko` | hecho |
| Cámara del lector de QR | permisos | en Android el escáner de Google no pide permiso de cámara a la app; en web la imagen no sale del aparato y la cámara se apaga al cerrar | hecho |

## Informe de cierre
```
Estado: COMPLETED
Hecho: el móvil lee el QR con la cámara (ML Kit en Android/iOS, BarcodeDetector en navegador) y el paquete avisa de
  repeticiones, progreso que se perdería y fechas raras. Tiempo real opcional tras el shoji (Open-Meteo, ubicación
  redondeada). Combate en un dojo: golpes, hacks por cable, escudo, overclock y daño flotante, con el cyberware real.
  Capítulo 3 (El subsuelo de servidores) con 3 enemigos; la historia se ve por el shoji del distrito y el texto en papel.
  Estados vacíos dibujados, hoja móvil con asa y deslizar para cerrar, toques de 44 px. Contraste AA, habitación como
  barra de herramientas (Tab entra, flechas 1-8), foco que vuelve al objeto, módulos bajo demanda, mascota de escritorio
  a 15 fps quieta y 8 dormida.
Archivos: weather.ts, components/QrScanner.tsx, components/Empty.tsx, native.ts (scanQRNative), save.ts (meta y
  handoffRisks), modules/Handoff.tsx, modules/Battle.tsx (Arena, useBeats), modules/Story.tsx (District, Beads),
  App.tsx (lazy, foco, swipe), components/Room.tsx (toolbar, useWeather), hooks/spring.ts (power, nextFrame),
  Overlay.tsx (ahorro, llegada sin oscilar), content chapters/enemies, core scripts/matrix.ts, apps/web/tests/save.test.ts,
  desktop main.ts (permisos), AndroidManifest (ubicación aproximada), index.html (CSP Open-Meteo).
Validación: core 38/38, server 15/15, web 6/6. Typecheck web y desktop. validate:content OK (3 capítulos, 11 enemigos).
  pnpm audit 0. Electron smoke OK. Playwright: paquete ida y vuelta, teclado (Tab + flechas 1-8, foco al abrir y al
  cerrar), combate y historia a 1440 y 390 sin errores, reduced-motion sin animaciones infinitas. Fotogramas p95 16,8 ms.
  anti-slop 18/18. Equilibrio: puras entre 46,8 y 54,7 %; Net+Ghost 47 % con speedware (antes 37 %).
  Overlay: baja a 15 fps a los 4 s quieta (medido en navegador).
  Peso: el arranque pasa a 462 KB (144 KB gzip); cada módulo se carga al abrirlo (4-27 KB).
  No probado: lector QR y ubicación en un Android real (no hay aparato aquí), Electron con geolocalización (necesita
  servicio de ubicación del sistema; si falla, vuelve al tiempo por fecha).
Desbloquea / afecta: la sync por eventos puede reutilizar el id de paquete como id de lote.
Pendiente / riesgos: React y Zod siguen en el arranque (~144 KB gzip); Zod mini lo bajaría. Fantasma puro gana 86 %
  a Netrunner puro (dentro del rango global, pero el emparejamiento concreto está desequilibrado).
```
