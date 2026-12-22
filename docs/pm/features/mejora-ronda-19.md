# Mejora ronda 19 · accesorios y cyberware integrados

Estado: **COMPLETED** (2026-12-22). Criterios de revisión en `docs/pm/REVIEW.md`.

## Hecho
- **Mascota por piezas**: `scripts/trace-pets/rig.py` corta los 25 dibujos (cola, torso, piernas, brazos, cabeza, orejas). `components/Pet.tsx` se ha reescrito; el dibujo paramétrico antiguo ya no existe.
- **Cara** (`pet/Face.tsx`): 15 expresiones, parpadeo de verdad, mirada, boca que habla y mastica.
- **16 accesorios** (`pet/Wear.tsx`): cada uno sigue las medidas de su especie. Las chaquetas recolorean la silueta del cuerpo y llevan mangas; las orejas salen por delante del gorro; nada tapa los ojos.
- **12 ranuras de cyberware** (`pet/Cyber.tsx`) según las láminas 21-25: brazos, manos, piernas y cola son miembros de metal. La rareza da el tono. En el ajolote el sistema operativo enciende las branquias.
- **11 gestos** (`pet/acts.ts`): andar, saludar, animar, puñetazo, patada, guardia, hackear, señalar, comer, hablar y caer. La de escritorio ya anda con las piernas y levanta los brazos al cogerla.
- **Tienda**: cada implante se ve puesto en tu mascota y se puede probar en la habitación.
- Auditoría como usuario nuevo: pestañas de Foco a la vista, un solo formato de precio, Estilo en 4 pestañas, textos claros y primeros pasos.

## Validación
- Pruebas 65 + 15 + 31, typecheck, `pnpm audit --prod` sin vulnerabilidades.
- Vistos en hojas de control: accesorios, cyberware, combinaciones, gestos y ánimos en las 5 especies, y los 25 colores. En vivo: habitación de día y de noche, planos cortos, combate, 390 px y ventana de escritorio en el navegador.
- Teclado, contraste y desbordes sin fallos nuevos.
- Sin probar: teléfono real; el instalador sigue siendo el de la ronda 18.

## Desbloquea
Ronda 20 (peleas) y 21 (historia): `act`, `actKey`, `dir` y `mien` en `Pet` son la base de sus animaciones.

## Pendiente
- En la patada, la cadera deja ver un poco el corte de la pierna en algunas especies (dura unas décimas).
