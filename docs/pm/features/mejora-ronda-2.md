# Mejora ronda 2

Rama: `feat/mejora-ronda-2` (sale de `feat/mejora-ronda-1`).

## Objetivo
Llevar la bienvenida al lenguaje de la habitación, dar a cada panel su carácter, animar la habitación, sumar funciones de uso diario (llevarse la mascota al móvil, pausas activas, bocadillos útiles), más personalización y revisar la seguridad de lo nuevo.

## Informe de cierre
```
Estado: COMPLETED
Hecho: la bienvenida es un albarán de entrega con sello hanko sobre la habitación vacía (la mascota sale de una caja).
  Cada panel lleva el objeto que lo abre en la cabecera y su material (CRT verde, papel de shoji, madera de tansu…).
  La habitación vive: cada objeto hace un gesto al abrirse, la luz cambia con la hora (amanecer, atardecer, noche) y
  tras el shoji llueve, nieva o hay niebla según el día. La mascota reacciona al terminar un pomodoro, una tarea o un combate.
  Funciones: "Llévatela" (paquete comprimido + QR, de aparato a aparato, sin servidor), coach de pausas activas
  (6 ejercicios con temporizador) y bocadillos útiles en la mascota de escritorio (recordatorios, tareas que vencen,
  racha, agua, descanso). Personalización: cyberware grande y legible en las 5 mascotas calcadas; furin con péndulo,
  bonsái, libros, maneki-neko y radiador; collar de cable reparado y gafas de soldador.
Archivos:
  apps/web/src/modules/Onboarding.tsx   albarán + hanko sobre la habitación quieta
  apps/web/src/components/Room.tsx      modo still, gestos, luz del día, clima, furin y muebles extra
  apps/web/src/components/Glyph.tsx     objeto de cada módulo en la cabecera del panel
  apps/web/src/components/Pet.tsx       SpriteCyber (cyberware visible), 2 accesorios
  apps/web/src/components/BreakCoach.tsx  nota de pausa activa con temporizador
  apps/web/src/coach.ts                 ejercicios y usefulLine() para los bocadillos
  apps/web/src/modules/Handoff.tsx      paquete y QR para pasar la mascota
  apps/web/src/save.ts                  validación de listas (cleanList) y códec del paquete
  apps/web/src/store.ts                 reacciones, coach, merge validado de listas y rivales
  apps/web/src/Overlay.tsx              bocadillos útiles; no aparece si la mascota está en el móvil
  apps/web/src/look.ts, Style.tsx       objetos de la habitación
  apps/server/tests/rls.test.ts         15 tests de RLS con PGlite
  apps/web/index.html                   CSP: form-action, worker-src, manifest-src
Validación:
  core 38/38, server 15/15 (sin la migración de endurecimiento fallan 5: los tests detectan los fallos de verdad).
  Typecheck web y desktop OK. validate:content OK (20 ítems). pnpm audit: 0. vite build OK. Electron smoke OK.
  Playwright: paquete PC→móvil de ida y vuelta (mascota, apuntes y copia de seguridad), paquete basura rechazado,
  partida manipulada rechazada; coach de principio a fin; 5 mascotas con todo el cyberware.
  Fotogramas: p50 16,7 ms, p95 16,8 ms (un mix-blend-mode a pantalla completa lo subía a 33 ms: quitado).
  Reduced-motion: 0 animaciones infinitas, adopción inmediata. anti-slop: 18/18 pantallas sin hallazgos que bloqueen.
  No probado: QR leído por la cámara de un móvil real (no hay lector en la app: el móvil pega el código),
  Supabase real.
Desbloquea / afecta: el paquete es el paso previo a la sync por eventos; RLS ya tiene banco de pruebas para lo online.
Pendiente / riesgos: lector de QR con la cámara en Capacitor; el clima es determinista por fecha, no real (sin API ni red).
```
