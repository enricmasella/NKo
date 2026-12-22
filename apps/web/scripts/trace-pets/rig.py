"""
Convierte el calco de cada mascota (traced/<especie>-<pelaje>.json, una pila de colores) en un muñeco articulado por piezas:
cola, piernas, torso, brazos, cabeza y orejas, cada una con su contorno, su relleno y sus sombras.

  python scripts/trace-pets/rig.py            (todas)      python scripts/trace-pets/rig.py bear    (una especie)

Qué hace, en este orden:
 1. Pinta el calco en una rejilla de etiquetas (un número por color).
 2. Limpia: los tonos intermedios que dejó el suavizado de la lámina (astillas finas junto a las líneas) pasan a línea o a relleno.
 3. Quita el fondo que quedó atrapado (entre las branquias, dentro de la cola, entre mano y cola).
 4. Corta por piezas con los polígonos de PARTS (unidades del calco del primer pelaje de cada especie; los demás se escalan).
 5. Completa lo que cada pieza tapa (el costado bajo el brazo, la barriga bajo la piedra) para que al moverla no queden huecos.
 6. Vuelve a trazar cada pieza en curvas suaves y mide el cráneo (ancho a cada altura) para que la ropa se ajuste.

Solo necesita numpy y opencv.
"""
import glob, json, os, re, sys
import cv2
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
SRC, OUT = os.path.join(HERE, "traced"), os.path.join(HERE, "../../src/pets")
S = 1.5            # píxeles por unidad del calco
OPEN = 5.2         # radio (unidades): lo más fino que esto es una astilla
OPEN_DARK = 11     # los tonos casi tan oscuros como la línea solo cuentan como color si forman una mancha grande (parches del panda)
BLEED = 16         # cuánto se mete una pieza por debajo de la que tiene encima
BASE = {"bear": "pardo", "hamster": "dorado", "otter": "marron", "monkey": "marron", "axolotl": "leucistico"}


# Los cinco monos son el mismo dibujo con otros colores: se usa el calco más limpio (marrón) y se cambia la paleta.
#            línea      cara       pelaje     sombra     oscuro     sombra de cara  dedos   brillo
MONKEY = {
    "marron":   ("#371d17", "#eeceae", "#bc8860", "#8f6753", "#614133", "#caa793", "#a58a7f", "#cfa27c"),
    "dorado":   ("#391e12", "#efd6ac", "#db9f56", "#b07b48", "#624027", "#cfb08a", "#b8946c", "#ecbe82"),
    "negro":    ("#211a1f", "#dbd7d3", "#454245", "#342f34", "#2a252a", "#b5afb0", "#8e888a", "#666163"),
    "plateado": ("#4a3f4c", "#ebcfcf", "#e7e8ec", "#c3c2cc", "#978f9b", "#d3b3b6", "#b99aa0", "#f7f8fa"),
    "rojizo":   ("#371b19", "#f5e6cd", "#aa644e", "#7f4d42", "#5b3730", "#d3bba6", "#b0907f", "#c4846c"),
}
FACE = [(190, 215), (300, 205), (411, 255), (520, 205), (632, 215), (640, 330), (612, 420), (625, 480), (560, 590), (411, 600), (262, 590), (198, 480), (212, 420), (183, 330)]


def mirror(poly, axis): return [(2 * axis - x, y) for x, y in poly][::-1]


# ---------- anatomía: polígonos de corte en unidades del calco base ----------
bear_ear = [(262, 40), (252, 90), (234, 108), (206, 130), (172, 172), (146, 206), (122, 240), (100, 270), (0, 310), (-20, -20), (262, -20)]
bear_arm = [(196, 596), (218, 640), (216, 684), (196, 750), (180, 806), (168, 858), (162, 905), (160, 948), (154, 985), (20, 990), (-10, 760), (120, 610), (186, 592)]
ham_ear = [(262, 40), (240, 84), (228, 112), (194, 146), (176, 166), (154, 214), (128, 238), (100, 264), (0, 290), (-20, -20), (262, -20)]
ham_arm = [(122, 586), (184, 600), (210, 648), (248, 704), (288, 764), (284, 802), (252, 820), (204, 808), (148, 782), (103, 728), (94, 700), (98, 640)]
ott_ear = [(170, 100), (166, 146), (152, 172), (140, 210), (112, 270), (40, 296), (0, 200), (40, 100)]
ott_arm = [(190, 594), (262, 616), (290, 628), (266, 676), (264, 708), (302, 750), (324, 764), (341, 800), (338, 832), (320, 858), (300, 869), (200, 866), (150, 846), (100, 830), (90, 700), (150, 610)]
mon_ear = [(156, 240), (150, 300), (152, 360), (158, 430), (170, 494), (100, 520), (-10, 500), (-10, 240)]
mon_arm = [(238, 586), (264, 612), (278, 668), (265, 735), (254, 795), (247, 850), (240, 900), (227, 915), (214, 960), (90, 970), (80, 860), (120, 740), (200, 600)]
mon_arm_r = [(583, 586), (604, 600), (642, 650), (670, 705), (692, 770), (704, 830), (706, 880), (696, 914), (672, 930), (650, 934), (628, 926), (606, 912), (592, 904), (584, 880), (577, 850), (570, 795), (559, 735), (547, 684), (545, 640), (560, 606)]
axo_gill = [(262, 100), (252, 152), (232, 196), (212, 248), (200, 300), (196, 356), (206, 404), (214, 446), (0, 500), (-20, -20), (262, -20)]
axo_arm = [(262, 494), (302, 516), (304, 560), (292, 612), (277, 655), (262, 690), (248, 730), (130, 730), (120, 640), (180, 560), (238, 500)]

PARTS = {
    "bear": {
        "axis": 402.5, "nose": (402, 412, 54, 36), "chin": [(150, 578), (185, 598), (240, 611), (295, 621), (402, 634), (510, 621), (565, 611), (620, 598), (655, 578)],
        "ears": [bear_ear, mirror(bear_ear, 402.5)], "arms": [bear_arm, mirror(bear_arm, 402.5)],
        "legs": [[(130, 1012), (318, 1012), (320, 1036), (356, 1064), (372, 1092), (402, 1100), (402, 1240), (130, 1240)]],
        "side": [(214, 606), (206, 650), (188, 720), (172, 800), (164, 880), (166, 990)], "belly": None, "holes": [], "mouth": [(316, 460), (316, 514), (490, 514), (490, 460), (422, 460), (414, 438), (392, 438), (384, 460)],
    },
    "hamster": {
        "axis": 372, "nose": (372, 400, 42, 17), "chin": [(60, 548), (100, 566), (165, 583), (260, 606), (372, 618), (484, 606), (579, 583), (644, 566), (684, 548)],
        "ears": [ham_ear, mirror(ham_ear, 372)], "arms": [ham_arm, mirror(ham_arm, 372)],
        "legs": [[(80, 1040), (150, 1036), (214, 1040), (262, 1004), (290, 1030), (330, 1060), (330, 1160), (80, 1160)]],
        "side": None, "belly": None, "holes": [], "mouth": [(288, 438), (288, 488), (457, 488), (457, 438), (394, 434), (388, 412), (356, 412), (350, 434)],
    },
    "otter": {
        "axis": 399, "calm": True, "nose": (400, 410, 62, 42), "chin": [(150, 578), (185, 596), (235, 606), (285, 616), (399, 632), (513, 616), (563, 606), (613, 596), (650, 578)],
        "ears": [ott_ear, mirror(ott_ear, 399)], "arms": [ott_arm, mirror(ott_arm, 399)],
        "legs": [[(130, 1036), (308, 1036), (320, 1060), (350, 1086), (356, 1100), (399, 1110), (399, 1240), (130, 1240)]],
        "prop": [(316, 742), (350, 702), (398, 676), (440, 676), (482, 702), (502, 742), (494, 780), (473, 802), (471, 830), (498, 862), (492, 902), (456, 934), (424, 942), (372, 942), (316, 908), (288, 868), (318, 850), (337, 820), (337, 792), (320, 768)],
        "tail": [(660, 930), (652, 952), (640, 985), (626, 1040), (607, 1085), (616, 1120), (636, 1138), (640, 1170), (900, 1170), (900, 960)],
        "side": [(206, 604), (178, 664), (160, 740), (152, 800), (150, 880), (152, 1010)],
        "belly": [(284, 640), (258, 720), (240, 800), (232, 900), (240, 965), (558, 965), (566, 900), (558, 800), (540, 720), (514, 640)], "holes": [], "wipe": [[(186, 424), (262, 424), (292, 440), (302, 500), (286, 544), (200, 548), (176, 500)], [(612, 424), (536, 424), (506, 440), (496, 500), (512, 544), (598, 548), (622, 500)]], "mouth": [(262, 442), (262, 490), (288, 524), (335, 536), (465, 536), (512, 524), (538, 490), (538, 442), (498, 442), (480, 488), (416, 478), (416, 448), (384, 448), (384, 478), (318, 488), (302, 442)],
    },
    "monkey": {
        "axis": 411.5, "nose": (411, 432, 42, 30), "chin": [(200, 560), (243, 584), (290, 596), (335, 604), (411, 613), (488, 604), (533, 596), (580, 584), (623, 560)],
        "ears": [mon_ear, mirror(mon_ear, 411.5)], "arms": [mon_arm, mon_arm_r],
        "legs": [[(180, 1004), (334, 1004), (340, 1012), (372, 1012), (378, 1040), (411, 1050), (411, 1200), (170, 1200), (180, 1090)]],
        "tail": [(586, 898), (583, 950), (572, 1000), (580, 1030), (900, 1030), (900, 500), (640, 500), (640, 600), (704, 760), (708, 892), (690, 925), (640, 940), (600, 930)],
        "side": [(262, 606), (250, 700), (240, 790), (234, 880), (242, 980)], "belly": None, "holes": [(640, 937, 78), (804, 638)], "mouth": [(322, 474), (322, 522), (498, 522), (498, 474), (428, 474), (420, 450), (402, 450), (394, 474)],
    },
    "axolotl": {
        "axis": 421, "gills": True, "chin": [(230, 456), (258, 476), (300, 487), (342, 496), (421, 507), (500, 496), (542, 487), (584, 476), (612, 456)],
        "ears": [axo_gill, mirror(axo_gill, 421)], "arms": [axo_arm, mirror(axo_arm, 421)],
        "legs": [[(230, 838), (330, 838), (352, 852), (364, 870), (421, 884), (421, 1000), (230, 1000)]],
        "tail": [(596, 700), (590, 740), (577, 800), (568, 860), (574, 905), (596, 930), (600, 960), (870, 960), (870, 720)],
        "side": [(300, 508), (286, 560), (274, 640), (266, 720), (262, 780)], "belly": None,
        "holes": [(172, 226), (160, 338), (664, 232), (678, 338), (252, 660), (584, 650)], "cutout": [(372, 872), (398, 857), (430, 851), (462, 850), (475, 861), (479, 884), (482, 916), (470, 906), (452, 895), (428, 880), (404, 872), (384, 880)], "mouth": [(316, 346), (316, 414), (526, 414), (526, 346)],
    },
}


# ---------- calco → etiquetas ----------
def parse(d):
    out, cur, p = [], [], np.zeros(2)
    for cmd, args in re.findall(r"([MCLZ])([^MCLZ]*)", d):
        n = [float(x) for x in re.findall(r"-?[\d.]+", args)]
        if cmd == "M":
            if len(cur) > 2: out.append(np.array(cur))
            p = np.array(n[:2]); cur = [p]
            for i in range(2, len(n), 2): p = np.array(n[i:i + 2]); cur.append(p)
        elif cmd == "L":
            for i in range(0, len(n), 2): p = np.array(n[i:i + 2]); cur.append(p)
        elif cmd == "C":
            for i in range(0, len(n), 6):
                b, c, e = np.array(n[i:i + 2]), np.array(n[i + 2:i + 4]), np.array(n[i + 4:i + 6])
                for t in (0.17, 0.33, 0.5, 0.67, 0.83, 1): cur.append((1 - t) ** 3 * p + 3 * (1 - t) ** 2 * t * b + 3 * (1 - t) * t * t * c + t ** 3 * e)
                p = e
    if len(cur) > 2: out.append(np.array(cur))
    return out


def fill(polys, shape):
    m = np.zeros(shape, np.uint8)
    cv2.fillPoly(m, [np.round(np.asarray(q) * S * 16).astype(np.int32) for q in polys], 255, cv2.LINE_8, 4)
    return m > 0


def disk(r): r = max(1, int(round(r * S))); return cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * r + 1, 2 * r + 1))
def erode(m, r): return cv2.erode(m.astype(np.uint8), disk(r)) > 0
def dilate(m, r): return cv2.dilate(m.astype(np.uint8), disk(r)) > 0
def opened(m, r): return dilate(erode(m, r), r) & m


def rgb(h):
    if h == "#rim": h = "#cfa27c"
    return np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], float)
def lum(h): return float(np.dot(rgb(h), (0.2126, 0.7152, 0.0722)))


def labels_of(j, shape):
    lab = np.full(shape, -1, np.int16)
    for i, l in enumerate(j["layers"]):
        m = fill(parse(l["d"]), shape)
        if i: m = cv2.dilate(m.astype(np.uint8), np.ones((3, 3), np.uint8)) > 0
        lab[m & (lab >= 0) if i else m] = i
    return lab


def clean(lab, cols, fur_l, keep):
    """
    Astillas (franjas más finas que OPEN) → a la línea o al relleno vecino, según a cuál se parecen.
    Los tonos a medio camino entre la línea y el pelaje casi siempre son línea desvaída: solo cuentan como color si forman una mancha
    grande, salvo en `keep` (nariz y branquias), donde se respetan.
    """
    inside, line_l = lab >= 0, lum(cols[0]); core = np.full(lab.shape, -1, np.int16)
    for i in range(1, len(cols)):
        dark = lum(cols[i]) < line_l + 0.66 * (fur_l - line_l)
        k = opened(lab == i, OPEN_DARK if dark else OPEN)
        if dark: k |= opened((lab == i) & keep, 3 if lum(cols[i]) > line_l + 0.3 * (fur_l - line_l) else OPEN)
        # trozos sueltos muy pequeños tampoco cuentan
        n, cc, st, _ = cv2.connectedComponentsWithStats(k.astype(np.uint8), connectivity=8)
        for c in range(1, n):
            if st[c, cv2.CC_STAT_AREA] < (900 if dark else 300) * S * S: k[(cc == c) & ~keep] = False
        core[k] = i
    # relleno más cercano a cada píxel
    near = core.copy(); todo = near < 0; ker = np.ones((3, 3), np.uint8)
    for _ in range(120):
        if not todo.any(): break
        g = cv2.dilate((near + 1).astype(np.uint8), ker); upd = todo & (g > 0); near[upd] = g[upd].astype(np.int16) - 1; todo = near < 0
    L = np.array([lum(c) for c in cols]); out = lab.copy()
    sliver = inside & (lab > 0) & (core < 0); f = L[np.clip(near, 0, None)]; own = L[np.clip(lab, 0, None)]
    out[sliver] = np.where(own < line_l + 0.52 * (f - line_l), 0, near)[sliver]
    return out


def smooth_labels(lab, n, sig):
    """Bordes suaves entre colores: gana el color con más peso alrededor; la línea parte con ventaja para no adelgazar."""
    inside = lab >= 0; best = np.zeros(lab.shape, np.float32); out = lab.copy()
    for i in range(n):
        m = (lab == i).astype(np.float32)
        if not m.any(): continue
        w = cv2.GaussianBlur(m, (0, 0), sig * S) * (1.12 if i == 0 else 1.0); up = w > best; best[up] = w[up]; out[up & inside] = i
    return out


# ---------- etiquetas → curvas ----------
def blur1(P, sigma):
    r = min(int(sigma * 3) + 1, (len(P) - 1) // 2); k = np.exp(-np.arange(-r, r + 1) ** 2 / (2 * sigma ** 2)); k /= k.sum()
    return sum(w * np.roll(P, -j, axis=0) for j, w in zip(range(-r, r + 1), k))


def taubin(P, sigma, times=2):
    for _ in range(times): B = blur1(P, sigma); P = B + (B - blur1(B, sigma))
    return P


def rdp(P, eps):
    keep = np.zeros(len(P), bool); keep[0] = keep[-1] = True; st = [(0, len(P) - 1)]
    while st:
        a, b = st.pop()
        if b - a < 2: continue
        v = P[b] - P[a]; L = np.hypot(*v); q = P[a + 1:b] - P[a]
        d = np.abs(v[0] * q[:, 1] - v[1] * q[:, 0]) / L if L > 1e-6 else np.hypot(*q.T)
        i = int(np.argmax(d))
        if d[i] > eps: m = a + 1 + i; keep[m] = True; st += [(a, m), (m, b)]
    return P[keep]


f1 = lambda v: f"{v:.1f}".rstrip("0").rstrip(".").replace("-0.", "-.") if abs(v) >= 0.05 else "0"


def curve(P):
    n = len(P); out = [f"M{f1(P[0][0])} {f1(P[0][1])}"]
    for i in range(n):
        a, b, c, d = P[i - 1], P[i], P[(i + 1) % n], P[(i + 2) % n]; L = np.hypot(*(c - b))
        def tan(u, w): t = w - u; l = np.hypot(*t); return t / l * L / 3 if l > 1e-6 else t * 0
        q, r = b + tan(a, c), c - tan(b, d); out.append("C" + " ".join(f1(x) for x in (*q, *r, *c)))
    return "".join(out) + "Z"


def path(mask, sigma=2.4, eps=0.75, area=90):
    m = cv2.resize(mask.astype(np.uint8) * 255, None, fx=2, fy=2, interpolation=cv2.INTER_LINEAR); m = cv2.GaussianBlur(m, (0, 0), 1.6)
    cs, _ = cv2.findContours((m > 127).astype(np.uint8), cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE); out = []
    for c in cs:
        P = c[:, 0, :].astype(float) + 0.5
        if len(P) < 12 or cv2.contourArea(c) < area * (2 * S) ** 2 / 1: continue
        P /= 2 * S; k = max(1, int(round(1.6 * 2 * S))); P = blur1(P, k * 0.7)[::k]
        if len(P) < 8: continue
        P = taubin(P, min(sigma, len(P) / 14)); h = len(P) // 2
        Q = np.vstack([rdp(P[:h + 1], eps), rdp(np.vstack([P[h:], P[:1]]), eps)[1:-1]])
        if len(Q) >= 3: out.append(curve(Q))
    return "".join(out)


# ---------- montaje ----------
# centro de la mano izquierda (el mismo que en anatomy.ts)
HAND = {"bear": (112, 924), "hamster": (262, 780), "otter": (312, 812), "monkey": (184, 884), "axolotl": (198, 678)}
def rig(sp, coat):
    j = json.load(open(os.path.join(SRC, f"{sp}-{BASE[sp] if sp == 'monkey' else coat}.json"), encoding="utf8")); b = json.load(open(os.path.join(SRC, f"{sp}-{BASE[sp]}.json"), encoding="utf8"))
    A = PARTS[sp]; sx, sy = j["w"] / b["w"], j["h"] / b["h"]; shape = (int(j["h"] * S) + 2, int(j["w"] * S) + 2)
    cols = [l["f"] for l in j["layers"]]; P = lambda poly: fill([[(x * sx, y * sy) for x, y in poly]], shape)
    raw = labels_of(j, shape); keep = np.zeros(shape, bool)
    if A.get("nose"): nx, ny, nw, nh = A["nose"]; m = np.zeros(shape, np.uint8); cv2.ellipse(m, (int(nx * sx * S), int(ny * sy * S)), (int(nw * S), int(nh * S)), 0, 0, 360, 1, -1); keep |= m > 0
    if A.get("gills"): keep |= P(A["ears"][0]) | P(A["ears"][1])
    top_y = int(j["top"] * S), int((j["eyes"][0]["y"] - j["eyes"][0]["ry"] - 20) * S); mid = raw[top_y[0]:top_y[1], int(0.35 * shape[1]):int(0.65 * shape[1])]
    line_l = lum(cols[0]); fur_l = lum(cols[int(np.bincount(mid[mid > 0], minlength=len(cols)).argmax())]); lab = clean(raw, cols, fur_l, keep)
    # fondo atrapado
    for hx, hy, *hr in A["holes"]:
        if coat == "melanico" and hy == 650: continue   # en el negro ese hueco no se distingue del pelaje
        x, y = int(hx * sx * S), int(hy * sy * S); y0, x0 = max(0, y - 16), max(0, x - 16); win = raw[y0:y + 17, x0:x + 17]; ys, xs = np.nonzero(win > 0)
        if not len(ys): continue
        q = np.argmin((ys + y0 - y) ** 2 + (xs + x0 - x) ** 2); k = win[ys[q], xs[q]]; m = (raw == k).astype(np.uint8)
        ff = np.zeros((shape[0] + 2, shape[1] + 2), np.uint8); cv2.floodFill(m, ff, (int(xs[q] + x0), int(ys[q] + y0)), 9); hole = m == 9
        full = int(hole.sum()); near = np.zeros(shape, np.uint8); cv2.circle(near, (x, y), int((hr[0] if hr else 46) * S), 1, -1); hole = dilate(hole & (near > 0), 4) & (near > 0)
        # solo si de verdad es un hueco: pequeño y no más oscuro que el pelaje
        if lum(cols[int(k)]) > line_l + 0.45 * (fur_l - line_l) and full < 7000 * S * S: lab[hole] = -1
    if A.get("cutout"): lab[P(A["cutout"])] = -1
    # motas sueltas entre líneas: son línea
    n, cc, st, _ = cv2.connectedComponentsWithStats((lab > 0).astype(np.uint8), connectivity=4)
    for c in range(1, n):
        if st[c, cv2.CC_STAT_AREA] < 520 * S * S: lab[cc == c] = 0
    lab = smooth_labels(lab, len(cols), 1.5)
    inside = lab >= 0; face = np.zeros(shape, np.uint8)
    for e in j["eyes"]: cv2.ellipse(face, (int(e["x"] * S), int(e["y"] * S)), (int((e["rx"] + 13) * S), int((e["ry"] + 13) * S)), 0, 0, 360, 1, -1)
    face[P(A["mouth"]) & (face == 0)] = 2
    for w in A.get("wipe", []): face[P(w) & (face == 0)] = 2   # bigotes: se vuelven a pintar enteros
    # bajo los ojos queda el pelaje que los rodea; bajo la boca, el del hocico (solo se borra la línea)
    v2 = lab[(face == 2) & (lab > 0)]; snout = lum(cols[int(np.bincount(v2, minlength=len(cols)).argmax())]); inky = [i for i in range(len(cols)) if lum(cols[i]) < line_l + 0.72 * (snout - line_l)]
    for v, gone in ((1, face == 1), (2, (face == 2) & np.isin(lab, inky))):
        ring = dilate(gone, 5) & ~gone & (lab > 0) & ((v == 1) | ~np.isin(lab, inky)); src = np.where(ring, lab, -1).astype(np.int16); todo = gone & inside; ker = np.ones((3, 3), np.uint8)
        for _ in range(200):
            if not (todo & (src < 0)).any(): break
            g = cv2.dilate((src + 1).astype(np.uint8), ker); u = todo & (src < 0) & (g > 0); src[u] = g[u].astype(np.int16) - 1
        lab[todo & (src > 0)] = src[todo & (src > 0)]
    for z in ([P(A["mouth"])] + [P(w) for w in A.get("wipe", [])] if A.get("calm") else []):
        v = lab[z & (lab > 0)]
        if v.size: m = np.bincount(v, minlength=len(cols)); k = int(m.argmax()); L0 = lum(cols[k]); near_k = [i for i in range(1, len(cols)) if i != k and abs(lum(cols[i]) - L0) < 55]; lab[z & np.isin(lab, near_k)] = k
    # donde estaban los ojos, frontera suave entre pelaje y hocico
    soft = smooth_labels(np.where(lab > 0, lab, -1), len(cols), 9); z = dilate(face == 1, 7) & (lab > 0) & (soft > 0); lab[z] = soft[z]
    lab = smooth_labels(lab, len(cols), 1.2)

    if sp == "monkey":  # el brillo del borde y la sombra de la cara salieron con el mismo color: se separan
        k = cols.index("#caa793"); yy = np.arange(shape[0])[:, None] / S / sy; e = P(A["ears"][0]) | P(A["ears"][1])
        rim = (lab == k) & ~P(FACE) & ~e & (yy < 812); cols = cols + ["#rim"]; lab[rim] = len(cols) - 1
        nx, ny, nw, nh = A["nose"]; m = np.zeros(shape, np.uint8); cv2.ellipse(m, (int(nx * S), int(ny * S)), (int(nw * S), int(nh * S)), 0, 0, 360, 1, -1)
        lab[(m > 0) & np.isin(lab, [cols.index("#8f6753"), cols.index("#bc8860")])] = cols.index("#614133")

    # color principal del pelaje y de la barriga: lo que más cubre el cuerpo y lo que hay en su centro
    chin = A["chin"]; H = 4000
    head_zone = P([(-50, -50), (3000, -50), (3000, chin[-1][1])] + chin[::-1] + [(-50, chin[0][1])])
    # La línea que separa dos piezas es entera de la de delante.
    grow = lambda m, r=13: m | (dilate(m, r) & (lab == 0))
    ears = [grow(P(e)) for e in A["ears"]]; arms = [grow(P(a)) for a in A["arms"]]; legs = [P(A["legs"][0]), P(mirror(A["legs"][0], A["axis"]))]
    tail = P(A["tail"]) & ~arms[1] if A.get("tail") else np.zeros(shape, bool); head_zone = head_zone & ~tail; prop = grow(P(A["prop"]), 6) if A.get("prop") else np.zeros(shape, bool)
    body = ~head_zone & ~tail
    crown = np.zeros(shape, bool); crown[int(j["top"] * S):int((j["eyes"][0]["y"] - j["eyes"][0]["ry"]) * S)] = True
    fur = int(np.bincount(lab[head_zone & crown & ~ears[0] & ~ears[1] & (lab > 0)], minlength=len(cols)).argmax())

    def shades(base):
        """Tonos que son el mismo pelaje en sombra (más oscuro) o con brillo de borde (más claro)."""
        Lb, Ll = lum(cols[base]), lum(cols[0]); d, h = [], []
        for i in range(1, len(cols)):
            if cols[i][1] == "r": continue
            L = lum(cols[i]); hue = np.abs(rgb(cols[i]) / max(1, L) - rgb(cols[base]) / max(1, Lb)).max()
            if i != base and hue < 0.42 and Ll + 0.18 * (Lb - Ll) < L < Lb * 0.95: d.append(i)
        return d

    def part(mask, own=None, base=None):
        """Una pieza: contorno (s), relleno base (i), sombra del relleno (d) y el resto de colores encima."""
        L = np.where(mask, lab, -1) if own is None else own
        # trozos del vecino que se colaron por el borde del corte: tocan lo de fuera y no son el relleno grande
        if own is None:
            n, cc, st, _ = cv2.connectedComponentsWithStats((L > 0).astype(np.uint8), connectivity=4)
            if n > 2:
                touch = np.bincount(cc[dilate(inside & (L < 0) & (lab > 0), 2) & (L > 0)], minlength=n); big = 1 + int(st[1:, cv2.CC_STAT_AREA].argmax()); L = L.copy()
                for c in range(1, n):
                    if c != big and touch[c] and st[c, cv2.CC_STAT_AREA] < 0.35 * st[big, cv2.CC_STAT_AREA]: L[cc == c] = -1
        out_m = inside & (L < 0) & (lab > 0); cut = dilate(out_m, 3) & (L > 0); ext = dilate(cut, 5) & out_m
        s_m = ((L >= 0) & ~cut) | (dilate(L >= 0, 10) & dilate(L == 0, 10) & (lab == 0) & inside); n, cc = cv2.connectedComponents(s_m.astype(np.uint8), connectivity=8); keep = np.unique(cc[s_m & (L > 0)]); s_m &= np.isin(cc, keep)
        L = L.copy(); L[ext] = lab[ext]; beyond = inside & (L < 0)
        fillc = np.bincount(L[L > 0], minlength=len(cols)); base = base if base is not None and fillc[base] > 0.08 * fillc.sum() else int(fillc.argmax())
        out = {"s": path(s_m, sigma=4.2, area=120), "f": cols[base], "i": path(L > 0, sigma=3, area=60), "l": []}
        order = sorted((i for i in range(1, len(cols)) if i != base and (L == i).sum() > 70 * S * S), key=lambda i: -(L == i).sum())
        sh = shades(base)
        for i in order:
            d = path((L == i) | (dilate(L == i, 3) & beyond), sigma=3, area=170 if i in sh else 110)
            if d: out["l"].append({"f": cols[i], "d": d, **({"k": "d"} if i in sh else {})})
        return out

    # torso: lo visible, un poco por debajo de lo que lo tapa, y el costado y la barriga que esconden brazos y piedra
    hid = arms[0] | arms[1] | prop; T = np.where(body & ~hid, lab, -1)
    for lg in legs: T[lg & ~dilate(~lg, BLEED + 10)] = -1
    up = head_zone & ~erode(head_zone, 46) & P([(chin[1][0], 0), (chin[-2][0], 0), (chin[-2][0], H), (chin[1][0], H)]) & inside; T[up & (lab > 0)] = lab[up & (lab > 0)]
    rest = (T == 0) & dilate(hid, 18) & erode(inside, 27)
    # sombras que echaban la mano o la piedra: fuera, que al levantar el brazo no quede su huella
    n2 = np.bincount(T[T > 0], minlength=len(cols)); main = [int(q) for q in n2.argsort()[::-1][:2]]
    rest |= (T > 0) & ~np.isin(T, main) & dilate(hid, 40) & erode(inside, 27) & ~dilate(head_zone, 34); T[rest] = -1
    hole = (hid | rest) & inside & (T < 0)
    # lo escondido se completa con el color visible más cercano; el costado, con su línea
    src = np.where(np.isin(T, main), T, -1).astype(np.int16); ker = np.ones((3, 3), np.uint8)
    for _ in range(400):
        need = hole & (src < 0)
        if not need.any(): break
        g = cv2.dilate((src + 1).astype(np.uint8), ker); u = need & (g > 0)
        if not u.any(): break
        src[u] = g[u].astype(np.int16) - 1
    if A["side"]:
        l = A["side"]; r = mirror(l, A["axis"])[::-1]; full = P(l + r[::-1]); T[hole & full] = (np.where(src > 0, src, fur) if not A["belly"] else np.full(shape, fur))[hole & full]
        rim = full & ~erode(full, 21); T[hole & rim & ~up] = 0
        # el costado que tapaba el brazo, con una sola línea continua y sin restos por fuera
        rows = np.zeros(shape, bool); rows[int((l[0][1] + 24) * sy * S):int((l[-1][1] - 6) * sy * S)] = True; near = rows & dilate(arms[0] | arms[1], 16) & ~tail
        T[near & ~full] = -1; T[near & full & ~erode(full, 18) & ~up] = 0
    else: T[hole] = np.where(src > 0, src, fur)[hole]
    T[rest & (src > 0)] = src[rest & (src > 0)]
    if A["belly"]:
        z = P(A["belly"]); belly = np.bincount(lab[z & body & ~hid & (lab > 0)], minlength=len(cols)); T[hid & hole & z & (T != 0)] = int(belly.argmax())
    T = np.where((T >= 0), T, -1); T = smooth_labels(T, len(cols), 2.2)
    # frontera pelaje/barriga bajo los brazos: suave, sin el recorte de las manos
    ok = np.isin(T, main); soft = smooth_labels(np.where(ok, T, -1), len(cols), 16); z = dilate(hid, 10) & ok & (soft > 0) & np.isin(soft, main); T[z] = soft[z]

    parts = {}
    if tail.any():
        K = np.where(tail & inside & ~head_zone, lab, -1); root = dilate(tail & inside, 26) & body & inside & ~tail & ~arms[1]
        K[root & (K < 0)] = np.bincount(K[K > 0], minlength=len(cols)).argmax(); parts["tail"] = part(None, own=K)
    parts["torso"] = part(None, own=T, base=fur)
    for n, m in zip(("legL", "legR"), legs): parts[n] = part(m & body & ~hid)
    for n, m, x in zip(("armL", "armR"), arms, (HAND[sp][0], 2 * A["axis"] - HAND[sp][0])):
        parts[n] = part(m & ~prop & ~erode(head_zone, 4) & inside); z = np.zeros(shape, np.uint8); cv2.circle(z, (int(x * sx * S), int(HAND[sp][1] * sy * S)), int(26 * S), 1, -1)
        v = lab[(z > 0) & m & (lab > 0)]; k = cols[int(np.bincount(v, minlength=len(cols)).argmax())] if v.size else parts[n]["f"]
        if k != parts[n]["f"] and not any(l["f"] == k and l.get("k") for l in parts[n]["l"]): parts[n]["h"] = k   # color de la mano
    if prop.any(): parts["prop"] = part(prop)
    hd = head_zone & inside; e0 = ears[0] | ears[1]; Hd = np.where(hd & ~e0, lab, -1); bl = hd & e0 & dilate(hd & ~e0, BLEED) & (lab > 0); Hd[bl] = np.bincount(Hd[(Hd > 0) & dilate(e0, 30)], minlength=len(cols)).argmax(); parts["head"] = part(None, own=Hd, base=fur)
    for n, m in zip(("earL", "earR"), ears): parts[n] = part(m & hd)

    # Medidas para la ropa, en unidades del pelaje base: ancho del cráneo (sin orejas ni bigotes) y del tronco (sin brazos) a cada altura.
    def widths(m):
        rows = []
        for y in range(0, int(b["h"]), 20):
            r = np.nonzero(m[min(shape[0] - 1, int(y * sy * S))])[0]
            if len(r) > 8: rows.append([y, int(r[0] / S / sx), int(r[-1] / S / sx)])
        return rows
    if sp == "monkey":
        to = dict(zip(MONKEY["marron"][:7] + ("#rim", "#eee2e1"), MONKEY[coat] + (MONKEY[coat][1],)))
        for q in parts.values():
            q["f"] = to[q["f"]]
            if "h" in q: q["h"] = to[q["h"]]
            for l in q["l"]: l["f"] = to[l["f"]]
        j = {**j, "line": MONKEY[coat][0], "eyes": [{**e, "lid": MONKEY[coat][1]} for e in j["eyes"]]}; cols = [to.get(c, c) for c in cols]
    legsm = (legs[0] | legs[1]) & body & inside
    size = {"w": b["w"], "h": b["h"], "skull": widths(opened(hd & ~e0, 15)), "trunk": widths(opened((T >= 0) | legsm, 12))}
    return {"w": j["w"], "h": j["h"], "top": j["top"], "bot": j["bot"], "neck": j["neck"], "line": j["line"], "fur": cols[fur], "eyes": j["eyes"], "parts": parts}, size


if __name__ == "__main__":
    only = sys.argv[1] if len(sys.argv) > 1 else None; skull = {}
    for f in sorted(glob.glob(os.path.join(SRC, "*.json"))):
        sp, coat = os.path.basename(f)[:-5].split("-", 1)
        if only and sp != only: continue
        d, rows = rig(sp, coat); s = json.dumps(d, separators=(",", ":"), ensure_ascii=False)
        open(os.path.join(OUT, f"{sp}-{coat}.json"), "w", encoding="utf8", newline="\n").write(s)
        if coat == BASE[sp]: skull[sp] = rows
        print(f"{sp}-{coat}".ljust(20), f"{len(s) // 1024} KB", {k: 1 + len(v['l']) for k, v in d["parts"].items()}, flush=True)
    p = os.path.join(OUT, "../components/pet/shape.json"); os.makedirs(os.path.dirname(p), exist_ok=True)
    old = json.load(open(p, encoding="utf8")) if os.path.exists(p) else {}
    json.dump({**old, **skull}, open(p, "w", encoding="utf8", newline="\n"), separators=(",", ":"))
