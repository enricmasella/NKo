# Mejora ronda 21 · historia con cinemáticas y peleas dentro

Estado: **COMPLETED** (2026-12-22).

## Hecho
- **Guion por planos** (`packages/content/scripts/story.py`): 32 escenas y 123 planos en los tres capítulos, con reparto (Rin, Pip, Número 7…), gestos, expresiones, cámara y efectos. Mismos nodos y decisiones que antes: las partidas guardadas siguen valiendo.
- **Escenas** (`modules/Tale.tsx`): pantalla completa con barras de cine, tarjeta de capítulo, entradas y salidas andando, texto que se escribe con voz, decisiones, recompensas (el implante se ve puesto) y final. Se puede saltar, salir y seguir otro día.
- **Peleas dentro**: se abren solas y al ganar la escena continúa. Seis decisiones dan ventaja en alguna pelea; los jefes hablan a media vida; si pierdes, el siguiente intento empieza con ayuda.
- **Dificultad**: el Gran Chatarrero era casi imposible a su nivel (0-1 %). Ahora los jefes rondan el 40-60 % leyendo sus golpes con una build normal.
- Portada nueva del módulo; la tienda enseña «volver a la historia» si vas por una parada de compras.
- `validate.ts` comprueba reparto, pelajes y decisiones del guion.

## Validación
- Pruebas 72 + 15 + 31 y contenido validado. Los tres capítulos jugados de principio a fin con un robot (1440 y 390 px) sin errores.
- Simulación de cada pelea de la historia con una build normal: entre 200 combates por rival.
- Sin probar: teléfono real, ni una persona jugándola entera.
