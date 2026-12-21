"""
Habitación 3D de NKo, construida por código en Blender (sin MCP; vale en segundo plano):

  blender -b -P apps/web/scripts/room3d/build_room.py -- apps/web/public/room/room.glb

Ejes de Blender: x a la derecha, y hacia el fondo, z arriba (glTF lo pasa a y arriba).
Cada objeto que abre un módulo cuelga de un vacío «mod-<módulo>»; los adornos opcionales de «prop-<id>»;
el sitio de la mascota es «pet-spot». Los materiales se llaman por su papel (wall, wood, paper…) para que
la app pueda teñirlos (color del ambiente, noche) sin volver a exportar.
"""
import bpy, bmesh, math, sys
from mathutils import Vector

OUT = sys.argv[sys.argv.index("--") + 1] if "--" in sys.argv else "room.glb"

if bpy.app.background:
    bpy.ops.wm.read_factory_settings(use_empty=True)
else:  # con interfaz (para verlo en directo): se vacía la escena sin tocar complementos ni preferencias
    for o in list(bpy.data.objects): bpy.data.objects.remove(o, do_unlink=True)
    for coll in (bpy.data.meshes, bpy.data.materials, bpy.data.lights, bpy.data.cameras):
        for x in list(coll): coll.remove(x)
scene = bpy.context.scene

# ---------- paleta DOSI (crema, maderas claras, tinta) ----------
PAL = {
    "wall": "#efe6d6", "wall-low": "#e3d6bf", "wood": "#c39a70", "wood-dark": "#8a6649", "wood-light": "#dcc19c",
    "tatami": "#ddd3a8", "heri": "#5d5a44", "paper": "#fbf5e8", "ink": "#2b2521", "metal": "#a7a39b",
    "crt": "#2f3a34", "screen": "#9fd9b9", "seal": "#c8553d", "leaf": "#7f9466", "cushion": "#c8836e",
    "cloth": "#8592a6", "glass": "#dfe6e4", "rope": "#a98d6b", "food": "#efe2c8", "gold": "#d2a24c",
    "view": "#cfdde0", "floor": "#c9a57c",
}

def srgb(h):
    h = h.lstrip("#"); c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c] + [1]

MATS = {}
def mat(name, rough=0.85, emit=0.0, metal=0.0):
    if name in MATS: return MATS[name]
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    b.inputs["Base Color"].default_value = srgb(PAL[name])
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    if emit:
        b.inputs["Emission Color"].default_value = srgb(PAL[name]); b.inputs["Emission Strength"].default_value = emit
    MATS[name] = m; return m

def link(o, parent=None):
    bpy.context.collection.objects.link(o)
    if parent: o.parent = parent
    return o

def empty(name, loc=(0, 0, 0), parent=None):
    e = bpy.data.objects.new(name, None); e.location = loc; return link(e, parent)

def finish(o, m, bevel=0.0, smooth=False, parent=None):
    o.data.materials.append(mat(m) if isinstance(m, str) else m)
    if bevel:
        mod = o.modifiers.new("b", "BEVEL"); mod.width = bevel; mod.segments = 2; mod.limit_method = "ANGLE"
    if smooth:
        for p in o.data.polygons: p.use_smooth = True
    if parent: o.parent = parent
    return o

def box(name, size, loc, m, bevel=0.012, parent=None, rot=(0, 0, 0)):
    me = bpy.data.meshes.new(name); bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0); bmesh.ops.scale(bm, vec=Vector(size), verts=bm.verts)
    bm.to_mesh(me); bm.free()
    o = link(bpy.data.objects.new(name, me)); o.location = loc; o.rotation_euler = rot
    return finish(o, m, bevel, parent=parent)

def cyl(name, r, h, loc, m, seg=24, bevel=0.008, parent=None, rot=(0, 0, 0), r2=None):
    me = bpy.data.meshes.new(name); bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r, radius2=r if r2 is None else r2, depth=h)
    bm.to_mesh(me); bm.free()
    o = link(bpy.data.objects.new(name, me)); o.location = loc; o.rotation_euler = rot
    return finish(o, m, bevel, smooth=True, parent=parent)

def sphere(name, r, loc, m, scale=(1, 1, 1), parent=None, seg=20):
    me = bpy.data.meshes.new(name); bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=seg // 2, radius=r)
    bm.to_mesh(me); bm.free()
    o = link(bpy.data.objects.new(name, me)); o.location = loc; o.scale = scale
    return finish(o, m, smooth=True, parent=parent)

def lathe(name, prof, loc, m, seg=28, parent=None):
    """Perfil [(r, z)] girado sobre z."""
    me = bpy.data.meshes.new(name); bm = bmesh.new()
    rings = []
    for r, z in prof:
        rings.append([bm.verts.new((r * math.cos(a), r * math.sin(a), z)) for a in (i / seg * 2 * math.pi for i in range(seg))])
    for a, b in zip(rings, rings[1:]):
        for i in range(seg): bm.faces.new((a[i], a[(i + 1) % seg], b[(i + 1) % seg], b[i]))
    bm.to_mesh(me); bm.free()
    o = link(bpy.data.objects.new(name, me)); o.location = loc
    return finish(o, m, smooth=True, parent=parent)

def plane(name, w, h, loc, m, rot=(math.pi / 2, 0, 0), parent=None):
    me = bpy.data.meshes.new(name); bm = bmesh.new()
    bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=0.5)
    bmesh.ops.scale(bm, vec=(w, h, 1), verts=bm.verts)
    bm.to_mesh(me); bm.free()
    me.uv_layers.new(name="UVMap")
    for loop in me.loops:
        v = me.vertices[loop.vertex_index].co; me.uv_layers[0].data[loop.index].uv = (v.x / w + 0.5, v.y / h + 0.5)
    o = link(bpy.data.objects.new(name, me)); o.location = loc; o.rotation_euler = rot
    return finish(o, m, parent=parent)

# ---------- caja de la habitación ----------
X0, X1, Y0, Y1, H = -2.4, 2.4, -1.1, 1.8, 2.75
room = empty("room")
box("floor-base", (X1 - X0, Y1 - Y0, 0.08), (0, (Y0 + Y1) / 2, -0.04), "floor", 0, room)
for i in range(1, 12):  # tablas del suelo de madera (se ven si se quita el tatami)
    box(f"plank-{i}", (X1 - X0, 0.006, 0.081), (0, Y0 + (Y1 - Y0) * i / 12, -0.04), "wood", 0, room)
# 6 tatamis (3 x 2) con su borde (heri) en los lados largos
tw, td = (X1 - X0) / 3, (Y1 - Y0) / 2
for i in range(3):
    for j in range(2):
        cx, cy = X0 + tw * (i + 0.5), Y0 + td * (j + 0.5)
        box(f"tatami-{i}{j}", (tw - 0.02, td - 0.02, 0.05), (cx, cy, 0.025), "tatami", 0.006, room)
        for s in (-1, 1):
            box(f"heri-{i}{j}{s}", (tw - 0.02, 0.035, 0.052), (cx, cy + s * (td / 2 - 0.028), 0.026), "heri", 0, room)
# paredes: fondo, izquierda y un trozo de la derecha (la cámara entra por la derecha-delante)
box("wall-back", (X1 - X0, 0.08, H), (0, Y1 + 0.04, H / 2), "wall", 0, room)
box("wall-left", (0.08, Y1 - Y0, H), (X0 - 0.04, (Y0 + Y1) / 2, H / 2), "wall", 0, room)
box("wall-right", (0.08, Y1 - 0.3, H), (X1 + 0.04, (0.3 + Y1) / 2, H / 2), "wall", 0, room)
# zócalo, kamoi y nageshi (líneas de madera horizontales) y pilares
for nm, z, hh in (("base", 0.06, 0.12), ("kamoi", 1.95, 0.05), ("nageshi", 2.1, 0.09)):
    box(f"{nm}-back", (X1 - X0, 0.05, hh), (0, Y1 - 0.01, z), "wood", 0.006, room)
    box(f"{nm}-left", (0.05, Y1 - Y0, hh), (X0 + 0.01, (Y0 + Y1) / 2, z), "wood", 0.006, room)
for x, y in ((X0 + 0.05, Y1 - 0.05), (X1 - 0.05, Y1 - 0.05), (-0.55, Y1 - 0.05)):
    box(f"post-{x:.1f}", (0.11, 0.11, H), (x, y, H / 2), "wood", 0.01, room)
box("wall-low-back", (X1 - X0 - 0.1, 0.02, 0.0), (0, Y1, 0), "wall-low", 0, room)

# ---------- tokonoma (alcoba) con el pergamino ----------
tk = empty("tokonoma", (-1.55, Y1 - 0.02, 0), room)
box("toko-floor", (1.3, 0.45, 0.14), (0, -0.22, 0.07), "wood-light", 0.01, tk)
box("toko-post", (0.08, 0.08, 1.95), (0.66, -0.42, 0.975), "wood-dark", 0.01, tk)
box("toko-head", (1.36, 0.06, 0.1), (0, -0.42, 1.9), "wood", 0.008, tk)
plane("scroll-art", 0.42, 0.95, (0.05, -0.03, 1.2), "paper", parent=tk)
box("scroll-rod-top", (0.5, 0.03, 0.03), (0.05, -0.04, 1.68), "wood-dark", 0.008, tk)
box("scroll-rod-bot", (0.5, 0.03, 0.03), (0.05, -0.04, 0.72), "wood-dark", 0.008, tk)

# ---------- MÓDULOS ----------
# story: shoji en la pared del fondo, con «view» detrás (la app pinta cielo y tiempo)
st = empty("mod-story", (0.95, Y1 - 0.01, 0), room)
WW, WH, WZ = 1.1, 1.05, 0.85
plane("view", WW, WH, (0, -0.004, WZ + WH / 2), "view", parent=st)
for k, (w, h, x, z) in enumerate(((WW + 0.1, 0.06, 0, WZ), (WW + 0.1, 0.06, 0, WZ + WH), (0.06, WH, -WW / 2, WZ + WH / 2), (0.06, WH, WW / 2, WZ + WH / 2))):
    box(f"shoji-frame-{k}", (w, 0.07, h), (x, -0.03, z), "wood", 0.008, st)
for i in range(1, 4):
    box(f"kumiko-v{i}", (0.014, 0.02, WH), (-WW / 2 + WW * i / 4, -0.02, WZ + WH / 2), "wood-light", 0, st)
for i in range(1, 5):
    box(f"kumiko-h{i}", (WW, 0.02, 0.014), (0, -0.02, WZ + WH * i / 5), "wood-light", 0, st)
paper = mat("paper"); paper_win = bpy.data.materials.new("shoji-paper"); paper_win.use_nodes = True
b = next(n for n in paper_win.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
b.inputs["Base Color"].default_value = srgb(PAL["paper"]); b.inputs["Alpha"].default_value = 0.55; b.inputs["Roughness"].default_value = 1
paper_win.blend_method = "BLEND" if hasattr(paper_win, "blend_method") else None
plane("shoji-paper", WW, WH, (0, -0.012, WZ + WH / 2), paper_win, parent=st)
box("sill", (WW + 0.2, 0.16, 0.05), (0, -0.07, WZ - 0.05), "wood", 0.01, st)

# deck: escritorio bajo con monitor de tubo y teclado
dk = empty("mod-deck", (-1.55, 0.75, 0), room)
box("desk-top", (1.05, 0.6, 0.05), (0, 0, 0.42), "wood", 0.012, dk)
for sx in (-1, 1):
    for sy in (-1, 1):
        box(f"desk-leg{sx}{sy}", (0.05, 0.05, 0.4), (sx * 0.46, sy * 0.24, 0.2), "wood-dark", 0.008, dk)
box("crt", (0.46, 0.42, 0.38), (0.05, 0.08, 0.64), "wood-light", 0.04, dk)
box("crt-bezel", (0.38, 0.02, 0.3), (0.05, -0.135, 0.65), "crt", 0.02, dk)
plane("deck-screen", 0.32, 0.24, (0.05, -0.147, 0.65), mat("screen", emit=1.2), parent=dk)
box("keyboard", (0.42, 0.15, 0.025), (0.0, -0.2, 0.46), "wood-light", 0.008, dk)
for i in range(10):
    box(f"key{i}", (0.03, 0.03, 0.012), (-0.17 + i * 0.038, -0.2, 0.478), "ink", 0.003, dk)
cyl("mug", 0.04, 0.09, (0.4, -0.12, 0.49), "seal", parent=dk)

# focus: farol de papel colgado del techo (chōchin)
fo = empty("mod-focus", (-0.85, 0.35, 0), room)
cyl("lantern-cord", 0.005, 0.55, (0, 0, H - 0.27), "ink", 6, 0, fo)
prof = [(0.001, 1.85), (0.08, 1.86), (0.16, 1.9), (0.2, 1.98), (0.21, 2.06), (0.2, 2.14), (0.16, 2.22), (0.08, 2.26), (0.001, 2.27)]
lathe("lantern", prof, (0, 0, 0), mat("paper", rough=1, emit=0.6), parent=fo)
cyl("lantern-cap-top", 0.085, 0.035, (0, 0, 2.28), "ink", parent=fo)
cyl("lantern-cap-bot", 0.085, 0.035, (0, 0, 1.84), "ink", parent=fo)
for i, z in enumerate((1.92, 2.0, 2.08, 2.16)):
    r = 0.2 if 1.95 < z < 2.17 else 0.17
    cyl(f"lantern-rib{i}", r + 0.002, 0.006, (0, 0, z), "wood-dark", 32, 0, fo)

# battle: saco de boxeo colgado con cadena
bt = empty("mod-battle", (-1.95, -0.45, 0), room)
cyl("bag-chain", 0.008, 0.75, (0, 0, H - 0.37), "metal", 6, 0, bt)
lathe("bag", [(0.001, 0.75), (0.12, 0.76), (0.17, 0.82), (0.18, 0.95), (0.18, 1.75), (0.16, 1.88), (0.1, 1.95), (0.001, 1.97)], (0, 0, 0), "cloth", parent=bt)
cyl("bag-band", 0.183, 0.05, (0, 0, 1.6), "ink", parent=bt)
cyl("bag-band2", 0.183, 0.05, (0, 0, 1.0), "ink", parent=bt)

# shop: tansu (cómoda escalonada) con tiradores
sh = empty("mod-shop", (1.85, 1.38, 0), room)
box("tansu-low", (0.95, 0.5, 0.72), (0, 0, 0.36), "wood", 0.015, sh)
box("tansu-high", (0.48, 0.5, 0.6), (0.23, 0, 1.02), "wood", 0.015, sh)
for k, (x, z, w) in enumerate(((0, 0.18, 0.88), (0, 0.42, 0.88), (-0.23, 0.63, 0.4), (0.23, 0.63, 0.4), (0.23, 0.86, 0.4), (0.23, 1.12, 0.4))):
    box(f"drawer{k}", (w, 0.02, 0.18), (x, -0.255, z), "wood-light", 0.008, sh)
    box(f"pull{k}", (0.09, 0.025, 0.025), (x, -0.272, z), "ink", 0.005, sh)

# style: espejo de pie ovalado
sy_ = empty("mod-style", (-0.55, 1.35, 0), room)
box("mirror-foot", (0.36, 0.24, 0.04), (0, 0, 0.02), "wood-dark", 0.01, sy_)
box("mirror-post", (0.04, 0.04, 0.5), (0, 0, 0.27), "wood-dark", 0.008, sy_)
cyl("mirror-frame", 0.24, 0.04, (0, 0, 0.95), "wood", 40, 0.01, sy_, rot=(math.pi / 2, 0, 0))
o = cyl("mirror-glass", 0.205, 0.045, (0, -0.002, 0.95), mat("glass", rough=0.05, metal=0.6), 40, 0, sy_, rot=(math.pi / 2, 0, 0))
for nm in ("mirror-frame", "mirror-glass"):
    ob = bpy.data.objects[nm]; ob.scale = (1, 1.38, 1)  # óvalo: la y local es la altura tras girar
bpy.data.objects["mirror-post"].scale = (1, 1, 0.7); bpy.data.objects["mirror-post"].location.z = 0.2

# net: radio de onda corta sobre una mesita
nt = empty("mod-net", (0.15, 1.45, 0), room)
box("radio-stand", (0.5, 0.3, 0.34), (0, 0, 0.17), "wood-dark", 0.012, nt)
box("radio", (0.42, 0.2, 0.24), (0, 0, 0.46), "crt", 0.03, nt)
cyl("radio-dial", 0.055, 0.02, (-0.1, -0.105, 0.46), "paper", 24, 0.004, nt, rot=(math.pi / 2, 0, 0))
for i in range(4):
    box(f"radio-grill{i}", (0.15, 0.01, 0.012), (0.1, -0.103, 0.41 + i * 0.03), "metal", 0, nt)
cyl("radio-antenna", 0.006, 0.42, (0.17, 0.02, 0.78), "metal", 6, 0, nt, rot=(0.25, 0, 0.3))
sphere("radio-led", 0.016, (0.17, -0.1, 0.54), mat("seal", emit=1.5), parent=nt)

# care: cuenco de comida junto al cojín
ca = empty("mod-care", (0.62, -0.05, 0), room)
lathe("bowl", [(0.001, 0.0), (0.08, 0.0), (0.12, 0.03), (0.15, 0.09), (0.155, 0.1), (0.14, 0.1), (0.11, 0.045), (0.001, 0.04)], (0, 0, 0), "seal", parent=ca)
sphere("bowl-food", 0.12, (0, 0, 0.085), "food", scale=(1, 1, 0.25), parent=ca)
box("chopsticks", (0.32, 0.012, 0.012), (0.04, 0.05, 0.11), "wood-dark", 0.003, ca, rot=(0, -0.15, 0.4))

# sitio de la mascota sobre un zabuton
pz = empty("pet-spot", (0.0, 0.1, 0.09), room)
box("zabuton", (0.72, 0.62, 0.08), (0.0, 0.1, 0.045), "cushion", 0.035, room)

# ---------- adornos opcionales ----------
P = {}
P["furin"] = empty("prop-furin", (0.25, Y1 - 0.35, 0), room)
cyl("furin-string", 0.003, 0.5, (0, 0, H - 0.25), "ink", 6, 0, P["furin"])
lathe("furin-bell", [(0.001, 0.12), (0.05, 0.12), (0.07, 0.08), (0.075, 0.03), (0.07, 0.0), (0.001, 0.0)], (0, 0, 2.2), mat("glass", rough=0.1), parent=P["furin"])
box("furin-tanzaku", (0.06, 0.005, 0.2), (0, 0, 2.0), "seal", 0.002, P["furin"])
P["bonsai"] = empty("prop-bonsai", (-1.75, Y1 - 0.25, 0.14), room)
box("bonsai-pot", (0.26, 0.16, 0.08), (0, 0, 0.04), "ink", 0.01, P["bonsai"])
cyl("bonsai-trunk", 0.018, 0.2, (0, 0, 0.18), "wood-dark", 8, 0, P["bonsai"], rot=(0, 0.3, 0))
for k, (x, z, r) in enumerate(((-0.06, 0.3, 0.09), (0.07, 0.33, 0.08), (0.0, 0.38, 0.07))):
    sphere(f"bonsai-leaf{k}", r, (x, 0, z), "leaf", scale=(1.3, 1, 0.7), parent=P["bonsai"])
P["libros"] = empty("prop-libros", (-2.05, 0.15, 0), room)
for k, (h, c) in enumerate(((0.06, "cloth"), (0.05, "seal"), (0.07, "wood-light"), (0.045, "leaf"))):
    box(f"book{k}", (0.32, 0.24, h), (0.0, 0.0, 0.05 + sum((0.06, 0.05, 0.07, 0.045)[:k]) + h / 2), c, 0.006, P["libros"], rot=(0, 0, 0.12 * (k % 2 * 2 - 1)))
P["maneki"] = empty("prop-maneki", (-1.15, 0.75, 0.445), room)
sphere("maneki-body", 0.06, (0, 0, 0.06), "paper", scale=(1, 0.85, 1.1), parent=P["maneki"])
sphere("maneki-head", 0.05, (0, 0, 0.15), "paper", parent=P["maneki"])
sphere("maneki-paw", 0.018, (0.05, -0.02, 0.18), "paper", parent=P["maneki"])
box("maneki-bib", (0.05, 0.01, 0.02), (0, -0.05, 0.11), "seal", 0.004, P["maneki"])
P["radiador"] = empty("prop-radiador", (-2.2, 1.0, 0), room)
for i in range(6):
    box(f"heater-fin{i}", (0.06, 0.05, 0.5), (0, -0.2 + i * 0.08, 0.3), "paper", 0.015, P["radiador"])
P["tetera"] = empty("prop-tetera", (1.35, -0.35, 0), room)
sphere("teapot-body", 0.09, (0, 0, 0.08), "ink", scale=(1, 1, 0.85), parent=P["tetera"])
cyl("teapot-spout", 0.015, 0.09, (0.1, 0, 0.1), "ink", 8, 0, P["tetera"], rot=(0, 0.9, 0))
cyl("teapot-lid", 0.04, 0.02, (0, 0, 0.16), "ink", parent=P["tetera"])
P["potos"] = empty("prop-potos", (X0 + 0.35, Y1 - 0.4, 0), room)
lathe("potos-pot", [(0.001, 1.5), (0.1, 1.5), (0.12, 1.62), (0.001, 1.62)], (0, 0, 0), "paper", parent=P["potos"])
cyl("potos-rope", 0.003, 1.1, (0, 0, 2.15), "rope", 6, 0, P["potos"])
for k in range(9):
    a = k * 0.7; sphere(f"potos-leaf{k}", 0.05, (0.08 * math.cos(a), 0.08 * math.sin(a) - 0.02, 1.58 - k * 0.07), "leaf", scale=(1, 0.5, 0.8), parent=P["potos"])
P["cintas"] = empty("prop-cintas", (-0.3, Y1 - 0.005, 0), room)
for k, (x, z, c) in enumerate(((0, 1.6, "seal"), (0.12, 1.5, "cloth"), (-0.1, 1.45, "gold"))):
    box(f"tape{k}", (0.22, 0.004, 0.035), (x, 0, z), c, 0, P["cintas"], rot=(0, 0.25 * (k - 1), 0))

# aplicar modificadores (bevel) antes de exportar
for o in list(bpy.data.objects):
    if o.type == "MESH" and o.modifiers:
        bpy.context.view_layer.objects.active = o
        for m in list(o.modifiers): bpy.ops.object.modifier_apply({"object": o} if bpy.app.version < (4, 0, 0) else None, modifier=m.name) if False else None

dg = bpy.context.evaluated_depsgraph_get()
for o in [o for o in bpy.data.objects if o.type == "MESH" and o.modifiers]:
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
    o.modifiers.clear(); old = o.data; o.data = me; bpy.data.meshes.remove(old)

bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", export_draco_mesh_compression_enable=False,
                          export_draco_mesh_compression_level=6, export_apply=True, export_yup=True,
                          export_materials="EXPORT", export_extras=False, export_lights=False, export_cameras=False)
print("OK", OUT, len(bpy.data.objects), "objects")
