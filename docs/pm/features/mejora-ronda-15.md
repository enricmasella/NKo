# Mejora ronda 15 · diseño cinematográfico

Estado: COMPLETED
Hecho: revisión de diseño de todo el proyecto, pedida por NK («a nivel cinematográfico»). Mascotas 2D y paleta DOSI intactas.
- Habitación 3D: la cámara está dentro (plano bajo, tipo Ozu) y la escena llena la pantalla: paredes que siguen, techo, galería.
  Luz por horas (amanecer, día, atardecer, noche con farol y luna), sol por la ventana con la celosía en el tatami, haces, polvo,
  oclusión, desenfoque, bloom, viñeta. Vista de la ventana en capas (antes salía boca abajo, igual que el pergamino).
- Un plano de cámara por sección (`room3d/shots.ts`); en el móvil el objeto queda encuadrado sobre la hoja (antes no se veía).
- Bienvenida: caja 3D en penumbra; al sellar se enciende el farol, la cámara se acerca y funde.
- Paneles: cabecera de una línea, reloj de foco a todo el ancho, rivales con retrato, dojo iluminado, distritos panorámicos, tema de noche.
- Foco en marcha: la habitación baja la luz y queda el reloj grande en la escena.
- Móvil: raíl de secciones abajo; arrastrar para mirar alrededor.
- Escritorio: sombra en el suelo aparte del cuerpo, luz por horas, entra cayendo.
- Mascotas: contornos alisados (`scripts/trace-pets/smooth.py`).
Archivos: `components/Room3D.tsx`, `components/room3d/{light,shots,post,set}.ts`, `components/District.tsx`, `App.tsx`, `Overlay.tsx`,
`modules/{Onboarding,Focus,Battle,Story,…}.tsx`, `styles/app.css`, `src/pets/*.json`, `tests/light.test.ts`.
Validación: tests 56+15+20, typecheck, anti-slop 18/18, contraste ≥4,5:1 en todas las secciones y pestañas de día y de noche,
teclado 3D y SVG, movimiento reducido, sin WebGL. En el PC de NK: p50 16,7 ms y p95 16,7 en reposo a 1440, 1920 y móvil emulado;
algún fotograma suelto de 50-100 ms al abrir combate por primera vez (se montan los retratos).
No probado: móvil real, ventana de Electron con el nuevo montaje (el overlay sí, en navegador).
Pendiente / riesgos: en gráficas flojas baja calidad por pasos (desenfoque → resolución → color) antes de volver a la SVG; falta verlo en una.
