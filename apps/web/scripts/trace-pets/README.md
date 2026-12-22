# trace-pets

Calca las hojas de referencia (`docs/art/ref`) por capas de color (paso 1 y 2) y corta cada mascota en piezas con su anatomía (paso 3).

```
npm i --no-save potrace sharp
node build.cjs [especie]        # 1. calca (deja los dibujos en src/pets)
node otter.cjs                  #    recolorea la nutria (solo hay hoja del pelaje base)
python smooth.py "../../src/pets/*.json"   # 2. quita los escalones del borde; después, copiar el resultado a traced/
cd ../.. && python scripts/trace-pets/rig.py [especie]   # 3. traced/ → src/pets (por piezas) y src/components/pet/shape.json
```

- `traced/` es el original: el paso 3 se puede repetir las veces que haga falta sin volver a calcar.
- `src/pets/*.json` lo lee `components/Pet.tsx`; las medidas para ropa y cyberware están en `components/pet/anatomy.ts`.
- Para revisar el resultado: `#gallery=acc`, `#gallery=cyber`, `#gallery=mix`, `#gallery=act` en desarrollo.
