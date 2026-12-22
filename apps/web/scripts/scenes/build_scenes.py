"""
Decorados de las peleas y la historia, modelados por código y renderizados en Blender en segundo plano:

  blender -b -P apps/web/scripts/scenes/build_scenes.py -- <carpeta> [escena ...] [--draft]

Por escena salen dos capas PNG: <id>-back (el sitio) y <id>-front (primer término a contraluz, con transparencia).
pack.py las pasa a WebP en public/scenes. La mascota se dibuja encima, en y = 0, con los pies al 76 % del alto.
"""
import bpy, bmesh, math, random, sys, os
from mathutils import Vector

ARGS = sys.argv[sys.argv.index("--") + 1:]; DRAFT = "--draft" in ARGS; ARGS = [a for a in ARGS if a != "--draft"]; OUT = ARGS[0]; ONLY = ARGS[1:]
os.makedirs(OUT, exist_ok=True)

def srgb(h):
    h = h.lstrip("#"); c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c] + [1]
def node(m, t): return next(n for n in m.node_tree.nodes if n.type == t)

MATS = {}
def mat(col, rough=0.8, emit=0.0, metal=0.0, grain=0.0, scale=6.0, bump=0.0, stretch=(1, 1, 1), alpha=1.0):
    """Color plano con veta suave (ruido estirado): madera, piedra, tela según `stretch` y `scale`."""
    key = (col, rough, emit, metal, grain, scale, bump, stretch, alpha)
    if key in MATS: return MATS[key]
    m = bpy.data.materials.new(col); m.use_nodes = True; t = m.node_tree; b = node(m, "BSDF_PRINCIPLED")
    b.inputs["Base Color"].default_value = srgb(col); b.inputs["Roughness"].default_value = rough; b.inputs["Metallic"].default_value = metal
    if alpha < 1: b.inputs["Alpha"].default_value = alpha
    if emit: b.inputs["Emission Color"].default_value = srgb(col); b.inputs["Emission Strength"].default_value = emit
    if grain or bump:
        co = t.nodes.new("ShaderNodeTexCoord"); mp = t.nodes.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = stretch; nz = t.nodes.new("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = scale; nz.inputs["Detail"].default_value = 6
        t.links.new(co.outputs["Object"], mp.inputs["Vector"]); t.links.new(mp.outputs["Vector"], nz.inputs["Vector"])
        if grain:
            r = t.nodes.new("ShaderNodeValToRGB"); c = srgb(col); r.color_ramp.elements[0].position = 0.3; r.color_ramp.elements[1].position = 0.72
            r.color_ramp.elements[0].color = [x * (1 - grain) for x in c[:3]] + [1]; r.color_ramp.elements[1].color = [min(1, x * (1 + grain * 0.7)) for x in c[:3]] + [1]
            t.links.new(nz.outputs["Fac"], r.inputs["Fac"]); t.links.new(r.outputs["Color"], b.inputs["Base Color"])
        if bump:
            bp = t.nodes.new("ShaderNodeBump"); bp.inputs["Strength"].default_value = bump; bp.inputs["Distance"].default_value = 0.02; t.links.new(nz.outputs["Fac"], bp.inputs["Height"]); t.links.new(bp.outputs["Normal"], b.inputs["Normal"])
    MATS[key] = m; return m

FRONT = False; FG = []
def link(o): bpy.context.collection.objects.link(o); (FG.append(o) if FRONT else None); return o
def finish(me, name, loc, rot, m, bevel=0.0, smooth=False):
    o = link(bpy.data.objects.new(name, me)); o.location = loc; o.rotation_euler = rot; o.data.materials.append(m)
    if bevel: x = o.modifiers.new("b", "BEVEL"); x.width = bevel; x.segments = 2; x.limit_method = "ANGLE"
    if smooth:
        for f in me.polygons: f.use_smooth = True
    return o
def box(size, loc, m, bevel=0.012, rot=(0, 0, 0)):
    me = bpy.data.meshes.new("b"); bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); bmesh.ops.scale(bm, vec=Vector(size), verts=bm.verts); bm.to_mesh(me); bm.free(); return finish(me, "box", loc, rot, m, bevel)
def cyl(r, h, loc, m, seg=28, rot=(0, 0, 0), r2=None, bevel=0.0):
    me = bpy.data.meshes.new("c"); bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r, radius2=r if r2 is None else r2, depth=h); bm.to_mesh(me); bm.free(); o = finish(me, "cyl", loc, rot, m, bevel, True)
    return o
def ball(r, loc, m, scale=(1, 1, 1), seg=24):
    me = bpy.data.meshes.new("s"); bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=seg // 2, radius=r); bm.to_mesh(me); bm.free(); o = finish(me, "ball", loc, (0, 0, 0), m, 0, True); o.scale = scale; return o
def quads(rects, m, y):
    """Muchos rectángulos en el plano xz en una sola malla (ventanas, LED)."""
    me = bpy.data.meshes.new("q"); vs, fs = [], []
    for x, z, w, h in rects: i = len(vs); vs += [(x, y, z), (x + w, y, z), (x + w, y, z + h), (x, y, z + h)]; fs.append((i, i + 1, i + 2, i + 3))
    me.from_pydata(vs, [], fs); return finish(me, "quads", (0, 0, 0), (0, 0, 0), m)
def tube(pts, r, m, res=10):
    cu = bpy.data.curves.new("t", "CURVE"); cu.dimensions = "3D"; cu.bevel_depth = r; cu.bevel_resolution = 3; cu.resolution_u = res; sp = cu.splines.new("NURBS"); sp.points.add(len(pts) - 1); sp.use_endpoint_u = True; sp.order_u = 3
    for p, q in zip(sp.points, pts): p.co = (*q, 1)
    o = link(bpy.data.objects.new("tube", cu)); o.data.materials.append(m); return o
def sag(a, b, d, n=7): return [tuple(a[k] + (b[k] - a[k]) * i / (n - 1) - (d * 4 * (i / (n - 1)) * (1 - i / (n - 1)) if k == 2 else 0) for k in range(3)) for i in range(n)]
def light(kind, loc, energy, col="#ffd9a0", size=0.4, rot=None, spot=1.2, to=None, sy=None):
    l = bpy.data.lights.new("l", kind); l.energy = energy; l.color = srgb(col)[:3]
    if kind == "AREA":
        l.size = size
        if sy: l.shape = "RECTANGLE"; l.size_y = sy
    else: l.shadow_soft_size = size
    if kind == "SPOT": l.spot_size = spot; l.spot_blend = 0.8
    o = link(bpy.data.objects.new("l", l)); o.location = loc
    if to is not None: o.rotation_euler = (Vector(to) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    elif rot: o.rotation_euler = rot
    return o
def lantern(loc, r=0.22, h=0.52, col="#ffcf8c", emit=1.5, power=60, cord=1.2):
    x, y, z = loc; me = bpy.data.meshes.new("lan"); bm = bmesh.new(); seg, rings = 30, []; N = 18
    for i in range(N + 1):
        t = i / N; rr = r * (0.42 + 0.58 * math.sin(math.pi * (0.13 + 0.74 * t))) * (1 + (0.018 if i % 2 else -0.012)); rings.append([bm.verts.new((rr * math.cos(a), rr * math.sin(a), h * (t - 0.5))) for a in (k / seg * 2 * math.pi for k in range(seg))])
    for a, b in zip(rings, rings[1:]):
        for i in range(seg): bm.faces.new((a[i], a[(i + 1) % seg], b[(i + 1) % seg], b[i]))
    bm.to_mesh(me); bm.free(); o = finish(me, "lantern", loc, (0, 0, 0), mat(col, 1, emit), 0, True); o.visible_shadow = False
    for s in (-1, 1): cyl(r * 0.52, 0.05, (x, y, z + s * h * 0.5), mat("#2b211c", 0.5), bevel=0.008)
    cyl(0.008, cord, (x, y, z + h / 2 + cord / 2), mat("#1c1512"), 8); cyl(0.012, 0.16, (x, y, z - h / 2 - 0.1), mat("#c8553d"), 8)
    if power: light("POINT", loc, power, "#ffc27a", r * 0.9)
def noren(x, y, z, w, h, col, n=4, mark=None):
    """Cortina partida de tienda, con caída."""
    for i in range(n):
        ww = w / n; me = bpy.data.meshes.new("nor"); vs, fs = [], []; X, Z = 6, 8
        for a in range(Z + 1):
            for b in range(X + 1): t = b / X; vs.append((x - w / 2 + ww * i + 0.012 + (ww - 0.024) * t, y + 0.03 * math.sin(t * math.pi * 2 + i) * (a / Z) + random.uniform(-0.004, 0.004), z - h * a / Z))
        for a in range(Z):
            for b in range(X): q = a * (X + 1) + b; fs.append((q, q + 1, q + X + 2, q + X + 1))
        me.from_pydata(vs, [], fs); finish(me, "noren", (0, 0, 0), (0, 0, 0), mat(col, 0.95, grain=0.12, scale=30), 0, True)
    cyl(0.018, w + 0.16, (x, y, z + 0.01), mat("#4a3426", 0.6), 12, (0, math.pi / 2, 0))
    if mark: ring = cyl(h * 0.2, 0.004, (x, y - 0.05, z - h * 0.5), mat(mark, 0.95), 40, (math.pi / 2, 0, 0))
def city(y, x0, x1, base, lo, hi, body, win, emit, dens=0.4, wmin=0.7, wmax=1.7, seed=1, cell=0.17):
    r = random.Random(seed); x = x0; rects = []
    while x < x1:
        w = r.uniform(wmin, wmax); h = r.uniform(lo, hi); box((w, 0.6, h + 4), (x + w / 2, y + 0.3, base + h / 2 - 2), mat(body, 1), 0)
        if r.random() < 0.45: box((w * 0.4, 0.4, 0.3), (x + w * 0.5, y + 0.3, base + h + 0.12), mat(body, 1), 0)
        if r.random() < 0.4: cyl(0.012, 0.9, (x + w * r.uniform(0.2, 0.8), y + 0.2, base + h + 0.45), mat(body, 1), 6)
        for i in range(int((w - 0.1) / cell)):
            for j in range(int(h / (cell * 1.35))):
                if r.random() < dens * (0.4 + 0.6 * r.random()): rects.append((x + 0.08 + i * cell, base + 0.15 + j * cell * 1.35, cell * 0.52, cell * 0.72))
        x += w + (r.uniform(0.05, 0.5) if r.random() < 0.35 else 0.02)
    if rects: quads(rects, mat(win, 1, emit), y - 0.012)
def boards(w, d, y0, col, n=14, rough=0.4):
    for i in range(n): x = -w / 2 + w * (i + 0.5) / n; box((w / n - 0.012, d, 0.06), (x, y0 + d / 2, -0.03), mat(random.Random(i).choice(col), rough, grain=0.22, scale=5, stretch=(5, 0.35, 5), bump=0.12), 0.006)
def sky(top, bottom, strength=1.0):
    w = bpy.data.worlds.new("w"); bpy.context.scene.world = w; w.use_nodes = True; t = w.node_tree; bg = next(n for n in t.nodes if n.type == "BACKGROUND")
    co = t.nodes.new("ShaderNodeTexCoord"); s = t.nodes.new("ShaderNodeSeparateXYZ"); r = t.nodes.new("ShaderNodeValToRGB"); r.color_ramp.elements[0].position = 0.0; r.color_ramp.elements[1].position = 0.42; r.color_ramp.elements[0].color = srgb(bottom); r.color_ramp.elements[1].color = srgb(top)
    t.links.new(co.outputs["Generated"], s.inputs[0]); t.links.new(s.outputs["Z"], r.inputs[0]); t.links.new(r.outputs[0], bg.inputs[0]); bg.inputs[1].default_value = strength
def haze(dens, col="#ffffff", size=(16, 12, 7), loc=(0, 3.4, 3)):
    o = box(size, loc, mat("#ffffff"), 0); m = bpy.data.materials.new("haze"); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); out = t.nodes.new("ShaderNodeOutputMaterial"); v = t.nodes.new("ShaderNodeVolumeScatter"); v.inputs["Density"].default_value = dens; v.inputs["Color"].default_value = srgb(col); v.inputs["Anisotropy"].default_value = 0.35
    t.links.new(v.outputs[0], out.inputs["Volume"]); o.data.materials.clear(); o.data.materials.append(m)
def crate(x, y, z, s, rot=0.0, col="#9a7350"):
    box((s, s * 0.8, s * 0.72), (x, y, z + s * 0.36), mat(col, 0.85, grain=0.25, scale=6, stretch=(0.4, 4, 4)), 0.012, (0, 0, rot))
    for k in (-1, 1): box((s * 1.03, s * 0.83, 0.035), (x, y, z + s * 0.36 + k * s * 0.25), mat("#6f4f36", 0.8), 0.006, (0, 0, rot))

# ---------- escenas ----------
def dojo():
    sky("#1b1a24", "#2c2530", 0.25)
    boards(9, 8, -4, ["#8a5a38", "#7d5032", "#946341"], 20, 0.32)
    for i in range(3): box((1.86, 2.5, 0.05), (-1.9 + i * 1.9, 0.35, 0.02), mat("#cdbf87", 0.95, grain=0.14, scale=60, stretch=(6, 0.4, 1), bump=0.2), 0.01)
    for i in range(4): box((0.05, 2.5, 0.056), (-2.85 + i * 1.9, 0.35, 0.021), mat("#3b3f35", 0.9), 0)
    # pared de shoji encendida por detrás
    wood = mat("#6d452b", 0.55, grain=0.25, scale=6, stretch=(1, 1, 0.3)); dark = mat("#4a2e1d", 0.55, grain=0.2, scale=5)
    for i in range(6):
        x = -3.75 + i * 1.5; box((1.44, 0.02, 2.05), (x, 3.2, 1.22), mat("#ffdca6", 1, 0.55), 0)
        for k in range(5): box((0.018, 0.03, 2.05), (x - 0.72 + 1.44 * k / 4, 3.18, 1.22), wood, 0)
        for k in range(7): box((1.44, 0.03, 0.018), (x, 3.18, 0.2 + 2.05 * k / 6), wood, 0)
        box((0.07, 0.07, 2.15), (x - 0.75, 3.15, 1.2), dark, 0.008)
        box((1.44, 0.05, 0.26), (x, 3.17, 0.1), wood, 0.008)
    box((9.4, 0.14, 0.2), (0, 3.1, 2.36), dark, 0.012); box((9.4, 0.04, 0.7), (0, 3.2, 2.8), mat("#d9c7a5", 0.95, grain=0.08, scale=8), 0); box((9.4, 0.16, 0.16), (0, 3.08, 3.2), dark, 0.012)
    for x in (-4.1, 4.1): box((0.2, 0.2, 3.6), (x, 2.6, 1.8), dark, 0.02); box((0.18, 6, 0.2), (x, 0.4, 3.1), dark, 0.02)
    for y in (0.4, 1.9): box((9, 0.16, 0.18), (0, y, 3.34), dark, 0.02)
    # pergamino con ensō, espadas de madera y tambor
    box((0.95, 0.02, 1.5), (0, 3.06, 1.62), mat("#f4ead6", 0.95), 0); bpy.ops.mesh.primitive_torus_add(location=(0, 3.04, 1.66), rotation=(math.pi / 2, 0.4, 0), major_radius=0.27, minor_radius=0.03, major_segments=60); bpy.context.object.data.materials.append(mat("#241d1a", 0.9)); bpy.context.object.scale = (1, 1, 0.15)
    box((0.09, 0.012, 0.09), (0.3, 3.045, 1.08), mat("#c8553d", 0.9), 0)
    for s in (-1, 1): cyl(0.03, 1.1, (0, 3.03, 1.64 + s * 0.78), dark, 16, (0, math.pi / 2, 0))
    for k in range(4): cyl(0.022, 1.25, (-2.75, 2.75, 0.62 + k * 0.2), mat("#a8794e", 0.5), 12, (0, math.pi / 2 + 0.02 * k, 0))
    for x in (-3.3, -2.2): box((0.07, 0.12, 1.4), (x, 2.8, 0.7), dark, 0.01)
    cyl(0.52, 0.66, (2.75, 2.4, 0.95), mat("#9c3d2c", 0.45, grain=0.15, scale=4), 40, (math.pi / 2, 0, 0.25), bevel=0.05)
    cyl(0.47, 0.68, (2.75, 2.4, 0.95), mat("#ead9b8", 0.8), 40, (math.pi / 2, 0, 0.25))
    for x in (2.35, 3.15): box((0.1, 0.5, 0.55), (x, 2.4, 0.25), dark, 0.012, (0, 0, 0.25))
    lantern((-2.55, 1.5, 2.45), 0.3, 0.66, power=95); lantern((2.55, 1.5, 2.45), 0.3, 0.66, power=95)
    light("AREA", (0, 0.2, 3.6), 130, "#ffd9a2", 1.6, to=(0, 0.1, 0)); light("AREA", (0, 3.9, 1.6), 60, "#ffb870", 4, to=(0, 0, 0.4)); light("AREA", (-3, -4.5, 3), 40, "#7f93c4", 3, to=(0, 0, 0.6))
    haze(0.012)
def dojo_front():
    d = mat("#2a1b12", 0.7, grain=0.2, scale=5); box((0.34, 0.34, 4), (-1.62, -3.1, 1.8), d, 0.03); lantern((1.22, -2.9, 2.32), 0.17, 0.4, power=5, cord=1); light("AREA", (-1.2, -1.6, 2.4), 18, "#ffb870", 1, to=(-2, -3, 1.5))

def mercado():
    sky("#2a2340", "#a8605a", 0.6)
    g = mat("#4a4244", 0.22, grain=0.3, scale=3, bump=0.25)
    for i in range(9):
        for j in range(9): box((1.0, 1.0, 0.06), (-4 + i * 1.01 + (0.5 if j % 2 else 0), -3.6 + j * 1.01, -0.03 + random.Random(i * 9 + j).uniform(-0.004, 0.004)), g, 0.012)
    cols = [["#a8483a", "#e9d9b8"], ["#3f6b7a", "#e9d9b8"], ["#c08a45", "#5a2f25"]]
    for s in (-1, 1):
        for k in range(3):
            y = 0.9 + k * 1.75; x = s * (2.95 - k * 0.32); w = 1.5; wood = mat(["#7a5236", "#6a4630", "#82593b"][k], 0.8, grain=0.25, scale=6, stretch=(0.4, 3, 3))
            box((1.2, w, 0.82), (x + s * 0.25, y, 0.41), wood, 0.015); box((1.34, w + 0.1, 0.06), (x + s * 0.2, y, 0.85), mat("#a77a50", 0.6, grain=0.2, scale=6), 0.012)
            for q in (-1, 1): box((0.08, 0.08, 2.3), (x - s * 0.36, y + q * w / 2, 1.15), wood, 0.01)
            box((1.5, w + 0.35, 0.07), (x + s * 0.12, y, 2.36), mat("#5b4032", 0.85, grain=0.2), 0.015, (0, s * 0.16, 0)); box((0.02, w, 2.4), (x + s * 0.85, y, 1.2), mat("#4b352a", 0.9), 0)
            c = cols[(k + (s > 0)) % 3]
            for q in range(3):  # noren de lado
                me = bpy.data.meshes.new("n"); ww = w / 3 - 0.02; y0 = y - w / 2 + q * w / 3 + 0.01; xx = x - s * 0.38; me.from_pydata([(xx, y0, 2.22), (xx, y0 + ww, 2.22), (xx - s * 0.03, y0 + ww, 1.72), (xx + s * 0.02, y0, 1.72)], [], [(0, 1, 2, 3)]); finish(me, "n", (0, 0, 0), (0, 0, 0), mat(c[0], 0.95, grain=0.12, scale=20))
            for q in range(5):
                rr = random.Random(k * 7 + q + (50 if s > 0 else 0)); hh = rr.uniform(0.12, 0.3); (box((0.2, 0.2, hh), (x - s * 0.05 + rr.uniform(-0.12, 0.12), y - 0.56 + q * 0.28, 0.88 + hh / 2), mat(rr.choice(["#c9b48e", "#7f9466", "#c8553d", "#8592a6", "#d2a24c"]), 0.7), 0.02) if rr.random() < 0.6 else ball(0.1, (x - s * 0.05, y - 0.56 + q * 0.28, 0.97), mat(rr.choice(["#c8553d", "#d2a24c", "#7f9466"]), 0.55)))
            light("POINT", (x, y, 1.95), 34, "#ffb768", 0.12); ball(0.055, (x, y, 2.0), mat("#ffc878", 1, 3))
    # hileras de farolillos cruzando la calle
    for j, (y, z, d) in enumerate(((0.9, 2.95, 0.35), (2.7, 3.05, 0.4), (4.6, 3.2, 0.4))):
        p = sag((-3.1, y, z), (3.1, y + 0.2, z + 0.1), d, 9); tube(p, 0.008, mat("#1c1512"))
        for i in range(1, 8): q = p[i]; o = ball(0.12, (q[0], q[1], q[2] - 0.15), mat(["#ffbd66", "#ff8a5c", "#ffd596"][(i + j) % 3], 1, 1.5), (1, 1, 1.15)); cyl(0.05, 0.03, (q[0], q[1], q[2] - 0.02), mat("#2b211c"), 12)
        light("AREA", (0, y, z - 0.3), 50, "#ffb067", 3, to=(0, y, 0), sy=0.3)
    # letreros de tubo: los dos únicos neones
    tube([(1.75, 4.4, 1.9), (1.75, 4.4, 2.6), (1.98, 4.4, 2.72), (2.2, 4.4, 2.6), (2.2, 4.4, 1.9)], 0.022, mat("#7fe8cf", 1, 9)); light("POINT", (1.9, 4.2, 2.3), 26, "#7fe8cf", 0.2)
    tube([(-2.2, 5.6, 2.1), (-1.8, 5.6, 2.75), (-1.4, 5.6, 2.1), (-2.2, 5.6, 2.1)], 0.022, mat("#ff8d8d", 1, 8)); light("POINT", (-1.8, 5.4, 2.4), 24, "#ff8d8d", 0.2)
    city(8.5, -9, 9, 0, 1.7, 3.7, "#33283a", "#ffb765", 1.1, 0.2, seed=4); city(13, -13, 13, 0, 3.4, 6, "#54404f", "#ffd19a", 0.7, 0.12, seed=9)
    crate(-1.95, 0.95, 0, 0.5, 0.2); crate(-2.02, 1.0, 0.37, 0.4, -0.15); crate(1.95, 2.3, 0, 0.46, 0.3)
    light("AREA", (0, -0.4, 3.9), 95, "#ffd0a0", 1.6, to=(0, 0.2, 0)); light("AREA", (2, -5, 3), 45, "#6d86bd", 3, to=(0, 0, 0.6)); haze(0.03, "#ffe6cf")
def mercado_front():
    crate(-1.5, -3.0, 0.42, 0.55, 0.3, "#4a3324"); crate(-1.46, -3.0, 0.82, 0.4, -0.1, "#4a3324"); p = sag((0.3, -3, 2.5), (2.2, -3, 2.55), 0.16); tube(p, 0.008, mat("#1c1512"))
    for i in (2, 4): ball(0.1, (p[i][0], p[i][1], p[i][2] - 0.13), mat("#ff9f5e", 1, 1.3), (1, 1, 1.15))
    light("AREA", (0, -1.6, 2.6), 16, "#ffb067", 1.5, to=(-1.8, -3, 0.6))

def torre():
    sky("#1c2850", "#8a7f9e", 0.7)
    fl = mat("#2f3a46", 0.12, grain=0.12, scale=2)
    for i in range(7):
        for j in range(6): box((1.38, 1.38, 0.06), (-4.2 + i * 1.4, -3 + j * 1.4, -0.03), fl, 0.006)
    fr = mat("#1f2831", 0.35, metal=0.4); box((11, 0.12, 0.18), (0, 4.4, 3.6), fr, 0.01); box((11, 0.12, 0.14), (0, 4.4, 0.07), fr, 0.01)
    for i in range(7): box((0.07, 0.14, 3.6), (-4.5 + i * 1.5, 4.4, 1.8), fr, 0.006)
    box((11, 0.06, 0.05), (0, 4.4, 2.35), fr, 0)
    city(8, -9, 9, -3.5, 4.2, 7.4, "#26324f", "#ffc37d", 1.15, 0.26, seed=3, cell=0.12); city(12, -14, 14, -4, 6.4, 10.5, "#3a4770", "#ffd6a0", 0.8, 0.18, seed=8, cell=0.14)
    ball(0.75, (-1.9, 20, 7.6), mat("#fff0d2", 1, 3.2))
    for s in (-1, 1):
        for y in (0.9, 3.0): box((0.55, 0.55, 3.8), (s * 3.55, y, 1.9), mat("#46525d", 0.4, grain=0.08, scale=3), 0.03); box((0.03, 0.03, 3.4), (s * 3.26, y - 0.29, 1.9), mat("#8fe8d2", 1, 5), 0)
        # maceteros
        cyl(0.26, 0.42, (s * 2.72, 3.7, 0.21), mat("#e3d8c4", 0.7), 32, r2=0.32, bevel=0.02)
        for k in range(11): rr = random.Random(k + s); a = rr.uniform(0, 6.28); tube([(s * 2.72, 3.7, 0.4), (s * 2.72 + 0.16 * math.cos(a), 3.7 + 0.1 * math.sin(a), 0.85), (s * 2.72 + 0.46 * math.cos(a), 3.7 + 0.3 * math.sin(a), 0.75 + rr.uniform(0, 0.5))], 0.022, mat("#5d7a5a", 0.6))
    # mostrador
    box((2.6, 0.55, 0.9), (0, 3.35, 0.45), mat("#8d6a4b", 0.45, grain=0.22, scale=5, stretch=(0.3, 3, 3)), 0.03); box((2.75, 0.68, 0.06), (0, 3.32, 0.93), mat("#e9e0d0", 0.25), 0.015); box((2.4, 0.02, 0.03), (0, 3.06, 0.13), mat("#8fe8d2", 1, 6), 0)
    for k in range(3): box((0.16, 0.02, 0.16), (-0.24 + k * 0.24, 3.06, 0.55), mat("#e9e0d0" if k != 1 else "#c8553d", 0.5), 0.004)
    box((11, 7, 0.1), (0, 1.2, 3.85), mat("#27313b", 0.7), 0)
    for x in (-1.7, 0, 1.7): box((0.09, 5.2, 0.03), (x, 1, 3.78), mat("#fff1d6", 1, 5), 0)
    light("AREA", (0, 0.2, 3.7), 120, "#ffeccc", 2.4, to=(0, 0.1, 0)); light("AREA", (0, 5.4, 3), 70, "#8da3e0", 5, to=(0, 0, 0.5)); light("AREA", (-3, -4.6, 2.6), 36, "#ffc79a", 2, to=(0, 0, 0.7)); haze(0.008, "#dfe8ff")
def torre_front():
    box((0.5, 0.5, 4), (1.68, -3.1, 1.8), mat("#1a222b", 0.4), 0.04); box((0.03, 0.03, 3.6), (1.41, -3.37, 1.9), mat("#8fe8d2", 1, 1.4), 0); light("AREA", (0.6, -1.6, 2.4), 14, "#ffeccc", 1, to=(2, -3, 1.5))

def servidores():
    sky("#070b0c", "#0d1514", 0.3)
    fl = mat("#26302e", 0.28, grain=0.2, scale=3, metal=0.2)
    for i in range(10):
        for j in range(12): box((0.78, 0.78, 0.05), (-3.6 + i * 0.8, -3 + j * 0.8, -0.025), fl, 0.01)
    r = random.Random(5); led = {c: [] for c in ("#7ff0d0", "#ffbe6b", "#ff7d6b")}
    for s in (-1, 1):
        for k in range(6):
            y = 0.4 + k * 1.05; x = s * 2.75; box((0.9, 0.96, 2.7), (x, y, 1.35), mat("#1c2423", 0.45, metal=0.3), 0.02)
            for u in range(12):
                z = 0.2 + u * 0.21; box((0.02, 0.86, 0.17), (x - s * 0.455, y, z), mat("#2c3836" if u % 3 else "#34423f", 0.5), 0.004)
                for q in range(5):
                    if r.random() < 0.6: c = r.choices(list(led), (7, 2, 1))[0]; box((0.012, 0.035, 0.022), (x - s * 0.472, y - 0.3 + q * 0.1, z), mat(c, 1, 9), 0)
            if r.random() < 0.8: light("POINT", (x - s * 0.7, y, r.uniform(0.6, 2)), 3.5, "#7ff0d0", 0.2)
        for q in range(5): y = 0.2 + q * 1.3; tube(sag((s * 2.4, y, 2.85), (s * 0.9, y + 0.7, 3.25), 0.5), 0.028, mat(["#5a2f29", "#2d3a44", "#3f3a2b"][q % 3], 0.6))
    for q in range(7): y = 0.6 + q * 0.9; tube(sag((-2.4, y, 3.0), (2.4, y + 0.3, 3.05), 0.22 + 0.12 * (q % 3)), 0.02, mat(["#5a2f29", "#1f2a2f", "#3f3a2b"][q % 3], 0.6))
    box((7, 9, 0.1), (0, 2.6, 3.5), mat("#121918", 0.9), 0)
    # al fondo, un puesto con farolillo y nidos de las mascotas conectadas
    box((6, 0.1, 4), (0, 7.2, 1.6), mat("#141d1b", 0.9), 0); lantern((0.55, 6.2, 1.9), 0.24, 0.54, "#ffcf94", 5, 120, 1.2)
    for x in (-1.1, -0.35, 1.3): ball(0.3, (x, 6.6, 0.22), mat("#8a6a50", 0.95, grain=0.2, scale=12), (1.2, 0.9, 0.7)); tube([(x, 6.5, 0.4), (x + 0.2, 6.3, 1.1), (x + 0.1, 6.4, 3)], 0.018, mat("#7ff0d0", 1, 1.6))
    light("AREA", (0, 0.1, 3.3), 75, "#bff5e4", 1.6, to=(0, 0.1, 0)); light("AREA", (2.4, -4.6, 2.6), 34, "#ffb27a", 2, to=(0, 0, 0.7)); haze(0.05, "#cfeee4")
def servidores_front():
    for k, x in enumerate((-1.4, -1.0, 1.2)): tube(sag((x - 0.6, -3, 2.62), (x + 0.5, -2.9, 2.6), 0.5 + 0.16 * k), 0.035, mat("#101615", 0.6))
    box((0.5, 0.4, 3), (1.78, -3, 1.4), mat("#0f1514", 0.6), 0.03); light("AREA", (0, -1.6, 2.4), 10, "#7ff0d0", 1, to=(1.8, -3, 1.6))

def azotea():
    sky("#7d95c4", "#ffd0a4", 0.95)
    fl = mat("#a39382", 0.85, grain=0.18, scale=3, bump=0.15)
    for i in range(8):
        for j in range(6): box((1.28, 1.28, 0.06), (-4.5 + i * 1.3, -3 + j * 1.3, -0.03), fl, 0.014)
    par = mat("#8c7665", 0.85, grain=0.15, scale=4); box((11, 0.3, 0.62), (0, 3.3, 0.31), par, 0.02); box((11.1, 0.42, 0.09), (0, 3.3, 0.66), mat("#b39c86", 0.8), 0.015)
    # depósito de agua, antena y ventilación
    wood = mat("#7c553a", 0.8, grain=0.3, scale=6, stretch=(4, 4, 0.3)); cyl(0.74, 1.15, (-2.85, 2.35, 1.75), wood, 40); cyl(0.85, 0.42, (-2.85, 2.35, 2.52), mat("#5a4334", 0.8), 40, r2=0.06)
    for z in (1.35, 1.75, 2.15): bpy.ops.mesh.primitive_torus_add(location=(-2.85, 2.35, z), major_radius=0.745, minor_radius=0.016, major_segments=60); bpy.context.object.data.materials.append(mat("#3b3230", 0.5, metal=0.6))
    for x in (-3.35, -2.35):
        for y in (1.95, 2.75): box((0.08, 0.08, 1.2), (x, y, 0.6), mat("#4d392c", 0.7), 0.008)
    box((0.95, 0.75, 0.8), (2.75, 2.35, 0.4), mat("#b9b1a5", 0.6, metal=0.2), 0.03); cyl(0.27, 0.05, (2.75, 1.96, 0.42), mat("#4b4744", 0.5), 30, (math.pi / 2, 0, 0)); cyl(0.02, 2.7, (3.45, 2.7, 1.35), mat("#3b3634", 0.4, metal=0.6), 10)
    for k in range(4): box((0.9 - k * 0.16, 0.016, 0.016), (3.45, 2.7, 1.75 + k * 0.24), mat("#3b3634", 0.4), 0)
    # tendedero con telas
    a, bb = (-1.9, 2.75, 2.15), (3.4, 2.75, 2.25); p = sag(a, bb, 0.16, 9); tube(p, 0.007, mat("#3b3230"))
    for i, c in ((2, "#f2e6d2"), (3, "#c8553d"), (5, "#f2e6d2"), (6, "#5d7f8c")): noren(p[i][0], 2.75, p[i][2] - 0.01, 0.5, 0.72, c, 1)
    cyl(0.025, 2.2, (-1.9, 2.75, 1.1), mat("#4d392c"), 10)
    city(8, -10, 10, -4, 3.2, 6.6, "#8a7078", "#ffdca0", 0.9, 0.1, seed=12); city(13, -15, 15, -4, 4.8, 8.2, "#bd9793", "#ffe9c4", 0.6, 0.06, seed=21); city(20, -22, 22, -4, 6.4, 10, "#e3bfae", "#ffffff", 0.4, 0.03, seed=33)
    ball(1.5, (3.2, 34, 9.6), mat("#ffe2a6", 1, 3)); light("SUN", (4, 12, 6), 3.4, "#ffbf8a", 0.05, to=(0, 0, 0)); light("AREA", (0, -4.6, 3.6), 110, "#c3cdf0", 4, to=(0, 0, 0.6)); light("AREA", (0, 0, 4), 60, "#ffe0bd", 2, to=(0, 0, 0)); haze(0.006, "#ffd9bd", (40, 26, 14), (0, 12, 5))
def azotea_front():
    cyl(0.05, 4, (-1.36, -3, 1.6), mat("#2c211d", 0.6), 16); tube(sag((-1.36, -3, 2.3), (2.6, -3, 2.62), 0.14), 0.012, mat("#241b18"))
    for k in range(9): rr = random.Random(k); a = rr.uniform(0.3, 2.8); tube([(1.5, -3, 0.2), (1.5 + 0.16 * math.cos(a), -3, 0.62), (1.5 + 0.45 * math.cos(a), -3.05, 0.66 + 0.36 * math.sin(a))], 0.02, mat("#33432f", 0.7))
    light("AREA", (1, -1.4, 2.4), 24, "#ffbf8a", 1.4, to=(0, -3, 1))

def bano():
    """Ofuro: bañera de madera, azulejo y vapor. La mascota se baña delante."""
    sky("#cfe0e2", "#f6e6cf", 0.35)
    tile = mat("#b9cdc6", 0.3, grain=0.08, scale=3)
    for i in range(12):
        for j in range(10): box((0.78, 0.78, 0.05), (-4.3 + i * 0.8, -3 + j * 0.8, -0.03), mat(["#b9cdc6", "#aec4bd", "#c3d4cd"][(i * 7 + j * 3) % 3], 0.28), 0.012)
    for i in range(17):
        for j in range(8): box((0.5, 0.04, 0.24), (-4.2 + i * 0.52 + (0.26 if j % 2 else 0), 3.3, 0.14 + j * 0.262), mat(["#e9e3d4", "#e2dac8", "#efe9dc"][(i * 5 + j) % 3], 0.3), 0.012)
    wood = mat("#b98a5c", 0.55, grain=0.25, scale=6, stretch=(0.5, 3, 3)); dark = mat("#7d5638", 0.55, grain=0.2, scale=5)
    box((9, 0.1, 0.14), (0, 3.26, 2.26), dark, 0.012)
    for i in range(22): box((0.4, 0.05, 1.5), (-4.4 + i * 0.42, 3.32, 3.05), mat(["#c49a6c", "#b88c5e"][i % 2], 0.6, grain=0.2, scale=5, stretch=(4, 4, 0.4)), 0.008)
    # ventana redonda con luz de fuera
    cyl(0.78, 0.1, (1.95, 3.24, 2.35), dark, 60, (math.pi / 2, 0, 0)); cyl(0.68, 0.12, (1.95, 3.22, 2.35), mat("#ffedc9", 1, 1.3), 60, (math.pi / 2, 0, 0))
    for k in (-1, 1): box((0.03, 0.03, 1.34), (1.95 + k * 0.23, 3.14, 2.35), dark, 0); box((1.34, 0.03, 0.03), (1.95, 3.14, 2.35 + k * 0.23), dark, 0)
    # bañera de duelas con agua
    for i in range(30): a = i / 30 * 2 * math.pi; box((0.27, 0.07, 1.05), (-0.35 + 1.28 * math.cos(a), 2.05 + 0.82 * math.sin(a), 0.52), wood, 0.012, (0, 0, math.atan2(0.82 * math.cos(a), -1.28 * math.sin(a))))
    for z in (0.22, 0.84): bpy.ops.mesh.primitive_torus_add(location=(-0.35, 2.05, z), major_radius=1.0, minor_radius=0.022, major_segments=80); o = bpy.context.object; o.scale = (1.33, 0.875, 1); o.data.materials.append(mat("#8c7a5a", 0.4, metal=0.7))
    cyl(1.0, 0.04, (-0.35, 2.05, 0.93), mat("#9fd3cf", 0.08), 60).scale = (1.22, 0.77, 1)
    for x, y in ((-0.9, 1.9), (0.1, 2.2), (0.35, 1.8)): ball(0.085, (x, y, 0.98), mat("#e9b44c", 0.5))   # yuzus flotando
    # taburete, cubo, estante con botes y toallas
    box((0.62, 0.4, 0.07), (2.35, 1.5, 0.42), wood, 0.02)
    for q in (-1, 1): box((0.07, 0.36, 0.4), (2.35 + q * 0.23, 1.5, 0.2), wood, 0.01)
    cyl(0.24, 0.3, (2.35, 1.5, 0.61), wood, 30, r2=0.28, bevel=0.01); cyl(0.262, 0.03, (2.35, 1.5, 0.66), mat("#8c7a5a", 0.4, metal=0.7), 40)
    box((1.3, 0.3, 0.05), (-2.7, 3.1, 1.5), wood, 0.01)
    for k, c in enumerate(("#c8553d", "#8fb7a8", "#e9d9b8", "#5d7f8c")): cyl(0.075, 0.24 + 0.05 * (k % 2), (-3.15 + k * 0.22, 3.08, 1.66 + 0.025 * (k % 2)), mat(c, 0.35), 24, bevel=0.012)
    for k, c in enumerate(("#f4ead6", "#c8836e", "#8592a6")): cyl(0.1, 0.42, (-2.2, 2.98, 1.62 + k * 0.17), mat(c, 0.95, grain=0.1, scale=30), 24, (math.pi / 2, 0, 0))
    noren(-3.25, 2.4, 2.2, 1.1, 0.9, "#5d7f8c", 3)
    light("AREA", (1.6, 2.6, 2.6), 90, "#ffe3b0", 1.4, to=(-0.4, 0, 0)); light("AREA", (0, -0.2, 3.7), 105, "#ffe9cc", 2.4, to=(0, 0.1, 0)); light("AREA", (-3, -4.5, 2.8), 60, "#bcd6e6", 3, to=(0, 0, 0.6)); haze(0.022, "#fff6ea")
def bano_front():
    w = mat("#8a6342", 0.6, grain=0.2, scale=5); cyl(0.22, 0.3, (-1.42, -2.9, 0.42), w, 30, r2=0.26); ball(0.13, (-1.42, -2.9, 0.6), mat("#f4ead6", 0.9), (1.3, 1.1, 0.7)); light("AREA", (-0.4, -1.4, 2.4), 26, "#ffe3b0", 1.4, to=(-1.4, -3, 0.5))

def patio():
    """Jardín con porche de madera: sitio de sobra para jugar."""
    sky("#5fa3dd", "#ffe3bd", 1.25)
    boards(11, 3.4, -3.6, ["#c39a70", "#b98d62", "#cda57c"], 26, 0.5); box((11, 0.12, 0.3), (0, -0.2, -0.12), mat("#8a6649", 0.6), 0.01)
    g = mat("#9db36f", 0.95, grain=0.25, scale=3, bump=0.3); box((26, 13, 0.1), (0, 6.2, -0.16), g, 0)
    r = random.Random(3)
    for k in range(170): x, y = r.uniform(-5.4, 5.4), r.uniform(0.3, 5.6); tube([(x, y, -0.12), (x + r.uniform(-0.05, 0.05), y, 0.02 + r.uniform(0, 0.08))], 0.012, mat(r.choice(["#8aa35c", "#a9bd77", "#7a9450"]), 0.9))
    for k, (x, y, z) in enumerate(((-0.9, 1.0, 0.34), (-0.1, 1.75, 0.3), (0.75, 2.35, 0.32), (1.3, 3.1, 0.28))): ball(z, (x, y, -0.1), mat("#a39b8d", 0.9, grain=0.15, scale=4), (1.25, 0.95, 0.28))
    # farol de piedra
    st = mat("#a8a294", 0.95, grain=0.2, scale=6, bump=0.3); X, Y = 2.7, 2.7
    cyl(0.33, 0.14, (X, Y, -0.04), st, 6); cyl(0.12, 0.72, (X, Y, 0.38), st, 20); cyl(0.3, 0.12, (X, Y, 0.78), st, 6); box((0.34, 0.34, 0.3), (X, Y, 0.98), st, 0.02); box((0.18, 0.36, 0.17), (X, Y, 0.99), mat("#ffd08a", 1, 3), 0.01); cyl(0.5, 0.26, (X, Y, 1.25), st, 6, r2=0.08); ball(0.08, (X, Y, 1.43), st)
    # arce rojo
    tr = mat("#6b4c39", 0.9, grain=0.25, scale=6); tube([(-3.3, 3.2, -0.2), (-3.1, 3.15, 0.8), (-2.75, 3.2, 1.6), (-2.2, 3.1, 2.35)], 0.1, tr); tube([(-3.05, 3.15, 0.9), (-3.5, 3.1, 1.7), (-3.95, 3.2, 2.3)], 0.07, tr); tube([(-2.8, 3.2, 1.5), (-2.1, 3.3, 1.8), (-1.6, 3.2, 1.95)], 0.05, tr)
    for k in range(260):
        cx, cz = r.choice(((-2.4, 2.5), (-3.7, 2.45), (-1.75, 2.1), (-3.0, 2.85), (-2.1, 2.8))); a, d = r.uniform(0, 6.28), 0.72 * math.sqrt(r.random()); box((0.17, 0.02, 0.17), (cx + d * math.cos(a), 3.15 + r.uniform(-0.5, 0.5), cz + d * 0.55 * math.sin(a)), mat(r.choice(["#c8553d", "#d97a4a", "#b8452f", "#e0954f"]), 0.85), 0, (r.uniform(-1, 1), r.uniform(-1, 1), r.uniform(0, 3)))
    for k in range(16): box((0.13, 0.13, 0.01), (r.uniform(-4, 1), r.uniform(-1.6, 3), 0.02 if r.random() < 0.4 else -0.09), mat("#d97a4a", 0.85), 0, (0.2, 0.1, r.uniform(0, 3)))
    # valla de bambú, setos y tejado del porche
    for i in range(46): cyl(0.055, 1.35, (-5 + i * 0.222, 5.3, 0.55), mat(["#c2ad72", "#b39d62", "#cdb87f"][i % 3], 0.7), 12)
    for z in (0.35, 1.0): box((10.4, 0.06, 0.07), (0, 5.2, z), mat("#6f5a38", 0.8), 0.01)
    for k in range(9): ball(r.uniform(0.42, 0.62), (-4.6 + k * 1.15, 4.75, 0.1), mat(r.choice(["#7f9466", "#6f8658", "#8da574"]), 0.95, grain=0.35, scale=9, bump=0.6), (1.2, 0.8, 0.85))
    city(14, -13, 13, -1, 2.6, 5, "#b9c3d2", "#fff3d6", 0.4, 0.05, seed=5); city(20, -18, 18, -1, 4.6, 7.4, "#d6dbe4", "#ffffff", 0.3, 0.02, seed=11)
    box((11, 1.6, 0.12), (0, -1.1, 3.72), mat("#8a6649", 0.7, grain=0.2), 0.01); box((11, 0.16, 0.2), (0, -0.3, 3.56), mat("#7a5a40", 0.7), 0.012)
    for x in (-3.75, 3.75): box((0.18, 0.18, 3.7), (x, -0.3, 1.8), mat("#8a6649", 0.6, grain=0.2, scale=5), 0.015)
    light("SUN", (-5, 4, 8), 3.6, "#ffe6bd", 0.04, to=(0, 0, 0)); light("AREA", (0, -4.6, 3.4), 120, "#ffeed6", 4, to=(0, 0, 0.5)); light("AREA", (0, 0.4, 3.4), 70, "#fff3df", 2.4, to=(0, 0, 0))
def patio_front():
    for k in range(34): rr = random.Random(k); a = rr.uniform(0, 6.28); d = rr.uniform(0, 0.5); box((0.11, 0.02, 0.11), (1.45 + d * math.cos(a), -3 + rr.uniform(-0.1, 0.1), 2.35 + d * 0.5 * math.sin(a)), mat(rr.choice(["#a8432e", "#c0603a"]), 0.85), 0, (rr.uniform(-1, 1), rr.uniform(-1, 1), rr.uniform(0, 3)))
    tube([(2.3, -3, 2.75), (1.7, -3, 2.5), (1.15, -3, 2.3)], 0.02, mat("#3d2a20", 0.8)); light("AREA", (0.6, -1.5, 2.6), 30, "#ffe6bd", 1.4, to=(1.5, -3, 2.2))

def mesa():
    """Rincón de cocina con la mesa baja delante: para comer."""
    sky("#2d2a33", "#7a5a48", 0.4)
    boards(9, 8, -4, ["#b98d62", "#ad8056", "#c39a70"], 18, 0.42); box((9.4, 0.1, 4), (0, 3.0, 1.9), mat("#e6d7b9", 0.95, grain=0.06, scale=6), 0)
    wood = mat("#8f6242", 0.55, grain=0.25, scale=6, stretch=(0.4, 3, 3)); dark = mat("#5e3f2b", 0.55, grain=0.2, scale=5); box((9.4, 0.14, 0.18), (0, 2.92, 2.95), dark, 0.012)
    for x in (-4, 4): box((0.2, 0.2, 4), (x, 2.8, 1.9), dark, 0.02)
    # mueble de cocina con fuego, tetera y olla
    box((4.6, 0.7, 0.92), (-0.4, 2.55, 0.46), wood, 0.02); box((4.75, 0.82, 0.07), (-0.4, 2.52, 0.95), mat("#cfae82", 0.4, grain=0.18, scale=5), 0.015)
    for k in range(4): box((1.05, 0.03, 0.62), (-2.1 + k * 1.13, 2.19, 0.47), mat("#a57450", 0.5, grain=0.2, scale=6), 0.012); box((0.2, 0.05, 0.035), (-2.1 + k * 1.13, 2.16, 0.68), mat("#2b2521", 0.4), 0.006)
    ir = mat("#2f2c2b", 0.45, metal=0.5)
    cyl(0.25, 0.05, (-1.7, 2.45, 1.01), ir, 30); cyl(0.29, 0.3, (-1.7, 2.45, 1.18), ir, 40, bevel=0.05); cyl(0.3, 0.05, (-1.7, 2.45, 1.35), mat("#8f6242", 0.6), 40, bevel=0.01); ball(0.05, (-1.7, 2.45, 1.41), mat("#8f6242", 0.6))
    ball(0.24, (-0.75, 2.45, 1.2), mat("#c8553d", 0.35), (1.1, 1, 0.8)); tube([(-0.98, 2.45, 1.3), (-0.75, 2.45, 1.62), (-0.52, 2.45, 1.3)], 0.018, ir); tube([(-0.55, 2.4, 1.18), (-0.36, 2.36, 1.24), (-0.3, 2.34, 1.36)], 0.03, mat("#c8553d", 0.35))
    for k, c in enumerate(("#e9d9b8", "#8fb7a8", "#d2a24c")): cyl(0.13, 0.26, (0.45 + k * 0.34, 2.5, 1.12), mat(c, 0.4), 28, bevel=0.03); cyl(0.115, 0.05, (0.45 + k * 0.34, 2.5, 1.27), mat("#a57450", 0.6), 28)
    # baldas con cuencos y cortina
    for z in (1.85, 2.4): box((2.6, 0.32, 0.05), (0.35, 2.8, z), wood, 0.01)
    r = random.Random(4)
    for z in (1.85, 2.4):
        for k in range(7): h = r.uniform(0.1, 0.24); cyl(0.07, h, (-0.75 + k * 0.36, 2.78, z + 0.03 + h / 2), mat(r.choice(["#f4ead6", "#5d7f8c", "#c8553d", "#8fb7a8", "#3d484f"]), 0.4), 26, r2=r.uniform(0.07, 0.13), bevel=0.008)
    noren(-2.9, 2.7, 2.7, 1.5, 0.85, "#3f6b7a", 3); box((1.0, 0.6, 1.95), (3.1, 2.5, 0.97), mat("#9fb8ae", 0.35), 0.06); box((0.94, 0.02, 0.02), (3.1, 2.19, 1.25), mat("#5c6f67", 0.4), 0); cyl(0.02, 0.4, (2.72, 2.16, 1.5), mat("#e9e3d4", 0.3, metal=0.5), 12)
    for k, c in enumerate(("#c8553d", "#e2b34a", "#f4ead6")): box((0.12, 0.01, 0.12), (2.95 + k * 0.17, 2.19, 1.62 - 0.1 * (k % 2)), mat(c, 0.8), 0.004, (0, 0.1 * (k - 1), 0))
    lantern((0, 0.9, 2.95), 0.34, 0.5, "#ffd596", 1.6, 120, 0.8); light("AREA", (0, 0.2, 3.3), 110, "#ffdca8", 1.8, to=(0, 0.1, 0)); light("AREA", (-1, 1.9, 2.2), 26, "#ffc78a", 1, to=(-0.6, 2.6, 1)); light("AREA", (3, -4.6, 2.8), 46, "#a9b9dd", 3, to=(0, 0, 0.6)); haze(0.012, "#ffefd8")
def mesa_front():
    """La mesa va delante de la mascota y a foco: es parte de la acción."""
    w = mat("#9a6b48", 0.4, grain=0.25, scale=5, stretch=(0.3, 3, 3)); box((2.5, 0.85, 0.09), (0, -1.0, 0.5), w, 0.03); box((2.36, 0.72, 0.08), (0, -1.0, 0.42), mat("#7d5438", 0.5), 0.02)
    for x in (-1.0, 1.0): box((0.11, 0.6, 0.4), (x, -1.0, 0.2), mat("#7d5438", 0.5), 0.02)
    cyl(0.105, 0.17, (-0.94, -0.9, 0.63), mat("#8fb7a8", 0.35), 30, r2=0.12, bevel=0.012); cyl(0.095, 0.01, (-0.94, -0.9, 0.712), mat("#a9b45f", 0.2), 30)
    for q in (0, 0.05): cyl(0.011, 0.5, (0.93 + q, -1.0, 0.558), mat("#3a2720", 0.5), 8, (math.pi / 2, 0, 0.12));
    light("AREA", (0, -1.2, 3.0), 60, "#ffdca8", 1.6, to=(0, -1, 0.5)); light("AREA", (0, -4, 2.4), 26, "#ffe6c8", 2, to=(0, -1, 0.4))

SCENES = {"dojo": (dojo, dojo_front), "mercado": (mercado, mercado_front), "torre": (torre, torre_front), "servidores": (servidores, servidores_front), "azotea": (azotea, azotea_front),
          "bano": (bano, bano_front), "patio": (patio, patio_front), "mesa": (mesa, mesa_front)}

def setup():
    global FG, MATS, FRONT
    bpy.ops.wm.read_factory_settings(use_empty=True); FG = []; MATS = {}; FRONT = False; random.seed(7); s = bpy.context.scene; s.render.engine = "CYCLES"; s.cycles.samples = 40 if DRAFT else 220; s.cycles.use_denoising = True; s.cycles.max_bounces = 6; s.cycles.volume_bounces = 1
    s.render.resolution_x, s.render.resolution_y = (960, 540) if DRAFT else (1920, 1080); s.render.image_settings.file_format = "PNG"; s.render.image_settings.color_mode = "RGBA"
    pr = bpy.context.preferences.addons["cycles"].preferences
    for kind in ("OPTIX", "CUDA", "HIP", "ONEAPI"):
        try:
            pr.compute_device_type = kind; pr.get_devices()
            if any(d.type == kind for d in pr.devices):
                for d in pr.devices: d.use = d.type == kind
                s.cycles.device = "GPU"; break
        except TypeError: pass
    try: s.view_settings.view_transform = "AgX"; s.view_settings.look = "AgX - Medium High Contrast"
    except TypeError: pass
    c = bpy.data.cameras.new("cam"); o = bpy.data.objects.new("cam", c); s.collection.objects.link(o); s.camera = o; o.location = (0, -6.4, 1.5); o.rotation_euler = (math.radians(87.2), 0, 0); c.lens = 38; c.dof.use_dof = True; c.dof.focus_distance = 6.6; c.dof.aperture_fstop = 1.1
    return s

for name, (back, front) in SCENES.items():
    if ONLY and name not in ONLY: continue
    s = setup(); back(); s.render.film_transparent = False; s.render.filepath = os.path.join(OUT, f"{name}-back.png"); bpy.ops.render.render(write_still=True)
    s = setup(); FRONT = True; front(); s.render.film_transparent = True; s.camera.data.dof.aperture_fstop = 1.6 if name == "mesa" else 0.5; s.render.filepath = os.path.join(OUT, f"{name}-front.png"); bpy.ops.render.render(write_still=True); print("LISTO", name, flush=True)
