# Mejora ronda 5

Rama: `feat/mejora-ronda-5` (sale de `feat/mejora-ronda-4`).

## Informe de cierre
```
Estado: COMPLETED
Hecho: más personalización (tetera, potos colgante y cintas de casete en la habitación; pergamino de luna y hierba;
  zabuton bajo la mascota en añil, bermellón o matcha; collar suzu, gafas de leer y boina en la tienda). Día a día:
  cuentas atrás para exámenes y entregas, con la más cercana (≤14 días) en la cabecera; las fichas se editan una a
  una. La habitación se valida al cargar (valores desconocidos vuelven al de serie). Pestaña activa siempre visible.
Archivos: look.ts (ROOM_CHOICES, cleanRoom, cojín), components/Room.tsx (Teapot, Pothos, Tapes, pergamino luna),
  components/PetStage.tsx (Zabuton), components/Pet.tsx (suzu, gafas-redondas, boina), content shop.json (+3),
  packages/core/src/study.ts (cuentas atrás, editCard) + tests, store.ts, save.ts, modules/Study.tsx (Countdowns),
  modules/Cards.tsx (DeckEditor), modules/Style.tsx, App.tsx (aviso en cabecera), styles/app.css.
Validación: core 44/44, server 15/15, web 8/8. Typecheck web y desktop, validate:content (23 ítems), audit 0,
  Electron smoke. Playwright 1440 y 390: habitación con todo puesto, habitación manipulada vuelve a valores válidos sin
  errores, cuentas atrás y edición de fichas guardan bien, flujos de las rondas 3-4 sin errores. anti-slop 18/18.
  Fotogramas p95 16,8 ms; los 3-6 fotogramas de 33 ms al abrir el panel no son tareas largas (Long Animation Frames
  vacío): es el raster por software del navegador sin GPU de las pruebas, y la rama anterior da lo mismo.
Pendiente / riesgos: el aviso de la cabecera abre Enfoque en la pestaña reloj, no en agenda.
```
