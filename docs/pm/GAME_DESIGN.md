# Diseño de juego — NKo

> Estado: **borrador v2** (2026-12-20). Números orientativos, se ajustan al probar.
>
> **Nombres:** NKo usa el vocabulario **real del género cyberpunk** (netrunner, cyberware, cyberdeck, ICE, smartlink…) y términos reales de informática para los hacks. Lo que es **marca o invención concreta de Cyberpunk 2077 / Cyberpunk RED** (nombres de implantes, fabricantes, ciudad, facciones, moneda) no se usa. Ver el [glosario con semáforo](#11-glosario-y-riesgo-de-nombres).

NKo es a la vez:

1. **Mascota** (tamagotchi): la cuidas a diario, vive en tu escritorio y en tu móvil.
2. **Juego de estrategia con builds**: cyberware, rol (netrunner, solo…), hacks.
3. **Modo historia**: campaña por capítulos en una ciudad original.
4. **Batallas con amigos**: PvP por turnos.

Tono **cute + cyberpunk**: mascotas adorables con neón, cables y chrome. Nada gore.

## 0. Mascotas

Al empezar eliges una de **5 especies**: **oso, hámster, nutria, mono o ajolote**. Todas empiezan sin cyberware y todas pueden llevar cualquier implante. Cada especie tiene un rasgo visual propio y un pequeño bonus de sabor (por definir en el equilibrado). Referencias en [`../art/PETS.md`](../art/PETS.md).

---

## 1. El bucle

```
cuidar (hambre, energía, ánimo, mantenimiento)
   └─► la mascota está en forma ─► misiones / batallas
                                      └─► créditos, chatarra, planos, XP
                                              └─► cyberdoc: cyberware, hacks, ropa
                                                      └─► build más fuerte ─► más historia y PvP
```

| Stat de cuidado | Efecto en combate |
|---|---|
| Hambre → **Batería** | Energía al empezar la batalla. |
| Energía → **Descanso** | Si está agotada, empieza con menos acciones. |
| Ánimo → **Moral** | Probabilidad de crítico y de "turno de inspiración". |
| Higiene → **Mantenimiento** | Si está sucia, más probabilidad de *glitch* (fallo de un implante ese turno). |

Una mascota descuidada pelea peor, pero nunca muere.

---

## 2. Atributos (5)

Cada nivel da **1 punto de atributo** y **1 punto de perk**. Atributos de 3 a 20; cada uno desbloquea perks por umbrales (4, 9, 15, 20).

| Atributo | Qué sube | Rol asociado |
|---|---|---|
| **Cuerpo** (BODY) | Vida, armadura, daño cuerpo a cuerpo, aguante del cyberware | Solo |
| **Reflejos** (REF) | Velocidad (orden de turno), esquiva, acciones extra | Street Samurai |
| **Técnica** (TECH) | Capacidad de cyberware, drones, reparación | Techie |
| **Inteligencia** (INT) | RAM, potencia y coste de hacks | Netrunner |
| **Temple** (COOL) | Crítico, sigilo, resistencia a control | Ghost |

Un sexto atributo, **ECO**, se desbloquea en el modo historia (capítulo 4): perks raros que mezclan roles.

## 3. Roles (builds)

Cada rol es un árbol de ~12 perks (pasivos, activos y una **habilidad de rol** al llegar a 20). Puedes mezclar dos roles (*híbridos*), pero no llegar al máximo en todos.

| Rol | Fantasía | Perks de ejemplo |
|---|---|---|
| **Netrunner** | Hacker de la Red. Gana sin tocar al rival. | *Cola de ejecución* (dos hacks por turno), *Recolector de basura* (recupera RAM al cerrar un proceso enemigo), *Propagación* (un worm salta a otro objetivo). Habilidad: **Kernel panic** (el rival pierde su próximo turno entero). |
| **Solo** | Mercenario de combate y tanque. | *Blindaje subdérmico al máximo*, *Contragolpe*, *Imparable* (inmune a control 1 turno al bajar del 50 % de vida). |
| **Street Samurai** | Velocidad, cuchillas, turnos extra. | *Doble paso*, *Esquiva perfecta* (al esquivar, contraataque gratis). Habilidad: **Overdrive** (dos turnos seguidos, luego se sobrecalienta). |
| **Techie** | Ingeniero: cyberware, drones, gadgets. | *Más capacidad*, *Dron de apoyo*, *Autorreparación*, *Full chrome* (bonus si todas las ranuras están ocupadas). |
| **Ghost** | Infiltrador: sigilo y críticos. | *Primer golpe* (crítico garantizado si atacas primero), *Camuflaje óptico* (no puede ser objetivo de hacks 1 turno), *Marcado*. |

**Roles de apoyo (más adelante, no de combate):** **Fixer** (mejores precios y misiones en la tienda), **Medtech** (curación y objetos de cuidado), **Nomad** (visitas a amigos y viajes por la ciudad).

**Builds de ejemplo** para equilibrar: Netrunner puro, Solo + Techie (tanque de cyberware), Street Samurai + Ghost (asesino rápido), Netrunner + Ghost (hacker sigiloso), Techie + Netrunner (drones y hacks).

---

## 4. Cyberware

Cada implante ocupa una **ranura** y consume **capacidad** (depende de Técnica y del nivel). Si te pasas, la mascota entra en **sobrecarga**: más potencia, más *glitches* y baja la **Ternura** (ver 4.3).

### 4.1 Ranuras (sistemas del cuerpo)

| Sistema | Nº | Para qué sirve | Ejemplos (nombres genéricos) |
|---|---|---|---|
| **Sistema operativo** | 1 | Define el estilo de combate. Uno de tres: **Cyberdeck** (hacks y RAM), **Speedware** (reflejos acelerados, turnos extra), **Overdrive** (daño y armadura temporal). | *Cyberdeck Mk.I*, *Speedware de neuroboost*, *Overdrive de combate* |
| Córtex frontal | 3 | RAM, regeneración de RAM, enfriamiento | *Ampliación de RAM*, *Coprocesador*, *Acelerador sináptico* |
| Sistema ocular | 1 | Escaneo, precisión, debilidades | *Cyberópticos*, *Visión térmica*, *Zoom óptico* |
| Sistema nervioso | 3 | Reflejos, esquiva, iniciativa | *Reflejos cableados*, *Neuroboost*, *Estabilizador nervioso* |
| Sistema circulatorio | 3 | Vida, curación, resistencia | *Biomonitor*, *Segundo corazón*, *Sangre sintética* |
| Sistema inmune | 2 | Resistencia a hacks y a estados | *Cortafuegos neural*, *Filtro de toxinas* |
| Sistema tegumentario (piel) | 3 | Armadura y resistencias | *Blindaje subdérmico*, *Piel de malla*, *Placas dérmicas* |
| Esqueleto | 2 | Vida máxima, capacidad extra | *Huesos de titanio*, *Columna reforzada* |
| Manos | 2 | Precisión, interacción | *Smartlink*, *Dedos-herramienta* |
| Brazos | 1 | Arma integrada | *Cuchillas de antebrazo*, *Monofilamento* (látigo), *Brazos hidráulicos*, *Lanzador de antebrazo* |
| Piernas | 1 | Movimiento especial | *Tendones reforzados* (doble salto), *Propulsores de tobillo* |
| **Cola** | 1 | Ranura propia de NKo: utilidad | *Cola antena*, *Cola escudo*, *Cola cable* (hackeo físico) |

### 4.2 Rareza y mejora

Común → Raro → Épico → Legendario → **Prototipo** (único, del modo historia). Se mejoran en el **cyberdoc** con chatarra y planos.

### 4.3 Ternura (el "coste humano", versión cute)

Cada implante resta **Ternura**. Mucha Ternura = cariñosa, bonus de cuidado y frases bonitas. Poca = más poder, pero se vuelve fría, glitchea y habla raro en el escritorio. Decisión central: **más máquina o más mascota**. Se recupera cuidándola.

---

## 5. Hacks

- Se cargan en el **cyberdeck** (4-6 huecos según su rareza).
- Cuestan **RAM**, que se regenera un poco cada turno.
- **Cola**: puedes encadenar hacks; el siguiente cuesta menos.
- Nombres sacados de la **informática real**:

| Tipo | Qué hace | Hacks |
|---|---|---|
| **Reconocimiento** | Revela y prepara | *Ping* (revela la build del rival), *Port scan* (ve sus debilidades), *Sniffer* (ve su próxima acción), *Keylogger* (copia su último hack) |
| **Daño** | Daño directo o en el tiempo | *Exploit*, *Buffer overflow*, *Worm* (daño por turno que se propaga), *Logic bomb* (explota a los 2 turnos) |
| **Control** | Quita turnos o acciones | *DDoS* (baja velocidad), *Blue screen* (aturdido), *Ransomware* (bloquea un implante hasta que pague RAM), *Spoofing* (ataca a un aliado o a sí mismo) |
| **Defensa** | Contra-hacks | *Firewall*, *ICE* (daña al que te hackea), *Honeypot* (atrae el próximo hack), *Antivirus* (limpia estados) |
| **Definitivo** | Uno por batalla | *Zero-day* (ignora todas las defensas), *Rootkit* (controlas su próximo turno) |

Las sinergias entre hacks, cyberware y perks son lo que hace interesantes las builds (p. ej. *Worm* + *Propagación* = epidemia).

---

## 6. Combate

- **Por turnos**, 1 contra 1 (más adelante 2 contra 2). Cada ronda son 2 o 3 **cruces**: la acción 1 de uno contra la 1 del otro, etc. Dentro de un cruce manda la velocidad.
- **Triángulo**: rápido corta al cargado, cargado rompe la guardia, guardia devuelve el rápido. Los hacks atraviesan la guardia.
- **Intención**: siempre se ve la primera acción que prepara el rival; con 10 de inteligencia, dos; si está escaneado, todas.
- **Impulso** (0-3): se gana al ganar cruces, con críticos y esquivas. Con 3 se puede hacer el **remate** de la especie, que no se para ni se esquiva.
- **Medallas** por rival: ganar, acabar con más de media vida y usar un remate. La primera vez dan 15 créditos cada una.
- Motor **determinista** con semilla en `packages/core`, igual en cliente y servidor.
- Batallas de 3-6 minutos, pensadas para móvil.

## 7. Modo historia

- Ciudad original: **Nekópolis** (provisional), por distritos: mercado de chatarra, torres corporativas, subsuelo de servidores, playa de neón…
- Por capítulos; cada capítulo es un mapa de nodos: misión, diálogo, tienda, jefe, evento.
- Las decisiones cambian el final y qué cyberware Prototipo consigues.
- El guion se escribe por planos en `packages/content/scripts/story.py` (genera `chapters.json` y `cast.json`). Se juega offline, a pantalla completa, con las peleas dentro.
- Algunas decisiones dan ventaja en una pelea concreta (impulso, firewall o ver lo que prepara el rival) y cambian planos y finales.
- Si pierdes una pelea de la historia, la siguiente la empiezas con ayuda.
- La mascota de escritorio comenta la historia.

## 8. Batallas con amigos

1. **Asíncrono (primero)**: peleas contra el "fantasma" de tu amigo (su build + estrategia configurada). El servidor re-simula con la semilla para validar.
2. **En directo (después)**: turnos por Supabase Realtime con tiempo por turno.

Ranking entre amigos, ligas por temporadas, torneos, apuestas de chatarra (nunca dinero real). Emparejamiento por nivel de build.

## 9. Economía

| Moneda | Se gana | Se gasta |
|---|---|---|
| **Créditos** | Misiones, cuidado diario, batallas | Tienda: ropa, comida, cyberware común |
| **Chatarra** | Desmontar cyberware, misiones | Mejoras en el cyberdoc |
| **Planos** | Jefes, logros, eventos | Fabricar raros y épicos |

Sin dinero real, sin anuncios, sin cajas de botín de pago.

## 10. Personalización estética

Separada de los stats: colores de pelaje, luces de neón, ropa, gafas, pegatinas en el cyberware, guarida.

---

## 11. Glosario y riesgo de nombres

🟢 se usa · 🟡 se usa con aviso · 🔴 no se usa (marca o invención concreta de un juego)

| Término | Estado | Nota |
|---|---|---|
| cyberware, cyberdeck, ICE, la Red, chrome, daemon | 🟢 | Vocabulario general del género (Gibson y otros). |
| Solo, Techie, Fixer, Medtech, Nomad | 🟢 | Palabras comunes en inglés. |
| Street Samurai, Ghost | 🟢 | Arquetipos comunes del género. |
| Smartlink, blindaje subdérmico, reflejos cableados, monofilamento | 🟢 | Implantes genéricos usados en muchos juegos y novelas. |
| Ping, Exploit, DDoS, Worm, Rootkit, Zero-day… | 🟢 | Informática real. |
| Body, Reflexes, Tech, Intelligence, Cool | 🟢 | Palabras comunes. |
| **Netrunner** | 🟡 | Muy usado en el género, pero **R. Talsorian Games registró "NETRUNNER" como marca** (también para videojuegos). Se usa como nombre de rol dentro del juego, nunca en el nombre, logo ni marketing de NKo. Si algún día molesta, se cambia por *Runner* o *Decker*. |
| **Quickhack** | 🟡→🔴 | Término inventado por Cyberpunk 2077. Usamos **hack**. |
| Ripperdoc | 🟡→🔴 | Invención de Cyberpunk 2020. Usamos **cyberdoc**. |
| Ciberpsicosis | 🔴 | Concepto propio de Cyberpunk. Nuestro equivalente es **Ternura**. |
| Edgerunner | 🔴 | Título de serie / marca. |
| Sandevistan, Kerenzikov, Mantis Blades, Gorilla Arms, Berserk (como SO), Relic | 🔴 | Nombres concretos de Cyberpunk 2077. Equivalentes: Speedware, Cuchillas de antebrazo, Brazos hidráulicos, Overdrive, ECO. |
| Night City, Arasaka, Militech, Kiroshi, eddies | 🔴 | Lugares, empresas y moneda de Cyberpunk. |
| "Cyberpunk" en el nombre o logo de NKo | 🔴 | CD Projekt tiene la marca registrada. Describir NKo como "estilo cyberpunk" en el texto sí es normal. |
