# Mejora ronda 13

Estado: COMPLETED
Hecho: habitación en 3D (día/noche, sombras, paralaje, etiquetas siempre visibles, flechas de teclado, personalización), con planta,
suculenta, tatami y madera de cedro reales de Poly Haven (CC0) entonados a la paleta DOSI. Mascotas recalcadas sin motas. Apuntar rápido
(Ctrl+K o «/»). Indicadores en horizontal con número. Pase anti-slop.
Archivos: `scripts/room3d/build_room.py` (base), `public/room/room.glb` (+ `CREDITS.md`), `components/Room3D.tsx`, `components/Room.tsx`
(elige 3D o SVG), `quick.ts` + `components/Quick.tsx`, `scripts/trace-pets/trace.cjs`, `pets/*.json`, `styles/app.css`, `index.html` (CSP).
Validación: tests 53+15+17, typecheck, anti-slop 18/18, e2e (teclado 3D y SVG, flujos de rondas anteriores), 239 fotogramas con GPU sin
ninguno de más de 33 ms. No probado: GPU de móvil real.
Pendiente / riesgos: los retoques con Poly Haven se hicieron en Blender en directo; para rehacerlos tras `build_room.py` hay que importar
`potted_plant_02`, `potted_plant_04`, `tatami_mat` y `japanese_cedar_planks` (ver CREDITS). Tetera, radio y libros siguen siendo propios.
