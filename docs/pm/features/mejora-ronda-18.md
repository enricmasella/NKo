# Mejora ronda 18 · personalizar la mascota, buscar e instalador

Estado: COMPLETED
Hecho:
- Mascota: color de ojos (5 además del negro), marca en la mejilla (pecas, corazón, estrella, tirita, rayas), tinte para cada prenda
  (6 colores; no toca los LED ni los contornos) y hasta 8 conjuntos guardados con miniatura. Al vestirse da un saltito y la prenda se posa.
- Buscar: al escribir en «apuntar» salen tareas, apuntes, avisos, cuenta atrás, diario y tarjetas. Sin tildes ni mayúsculas; flechas e intro.
- Icono propio (el oso a la luz del farol) en la web, la bandeja, la ventana y el instalador. Antes la bandeja salía vacía: faltaba el PNG.
- Instalador de Windows (`pnpm --filter @nko/desktop dist`): sale `NKo Setup 0.1.0.exe` (118 MB) y la versión portable (107 MB).
- Seguridad: conjuntos, tintes y marcas se validan al cargar o recibir; un conjunto no regala ropa que no tienes. `NKO_SMOKE` ya no hace nada
  en la app empaquetada (podía escribir una captura donde dijera una variable de entorno).

Archivos: `look.ts`, `search.ts`, `components/{Pet,PetStage,Quick,color}.ts(x)`, `modules/{Style,Study}.tsx`, `store.ts`, `save.ts`, `styles/app.css`,
`scripts/icon/`, `public/icon-*.png`, `apps/desktop/{assets/,package.json,src/main.ts}`.
Validación: tests 65+15+31, typecheck, anti-slop 18/18, contraste, desbordes, teclado. App empaquetada y portable con perfil aparte: arrancan en
4 s y 12 s, con 3D, mascota de escritorio y sin errores.
No probado: ejecutar el instalador (instalaría NKo en el PC de NK), móvil real.
Pendiente: el instalador no va firmado, así que Windows avisará de «editor desconocido» (firmar cuesta dinero, decisión de NK).
