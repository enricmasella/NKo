# Mejora ronda 22 · mejor cuidado

Estado: **COMPLETED** (2026-12-22). NK pide parar las rondas después de esta.

## Hecho
- **Panel de cuidado**: el título dice qué le pasa y el botón principal lo resuelve.
- **Comer** (`modules/CareScene.tsx`): se le arrastra la comida a la boca o se toca; mastica y opina. Cada mascota tiene una comida favorita y otra que no le gusta, y se descubren probando.
- **Baño**: se frotan las manchas, sale espuma y se aclara. Admite jabón normal, espuma iónica o nanobots.
- **Juegos**: «que no caiga» y «lluvia de croquetas», con récord. Créditos con tope de 45 al día.
- **Vínculo** (`packages/core/src/bond.ts`): cinco niveles, sube con el cuidado con tope diario; desde el 2 guarda un regalo al día y saluda al volver.
- Tres decorados más (`bano`, `patio`, `mesa`) y dibujo propio de cada provisión (`components/ItemArt.tsx`), también en la tienda.
- Corregido: un estilo de la ronda 21 rompía las barras de estado de la app.

## Validación
- Pruebas 75 + 15 + 31. Las tres escenas jugadas de principio a fin con un robot en 1440 y 390 px, sin errores.
- Contraste, desbordes y teclado (frotar, moverse y salir) comprobados.
- Con la CPU frenada 4 veces, frotar pierde algún fotograma; los juegos van a unos 60 fps.
- Sin probar: teléfono real ni una persona jugándolo. El instalador sigue siendo el de la ronda 18.
