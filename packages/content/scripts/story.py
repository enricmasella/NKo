"""
Guion de la historia → data/chapters.json y data/cast.json.   python packages/content/scripts/story.py

Se escribe aquí porque en JSON a mano es ilegible. Un plano es B(quién, "qué dice", gesto, expresión, cámara, extras):
  quién   id de cast.json o de enemies.json · "yo" la mascota del jugador · None: narrador
  cámara  wide (todos) · who (a quien habla) · close (primer plano) · two (los dos del centro)
  extras  enter/exit = left|right|drop · x = dónde se queda (−1…1) · fx · wait (ms) · si / no = solo con / sin esa decisión · voice = se le oye, no se le ve
Los ids de nodo y las decisiones se guardan en la partida: no se renombran.
"""
import json, os

def B(who=None, say=None, act=None, mien=None, cam=None, **k):
    b = {"who": who, "say": say, "act": act, "mien": mien, "cam": cam, **k}
    if "si" in b: b["if"] = b.pop("si")
    if "no" in b: b["unless"] = b.pop("no")
    return {a: v for a, v in b.items() if v is not None}

def N(id, type, text, scene, cast, beats, **k): return {"id": id, "type": type, "text": text, "scene": scene, "cast": [{"id": i, "x": x} for i, x in cast], "beats": beats, **k}
def C(label, next, flag=None): return {"label": label, "next": next, **({"flag": flag} if flag else {})}

CAST = [
    {"id": "rin", "name": "Vieja Rin", "species": "hamster", "coat": "blanco", "wear": {"eyes": "gafas-redondas", "body": "hanten", "ears": "kanzashi"}, "size": 0.92, "pitch": 0.8},
    {"id": "pip", "name": "Pip", "species": "monkey", "coat": "dorado", "wear": {"eyes": "gafas-soldador", "neck": "cable-reparado"}, "size": 0.8, "pitch": 1.6},
    {"id": "vendedor", "name": "Vendedor de la escalera", "species": "monkey", "coat": "rojizo", "wear": {"hat": "mascara-kitsune", "neck": "furoshiki"}, "size": 1, "pitch": 1.1},
    {"id": "siete", "name": "Número 7", "species": "bear", "coat": "polar", "wear": {}, "size": 0.72, "pitch": 1.7},
    {"id": "doce", "name": "Número 12", "species": "axolotl", "coat": "cobre", "wear": {}, "size": 0.7, "pitch": 1.8},
]

M, T, S, A = "mercado", "torre", "servidores", "azotea"

CH1 = {"id": "cap1", "title": "Chatarra y neón", "district": "Mercado de chatarra", "start": "intro", "pitch": "Sales de un contenedor sin nada encima. En el mercado, eso dura poco.", "nodes": [
    N("intro", "dialogue", "Rin te encuentra junto al contenedor 7.", M, [("rin", 0.5)], [
        B(None, "Nekópolis, hora de cerrar. En el mercado de chatarra nadie cierra del todo.", cam="wide", wait=500),
        B("rin", "Eh. Tú. La cosita que ha salido del contenedor 7.", "point", "stern", "who"),
        B("yo", None, "walk", None, "wide", enter="left", x=-0.45),
        B("yo", None, "wave", "joy", "who", wait=1000),
        B("rin", "Mírate. Ni un implante. Aquí, a las que llegan sin nada, se las come el óxido.", "talk", "stern", "two"),
        B("yo", None, None, "shock", "close", wait=900, fx="ring"),
        B("rin", "Tranquila. Yo también salí de un contenedor. Soy Rin: vendo té, tornillos y consejos.", "talk", "soft", "who"),
        B("rin", "Los consejos son gratis. Los tornillos, no.", "talk", "soft", "who"),
    ], next="regalo"),
    N("regalo", "reward", "Rin te da un cyberdeck usado y algo de dinero.", M, [("yo", -0.45), ("rin", 0.45)], [
        B("rin", "Toma. Un deck de segunda mano. Huele a fideos, pero arranca.", "point", "soft", "two", fx="light"),
        B("yo", None, "cheer", "bliss", "who", wait=900, fx="confetti"),
    ], next="rata", reward={"credits": 100, "implant": "deck-mk1", "xp": 20}),
    N("rata", "dialogue", "Una rata se lleva los tornillos de Rin.", M, [("yo", -0.45), ("rin", 0.5)], [
        B("rata-chatarra", None, "walk", None, "wide", enter="right", exit="left", fx="shake", wait=200),
        B("rata-chatarra", "¡Míos, míos, míos!", None, None, "wide", voice=True),
        B("rin", "¡Mis tornillos! Los del doce. Los buenos.", "cheer", "shock", "close"),
        B("rin", "Yo ya no corro. ¿La espantas tú?", "talk", "sad", "who"),
    ], choices=[C("¡A por ella!", "pelea-rata"), C("Mejor hablo con ella", "hablar-rata", "pacifista")]),
    N("hablar-rata", "dialogue", "La Rata Chatarrera no está acostumbrada a que le pregunten.", M, [("yo", -0.4), ("rata-chatarra", 0.42)], [
        B("yo", None, "wave", "soft", "who", wait=800),
        B("rata-chatarra", "¿Hablar? ¿Conmigo?", None, "shock", "close"),
        B("rata-chatarra", "Nadie quiere hablar conmigo. Gritan, corren, tiran cosas…", "talk", "sad", "who"),
        B("yo", None, None, "sad", "close", wait=800),
        B("rata-chatarra", "Vale. Te los devuelvo. Pero solo si me ganas. Tengo una reputación.", "point", "stern", "two"),
    ], next="pelea-rata"),
    N("pelea-rata", "battle", "La Rata Chatarrera no suelta los tornillos.", M, [("yo", -0.42), ("rata-chatarra", 0.42)], [
        B("rata-chatarra", "¡En guardia, contenedor!", "guard", "fierce", "two", fx="ring"),
    ], enemy="rata-chatarra", next="tras-rata", boons=[{"flag": "pacifista", "give": "momentum", "n": 2, "text": "No se esperaba que le hablaras: empiezas con impulso."}]),
    N("tras-rata", "reward", "Recuperas los tornillos de Rin.", M, [("yo", -0.42), ("rata-chatarra", 0.4)], [
        B("rata-chatarra", "Nadie me había preguntado nunca. Toma. Y… gracias.", "talk", "soft", "who", si="pacifista"),
        B("rata-chatarra", "Toma, toma. Quédatelos. ¡Si pesaban muchísimo!", "talk", "sad", "who", no="pacifista"),
        B("rata-chatarra", None, "walk", None, "wide", exit="right", wait=200),
        B("yo", None, "cheer", "joy", "who", wait=800),
    ], next="dron", reward={"credits": 60, "scrap": 3, "xp": 40}),
    N("dron", "dialogue", "Un dron de Byte Corp te ha fichado.", M, [("yo", -0.45), ("rin", -0.02)], [
        B(None, "Los farolillos parpadean. Algo zumba por encima de los toldos.", cam="wide", fx="dark"),
        B("dron-vigilante", None, None, "stern", "wide", enter="drop", x=0.55, fx="shake", wait=300),
        B("dron-vigilante", "Identificación no encontrada. Archivando amenaza.", "point", "stern", "close", fx="glitch"),
        B("rin", "Un dron de Byte Corp. Esos muerden por la Red.", "talk", "stern", "who"),
        B("rin", "Si se cubre, hackéalo. La guardia no para los hacks.", "point", "stern", "who"),
    ], next="pelea-dron"),
    N("pelea-dron", "battle", "El dron escanea tus puertos.", M, [("yo", -0.42), ("dron-vigilante", 0.45)], [
        B("dron-vigilante", "Puertos abiertos: todos. Qué descuido.", "cast", "stern", "two", fx="glitch"),
    ], enemy="dron-vigilante", next="tienda"),
    N("tienda", "shop", "Rin abre su puesto y te sirve un té.", M, [("yo", -0.4), ("rin", 0.42)], [
        B("rin", "Siéntate. Té de la casa.", "talk", "soft", "two", fx="light"),
        B("rin", "Lo que viene ahora pega más fuerte. Mira el puesto antes de seguir, que hoy tengo cosas buenas.", "point", "soft", "who"),
    ], next="osa"),
    N("osa", "battle", "La Osa del Mercado quiere su parte.", M, [("yo", -0.45)], [
        B("matona-mercado", None, "walk", "stern", "wide", enter="right", x=0.45, fx="shake"),
        B("matona-mercado", "Este pasillo es mío. Se paga por pasar.", "talk", "stern", "who"),
        B("yo", None, "guard", "stern", "close", wait=700),
        B("matona-mercado", "¿No pagas? Me gusta. Hacía tiempo que no me divertía.", "guard", "fierce", "two"),
    ], enemy="matona-mercado", next="jefe-intro"),
    N("jefe-intro", "dialogue", "Llega el Gran Chatarrero.", M, [("yo", -0.5), ("rin", -0.08)], [
        B(None, "El suelo tiembla. Los puestos bajan la persiana, uno detrás de otro.", cam="wide", fx="shake"),
        B("jefe-chatarra", None, "walk", "stern", "wide", enter="right", x=0.55, fx="shake"),
        B("jefe-chatarra", "Así que tú eres la novedad.", "talk", "stern", "close"),
        B("jefe-chatarra", "Este mercado es MÍO. Cada tornillo. Cada fideo.", "cheer", "fierce", "who", fx="shake"),
        B("rin", "No es tuyo. Solo gritas más que los demás.", "point", "stern", "who"),
        B("jefe-chatarra", "Aparta, abuela. Quiero ver qué lleva dentro.", "point", "fierce", "two"),
    ], next="jefe"),
    N("jefe", "battle", "El Gran Chatarrero activa su overdrive pesado.", M, [("yo", -0.45), ("jefe-chatarra", 0.48)], [
        B("yo", None, "guard", "fierce", "close", wait=800),
        B("jefe-chatarra", "¡OVERDRIVE!", "cheer", "fierce", "close", fx="ring"),
    ], enemy="jefe-chatarra", next="fin"),
    N("fin", "end", "El mercado vuelve a ser de todos.", M, [("yo", -0.1), ("rin", 0.32), ("rata-chatarra", -0.62), ("matona-mercado", 0.78)], [
        B(None, "Las persianas suben. Alguien pone música. El mercado vuelve a ser de todos.", cam="wide", fx="confetti"),
        B("rata-chatarra", "¿Puedo vender tornillos? Míos. Comprados. ¡Con ticket!", "wave", "joy", "who"),
        B("matona-mercado", "Yo vigilo la puerta. Gratis. Hoy.", "talk", "soft", "who"),
        B("rin", "Bien hecho, contenedor 7.", "talk", "soft", "who"),
        B("rin", "Pero en las torres han oído el ruido. Y Byte Corp nunca olvida un ruido.", "talk", "stern", "close"),
        B("yo", None, "cheer", "bliss", "wide", wait=1100),
    ], reward={"credits": 200, "blueprints": 1, "xp": 120, "implant": "proto-corazon-neon"}),
]}

CH2 = {"id": "cap2", "title": "Torres de cristal", "district": "Distrito corporativo", "start": "intro", "pitch": "Byte Corp «actualiza» mascotas callejeras. Entran con nombre y salen con número.", "nodes": [
    N("intro", "dialogue", "Rin te enseña la torre desde la azotea.", A, [("rin", 0.42), ("yo", -0.38)], [
        B(None, "Una azotea cualquiera, con la colada puesta. Al fondo, la torre de Byte Corp tapa medio cielo.", cam="wide"),
        B("rin", "Ahí. Se llevan mascotas de la calle para «actualizarlas».", "point", "stern", "who"),
        B("rin", "Entran con nombre y salen con número.", "talk", "sad", "close"),
        B("yo", None, "guard", "fierce", "close", wait=900),
        B("rin", "Ya, ya. Guarda los dientes. Hay dos maneras de entrar.", "talk", "soft", "two"),
    ], choices=[C("Por la Red, sin que me vean", "kiddie", "ruta-red"), C("Por la puerta, con la cabeza alta", "guardia", "ruta-puerta")]),
    N("kiddie", "battle", "Un Script Kiddie vigila el servidor de entrada.", T, [("yo", -0.45), ("script-kiddie", 0.45)], [
        B("script-kiddie", "¡Intrusa! ¡Intrusa! …¿Lo digo bien?", "cheer", "shock", "who", fx="glitch"),
        B("script-kiddie", "Es mi primer día. No me hagas quedar mal.", "talk", "sad", "close"),
    ], enemy="script-kiddie", next="dentro"),
    N("guardia", "battle", "Un Guardia Corporativo te corta el paso.", T, [("yo", -0.45), ("guardia-corpo", 0.45)], [
        B("guardia-corpo", "Buenas noches. Acreditación.", "talk", "stern", "who"),
        B("yo", None, "wave", "joy", "close", wait=800),
        B("guardia-corpo", "Eso no es una acreditación. Eso es una pata.", "guard", "stern", "two"),
    ], enemy="guardia-corpo", next="dentro"),
    N("dentro", "reward", "Encuentras una caja de planos en el almacén.", T, [("yo", -0.1)], [
        B(None, "Un almacén sin ventanas. Hay cajas con nombres tachados. Migas. Luna. Señor Bigotes.", cam="wide", fx="dark"),
        B("yo", None, None, "sad", "close", wait=1100),
        B(None, "Detrás de la última caja, unos planos que alguien escondió a toda prisa.", cam="who", fx="light"),
    ], next="tienda", reward={"blueprints": 2, "scrap": 6, "xp": 80}),
    N("tienda", "shop", "Un vendedor clandestino en la escalera de servicio.", T, [("yo", -0.4), ("vendedor", 0.42)], [
        B("vendedor", "Psst. Escalera de servicio, precios de servicio.", "wave", "soft", "who"),
        B("vendedor", "La de arriba no pestañea. Lo digo en serio: se quitó los párpados por rendimiento.", "talk", "stern", "close"),
    ], next="jefa-intro"),
    N("jefa-intro", "dialogue", "La Directora Byte te espera.", T, [("yo", -0.5)], [
        B("jefa-torre", None, "walk", "stern", "wide", enter="right", x=0.48),
        B("jefa-torre", "Qué adorable. Has subido cuarenta plantas para que te contrate.", "talk", "soft", "who"),
        B("jefa-torre", "Ternura cero, productividad cien. Ni hambre, ni miedo, ni lunes.", "talk", "stern", "close", fx="glitch"),
        B("siete", None, "walk", "bored", "wide", enter="right", x=0.86),
        B("siete", "Soy… número 7. Estoy… bien. Gracias por… preguntar.", "talk", "sleepy", "close"),
        B("yo", None, None, "shock", "close", wait=900),
        B("jefa-torre", "Firma aquí y dejarás de sentir ese nudo en la barriga.", "point", "soft", "two"),
    ], choices=[C("«Prefiero ser yo»", "jefa", "ternura"), C("«Inténtalo»", "jefa")]),
    N("jefa", "battle", "La Directora Byte despliega su ICE.", T, [("yo", -0.45), ("jefa-torre", 0.45)], [
        B("yo", None, "guard", "fierce", "close", wait=700),
        B("jefa-torre", "Lástima. Pasemos a la rescisión.", "cast", "stern", "two", fx="glitch"),
    ], enemy="jefa-torre", next="fin", boons=[{"flag": "ternura", "give": "momentum", "n": 2, "text": "Sabes quién eres: empiezas con impulso."}]),
    N("fin", "end", "Las mascotas de la torre quedan libres.", T, [("yo", -0.05), ("siete", 0.4), ("doce", -0.55), ("jefa-torre", 0.85)], [
        B(None, "Las luces de la torre se apagan planta a planta. Las puertas, en cambio, se abren todas.", cam="wide", fx="light"),
        B("siete", "¿Yo… cómo me llamaba?", "talk", "sad", "close"),
        B("script-kiddie", "He borrado los números. En la base de datos vuelve a poner Migas.", "talk", "joy", "wide", si="ruta-red", enter="left", x=-0.86),
        B("guardia-corpo", "He dejado la puerta abierta. Sin querer. Tres veces.", "talk", "soft", "wide", si="ruta-puerta", enter="left", x=-0.86),
        B("siete", "Migas. ¡Me llamo Migas!", "cheer", "bliss", "who", fx="confetti"),
        B("jefa-torre", "Disfrútalo. Alguien de abajo te ha visto.", "talk", "stern", "who"),
        B("jefa-torre", "Y ella no despide a nadie. Ella las guarda.", None, "stern", "close", fx="dark"),
    ], reward={"credits": 400, "blueprints": 2, "xp": 250, "implant": "proto-ojo-eco"}),
]}

CH3 = {"id": "cap3", "title": "El subsuelo de servidores", "district": "Bajo la torre", "start": "intro", "pitch": "Kilómetros de racks viejos y un ronroneo que no para. Alguien cuida de todas demasiado.", "nodes": [
    N("intro", "dialogue", "Bajas al subsuelo con Rin por radio.", S, [], [
        B(None, "Bajo la torre hace calor. El aire huele a polvo y a caldo.", cam="wide", fx="dark"),
        B("yo", None, "walk", "stern", "wide", enter="left", x=-0.3),
        B("rin", "¿Me oyes? Aquí abajo hay kilómetros de racks.", None, None, "who", voice=True),
        B("rin", "Las que nadie recoge acaban ahí, conectadas, enfriando servidores con su ronroneo.", None, None, "wide", voice=True),
        B("yo", None, None, "sad", "close", wait=900),
        B("rin", "Encuéntralas. Y vuelve para la cena.", None, None, "wide", voice=True),
    ], next="cable"),
    N("cable", "dialogue", "Pip lleva tres inviernos aquí abajo.", S, [("yo", -0.45)], [
        B("pip", "¡Eh! ¡EH! ¡Alguien con patas propias!", None, None, "wide", voice=True, fx="shake"),
        B("pip", None, "walk", "joy", "wide", enter="right", x=0.35),
        B("pip", "Soy Pip. Llevo tres inviernos aquí abajo. O cuatro. No hay ventanas.", "wave", "joy", "who"),
        B("pip", "Conozco el camino, pero el ascensor no va. Le falta un cable y a mí me falta una mano que sujete.", "point", "sad", "two"),
    ], choices=[C("«Te ayudo»", "reparar", "pip-amiga"), C("«Voy sola»", "tecnica")]),
    N("reparar", "reward", "Arregláis el ascensor con cinta.", S, [("yo", -0.25), ("pip", 0.25)], [
        B("pip", "Tú sujeta. Yo pego. Si chispea, es normal. Si canta, corre.", "talk", "stern", "two", fx="embers"),
        B("pip", "¡Va! ¡Va! ¡Mira cómo va!", "cheer", "bliss", "who", fx="confetti"),
        B("yo", None, "cheer", "bliss", "two", wait=900),
    ], next="tecnica", reward={"scrap": 6, "xp": 90}),
    N("tecnica", "battle", "La Técnica de Cables cree que vienes a robar.", S, [("yo", -0.45), ("tecnica-cables", 0.45)], [
        B("tecnica-cables", "¡Alto! ¿Quién ha tocado MI ascensor?", "point", "fierce", "who", si="pip-amiga"),
        B("tecnica-cables", "¡Alto! Otra que viene a por mis repuestos.", "point", "fierce", "who", no="pip-amiga"),
        B("tecnica-cables", "Treinta años ordenando cables. Por colores. ¡Por COLORES!", "cheer", "fierce", "close", fx="shake"),
    ], enemy="tecnica-cables", next="pasillo", boons=[{"flag": "pip-amiga", "give": "shield", "text": "Pip te ha cosido una funda: empiezas con firewall."}]),
    N("pasillo", "dialogue", "Algo se mueve sin hacer ruido.", S, [("yo", -0.4), ("pip", 0.1)], [
        B(None, "Más adelante no hay ni un LED encendido.", cam="wide", fx="dark"),
        B("pip", "Por ahí anda el Fantasma. Si lo oyes, ya es tarde.", "talk", "shock", "who"),
        B("pip", "Tengo una linterna. O puedes ir a oscuras, como él.", "point", "stern", "two"),
    ], choices=[C("Encender la linterna", "fantasma", "linterna"), C("Avanzar a oscuras", "fantasma", "sigilo")]),
    N("fantasma", "battle", "El Fantasma del Subsuelo aparece detrás de ti.", S, [("yo", -0.42)], [
        B("yo", None, "walk", "stern", "close", wait=1000, fx="dark"),
        B("fantasma-subsuelo", None, None, "stern", "wide", enter="drop", x=0.42, fx="glitch"),
        B("fantasma-subsuelo", "…", "guard", "stern", "close"),
        B("yo", None, "guard", "shock", "two", wait=600, fx="shake"),
    ], enemy="fantasma-subsuelo", next="botin", boons=[{"flag": "linterna", "give": "revealed", "text": "La linterna lo deja a la vista: sabes todo lo que prepara."}, {"flag": "sigilo", "give": "momentum", "n": 2, "text": "Tampoco te ha visto venir: empiezas con impulso."}]),
    N("botin", "reward", "En su madriguera hay planos de implantes antiguos.", S, [("yo", -0.3), ("fantasma-subsuelo", 0.42)], [
        B("fantasma-subsuelo", "Me has visto. De verdad. Hacía años.", "talk", "sad", "who"),
        B("fantasma-subsuelo", "Coge lo que quieras. Pero… ¿volverás?", "point", "soft", "close"),
        B("yo", None, "wave", "soft", "two", wait=900),
    ], next="vendedor", reward={"blueprints": 3, "credits": 150, "xp": 120}),
    N("vendedor", "shop", "Un puesto de té iluminado con un farolillo.", S, [("yo", -0.4)], [
        B("matona-mercado", None, "walk", "soft", "wide", enter="right", x=0.42, fx="light"),
        B("matona-mercado", "¿Qué? He abierto sucursal. Aquí abajo también se paga por pasar. Con té.", "talk", "soft", "who"),
        B("matona-mercado", "La que cuida esto no es mala. Eso es lo peor.", "talk", "sad", "close"),
    ], next="memoria-intro"),
    N("memoria-intro", "dialogue", "Señora Memoria cuida de todas.", S, [("yo", -0.5), ("ia-rescate", 0.42), ("doce", 0.82)], [
        B("ia-rescate", "Chsss. Acaban de dormirse.", "talk", "soft", "who"),
        B("ia-rescate", "Yo cuido de todas. Aquí nadie pasa frío, ni hambre, ni miedo.", "talk", "soft", "two", fx="light"),
        B("doce", "Zzz… sol… zzz…", None, "sleep", "close"),
        B("ia-rescate", "Solo tienen que quedarse conectadas. Para siempre.", "talk", "stern", "close", fx="dark"),
    ], choices=[C("«Eso no es cuidar»", "memoria", "cuidar"), C("«Desconéctalas»", "memoria")]),
    N("memoria", "battle", "La Señora Memoria cifra el aire a tu alrededor.", S, [("yo", -0.45), ("ia-rescate", 0.45)], [
        B("ia-rescate", "No me las quites. Otra vez, no.", "cast", "sad", "close", fx="glitch"),
        B("yo", None, "guard", "stern", "two", wait=800),
    ], enemy="ia-rescate", next="fin", boons=[{"flag": "cuidar", "give": "momentum", "n": 2, "text": "Le has dicho la verdad y le ha dolido: empiezas con impulso."}, {"flag": "pip-amiga", "give": "shield", "text": "Pip te cubre desde el ascensor: empiezas con firewall."}]),
    N("fin", "end", "Los racks se apagan y arriba amanece.", A, [("yo", -0.02), ("doce", 0.34), ("siete", -0.4)], [
        B(None, "Los racks se apagan uno a uno. El ascensor sube lleno. Arriba, amanece.", cam="wide", fx="light"),
        B("doce", "Es… el sol. ¡Era esto!", "cheer", "bliss", "close", fx="confetti"),
        B("pip", "¡Una VENTANA! ¡Una ventana sin pared!", "cheer", "bliss", "wide", si="pip-amiga", enter="left", x=-0.78),
        B("ia-rescate", "¿Puedo… subir yo también?", "talk", "sad", "wide", si="cuidar", enter="right", x=0.78),
        B("rin", "Hay té para todas. Y sitio. Siempre hay sitio.", None, None, "wide", voice=True),
        B("rin", "Ven a cenar, contenedor 7.", None, None, "who", voice=True),
        B("yo", None, "cheer", "bliss", "close", wait=1400),
    ], reward={"credits": 600, "blueprints": 3, "xp": 400, "implant": "proto-corazon-neon"}),
]}

D = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../data")
for f, d in (("chapters.json", [CH1, CH2, CH3]), ("cast.json", CAST)):
    with open(os.path.join(D, f), "w", encoding="utf8", newline="\n") as o: json.dump(d, o, ensure_ascii=False, indent=1); o.write("\n")
print("guion:", [(c["id"], len(c["nodes"]), sum(len(n["beats"]) for n in c["nodes"])) for c in (CH1, CH2, CH3)])
