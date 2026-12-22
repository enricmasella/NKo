# Mejora ronda 17 · personalización y clima

Estado: COMPLETED
Hecho:
- Clima en la ventana 3D: lluvia, nieve o niebla (solo existía en la habitación SVG). El sol baja y la luz se enfría.
- Personalizar: madera (cedro, fresno, nogal, ébano), luz (la de tu hora o fija: mañana, tarde, noche) y color del monitor.
  Al decorar la cámara se aparta para ver toda la habitación. Cambiar la luz es un paso del día a cámara rápida, no un corte.
- Metas de la semana por asignatura o proyecto, con una marca de por dónde deberías ir hoy; la mascota lo celebra una vez.
- Escritorio: escondida en la bandeja, la app deja de dibujar (antes seguía a 30 fps); los temporizadores no se tocan.
- Seguridad: la apariencia guardada o recibida en un paquete se valida entera (`cleanLook`); metas validadas con Zod.
- Abrir una sección ya no rehace la luz ni la vista de la ventana.

Archivos: `components/room3d/{weather,shots}.ts`, `components/Room3D.tsx`, `look.ts`, `modules/{Style,Study}.tsx`, `store.ts`, `save.ts`,
`core/src/focus.ts`, `apps/desktop/src/{main.ts,preload.cjs}`, `styles/app.css`.
Validación: tests 65+15+25, typecheck, anti-slop 18/18, contraste, desbordes, teclado 3D y SVG. Electron con perfil aparte: carga con 3D,
0 dibujos escondida, mascota de escritorio bien, navegación y peticiones externas bloqueadas.
No probado: instalador `.exe`, móvil real, ubicación real para el clima.
