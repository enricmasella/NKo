# Mejora ronda 20 · mejores peleas

Estado: **COMPLETED** (2026-12-22).

## Hecho
- **Reglas** (`packages/core/src/combat.ts`): cruces por ronda, triángulo rápido / cargado / guardia, impulso y remate por especie. Cada línea del registro lleva `fx` (objetivo, daño, etiquetas, vida e impulso) para dibujarla sin leer el texto. La guardia vale aunque el rival sea más rápido (antes no servía si ibas detrás). Vida ×1,45.
- **Pantalla propia** (`modules/Fight.tsx`): a pantalla completa, con presentación, cámara, golpes, hacks, escudos, plano del remate, final y resultado. Se ve qué prepara el rival y qué pasará con tu respuesta. Teclado completo, saltar y velocidad ×2.
- **Decorados** (`scripts/scenes/build_scenes.py`): dojo, mercado, torre, servidores y azotea, modelados por código en Blender y guardados en `public/scenes` (unos 270 KB en total). Los usa también la historia.
- **`src/stage`**: `Set` (decorado con cámara y profundidad), `fx` (efectos en un lienzo) y `sfx` (sonidos generados).
- **Rivales**: ropa, pelaje, frases, sitio y forma de pelear; dos nuevos (Corredora de Azoteas y Maestro Bao). Tres medallas por rival.
- La mascota y la habitación 3D se paran mientras se pelea.

## Validación
- Pruebas de `core`: 72, con el triángulo, el impulso, la intención y que leer al rival gana más que el automático (86 % contra 50 %). Matriz de builds puras entre el 46 % y el 59 %.
- Pelea completa en 1440, 1024 y 390 px, con teclado, contraste ≥ 4,5, sin desbordes y con animación reducida.
- Sin probar: teléfono real; sonido escuchado por una persona.

## Afecta
- `verifyBattle` da otro resultado que antes: servidor y cliente deben ir con la misma versión de `core` (aún no hay servidor en producción).
