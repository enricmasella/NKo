# Mejora ronda 19 · accesorios y cyberware integrados

Estado: **PARTIAL** (2026-12-21). Criterios de revisión en `docs/pm/REVIEW.md`.

## Hecho
- Auditoría como usuario nuevo: pestañas de Foco a la vista, tienda con probador y un solo formato de precio, Estilo en 4 pestañas, textos más claros y primeros pasos con recompensa (`FirstSteps.tsx`).
- `scripts/trace-pets/rig.py`: corta los 25 dibujos en piezas (cola, torso, piernas, brazos, cabeza, orejas) desde `scripts/trace-pets/traced/`.
- `src/components/pet/`: `anatomy.ts` (medidas por especie), `Face.tsx` (ojos, boca, expresiones), `Wear.tsx` (16 accesorios), `Cyber.tsx` (12 ranuras).

## A medias
Lo de `src/components/pet/` compila, pero **no está conectado ni se ha visto dibujado**. La app sigue usando `Pet.tsx` y los dibujos de la ronda 18, así que los accesorios y el cyberware se ven igual que antes.

## Cómo seguir
1. Desde `apps/web`: `python scripts/trace-pets/rig.py` regenera `src/pets/*.json` en formato por piezas. Rompe el `Pet.tsx` actual (lee `layers`), así que va junto con el paso 2. Para volver atrás: copiar `traced/*.json` a `src/pets/`.
2. Reescribir `components/Pet.tsx` con las mismas props y `Stagger`. Escala: viewBox `-10 -10 220 220`, `k=min(184/(bot-top), 214/w)`, `tx=100-w*k/2`, `ty=191-bot*k`; cuerpo ×1.12/0.93 alrededor de (100,191) (hámster 1.1/0.95).
3. Orden de capas: sombra, cola, torso, piernas, ropa y cyberware del torso, brazos (manga y metal dentro de su grupo), piedra de la nutria, cuello, cabeza, cara, cyberware de cabeza, gafas, gorro, orejas, lo que va encima de las orejas.
4. Adaptar `Overlay.tsx` (caminar), `scripts/icon/make.cjs` (leer de `traced/`) y el README de `trace-pets`.
5. Revisar en `#gallery` (`=acc&n=0..3`, `=cyber&n=0..2`, `=mix`, `=mood`, `=coats:…`) las 5 especies y sus colores, y luego habitación, combate y escritorio.

## Validación
- Typecheck y pruebas de la web en verde (31/31).
- Sin probar: los arreglos de la auditoría en pantalla (PC y 390 px), contraste, teclado, fluidez y anti-slop. Artefacto e instalador siguen en la ronda 18.

## Después
Ronda 20 peleas · ronda 21 historia con cinemáticas y peleas dentro · ronda 22 cuidado.
