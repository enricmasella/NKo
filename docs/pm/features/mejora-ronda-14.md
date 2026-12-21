# Mejora ronda 14

Estado: COMPLETED
Hecho: «Tu semana» arriba de Estadísticas: foco, tareas hechas, hábitos, ánimo y sueño de los últimos 7 días contra los 7 anteriores,
con un consejo concreto de la mascota (lo que más ha bajado manda). Se calcula en el aparato; no guarda datos nuevos.
La tetera de la habitación 3D es ahora un tetsubin (puntitos en relieve, asa, aro dorado), en `scripts/room3d/tetsubin.py`.
Archivos: `packages/core/src/study.ts` (`weekReview`), `packages/core/test/review.test.ts`, `apps/web/src/modules/Study.tsx`,
`styles/app.css`, `scripts/room3d/{tetsubin.py,build_room.py}`, `public/room/room.glb`.
Validación: tests 56+15+17, typecheck, anti-slop 18/18, e2e a 1440 y 390, teclado 3D y SVG.
Pendiente: radio y libros siguen siendo propios.
