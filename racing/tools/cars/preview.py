"""Cycles preview of a built car: blender -b -P preview.py -- name out.jpg view [hdr] [samples]"""

import math
import sys

import bpy
import numpy as np
from mathutils import Vector

name, out, views, hdr, spp = (sys.argv[sys.argv.index("--") + 1:] + [None] * 5)[:5]
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine = "CYCLES"
sc.cycles.samples = int(spp or 48)
sc.cycles.use_denoising = True
sc.cycles.max_bounces = 6
sc.view_settings.view_transform = "AgX"
D = np.load(f"/tmp/cars/{name}.npz")

SPEC = {  # base colour, metallic, roughness, coat, emission
    0: ((0.55, 0.02, 0.015), 0.25, 0.35, 1, 0), 1: ((0.01, 0.012, 0.014), 0, 0.03, 0, 0), 2: ((0.01, 0.01, 0.01), 0, 0.12, 0, 0), 3: ((0.02, 0.02, 0.02), 0, 0.6, 0, 0),
    4: ((0.025, 0.025, 0.028), 0.2, 0.3, 1, 0), 5: ((0.8, 0.8, 0.8), 1, 0.12, 0, 0), 6: ((1, 1, 1), 0, 0.3, 0, 9), 7: ((1, 0.02, 0.01), 0, 0.3, 0, 7), 8: ((0.012, 0.012, 0.012), 0, 0.5, 0, 0),
    9: ((0.004, 0.004, 0.004), 0, 0.9, 0, 0), 10: ((0.02, 0.02, 0.022), 0, 0.7, 0, 0), 11: ((0.16, 0.16, 0.17), 0.9, 0.25, 0, 0), 12: ((1, 1, 1), 0, 0.02, 0, 3), 13: ((1, 0.25, 0), 0, 0.3, 0, 2),
    14: ((0.012, 0.012, 0.013), 0, 0.75, 0, 0), 15: ((0.02, 0.02, 0.02), 0, 0.3, 1, 0), 16: ((0.7, 0.7, 0.7), 0, 0.4, 0, 0), 17: ((0.7, 0.3, 0.0), 0, 0.35, 0, 0), 18: ((0.4, 0.4, 0.4), 1, 0.35, 0, 0),
    19: ((0.07, 0.07, 0.075), 0.9, 0.28, 0, 0), 20: ((0.9, 0.9, 0.9), 0, 0.3, 0, 0), 21: None, 22: ((0.03, 0.03, 0.03), 0, 0.8, 0, 0), 23: ((0.9, 0.9, 0.9), 1, 0.02, 0, 0), 24: ((0.10, 0.002, 0.002), 0, 0.04, 1, 0)}


def material(i):
    k = f"m{i}"
    if k in bpy.data.materials:
        return bpy.data.materials[k]
    m = bpy.data.materials.new(k)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    if i in (1, 21):
        t = m.node_tree.nodes.new("ShaderNodeBsdfTransparent")
        t.inputs[0].default_value = (0.16, 0.17, 0.18, 1) if i == 1 else (0.95, 0.95, 0.95, 1)
        g = m.node_tree.nodes.new("ShaderNodeBsdfGlossy")
        g.inputs["Roughness"].default_value = 0.02
        f = m.node_tree.nodes.new("ShaderNodeFresnel")
        f.inputs[0].default_value = 1.5
        x = m.node_tree.nodes.new("ShaderNodeMixShader")
        L = m.node_tree.links
        L.new(f.outputs[0], x.inputs[0]); L.new(t.outputs[0], x.inputs[1]); L.new(g.outputs[0], x.inputs[2])
        L.new(x.outputs[0], m.node_tree.nodes["Material Output"].inputs[0])
        return m
    c, me, ro, co, em = SPEC[i]
    b.inputs["Base Color"].default_value = (*c, 1)
    b.inputs["Metallic"].default_value = me
    b.inputs["Roughness"].default_value = ro
    b.inputs["Coat Weight"].default_value = co
    b.inputs["Coat Roughness"].default_value = 0.03
    if em:
        b.inputs["Emission Color"].default_value = (*c, 1)
        b.inputs["Emission Strength"].default_value = em
    return m


def obj(key, loc=(0, 0, 0), mirror=False):
    v, n, mm, f = (D[f"{key}_{q}"] for q in "vnmf")
    if not len(f):
        return
    if mirror:
        v, n, f = v * [1, -1, 1], n * [1, -1, 1], f[:, ::-1]
    me = bpy.data.meshes.new(key)
    me.from_pydata((v + np.array(loc)).tolist(), [], f.tolist())
    ids = sorted(set(mm[f[:, 0]].tolist()))
    for i in ids:
        me.materials.append(material(i))
    lut = {k: i for i, k in enumerate(ids)}
    me.polygons.foreach_set("material_index", [lut[i] for i in mm[f[:, 0]].tolist()])
    me.polygons.foreach_set("use_smooth", [True] * len(f))
    me.normals_split_custom_set(n[f.ravel()].tolist())
    o = bpy.data.objects.new(key, me)
    sc.collection.objects.link(o)


obj("body"); obj("glass")
for i, k in enumerate(("wf", "wr")):
    x, r, w = D["axles"][i]
    y = D["track"][i] - w / 2 - D["inset"]
    for sgn in (1, -1):
        obj(k, (x, sgn * y, r), sgn < 0)
        obj(k + "s", (x, sgn * y, r), sgn < 0)

bpy.ops.mesh.primitive_plane_add(size=80)
g = bpy.data.materials.new("ground"); g.use_nodes = True
g.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.08, 0.08, 0.085, 1)
g.node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value = 0.45
bpy.context.object.data.materials.append(g)
w = bpy.data.worlds.new("w"); sc.world = w; w.use_nodes = True
e = w.node_tree.nodes.new("ShaderNodeTexEnvironment")
e.image = bpy.data.images.load(hdr or "/tmp/claude-0/s/156575048547/scratchpad/hdr/evening_road_01_puresky.hdr")
w.node_tree.links.new(e.outputs[0], w.node_tree.nodes["Background"].inputs[0])
w.node_tree.nodes["Background"].inputs[1].default_value = 1.0
cam = bpy.data.objects.new("c", bpy.data.cameras.new("c")); sc.collection.objects.link(cam); sc.camera = cam
V = {"f34": ((5.2, 3.6, 1.35), (0.15, 0, 0.5), 50), "r34": ((-5.2, 3.5, 1.5), (-0.1, 0, 0.52), 50), "side": ((0, 9, 0.9), (0, 0, 0.55), 70), "front": ((8.5, 0, 0.9), (0, 0, 0.55), 85),
     "rear": ((-8.5, 0, 1.1), (0, 0, 0.55), 85), "top": ((0.01, 0, 9), (0, 0, 0), 62), "chase": ((-5.6, 0, 1.9), (0, 0, 0.75), 38), "nose": ((3.9, 1.9, 0.8), (1.6, 0.45, 0.5), 60), "tail": ((-3.9, 1.8, 0.9), (-1.6, 0.4, 0.6), 60)}
sc.render.image_settings.file_format = "JPEG"
for v in (views or "f34").split(","):
    p, t, fl = V[v]
    cam.location = p
    cam.data.lens = fl
    cam.rotation_euler = (Vector(t) - Vector(p)).to_track_quat("-Z", "Y").to_euler()
    import os
    W_ = int(os.environ.get("PW", 960)); sc.render.resolution_x, sc.render.resolution_y = W_, W_ * 9 // 16
    sc.render.filepath = out.replace("%", v)
    bpy.ops.render.render(write_still=True)
