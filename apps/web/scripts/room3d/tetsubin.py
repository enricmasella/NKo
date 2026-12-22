"""Tetsubin (tetera de hierro) con relieve de puntitos, asa de arco y pitorro. Lo usan build_room.py y Blender en directo."""
import bpy, bmesh, math

def make_tetsubin(parent, ink, metal):
    def obj(name, me):
        o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o)
        o.parent = parent; o.data.materials.append(ink if name != "teapot-ring" else metal)
        for p in o.data.polygons: p.use_smooth = True
        return o
    # cuerpo: perfil girado con arare (puntitos) en relieve
    seg, prof = 40, [(0.001, 0.0), (0.06, 0.0), (0.085, 0.015), (0.098, 0.05), (0.1, 0.08), (0.094, 0.11), (0.075, 0.135), (0.05, 0.145), (0.001, 0.145)]
    me = bpy.data.meshes.new("teapot-body"); bm = bmesh.new(); rings = []
    for k, (r, z) in enumerate(prof):
        ring = []
        for i in range(seg):
            a = i / seg * 2 * math.pi
            bump = 0.0035 if 2 <= k <= 5 and (i + k) % 2 == 0 else 0.0
            ring.append(bm.verts.new(((r + bump) * math.cos(a), (r + bump) * math.sin(a), z)))
        rings.append(ring)
    for a, b in zip(rings, rings[1:]):
        for i in range(seg): bm.faces.new((a[i], a[(i + 1) % seg], b[(i + 1) % seg], b[i]))
    bm.to_mesh(me); bm.free(); obj("teapot-body", me)
    # tapa y pomo
    for name, r, z, h in (("teapot-lid", 0.055, 0.145, 0.012), ("teapot-knob", 0.014, 0.157, 0.016), ("teapot-ring", 0.058, 0.142, 0.004)):
        bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=r, depth=h, location=(0, 0, z + h / 2))
        o = bpy.context.active_object; o.name = name; o.data.materials.clear(); bpy.context.scene.collection.objects.link(o) if o.name not in bpy.context.scene.collection.objects else None
        for c in list(o.users_collection):
            if c != bpy.context.scene.collection: c.objects.unlink(o)
        o.parent = parent; o.data.materials.append(ink if name != "teapot-ring" else metal)
    # asa: medio toro
    bpy.ops.mesh.primitive_torus_add(major_radius=0.085, minor_radius=0.006, major_segments=32, minor_segments=8, location=(0, 0, 0.15), rotation=(math.pi / 2, 0, 0))
    h = bpy.context.active_object; h.name = "teapot-handle"
    bm = bmesh.new(); bm.from_mesh(h.data); bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.y < -0.004], context="VERTS"); bm.to_mesh(h.data); bm.free()
    for c in list(h.users_collection):
        if c != bpy.context.scene.collection: c.objects.unlink(h)
    if h.name not in bpy.context.scene.collection.objects: bpy.context.scene.collection.objects.link(h)
    h.parent = parent; h.data.materials.clear(); h.data.materials.append(ink)
    # pitorro: cono inclinado
    bpy.ops.mesh.primitive_cone_add(vertices=16, radius1=0.022, radius2=0.009, depth=0.085, location=(0.13, 0, 0.095), rotation=(0, 0.95, 0))
    s = bpy.context.active_object; s.name = "teapot-spout"
    for c in list(s.users_collection):
        if c != bpy.context.scene.collection: c.objects.unlink(s)
    if s.name not in bpy.context.scene.collection.objects: bpy.context.scene.collection.objects.link(s)
    s.parent = parent; s.data.materials.clear(); s.data.materials.append(ink)
    for o in parent.children:
        if o.type == "MESH":
            for p in o.data.polygons: p.use_smooth = True
