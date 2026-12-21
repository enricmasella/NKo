# Mejora ronda 4

Rama: `feat/mejora-ronda-4` (sale de `feat/mejora-ronda-3`).

## Informe de cierre
```
Estado: COMPLETED
Hecho: Enfoque gana tres herramientas de uso diario: tarjetas de repaso con caja Leitner (5 compartimentos,
  1-2-4-9-30 días, importar "pregunta ; respuesta" por líneas, repaso con ficha que gira y teclas 1/2), diario de
  ánimo (un sello al día, una línea, 12 semanas y media semanal) y sonido de fondo generado con Web Audio (lluvia,
  ruido marrón, ventilador del CRT; opción de sonar solo durante el foco). Diseño: pestañas de archivador en una
  línea con flechas, tienda como balda con etiquetas de precio y dibujos por tipo, ficha técnica de la build,
  avisos arriba en móvil. Módulos precargados en ratos libres.
Archivos: packages/core/src/study.ts (+ test/study.test.ts), apps/web/src/modules/Cards.tsx, modules/Journal.tsx,
  components/AmbientBar.tsx, ambient.ts, components/tabs.ts, store.ts (cards, journal), save.ts (esquemas y paquete),
  modules/Focus.tsx, Shop.tsx, Deck.tsx, App.tsx (precarga), styles/app.css.
Validación: core 43/43, server 15/15, web 7/7 (fichas y diario manipulados se descartan). Typecheck web y desktop,
  validate:content, pnpm audit 0, Electron smoke. Playwright a 1440 y 390: crear mazo, repasar (acierto sube de caja,
  fallo vuelve al final), diario guardado, sonido enciende y apaga, sin errores. Giro de ficha p95 16,8 ms.
  anti-slop 18/18. Teclado y reduced-motion como en la ronda 3.
  Fotogramas de la habitación: p95 16,8 ms; aparecen 5-6 fotogramas de 33 ms al abrir el panel, igual que la rama
  de la ronda 3 medida en el mismo momento: es carga de la máquina, no regresión.
  No probado: el sonido de fondo con altavoces reales (headless no tiene salida de audio).
Desbloquea / afecta: la sync por eventos tendrá que llevar cards y journal (ya van en el paquete "Llévatela").
Pendiente / riesgos: las tarjetas no tienen editor ficha a ficha (se borran por mazo); el diario no exporta.
```
