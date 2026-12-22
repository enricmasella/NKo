# Estado del proyecto

Última actualización: 2026-12-21 (desarrollo autónomo mientras NK no estaba)

## Hecho (cada fase en su rama `feat/*`, apiladas; nada mergeado a `main`)
| Fase | Rama | Qué hay |
|---|---|---|
| 0 Base + 3 builds/combate + 4 historia + productividad | `feat/fase-0-base` | core puro (cuidado, builds, combate determinista, eventos, historia, foco, fantasmas), contenido JSON validado, app React/PWA con 8 módulos |
| 1 Escritorio | `feat/fase-1-escritorio` | Electron: overlay transparente click-through, bandeja, ventana principal en bandeja |
| 5 Móvil | `feat/fase-5-movil` | Capacitor 9, proyecto Android generado, notificaciones del pomodoro |
| 6-8 Online (esqueleto) | `feat/fase-6-8-online` | Supabase: tablas con RLS, Edge Function `battle`, cuenta por código al email |
| Revisión de diseño 1 | `feat/revision-diseno-1` | anti-slop en verde en las 9 pantallas, ritmo vertical, barras sin reflow |
| Mejora ronda 1 | `feat/mejora-ronda-1` | mascotas calcadas, paleta DOSI, la habitación es la interfaz, estudio (agenda, apuntes, estadísticas), personalización de la habitación, auditoría de seguridad. Ver `features/mejora-ronda-1.md` |
| Mejora ronda 2 | `feat/mejora-ronda-2` | bienvenida con albarán y hanko, paneles con material propio, habitación viva (gestos, luz del día, clima), llévatela (paquete + QR), pausas activas, bocadillos útiles, cyberware visible, muebles, tests de RLS. Ver `features/mejora-ronda-2.md` |
| Mejora ronda 3 | `feat/mejora-ronda-3` | QR con cámara, tiempo real opcional, dojo animado, capítulo 3, estados vacíos, móvil táctil, accesibilidad (teclado, contraste), módulos bajo demanda, ahorro de batería, modelo de amenazas. Ver `features/mejora-ronda-3.md` |
| Mejora ronda 4 | `feat/mejora-ronda-4` | Tarjetas de repaso (Leitner), diario de ánimo, sonido de fondo generado, pestañas de archivador, tienda en balda, precarga de módulos. Ver `features/mejora-ronda-4.md` |
| Mejora ronda 5 | `feat/mejora-ronda-5` | Tetera, potos, cintas, pergamino de luna, zabuton, 3 cosméticos; cuentas atrás; editar fichas; habitación validada. Ver `features/mejora-ronda-5.md` |
| Mejora ronda 6 | `feat/mejora-ronda-6` | Escritorio: caída con gravedad, balanceo al arrastrar, zetas; habitación: mirada al objeto, campanilla, potos con péndulo, gestos al pasar el ratón. Ver `features/mejora-ronda-6.md` |
| Mejora ronda 7 | `feat/mejora-ronda-7` | Escritorio: se asoma por los bordes; exportar apuntes (.md) y diario (.csv seguro); descargas de Electron restringidas; fluidez medida: p95 16,7 ms. Ver `features/mejora-ronda-7.md` |
| Mejora ronda 8 | `feat/mejora-ronda-8` | Escritorio: mira el cursor en toda la pantalla; hachimaki y parche óptico; gafas de leer recolocadas. Ver `features/mejora-ronda-8.md` |
| Mejora ronda 9 | `feat/mejora-ronda-9` | Auditoría: móvil sin choques de etiquetas, panel washi, reloj en móvil, combate a una columna, código de fantasma legible, @container arreglado. Ver `features/mejora-ronda-9.md` |
| Mejora ronda 10 | `feat/mejora-ronda-10` | Plan del día por bloques con avisos de la mascota; carácter de la mascota. Ver `features/mejora-ronda-10.md` |
| Mejora ronda 11 | `feat/mejora-ronda-11` | Pulido del plan del día (tocar hora, formulario plegado, animaciones) y gestos de los caracteres. Ver `features/mejora-ronda-11.md` |
| Mejora ronda 12 | `feat/mejora-ronda-12` | Pase de diseño (alineación, renglones, sin rótulos repetidos) y rutina de noche con registro de sueño. Ver `features/mejora-ronda-12.md` |
| Mejora ronda 13 | `feat/mejora-ronda-13` | Habitación en 3D (Blender + three.js, modelos y texturas CC0 de Poly Haven), mascotas nítidas, apuntar rápido (Ctrl+K), indicadores legibles. Ver `features/mejora-ronda-13.md` |
| Mejora ronda 14 | `feat/mejora-ronda-14` | Repaso de la semana (foco, tareas, hábitos, ánimo y sueño frente a la semana anterior, con consejo) y tetsubin modelado. Ver `features/mejora-ronda-14.md` |
| Mejora ronda 15 | `feat/mejora-ronda-15` | Diseño cinematográfico: cámara dentro de la habitación con un plano por sección, luz por horas, revelado propio, tema de noche, raíl en móvil, bienvenida y combate iluminados. Ver `features/mejora-ronda-15.md` |
| Mejora ronda 16 | `feat/mejora-ronda-16` | Combate y móvil fluidos, «Tu día» por la mañana, tareas que se repiten, tope al descomprimir paquetes. Ver `features/mejora-ronda-16.md` |
| Mejora ronda 17 | `feat/mejora-ronda-17` | Clima en la ventana 3D, maderas, luz y monitor a elegir, metas semanales, la app no dibuja escondida. Ver `features/mejora-ronda-17.md` |
| Mejora ronda 18 | `feat/mejora-ronda-18` | Mascota: ojos, marcas, tintes y conjuntos; buscar desde apuntar; icono propio e instalador de Windows probado. Ver `features/mejora-ronda-18.md` |
| Mejora ronda 19 | `feat/mejora-ronda-19` | Mascota por piezas: accesorios, cyberware y cara integrados en las 5 especies, 11 gestos, probador de implantes y auditoría de uso. Ver `features/mejora-ronda-19.md` |
| Mejora ronda 20 | `feat/mejora-ronda-20` | Peleas a pantalla completa con cruces, intención del rival, impulso y remates; cinco decorados y rivales con carácter. Ver `features/mejora-ronda-20.md` |
| Mejora ronda 21 | `feat/mejora-ronda-21` | Historia a pantalla completa con cinemáticas, peleas enlazadas y ventajas según lo decidido; jefes reequilibrados. Ver `features/mejora-ronda-21.md` |
| Mejora ronda 22 | `feat/mejora-ronda-22` | Cuidado con las manos: comer, baño y juegos; vínculo, gustos y regalo diario. Ver `features/mejora-ronda-22.md` |

Cada rama parte de la anterior: `feat/mejora-ronda-22` contiene todo.

## Validación
- core 44/44, server (RLS con PGlite) 15/15, web 8/8. `pnpm audit`: 0. `validate:content` OK. Typecheck core/content/web OK. `vite build` OK.
- Electron: prueba de humo `NKO_SMOKE=1` carga app y overlay sin errores.
- QA en navegador a 1440 y 375. anti-slop: 0 hallazgos que bloqueen (quedan avisos de filas densas en tienda/cyberdeck).
- No probado: instalador `.exe` (electron-builder), APK en dispositivo, Supabase real (no hay proyecto creado), iOS.

## Pendiente
- Probar en Android real: lector QR, ubicación, recordatorios nativos.
- Arte: variantes de color y hoja de cyberware de la nutria (límite de Gemini).
- Emparejamiento Ghost contra Netrunner (86 %).
- Sync por eventos (hoy instantánea, gana la última). PvP en directo (Realtime).
- Esconder la mascota en pantalla completa; multi-monitor.
- Fase 2 (arte definitivo con Rive) sustituida por SVG paramétrico: ver DECISIONS.

## Bloqueado
| Feature | Bloqueada por | Qué falta |
|---|---|---|
| Online real | Proyecto Supabase | NK crea el proyecto gratis y sigue `ONLINE.md` |
| Firma de instaladores | Certificados | Decidir si se firma (coste) |
