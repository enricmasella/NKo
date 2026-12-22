# Mejora ronda 16 · fluidez y uso diario

Estado: COMPLETED
Hecho:
- Combate: los retratos ya no se animan (se pintan una vez) y entran de uno en uno. Antes la sección se quedaba a 30 fps.
- 3D: la posición de las etiquetas se calcula al cargar, no en cada fotograma. En táctil, menos píxeles y sombras más ligeras;
  el nivel de calidad que aguanta el aparato se recuerda 14 días (`nko:3d`). La mascota no se repinta si está fuera de cuadro.
- «Tu día»: nota con el plan, lo que vence, lo atrasado, avisos y cuenta atrás. Sale sola la primera vez que abres por la mañana,
  solo si hay algo; se pide escribiendo «hoy» en apuntar.
- Tareas que se repiten (cada día, entre semana, cada semana), también desde apuntar («regar cada semana»). Lista de tareas rehecha.
- Transiciones: fuera el «abriendo…» entre secciones; las etiquetas esperan a que la cámara vuelva.
- Seguridad: un paquete «Llévatela» manipulado podía hincharse al descomprimir y llenar la memoria; ahora se corta a 4 MB.
Archivos: `core/src/{focus,study}.ts`, `web/src/{App,quick,save,store}`, `components/{Brief,Pet,Quick,Room3D}.tsx`, `room3d/post.ts`,
`modules/{Focus,Battle,Style,Onboarding}.tsx`, `styles/app.css`.
Validación: tests 61+15+22, typecheck, `pnpm audit --prod` 0, anti-slop 18/18, contraste, desbordes a 360/390/1440, teclado 3D y SVG,
e2e de nota y repetición. Build de producción a 1440: ningún fotograma de más de 33 ms al recorrer las secciones.
Móvil emulado con la CPU 4 veces más lenta: p95 17-33 ms, picos sueltos de 50-100 ms.
No probado: móvil real (la emulación no frena la gráfica).
