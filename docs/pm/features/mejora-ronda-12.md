# Mejora ronda 12

Rama: `feat/mejora-ronda-12` (sale de `feat/mejora-ronda-11`).

## Informe de cierre
```
Estado: COMPLETED
Hecho: diseño: la cabecera de cada panel se alinea con el contenido (28 px); fuera el rótulo «módulo 0X · …» que
  repetía la cabecera (quedan solo los que aportan: «mercado de chatarra», «capítulo 01/03»); las acciones de
  Cuidado pasan de cajas a renglones de cuaderno con el efecto a la derecha; etiquetas sin partirse; «1 tipo».
  Función: rutina de noche en Cuidado › Noche: hora de dormir y de despertar, aviso para desconectar (0-60 min
  antes) y a la hora de dormir la mascota se va a su cojín (también la de escritorio, vía una acción «sleep»
  añadida a la lista blanca del preload y del proceso principal). Registro de sueño que apuntas tú por la mañana
  (horas en medias horas + mal/regular/bien), media semanal y la semana en barras de tinta que crecen al entrar.
Archivos: packages/core/src/study.ts (SleepEntry, NightRoutine, sleepHours, upsertSleep, sleepAverage,
  cleanNight), modules/Night.tsx (nuevo), modules/Care.tsx, store.ts, save.ts (sleepLog + traspaso de night),
  coach.ts (watchNight), App.tsx, Overlay.tsx, apps/desktop/src/main.ts y preload.cjs (acción sleep), módulos
  sin rótulo repetido, styles/app.css.
Validación: core 53/53, server 15/15, web 11/11; typecheck web y desktop; audit 0; Electron smoke; anti-slop
  18/18; aviso de desconectar y de dormir disparados en Playwright (la mascota queda dormida); rutina y
  registro manipulados vuelven a valores seguros; flujos de rondas 3-11 sin errores; fotogramas p95 16,8 ms, 0
  lentos; animación del plan muestreada por fotograma.
Pendiente / riesgos: el aviso necesita la app (o la mascota de escritorio) abierta; no hay notificación del
  sistema con la app cerrada.
```
