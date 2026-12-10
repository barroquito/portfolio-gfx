"""Render a still of an exported GLB on a paper sweep, to check what the web will receive.

Run: python tools/render-preview.py MODEL.glb OUT.png [samples]
"""
import math
import os
import sys
import bpy
from mathutils import Vector

glb, out = sys.argv[-3], sys.argv[-2]
samples = int(sys.argv[-1])
bpy.ops.wm.read_factory_settings(use_empty=True)
s = bpy.context.scene
bpy.ops.import_scene.gltf(filepath=glb)
tris = sum(len(p.vertices) - 2 for o in s.objects if o.type == 'MESH' for p in o.data.polygons)
print('TRIANGLES', tris)

paper = bpy.data.materials.new('papel')
paper.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.83, .80, .74, 1)
paper.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = .9
bpy.ops.mesh.primitive_plane_add(size=6)
bpy.context.object.data.materials.append(paper)

def light(name, loc, energy, size, color=(1, 1, 1)):
    d = bpy.data.lights.new(name, 'AREA')
    d.energy, d.size, d.color = energy, size, color
    o = bpy.data.objects.new(name, d)
    o.location = loc
    s.collection.objects.link(o)
    o.rotation_euler = (loc - Vector((0, 0, .05))).to_track_quat('Z', 'Y').to_euler()

light('ventana', Vector((-.9, -.4, .9)), 90, 1.2, (1, .94, .85))
light('relleno', Vector((.8, -.9, .5)), 18, 1.5, (.9, .95, 1))
light('contra', Vector((.3, 1.0, .7)), 40, .6)
s.world = bpy.data.worlds.new('w')
s.world.node_tree.nodes['Background'].inputs['Color'].default_value = (.55, .53, .5, 1)  # stands in for the web's environment map

cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
cam.data.lens = 55
close = os.environ.get('CLOSE')  # CLOSE=1: detail shot of the front-right controls
cam.location = (.30, -.42, .25) if close else (.42, -.62, .48)
target = Vector((.08, -.13, .05)) if close else Vector((0, .0, .06))
cam.rotation_euler = (target - cam.location).to_track_quat('-Z', 'Y').to_euler()
s.collection.objects.link(cam)
s.camera = cam
s.render.engine = 'CYCLES'
s.cycles.samples = samples
s.cycles.use_denoising = True
s.view_settings.view_transform = 'AgX'
s.render.resolution_x, s.render.resolution_y = 1600, 1000
s.render.filepath = out
bpy.ops.render.render(write_still=True)
