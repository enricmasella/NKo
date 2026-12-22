# Mejora ronda 7

Rama: `feat/mejora-ronda-7` (sale de `feat/mejora-ronda-6`).

## Informe de cierre
```
Estado: COMPLETED
Hecho: la mascota de escritorio a veces se esconde tras el borde más cercano y se asoma mirando hacia dentro;
  al rato vuelve a salir (arrastrarla lo cancela). Apuntes exportables a un Markdown agrupado por asignatura y
  diario a CSV; el CSV neutraliza fórmulas (= + - @) y escapa comillas. Electron solo deja descargar
  exportaciones generadas por la propia app (blob: de app://nko, .json/.md/.csv) y pide dónde guardarlas.
Archivos: Overlay.tsx (asomarse), exportText.ts (nuevo), modules/Study.tsx y Journal.tsx (botones),
  apps/desktop/src/main.ts (will-download), tests/save.test.ts (exportación).
Validación: core 44/44, server 15/15, web 9/9; typecheck web y desktop; audit 0; Electron smoke; anti-slop 18/18;
  flujos de rondas 3-6 sin errores; asomarse verificado en Playwright (x llega a −57 px y vuelve).
  Fluidez con build de producción y CPU al ~7 %: 5 pasadas con raster por software, mediana y p95 16,7 ms,
  1-5 fotogramas >33 ms de ~400 (solo al abrir panel). 3 pasadas con GPU: p95 16,7 ms y 0, 0 y 1 fotogramas largos.
Pendiente / riesgos: la mascota de escritorio sigue sin poder mirar al cursor fuera de su caja (ventana click-through).
```
