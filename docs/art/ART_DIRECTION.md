# Dirección de arte de la app (v0)

> Decidido por Claude con las skills de NK (concept → lore → art-direction → impeccable/anti-slop) mientras NK no estaba. Revisable.

## Concepto
**"Un dispositivo reparado donde vive alguien."** NKo no es una web con una mascota: es el sistema operativo de un handheld de los 90 que alguien rescató del Mercado de Chatarra y remendó con piezas de otros aparatos. La mascota vive dentro. Cada pantalla es un "módulo" de ese aparato (cuidado, cyberdeck, enfoque, red), con etiquetas de hardware, números de serie y cinta de reparación. High tech, low life, en tierno.

Gesto punk: la mascota "hackea" su propio dispositivo para ayudarte (pomodoro, tareas, hábitos): la tecnología usada para algo para lo que no fue diseñada.

## Tarjeta
- **Material**: plástico mate de handheld japonés 80-90 + paneles de laboratorio blanco clínico + cinta adhesiva y tornillos vistos. Nada de vidrio ni glassmorphism.
- **Luz**: emisiva de pantalla LCD (suave, desde dentro) sobre carcasa en penumbra. Sombras cortas y duras, nada de sombras difusas genéricas.
- **Ground** `#121416` (carcasa noche) · **Panel** `#1b1e21` · **Ink** `#e9ece8` (blanco clínico) · **Ink-2** `#9aa3a0`
- **Campos de color por módulo** (pasteles fríos apagados del lore): menta `#a9d4c1`, rosa empolvado `#e6c3c0`, azul hielo `#c5d8e3`, mostaza apagada `#e0c27a`. Cada módulo cambia el campo entero, no motas en botones.
- **Acento** = color de la especie (oso teal, hámster coral, nutria mostaza, mono lila, ajolote menta). Uno solo a la vez.
- **Display**: Bricolage Grotesque (variable; tiene un punto blando y raro que da ternura sin ser infantil) 56/36 px, tracking −0.03em, peso 700.
- **Texto**: Bricolage Grotesque 15-16 px, peso 400-500.
- **HUD**: Departure Mono (pixelada, OFL) para etiquetas, contadores, números de serie, en minúsculas y entre corchetes `[cuidado]`.
- **Textura**: rejilla de puntos de LCD muy tenue solo en la "pantalla" de la mascota. Nada sobre texto.
- **Composición**: la mascota domina (escena con parallax de 3 capas), HUD en las esquinas tipo etiqueta de hardware, retícula visible de 8 px. Asimetría suiza en paneles.
- **Radios** 4-6 px (piezas mecanizadas), bordes de 1 px, sin degradados morado-azul.
- **Movimiento**: física real (springs) para mirada, rebote, squash & stretch y arrastre. Nada de ease lineal ni bounces de plantilla. `prefers-reduced-motion` respetado.

## Referencias
- Interfaz minimalista de hardware japonés 80-90 (lore): etiquetas, serigrafía, botones físicos.
- Post MIT "The Meaning of Cyberpunk" (lore): negro + pasteles fríos, campo de color por sección.
- nk-dev.site (lore): etiquetas de terminal entre corchetes, UI en minúsculas.

## Tono
Minúsculas en la UI, casual, primera persona de la mascota, algo de humor seco. Cute, pero de herramienta profesional que usas a diario.
