# trace-pets

Calca las hojas de referencia (`docs/art/ref`) por capas de color y genera `src/pets/<especie>-<pelaje>.json`.

```
npm i --no-save potrace sharp
node build.cjs [especie]
node otter.cjs   # recolorea la nutria (solo hay hoja del pelaje base)
```

Después de calcar, `python smooth.py "../../src/pets/*.json"` (una sola vez) quita los escalones del borde, que se notan en los planos cortos.
