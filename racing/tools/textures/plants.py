"""Render CC0 plants to flat colour and normal cards: blender -b -P plants.py -- gltf_dir out_dir name angle..."""

import math
import os
import sys

import bpy
from mathutils import Vector

src, out, name, *angles = sys.argv[sys.argv.index("--") + 1:]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=os.path.join(src, name, name + ".gltf"))
sc = bpy.context.scene
sc.render.engine = "CYCLES"
sc.cycles.samples = 24
sc.cycles.use_denoising = False
sc.cycles.transparent_max_bounces = 32
sc.cycles.max_bounces = 0
sc.render.film_transparent = True
sc.view_settings.view_transform = "Raw"
sc.render.image_settings.file_format = "PNG"
sc.render.image_settings.color_mode = "RGBA"
meshes = [o for o in sc.objects if o.type == "MESH"]
# Some files hold several variants side by side: keep the biggest one.
if len(meshes) > 1:
    meshes.sort(key=lambda o: -o.dimensions.z)
    for o in meshes[1:]:
        bpy.data.objects.remove(o)
    meshes = meshes[:1]
P = [o.matrix_world @ Vector(c) for o in meshes for c in o.bound_box]
lo = Vector([min(p[i] for p in P) for i in range(3)])
hi = Vector([max(p[i] for p in P) for i in range(3)])
mid = (lo + hi) / 2
size = max(hi.z - lo.z, hi.x - lo.x, hi.y - lo.y)
cam = bpy.data.objects.new("c", bpy.data.cameras.new("c"))
sc.collection.objects.link(cam)
sc.camera = cam
cam.data.type = "ORTHO"
cam.data.ortho_scale = size
sc.render.resolution_x = sc.render.resolution_y = 512


def flat(mode):
    for m in bpy.data.materials:
        if not m.use_nodes:
            continue
        t = m.node_tree
        b = next((n for n in t.nodes if n.type == "BSDF_PRINCIPLED"), None)
        o = next((n for n in t.nodes if n.type == "OUTPUT_MATERIAL"), None)
        if not b or not o:
            continue
        L = t.links
        e = t.nodes.new("ShaderNodeEmission")
        tr = t.nodes.new("ShaderNodeBsdfTransparent")
        mix = t.nodes.new("ShaderNodeMixShader")
        a = b.inputs["Alpha"]
        if a.links:
            L.new(a.links[0].from_socket, mix.inputs[0])
        else:
            mix.inputs[0].default_value = 1
        if mode == "color":
            c = b.inputs["Base Color"]
            if c.links:
                L.new(c.links[0].from_socket, e.inputs[0])
            else:
                e.inputs[0].default_value = c.default_value
        else:
            g = t.nodes.new("ShaderNodeNewGeometry")
            v = t.nodes.new("ShaderNodeVectorTransform")
            v.vector_type, v.convert_from, v.convert_to = "NORMAL", "WORLD", "CAMERA"
            s = t.nodes.new("ShaderNodeVectorMath")
            s.operation = "MULTIPLY_ADD"
            s.inputs[1].default_value = (0.5, 0.5, -0.5)
            s.inputs[2].default_value = (0.5, 0.5, 0.5)
            L.new(g.outputs["Normal"], v.inputs[0])
            L.new(v.outputs[0], s.inputs[0])
            L.new(s.outputs[0], e.inputs[0])
        L.new(tr.outputs[0], mix.inputs[1])
        L.new(e.outputs[0], mix.inputs[2])
        L.new(mix.outputs[0], o.inputs[0])


for mode in ("color", "normal"):
    flat(mode)
    for a in angles:
        r = math.radians(float(a))
        d = Vector((math.sin(r), -math.cos(r), 0))
        c = Vector((mid.x, mid.y, lo.z + size / 2))
        cam.location = c + d * size * 2
        cam.rotation_euler = (c - cam.location).to_track_quat("-Z", "Y").to_euler()
        cam.data.clip_end = size * 5
        sc.render.filepath = f"{out}/{name}_{a}_{mode}.png"
        bpy.ops.render.render(write_still=True)
print("SIZE", name, round(size, 2), "height", round(hi.z - lo.z, 2))
