# Diseño de juego — NKo

> Estado: **borrador v1** (2026-12-20). Números orientativos, se ajustan al probar.
>
> **Propiedad intelectual:** NKo se *inspira* en el género cyberpunk y en cómo juegos como Cyberpunk 2077 estructuran builds (atributos → árboles de ventajas, ranuras de implantes, hackeos con RAM). **Todos los nombres, objetos, personajes, ciudad y arte de NKo son originales.** No se copian nombres de ítems, perks, marcas, facciones ni personajes de ningún juego. Si alguien aporta contenido, debe ser original o libre.

NKo es a la vez:

1. **Mascota** (tamagotchi): la cuidas a diario, vive en tu escritorio y en tu móvil.
2. **Juego de estrategia con builds**: le pones implantes, eliges rama, equipas hacks.
3. **Modo historia**: campaña por capítulos en una ciudad original.
4. **Batallas con amigos**: PvP por turnos.

El tono es **cute + cyberpunk**: mascotas adorables con neón, cables y chrome. Nada gore.

---

## 1. El bucle

```
cuidar (hambre, energía, ánimo, mantenimiento)
   └─► la mascota está en forma ─► misiones / batallas
                                      └─► créditos, chatarra, planos, XP
                                              └─► taller: implantes, hacks, ropa
                                                      └─► build más fuerte ─► más historia y PvP
```

El cuidado **importa en combate**, pero no castiga de más: una mascota descuidada pelea peor, nunca muere.

| Stat de cuidado | Efecto en combate |
|---|---|
| Hambre → **Batería** | Energía al empezar la batalla. |
| Energía → **Descanso** | Si está agotada, empieza con menos acciones. |
| Ánimo → **Moral** | Probabilidad de crítico y de "turno de inspiración". |
| Higiene → **Mantenimiento** | Si está sucia, más probabilidad de *glitch* (fallo de un implante en ese turno). |

---

## 2. Atributos (5)

Cada nivel da **1 punto de atributo** y **1 punto de ventaja**. Atributos de 3 a 20. Cada atributo desbloquea su árbol de ventajas por umbrales (4, 9, 15, 20).

| Atributo | Qué sube | Rama asociada |
|---|---|---|
| **CHASIS** | Vida, armadura, daño cuerpo a cuerpo | Blindado |
| **PULSO** | Velocidad (orden de turno), esquiva, acciones extra | Relámpago |
| **CIRCUITO** | Capacidad de implantes, drones, reparación | Chapista |
| **SINAPSIS** | RAM máxima, potencia y coste de hacks | Glitcher |
| **TEMPLE** | Crítico, sigilo, resistencia a control | Sombra |

Un sexto atributo, **ECO**, se desbloquea en el modo historia (capítulo 4): ventajas raras que mezclan ramas.

## 3. Ramas (builds)

Cada rama es un árbol de ~12 ventajas: pasivas, activas y una **definitiva** al llegar a 20. Puedes mezclar dos ramas (*híbridos*), pero no llegar al máximo en todas.

| Rama | Fantasía | Ejemplos de ventajas (originales) |
|---|---|---|
| **Glitcher** | Hacker. Gana sin tocar al rival. | *Cola doble* (dos hacks por turno), *Reciclaje* (recupera RAM al matar un proceso enemigo), *Contagio* (un hack salta a otro objetivo). Definitiva: **Pantallazo** (el rival pierde su próximo turno entero). |
| **Blindado** | Tanque y golpes. | *Placas* (armadura por implantes de piel llenos), *Contragolpe*, *Imparable* (inmune a control 1 turno al bajar del 50 % de vida). |
| **Relámpago** | Velocidad y turnos extra. | *Doble paso*, *Esquiva perfecta* (al esquivar, contraataque gratis). Definitiva: **Overclock** (dos turnos seguidos, luego se calienta). |
| **Chapista** | Tecnología e implantes. | *Más carga* (+capacidad), *Dron ayudante*, *Autorreparación*, *Todo lleno* (bonus si todas las ranuras están ocupadas). |
| **Sombra** | Sigilo y críticos. | *Primer golpe* (crítico garantizado si atacas primero), *Camuflaje* (no puede ser objetivo de hacks 1 turno), *Marca*. |

**Builds de ejemplo** para probar el equilibrio: Glitcher puro, Blindado + Chapista (tanque de implantes), Relámpago + Sombra (asesino rápido), Glitcher + Sombra (hacker sigiloso), Chapista + Glitcher (drones y hacks).

---

## 4. Implantes

Cada implante ocupa una **ranura** y consume **carga** (la capacidad máxima depende de CIRCUITO y del nivel). Si te pasas de la carga, la mascota entra en **Sobrecarga**: más potencia, pero más *glitches* y baja la **Ternura** (ver 4.3).

### 4.1 Ranuras

| Ranura | Nº | Para qué sirve | Ejemplos (originales) |
|---|---|---|---|
| **Chip base** | 1 | Define el estilo de combate. Elige uno: **Deck** (hacks y RAM), **Turbo** (turnos extra), **Furia** (daño y armadura temporal). | *Deck Gatito v1*, *Turbo Colibrí*, *Furia Tostadora* |
| Cerebro | 3 | RAM, regeneración de RAM, enfriamiento | *Caché extra*, *Ventilador cerebral* |
| Ojos | 1 | Escaneo, precisión, ver debilidades | *Ojos lupa*, *Visor arcoíris* |
| Sistema nervioso | 3 | Reflejos, esquiva, iniciativa | *Nervios de fibra* |
| Circulación | 3 | Vida, curación, resistencia | *Bomba de batido*, *Corazón doble* |
| Piel | 3 | Armadura, resistencias | *Pelaje de malla*, *Escamas de neón* |
| Esqueleto | 2 | Vida máxima, carga extra | *Huesos de titanio* |
| Patas / piernas | 1 | Movimiento especial (salto, carrera, deslizarse) | *Muelles saltarines* |
| Brazos / garras | 1 | Arma integrada: cuchillas, cañón, látigo, puños | *Garras láser*, *Cañón de chuches* |
| Cola | 1 | Ranura propia de NKo: utilidad (escudo, ancla, antena) | *Cola antena*, *Cola escudo* |

### 4.2 Rareza y mejora

Común → Raro → Épico → Legendario → **Prototipo** (único, solo del modo historia). Se mejoran en el **Taller** con chatarra y planos. Los legendarios tienen un efecto único.

### 4.3 Ternura (el "coste humano", versión cute)

Cada implante resta **Ternura**. Mucha Ternura = la mascota es cariñosa, gana bonus de cuidado y frases bonitas. Poca Ternura = más poder pero se vuelve fría, glitchea y habla raro en el escritorio. Es la decisión central: **más máquina o más mascota**. Se recupera cuidándola y con objetos de cariño.

---

## 5. Hacks

- Se equipan en el **Deck** (4-6 huecos según rareza del deck).
- Cuestan **RAM**; la RAM se regenera un poco cada turno.
- **Cola**: puedes encadenar hacks; el siguiente en la cola cuesta menos.
- Categorías:

| Categoría | Qué hace | Ejemplos (originales) |
|---|---|---|
| **Info** | Revela, marca, prepara | *Ping-pong* (revela la build del rival), *Etiqueta* (+daño al marcado) |
| **Daño** | Daño directo o en el tiempo | *Chispazo*, *Sobrecalentar* (quemadura), *Virus pegajoso* |
| **Control** | Quita turnos o acciones | *Lag* (baja velocidad), *Pantalla azul* (aturdido), *Bucle* (repite su última acción) |
| **Defensa** | Contra-hacks | *Cortafuegos*, *Antivirus*, *Espejo* (devuelve el próximo hack) |
| **Definitivo** | Uno por batalla, muy caro | *Apagón*, *Reinicio forzoso* |

Los hacks y los implantes forman **sinergias** (p. ej. *Contagio* + *Virus pegajoso* = epidemia), que es donde está la gracia de las builds.

---

## 6. Combate

- **Por turnos**, 1 contra 1 (más adelante 2 contra 2). Orden por PULSO.
- Cada turno: **2 acciones** (atacar, hack, habilidad, objeto, defender).
- Motor **determinista** con semilla: mismas builds + misma semilla + mismas decisiones = mismo resultado. Vive en `packages/core` y se ejecuta igual en cliente y servidor.
- Batallas cortas: 3-6 minutos, pensadas para móvil.

## 7. Modo historia

- Ciudad original: **Nekópolis** (nombre provisional), dividida en distritos (mercado de chatarra, torres corporativas, el subsuelo de servidores, la playa de neón…).
- Por capítulos. Cada capítulo = mapa de nodos: **misión**, **diálogo**, **tienda**, **jefe**, **evento**.
- Las decisiones cambian el final y qué implantes *Prototipo* consigues.
- Diálogos escritos en **Ink** (lenguaje abierto de narrativa, con runtime JS) dentro de `packages/content/story/`.
- La historia se juega **offline**. La mascota de escritorio comenta lo que pasa en la historia ("aún pienso en ese jefe…").

## 8. Batallas con amigos

Dos modos:

1. **Asíncrono (primero)**: retas a un amigo y peleas contra su build controlada por una IA ("fantasma") con la estrategia que él configuró. No hace falta estar conectados a la vez. El servidor re-simula la pelea con la semilla para validar el resultado.
2. **En directo (después)**: los dos conectados, turnos por Supabase Realtime con tiempo por turno. El servidor valida cada acción.

Extras: ranking entre amigos, **ligas por temporadas**, torneos de amigos, apuestas de *chatarra* (nunca dinero real). Emparejamiento justo por **nivel de build** (suma de nivel + rareza de implantes).

## 9. Economía

| Moneda | Se gana | Se gasta |
|---|---|---|
| **Bits** (créditos) | Misiones, cuidado diario, batallas | Tienda: ropa, comida, implantes comunes |
| **Chatarra** | Desmontar implantes, misiones | Mejorar en el Taller |
| **Planos** | Jefes, logros, eventos | Fabricar raros y épicos |

Sin dinero real, sin anuncios, sin cajas de botín de pago. La tienda rota cada día.

## 10. Personalización estética

Separada de los stats (la ropa no da ventaja): colores de pelaje, luces de neón, ropa, gafas, pegatinas en los implantes, habitación/guarida.
