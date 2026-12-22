# NKo

Mascota virtual **cute cyberpunk** estilo tamagotchi, **gratuita y de código abierto**, que también es un juego de estrategia con builds, modo historia y batallas con amigos.

- 🖥️ En el PC vive suelta por tu escritorio, pasea y te habla.
- 📱 En el móvil la cuidas cuando no estás en casa.
- 🔄 Es la misma mascota en los dos: se sincroniza.
- 🐾 Visita a las mascotas de tus amigos, hazles regalos y juega con ellas.
- 🎩 Personalízala con ropa y accesorios de la tienda (moneda del juego, sin dinero real).

> Estado: en desarrollo. Ya se puede jugar en el navegador y en el escritorio (Windows): cuidado, estudio, implantes, combate e historia. La app de móvil está sin probar en un dispositivo real, y la sincronización y el juego con amigos en línea aún no tienen servidor. El detalle está en [`STATE.md`](docs/pm/STATE.md).

## Cómo arrancarla

Necesitas Node.js y pnpm.

```bash
pnpm install
pnpm dev        # en el navegador, http://localhost:5173
pnpm desktop    # en el escritorio, con pnpm dev abierto en otra terminal
```

Más información: [`ARCHITECTURE.md`](docs/pm/ARCHITECTURE.md), [`GAME_DESIGN.md`](docs/pm/GAME_DESIGN.md) y [`ROADMAP.md`](docs/pm/ROADMAP.md).

## Licencia

Código bajo [MIT](LICENSE).
