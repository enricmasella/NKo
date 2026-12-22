# Mejora ronda 8

Rama: `feat/mejora-ronda-8` (sale de `feat/mejora-ronda-7`).

## Informe de cierre
```
Estado: COMPLETED
Hecho: en el escritorio la mascota sigue el cursor con la mirada en toda la pantalla: el proceso principal manda
  la posición (solo dos números, solo al overlay, solo si cambió y está visible, ~15 Hz) y el preload valida que
  sean números finitos. Dos cosméticos nuevos: hachimaki (reutiliza la cinta del modo foco, ya animada) y parche
  óptico con piloto que parpadea. Las gafas de leer de la ronda 5 quedaban por encima de los ojos en los sprites:
  corregido (el sistema de coordenadas de HeadGear pone los ojos en y=88).
Archivos: apps/desktop/src/main.ts (cursor), preload.cjs (onCursor validado), bridge.ts, Overlay.tsx,
  components/Pet.tsx (nko:cursor, cosméticos, gafas), look.ts, packages/content/data/shop.json (25 ítems), app.css.
Validación: core 44/44, server 15/15, web 9/9; typecheck web y desktop; audit 0; Electron smoke; validate:content;
  anti-slop 18/18; flujos de rondas 3-7 sin errores; cosméticos revisados en las 5 especies con captura.
  No probado: el seguimiento del cursor con un ratón real en Electron (el smoke no mueve el ratón).
Pendiente / riesgos: ninguno nuevo.
```
