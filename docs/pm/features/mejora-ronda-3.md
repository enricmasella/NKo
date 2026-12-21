# Mejora ronda 3

Rama: `feat/mejora-ronda-3` (sale de `feat/mejora-ronda-2`).

## Modelo de amenazas: paquete "Llévatela" / QR y partidas guardadas

Qué se protege: la partida de la persona (mascota, apuntes, agenda) y la app (que no se rompa ni ejecute nada ajeno).
Qué no: que alguien haga trampas con **su propia** partida. Es un juego local y de código abierto: el estado local
es suyo. Lo competitivo (PvP online) lo valida el servidor (Edge Function `battle`, RLS).

| Amenaza | Vía | Mitigación | Estado |
|---|---|---|---|
| Paquete manipulado para romper la app o inyectar contenido | QR/código de otra persona | Prefijo y versión `NKOGO1.`, tamaño ≤200 KB comprimido y ≤4 MB descomprimido (anti zip-bomb), Zod sobre la mascota, lista blanca de claves, listas validadas elemento a elemento, rivales con las reglas del juego (`parseGhost`). React escapa todo el texto y la CSP no permite scripts en línea | hecho, con tests |
| Repetición (replay): volver a aplicar un paquete viejo y pisar progreso | reusar un código o una foto del QR | id aleatorio por paquete y lista de los últimos 50 aplicados; aviso si el paquete ya se usó, si la mascota local tiene más progreso (nivel/xp) o si el paquete tiene >24 h o fecha futura. La persona decide; antes de aplicar siempre se guarda copia | hecho, con tests |
| Duplicar la mascota en dos aparatos | enviar y no marcar | el origen la marca "fuera" (`location`) y no la muestra ni en el escritorio. Sin servidor no se puede impedir del todo; la sync por eventos lo resolverá | aceptado |
| Ingeniería social: "pega este código" | mensajes | el paquete solo contiene datos de juego; nunca credenciales ni tokens (la sesión de Supabase no viaja) | hecho |
| Fuga de datos por el QR | foto del QR en pantalla | contiene apuntes y agenda: se avisa en la UI de que viajan; el QR solo se genera bajo demanda | hecho |
| Datos en la URL | historiales, referers | el paquete nunca va en la URL; Open-Meteo se llama sin credenciales ni referer | hecho |
| Partida local manipulada o corrupta | localStorage, importar archivo | Zod al cargar; si la mascota no es válida, copia en `nko:v1:backup` y bienvenida; listas filtradas; importar archivo ≤2 MB y copia previa | hecho, con tests |
| Prototype pollution | claves `__proto__` en JSON | `JSON.parse` + spread crean propiedades propias, no tocan el prototipo; Zod descarta tipos inesperados | revisado |
| Ubicación del tiempo real | geolocalización | opt-in, redondeo a 0,1° (~11 km) antes de salir del aparato, no se guarda (solo el resultado), Android solo ubicación aproximada, Electron solo para `app://nko` | hecho |
| Cámara del lector de QR | permisos | en Android el escáner de Google no pide permiso de cámara a la app; en web la imagen no sale del aparato y la cámara se apaga al cerrar | hecho |

## Informe de cierre
(se rellena al cerrar la ronda)
