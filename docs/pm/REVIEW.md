# Criterios de revisión de cada ronda

Base que se aplica en todas las rondas de mejora (desde la 19). Los marcó NK; lo de abajo son sus ejemplos convertidos en comprobaciones, no una lista cerrada.

## 1. Lo que puede descuadrar

Se mira con hojas de contacto, no de memoria: **5 especies × sus colores × cada pieza**, a tamaño grande y al tamaño real.

- **Accesorios y cyberware**: encaje (sigue la forma de esa cabeza o ese cuerpo), escala, solapes, orden de capas (orejas y pelo por delante o por detrás), luz y grosor de línea iguales que la mascota.
- **Combinaciones**: gorro + orejas, gafas + ocular, bufanda + chaqueta, marca + rubor, modo foco + gorro.
- **Poses**: parpadeo, dormida, salto, mirada, arrastrada por el escritorio, golpe en combate.
- **Sitios**: habitación (de día y de noche), planos cortos, combate, escritorio, miniaturas, bienvenida.
- **Resto de la app**: alineación, textos cortados, estados vacíos, nombres largos, 360 px, noche, movimiento reducido, sin WebGL.

## 2. Profundizar antes que añadir

Cada ronda mejora algo que ya existe hasta que se note: peleas, cuidado, historia (animaciones, cinemáticas, peleas dentro de la historia), personalización, uso diario. Una función nueva solo entra si hace falta para eso o si resuelve algo del día a día.

## 3. Lo de siempre

- **Legible e intuitivo** para alguien que la abre por primera vez.
- **Seguridad**: todo lo que entra (partidas, paquetes, códigos, enlaces) se valida; nada de secretos en el cliente.
- **Animaciones fotograma a fotograma**: tira de fotogramas de cada animación nueva; sin cortes, sin parpadeos, con movimiento reducido.
- **Fluidez**: ningún fotograma por encima de 33 ms en el PC de NK al abrir secciones; móvil emulado con la CPU 4 veces más lenta.
- **Que no parezca hecho por IA**: anti-slop 18/18 y ojo crítico.
- **Nada infantil**: cute, pero cuidado y útil.

## 4. Cierre

Tests, typecheck, contraste, desbordes, teclado; informe en `features/mejora-ronda-N.md`; rama propia, sin tocar `main`; artefacto actualizado.
