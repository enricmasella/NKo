# Mejora ronda 9 (auditoría)

Rama: `feat/mejora-ronda-9` (sale de `feat/mejora-ronda-8`).

## Auditoría (ojos frescos, 9 pantallas a 1440 y 390)
- Móvil: en la habitación las etiquetas chocaban con el furin, el cable del CRT, la línea del espejo y la cuerda
  del farolillo pasaba por los medidores; el bocadillo tapaba etiquetas a 360 px.
- Panel: papel plano blanco, el punto más "plantilla" de la app.
- Enfoque en móvil: la esfera de 210 px dejaba el reloj fuera de la pantalla.
- Combate en móvil: dos columnas apretadas, "nv 3" partido en dos líneas.
- Red: el código de fantasma se volcaba entero (un bloque de texto ilegible).
- Bug: las consultas de contenedor (`@container`) no hacían nada: el contenedor `.side` ya no existe.
- Seguridad: sin innerHTML/eval; Electron con contextIsolation, sandbox y CSP; nada nuevo que corregir.

## Informe de cierre
```
Estado: COMPLETED
Hecho: etiquetas del móvil recolocadas sin cruces (y se apartan mientras habla en pantallas ≤400 px); el panel es
  papel washi con grano y fibra muy suaves (imagen estática, se pinta una vez); en paneles estrechos la esfera del
  reloj se cambia por una regla fina bajo los dígitos; arena a una columna en estrecho; código de fantasma como
  resguardo corto (inicio…final + tamaño) que se copia entero; `.fusuma .module` es contenedor, así que vuelven a
  funcionar las reglas de luchadores y reloj.
Archivos: components/Room.tsx (posiciones TALL), modules/Focus.tsx (regla de progreso), modules/Battle.tsx,
  modules/Net.tsx, styles/app.css.
Validación: tests 68/68; typecheck web y desktop; audit 0; Electron smoke; anti-slop 18/18; flujos de rondas 3-8
  sin errores; capturas revisadas a 1440, 390 y 360; fotogramas p95 16,8 ms.
Pendiente / riesgos: a 360 px la cuerda del farolillo roza la línea de estado de la cabecera.
```
