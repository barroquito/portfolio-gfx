"""Model the minimalist wooden turntable from scratch, bake it, export a web GLB.

Run: python tools/model-turntable.py OUT_DIR   (needs `pip install bpy==5.3.1` and rsvg-convert)
Writes OUT_DIR/tocadiscos.blend, OUT_DIR/tocadiscos-raw.glb and OUT_DIR/preview.png.
Units are metres. Animated nodes: PLATTER (spins), TONEARM_PIVOT (rotates on Z), VINYL,
DUST_COVER_HINGE (rotates on X). Handwriting comes from public/brand/letra/*.svg.
"""
import math
import os
import subprocess
import sys
import bpy
import bmesh
import numpy as np

OUT = sys.argv[-1].rstrip('/')
LETRA = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'brand', 'letra')
TEX = 2048
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene

# ---------- helpers ----------
def srgb(c):
    return c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4

def hexc(h):
    return tuple(srgb(int(h[i:i + 2], 16) / 255) for i in (1, 3, 5)) + (1,)

def principled(name, base, metal=0., rough=.5, aniso=0.):
    m = bpy.data.materials.new(name)
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = hexc(base)
    b.inputs['Metallic'].default_value = metal
    b.inputs['Roughness'].default_value = rough
    b.inputs['Anisotropic'].default_value = aniso
    return m

def link(obj, parent=None, mat=None):
    scene.collection.objects.link(obj)
    if parent:
        obj.parent = parent
    if mat:
        obj.data.materials.append(mat)
    return obj

def mesh_obj(name, build, parent=None, mat=None, loc=(0, 0, 0)):
    bm = bmesh.new()
    build(bm)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    o.location = loc
    return link(o, parent, mat)

def bevel_apply(o, width, segments=3, smooth=True, profile=.5):
    if width:
        mod = o.modifiers.new('bevel', 'BEVEL')
        mod.width, mod.segments, mod.limit_method = width, segments, 'ANGLE'
        mod.profile = profile
        mod.harden_normals = True
    o.modifiers.new('wn', 'WEIGHTED_NORMAL').keep_sharp = True
    with bpy.context.temp_override(object=o, active_object=o, selected_objects=[o]):
        for mod in list(o.modifiers):
            bpy.ops.object.modifier_apply(modifier=mod.name)
    if smooth:
        for p in o.data.polygons:
            p.use_smooth = True

def box(name, size, loc, mat, parent=None, bev=.004, seg=3, profile=.5):
    def b(bm):
        bmesh.ops.create_cube(bm, size=1)
        bmesh.ops.scale(bm, vec=size, verts=bm.verts)
    o = mesh_obj(name, b, parent, mat, loc)
    bevel_apply(o, bev, seg, profile=profile)
    return o

def cyl(name, r, h, loc, mat, parent=None, bev=.0015, seg=96, r2=None, bseg=2):
    def b(bm):
        bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r, radius2=r if r2 is None else r2, depth=h)
    o = mesh_obj(name, b, parent, mat, loc)
    bevel_apply(o, bev, bseg)
    return o

# ---------- materials (authoring; baked to one atlas later) ----------
def dusty(name, base, metal, rough, dust=.12):
    """Principled with faint large-scale roughness drift: fingerprints and dust, not plastic."""
    m = principled(name, base, metal, rough)
    n, l = m.node_tree.nodes, m.node_tree.links
    noise = n.new('ShaderNodeTexNoise')
    noise.inputs['Scale'].default_value = 40
    noise.inputs['Detail'].default_value = 8
    r = n.new('ShaderNodeMapRange')
    r.inputs['To Min'].default_value = rough
    r.inputs['To Max'].default_value = min(1, rough + dust)
    l.new(noise.outputs['Fac'], r.inputs['Value'])
    l.new(r.outputs['Result'], n['Principled BSDF'].inputs['Roughness'])
    return m

BLACK = dusty('Negro mate (pintura en polvo)', '#111111', 0, .58, .08)
PLATTER_M = dusty('Plato negro satinado', '#0e0e0e', .2, .42, .08)
ARM_BLACK = dusty('Brazo negro', '#121212', .5, .4)
ALU = dusty('Aluminio cepillado', '#c9c7c1', 1, .3)
FELT = dusty('Fieltro', '#202020', 0, .95, .04)
RUBBER = dusty('Caucho', '#101010', 0, .8)
CART = dusty('Cápsula', '#1c1c1c', .1, .45)
STEEL = principled('Acero', '#9a9a98', 1, .22)

# ---------- geometry (Z up, origin at the floor under the plinth centre) ----------
W, D, T = .42, .35, .042            # plinth
FOOT = .018
TOP = FOOT + T
PX, PY = -.05, .005                 # platter centre
AX, AY = .140, .105                 # tonearm pivot

root = link(bpy.data.objects.new('TURNTABLE', None))
# fine, tight edge radius like the reference: small width, more segments, slightly crisp profile
plinth = box('PLINTH', (W, D, T), (0, 0, FOOT + T / 2), BLACK, root, .0024, 5, .62)
for i, (x, y) in enumerate([(-.17, -.135), (.17, -.135), (-.17, .135), (.17, .135)]):
    cyl(f'FOOT_{i}', .019, FOOT, (x, y, FOOT / 2), RUBBER, root, .002, 48, .015)
cyl('BEARING', .03, .006, (PX, PY, TOP + .003), BLACK, root, .001, 64)

platter = link(bpy.data.objects.new('PLATTER', None), root)
platter.location = (PX, PY, TOP + .006)
cyl('PLATTER_DISC', .150, .012, (0, 0, .006), PLATTER_M, platter, .0011, 160, bseg=3)
cyl('PLATTER_MAT', .146, .003, (0, 0, .0135), FELT, platter, .0006, 160)
cyl('SPINDLE', .0036, .022, (0, 0, .023), STEEL, platter, .0008, 32)
MAT_TOP = TOP + .006 + .015

# tonearm
cyl('ARM_BASE', .026, .016, (AX, AY, TOP + .008), ARM_BLACK, root, .0012, 64, bseg=3)
pivot = link(bpy.data.objects.new('TONEARM_PIVOT', None), root)
pivot.location = (AX, AY, TOP + .034)
cyl('ARM_BEARING', .011, .03, (0, 0, -.004), ARM_BLACK, pivot, .001, 48)
arm_len = .222
tube = cyl('ARM_TUBE', .0042, arm_len, (0, 0, 0), ARM_BLACK, pivot, 0, 32, .0034)
tube.rotation_euler = (math.radians(90), 0, 0)
tube.location = (0, -arm_len / 2 + .01, 0)
cyl('COUNTERWEIGHT', .015, .024, (0, .05, 0), ARM_BLACK, pivot, .0015, 48).rotation_euler = (math.radians(90), 0, 0)
cyl('COUNTER_STUB', .004, .03, (0, .026, 0), ALU, pivot, 0, 24).rotation_euler = (math.radians(90), 0, 0)
head = box('HEADSHELL', (.018, .03, .004), (-.004, -arm_len + .006, -.002), ALU, pivot, .0012)
head.rotation_euler = (0, 0, math.radians(22))
cart = box('CARTRIDGE', (.012, .022, .011), (-.004, -arm_len + .006, -.0095), CART, pivot, .0012)
cart.rotation_euler = (0, 0, math.radians(22))
box('FINGER_LIFT', (.012, .003, .0015), (.008, -arm_len + .012, -.001), ALU, pivot, .0005).rotation_euler = (0, 0, math.radians(22))
# Swing so the stylus lands on the lead-in groove: computed at runtime from this rest angle.
cyl('ARM_REST', .0035, .03, (AX + .003, AY - .205, TOP + .015), ARM_BLACK, root, .0008, 24)
# front-right controls, as in the reference: two knobs with brushed caps
for i, x in enumerate((.118, .168)):
    cyl(f'KNOB_{i}', .011, .012, (x, -.15, TOP + .006), ARM_BLACK, root, .0012, 48, bseg=3)
    cyl(f'KNOB_CAP_{i}', .0075, .0012, (x, -.15, TOP + .0126), ALU, root, .0003, 48)

# ---------- silkscreen: printed legends as one alpha decal (sharp, cheap, no atlas texels) ----------
def silkscreen_svg():
    """110 x 110 mm sheet: top half = knob legends, bottom half = power switch legends."""
    ink = '#d9d4ca'
    t = lambda x, y, s, txt, a='middle', w=500: (f'<text x="{x:.2f}" y="{y:.2f}" font-size="{s}" text-anchor="{a}" '
                                                f'font-family="Inter" font-weight="{w}" letter-spacing="{s * .14:.2f}" fill="{ink}">{txt}</text>')
    out = []
    def ticks(cx, cy, r0, r1, angles, width=.35):
        for a in angles:
            ra = math.radians(a - 90)
            out.append(f'<line x1="{cx + r0 * math.cos(ra):.2f}" y1="{cy + r0 * math.sin(ra):.2f}" x2="{cx + r1 * math.cos(ra):.2f}" '
                       f'y2="{cy + r1 * math.sin(ra):.2f}" stroke="{ink}" stroke-width="{width}" stroke-linecap="round"/>')
    k0, k1, ky = (30, 30), (80, 30), 30
    # speed selector
    ticks(30, ky, 13, 15.5, (-40, 40), .45)
    out += [t(30 + 21 * math.sin(math.radians(-40)), ky - 21 * math.cos(math.radians(-40)) + 1, 2.4, '33'),
            t(30 + 21 * math.sin(math.radians(40)), ky - 21 * math.cos(math.radians(40)) + 1, 2.4, '45'),
            t(30, ky + 19, 2.1, 'SPEED')]
    # volume scale: 0-10 on a 270 degree sweep, longer tick every 5
    ang = [-135 + 27 * i for i in range(11)]
    ticks(80, ky, 13, 14.6, ang)
    ticks(80, ky, 13, 16, ang[::5], .45)
    out += [t(80 + 20.5 * math.sin(math.radians(a)), ky - 20.5 * math.cos(math.radians(a)) + .8, 1.9, str(i)) for i, a in zip((0, 5, 10), ang[::5])]
    out += [t(80, ky + 19, 2.1, 'VOLUME')]
    # power toggle (switch at x 30, y 82.5 of the lower half)
    out += [t(36, 80, 2.1, 'ON', 'start'), t(36, 88.6, 2.1, 'OFF', 'start'), t(30, 99, 2.1, 'POWER'),
            f'<circle cx="24.5" cy="79.2" r=".7" fill="#e0391f"/>',
            t(48, 84, 1.9, 'BELT DRIVE  ·  33 / 45 RPM', 'start', 400)]
    return ('<svg xmlns="http://www.w3.org/2000/svg" width="2048" height="2048" viewBox="0 0 110 110">'
            + ''.join(out) + '</svg>')

open(f'{OUT}/silkscreen.svg', 'w').write(silkscreen_svg())
subprocess.run(['rsvg-convert', '-o', f'{OUT}/silkscreen.png', f'{OUT}/silkscreen.svg'], check=True)
SILK = bpy.data.materials.new('Serigrafía')
SILK.blend_method = 'BLEND'
nn, ll = SILK.node_tree.nodes, SILK.node_tree.links
tsilk = nn.new('ShaderNodeTexImage'); tsilk.image = bpy.data.images.load(f'{OUT}/silkscreen.png'); tsilk.image.pack()
ll.new(tsilk.outputs['Color'], nn['Principled BSDF'].inputs['Base Color'])
ll.new(tsilk.outputs['Alpha'], nn['Principled BSDF'].inputs['Alpha'])
nn['Principled BSDF'].inputs['Roughness'].default_value = .5  # ink sits slightly glossier than the powder coat
CARD = .11
def silk_card(name, cx, cy, v0):
    def b(bm):
        bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=CARD / 2)
        bmesh.ops.scale(bm, vec=(1, .5, 1), verts=bm.verts)
    o = mesh_obj(name, b, root, SILK, (cx, cy, TOP + .0002))
    lay = o.data.uv_layers.new(name='UVMap')
    for loop in o.data.loops:
        co = o.data.vertices[loop.vertex_index].co
        lay.data[loop.index].uv = (co.x / CARD + .5, v0 + (co.y / (CARD / 2) + .5) * .5)
# knob centres sit 2.5 mm below each card's centre (svg y 30 of a 55 mm half)
silk_card('SILKSCREEN_CONTROLS', .143, -.1475, .5)
silk_card('SILKSCREEN_POWER', -.155, -.1475, 0.)
box('POWER_BASE', (.011, .016, .002), (-.18, -.1475, TOP + .001), ARM_BLACK, root, .0006)
lever = cyl('POWER_LEVER', .0016, .009, (-.18, -.1445, TOP + .0055), ALU, root, .0004, 24)
lever.rotation_euler = (math.radians(-18), 0, 0)  # flicked to ON (towards the back)

# acrylic dust cover, open on its hinges; web may hide it
hinge = link(bpy.data.objects.new('DUST_COVER_HINGE', None), root)
hinge.location = (0, D / 2 - .004, TOP + .004)
hinge.rotation_euler = (math.radians(-78), 0, 0)
ACRYLIC = principled('Metacrilato', '#ffffff', 0, .04)
ACRYLIC.node_tree.nodes['Principled BSDF'].inputs['Alpha'].default_value = .14
ACRYLIC.blend_method = 'BLEND'
def cover_build(bm):
    bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.scale(bm, vec=(W - .004, D - .004, .085), verts=bm.verts)
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.normal.z < -.5], context='FACES')
    bmesh.ops.translate(bm, vec=(0, -(D - .004) / 2, .0425), verts=bm.verts)
cover = mesh_obj('DUST_COVER', cover_build, hinge, ACRYLIC)
sol = cover.modifiers.new('sol', 'SOLIDIFY'); sol.thickness = .003
bevel_apply(cover, .002, 3)
for i, x in enumerate((-.15, .15)):
    box(f'HINGE_{i}', (.03, .012, .028), (x, D / 2 + .002, TOP + .004), ARM_BLACK, root, .0015)

# vinyl: its own material, UVs are a top-down projection so grooves stay concentric
def vinyl_build(bm):
    bmesh.ops.create_cone(bm, cap_ends=True, segments=192, radius1=.1505, radius2=.1505, depth=.0019)
vinyl = mesh_obj('VINYL', vinyl_build, None, None, (PX, PY, MAT_TOP + .001))
vinyl.parent = root
uv = vinyl.data.uv_layers.new(name='UVMap')
for loop in vinyl.data.loops:
    co = vinyl.data.vertices[loop.vertex_index].co
    uv.data[loop.index].uv = (co.x / .301 + .5, co.y / .301 + .5)
for p in vinyl.data.polygons:
    p.use_smooth = abs(p.normal.z) < .5

def handwriting(name, height):
    """Rasterise one of Jorge's traced SVGs; returns alpha (bottom-up rows, like bpy pixels)."""
    png = f'{OUT}/{name}.png'
    subprocess.run(['rsvg-convert', '-h', str(height), '-o', png, f'{LETRA}/{name}.svg'], check=True)
    img = bpy.data.images.load(png)
    w, h = img.size
    a = np.array(img.pixels[:], np.float32).reshape(h, w, 4)[..., 3]
    bpy.data.images.remove(img)
    return a

def stamp(dst, alpha, cx, cy, color, angle=0., opacity=1.):
    """Composite alpha (rotated by angle, degrees) onto dst centred at pixel (cx, cy)."""
    h, w = alpha.shape
    r = math.radians(angle)
    half = int(math.hypot(w, h) / 2) + 1
    yy, xx = np.mgrid[-half:half, -half:half]
    sx = (xx * math.cos(r) + yy * math.sin(r) + w / 2).astype(int)
    sy = (-xx * math.sin(r) + yy * math.cos(r) + h / 2).astype(int)
    ok = (sx >= 0) & (sx < w) & (sy >= 0) & (sy < h)
    a = np.zeros(xx.shape, np.float32)
    a[ok] = alpha[sy[ok], sx[ok]]
    y0, x0 = int(cy) - half, int(cx) - half
    region = dst[y0:y0 + 2 * half, x0:x0 + 2 * half]
    a = a[:region.shape[0], :region.shape[1], None] * opacity
    region[:] = region * (1 - a) + np.asarray(color) * a

def vinyl_textures(size=2048):
    y, x = np.mgrid[0:size, 0:size]
    r = np.hypot(x - size / 2 + .5, y - size / 2 + .5) / (size / 2) * .1505  # metres
    rng = np.random.default_rng(7)
    grooves = (r > .060) & (r < .146)
    gaps = np.zeros_like(r, bool)
    for g in (.079, .095, .109, .122, .134):  # track gaps
        gaps |= abs(r - g) < .0007
    rings = np.sin(r * 2 * math.pi / .00055) * .5 + .5
    wobble = np.interp(r, np.linspace(0, .16, 4000), rng.random(4000))
    base = np.full(r.shape + (3,), .035)
    label = r < .05
    base[label] = (.925, .910, .875)  # bone #ECE8DF (byte images take sRGB values): home stays neutral
    rough = np.where(grooves & ~gaps, .26 + .10 * rings * wobble, .38)
    rough[label] = .6
    rough[(r >= .146)] = .3
    # normal: radial tilt from the ring height field
    h = np.where(grooves & ~gaps, rings * .12, 0)
    gy, gx = np.gradient(h)
    nrm = np.dstack([-gx * 2, -gy * 2, np.ones_like(h)])
    nrm /= np.linalg.norm(nrm, axis=2, keepdims=True)
    return base, rough, nrm * .5 + .5

def np_image(name, arr, non_color):
    h, w = arr.shape[:2]
    if arr.ndim == 2:
        arr = np.dstack([arr] * 3)
    img = bpy.data.images.new(name, w, h, float_buffer=False)
    if non_color:
        img.colorspace_settings.name = 'Non-Color'
    rgba = np.dstack([arr, np.ones((h, w))]).astype(np.float32)
    img.pixels.foreach_set(rgba.ravel())
    img.pack()
    return img

vbase, vrough, vnrm = vinyl_textures(1024)
INK = (.078, .075, .071)  # #141312
stamp(vbase, handwriting('firma', 150), 512, 560, INK, -6)   # 1024 px = 301 mm, label is 100 mm
stamp(vbase, handwriting('JP-000', 58), 512, 440, INK, 2)
VINYL = bpy.data.materials.new('Vinilo')
n, l = VINYL.node_tree.nodes, VINYL.node_tree.links
bsdf = n['Principled BSDF']
tb = n.new('ShaderNodeTexImage'); tb.image = np_image('vinyl_base', vbase, False)
tr = n.new('ShaderNodeTexImage'); tr.image = np_image('vinyl_rough', vrough, True)
sep = n.new('ShaderNodeSeparateColor')
tn = n.new('ShaderNodeTexImage'); tn.image = np_image('vinyl_normal', vnrm, True)
nm = n.new('ShaderNodeNormalMap')
l.new(tb.outputs['Color'], bsdf.inputs['Base Color'])
l.new(tr.outputs['Color'], sep.inputs['Color'])
l.new(sep.outputs['Green'], bsdf.inputs['Roughness'])
l.new(tn.outputs['Color'], nm.inputs['Color'])
l.new(nm.outputs['Normal'], bsdf.inputs['Normal'])
vinyl.data.materials.append(VINYL)

# ---------- white-label sleeves: one mesh, five kraft textures with their own wear ----------
def blur(a, sigma):
    """Gaussian blur through the FFT (no scipy inside bpy)."""
    n = a.shape[0]
    f = np.fft.fftfreq(n)
    g = np.exp(-2 * (math.pi * sigma) ** 2 * (f[:, None] ** 2 + f[None, :] ** 2))
    return np.real(np.fft.ifft2(np.fft.fft2(a) * g))

def kraft(seed, size=1024):
    rng = np.random.default_rng(seed)
    y, x = (np.mgrid[0:size, 0:size] + .5) / size
    fibres = blur(rng.standard_normal((size, size)), 1.2) * 1.6 + blur(rng.standard_normal((size, size)), 18) * 6
    streak = blur(rng.standard_normal((size, size)) * (rng.random((size, size)) > .995), .8) * 3
    tone = np.clip(.5 + .06 * fibres + streak, 0, 1)
    kraft_dark, kraft_light = np.array([.50, .38, .22]), np.array([.66, .52, .33])
    col = kraft_dark + (kraft_light - kraft_dark) * tone[..., None]
    # ring wear: the record pressing through the card, strength differs per sleeve
    cx, cy = .5 + rng.uniform(-.02, .02), .5 + rng.uniform(-.02, .02)
    r = np.hypot(x - cx, y - cy)
    ring = np.exp(-((r - .46) / .012) ** 2) + .5 * np.exp(-((r - .16) / .01) ** 2)
    ring *= (blur(rng.standard_normal((size, size)), 25) * 8 + .6).clip(0, 1) * rng.uniform(.15, .4)
    # edge and corner rub
    edge = np.minimum.reduce([x, 1 - x, y, 1 - y])
    rub = np.exp(-edge / .012) * (blur(rng.standard_normal((size, size)), 3) * 3 + .7).clip(0, 1) * .5
    col = col * (1 + .35 * ring[..., None]) + rub[..., None] * .18
    # vermilion rubber stamp (#E0391F), uneven ink, random place and tilt
    sx, sy = rng.uniform(.22, .78), rng.uniform(.12, .3)
    rs = np.hypot(x - sx, y - sy)
    ink_mask = ((rs > .055) & (rs < .068)) | ((rs > .044) & (rs < .047))
    ink = ink_mask * (blur(rng.random((size, size)), 1.5) > rng.uniform(.47, .53))
    ink = blur(ink.astype(float), .7).clip(0, 1) * rng.uniform(.7, .95)
    vermilion = np.array([.745, .041, .013])  # linear of #E0391F
    col = col * (1 - ink[..., None]) + (col * vermilion * 1.4) * ink[..., None]
    rough = np.clip(.82 + .05 * fibres - .15 * ink, .5, 1)
    return np.clip(col, 0, 1), rough

SLEEVE_W = .314
def sleeve_build(bm):
    bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.scale(bm, vec=(SLEEVE_W, SLEEVE_W, .0035), verts=bm.verts)
sleeve_mesh = mesh_obj('SLEEVE_MESH', sleeve_build).data
bpy.data.objects.remove(bpy.data.objects['SLEEVE_MESH'])
uvl = sleeve_mesh.uv_layers.new(name='UVMap')
for loop in sleeve_mesh.loops:
    co = sleeve_mesh.vertices[loop.vertex_index].co
    # front and back share the artwork; the thin edges sample the border
    uvl.data[loop.index].uv = (co.x / SLEEVE_W + .5, co.y / SLEEVE_W + .5)
for i in range(1, 6):
    code = f'JP-00{i}'
    col, _ = kraft(100 + i)
    rng = np.random.default_rng(200 + i)
    # catalogue number in marker, top-left like a pressing plant would scribble it
    stamp(col, handwriting(code, 110), rng.uniform(250, 330), rng.uniform(850, 900), INK, rng.uniform(-6, 4), .92)
    m = bpy.data.materials.new(f'Funda {code}')
    nn, ll = m.node_tree.nodes, m.node_tree.links
    tc = nn.new('ShaderNodeTexImage'); tc.image = np_image(f'sleeve_{code}', col, False)
    ll.new(tc.outputs['Color'], nn['Principled BSDF'].inputs['Base Color'])
    nn['Principled BSDF'].inputs['Roughness'].default_value = .85  # a texture here costs 500 KB for no visible gain
    o = bpy.data.objects.new(f'SLEEVE_{code}', sleeve_mesh)
    link(o, root)
    if not sleeve_mesh.materials:
        sleeve_mesh.materials.append(m)
    o.material_slots[0].link = 'OBJECT'
    o.material_slots[0].material = m
    # authoring layout only: a standing arc behind the deck; the web animates its own
    a = math.radians(-50 + (i - 1) * 25)
    o.location = (math.sin(a) * .42, math.cos(a) * .42 - .05, SLEEVE_W / 2 + .001)
    o.rotation_euler = (math.radians(82), 0, -a)

# ---------- contact shadow: a soft alpha card under the plinth, no realtime shadows needed ----------
def shadow_alpha(size=256, w=.66, d=.56):
    y, x = (np.mgrid[0:size, 0:size] + .5) / size - .5
    inside = ((abs(x) * w < W / 2 + .004) & (abs(y) * d < D / 2 + .004)).astype(float)
    return np.clip(blur(inside, 6) * .75 + blur(inside, 1.5) * .25, 0, 1)

sa = shadow_alpha()
img_sh = bpy.data.images.new('contact_shadow', 256, 256, alpha=True)
img_sh.pixels.foreach_set(np.dstack([np.zeros((256, 256, 3)), sa * .85]).astype(np.float32).ravel())
img_sh.pack()
SH = bpy.data.materials.new('Sombra de contacto')
SH.blend_method = 'BLEND'
nn, ll = SH.node_tree.nodes, SH.node_tree.links
ts = nn.new('ShaderNodeTexImage'); ts.image = img_sh
nn['Principled BSDF'].inputs['Base Color'].default_value = (0, 0, 0, 1)
ll.new(ts.outputs['Alpha'], nn['Principled BSDF'].inputs['Alpha'])
def plane_build(bm):
    bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=.5)
    bmesh.ops.scale(bm, vec=(.66, .56, 1), verts=bm.verts)
shadow = mesh_obj('CONTACT_SHADOW', plane_build, root, SH, (0, 0, .0005))
suv = shadow.data.uv_layers.new(name='UVMap')
for loop in shadow.data.loops:
    co = shadow.data.vertices[loop.vertex_index].co
    suv.data[loop.index].uv = (co.x / .66 + .5, co.y / .56 + .5)

# ---------- bake everything except the vinyl into one atlas ----------
parts = [o for o in scene.objects if o.type == 'MESH' and o.name != 'VINYL' and not o.name.startswith(('SLEEVE', 'CONTACT_SHADOW', 'DUST_COVER', 'SILKSCREEN'))]
for o in parts:
    o.select_set(True)
bpy.context.view_layer.objects.active = parts[0]
bpy.ops.object.mode_set(mode='EDIT')
bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=.004, scale_to_bounds=False)
bpy.ops.uv.pack_islands(margin=.003, rotate=True)
bpy.ops.object.mode_set(mode='OBJECT')
# plinth top gets more texels: scale is handled by pack using real area

scene.render.engine = 'CYCLES'
scene.cycles.device = 'CPU'
scene.cycles.samples = 64
scene.render.bake.margin = 6
# soft studio dome so AO/contact reads like a room, not a void
scene.world = bpy.data.worlds.new('w')
scene.world.node_tree.nodes['Background'].inputs['Color'].default_value = (.6, .6, .6, 1)

atlas = {k: bpy.data.images.new(f'atlas_{k}', TEX, TEX, float_buffer=False) for k in ('diffuse', 'ao', 'rough', 'metal')}
for k in ('ao', 'rough', 'metal'):
    atlas[k].colorspace_settings.name = 'Non-Color'

def bake(kind, image, samples=1, **kw):
    scene.cycles.samples = samples
    for m in {s.material for o in parts for s in o.material_slots}:
        nodes = m.node_tree.nodes
        node = nodes.get('BAKE') or nodes.new('ShaderNodeTexImage')
        node.name, node.image = 'BAKE', image
        nodes.active = node
    bpy.ops.object.bake(type=kind, use_clear=True, **kw)

bake('AO', atlas['ao'], 24)
bake('ROUGHNESS', atlas['rough'])
# albedo and metallic via emission: Cycles' diffuse pass is black on metals
mats = {s.material for o in parts for s in o.material_slots}
for m in mats:
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Emission Strength'].default_value = 1
    src = b.inputs['Base Color']
    if src.links:
        m.node_tree.links.new(src.links[0].from_socket, b.inputs['Emission Color'])
    else:
        b.inputs['Emission Color'].default_value = src.default_value
bake('EMIT', atlas['diffuse'])
for m in mats:
    b = m.node_tree.nodes['Principled BSDF']
    for lk in list(b.inputs['Emission Color'].links):
        m.node_tree.links.remove(lk)
    v = b.inputs['Metallic'].default_value
    b.inputs['Emission Color'].default_value = (v, v, v, 1)
bake('EMIT', atlas['metal'])

def px(img):
    return np.array(img.pixels[:], np.float32).reshape(TEX, TEX, 4)

dif, ao, ro, me = (px(atlas[k]) for k in ('diffuse', 'ao', 'rough', 'metal'))
ao_soft = .35 + .65 * ao[..., :3]                 # keep AO gentle: it's an object on a table
base = np.dstack([dif[..., :3] * ao_soft, np.ones((TEX, TEX))]).astype(np.float32)
orm = np.dstack([ao[..., 0], ro[..., 0], me[..., 0], np.ones((TEX, TEX))]).astype(np.float32)
img_base = bpy.data.images.new('turntable_base', TEX, TEX)
img_base.pixels.foreach_set(base.ravel()); img_base.pack()
img_orm = bpy.data.images.new('turntable_orm', TEX, TEX)
img_orm.colorspace_settings.name = 'Non-Color'
img_orm.pixels.foreach_set(orm.ravel()); img_orm.pack()

# surface tooth (powder coat / satin) only through a tiling normal map, no extra geometry
def tooth_normal(size=512, seed=3):
    rng = np.random.default_rng(seed)
    hgt = blur(rng.standard_normal((size, size)), 1.3) + .5 * blur(rng.standard_normal((size, size)), 4)
    hgt /= hgt.std()
    gx = (np.roll(hgt, -1, 1) - np.roll(hgt, 1, 1)) / 2   # periodic: the tile repeats seamlessly
    gy = (np.roll(hgt, -1, 0) - np.roll(hgt, 1, 0)) / 2
    nrm = np.dstack([-gx * .35, -gy * .35, np.ones_like(hgt)])
    return nrm / np.linalg.norm(nrm, axis=2, keepdims=True) * .5 + .5

def uv_metres_per_unit():
    world = uv = 0.
    for o in parts:
        me = o.data
        lay = me.uv_layers.active.data
        for p in me.polygons:
            world += p.area
            pts = [lay[li].uv for li in p.loop_indices]
            uv += abs(sum(pts[k].x * pts[k - 1].y - pts[k - 1].x * pts[k].y for k in range(len(pts)))) / 2
    return math.sqrt(world / uv)

TILE = .03  # metres covered by one 512 px tile: ~0.06 mm per pixel of grain
repeat = uv_metres_per_unit() / TILE
BAKED = bpy.data.materials.new('Tocadiscos horneado')
n, l = BAKED.node_tree.nodes, BAKED.node_tree.links
b = n['Principled BSDF']
tb = n.new('ShaderNodeTexImage'); tb.image = img_base
to = n.new('ShaderNodeTexImage'); to.image = img_orm
sep = n.new('ShaderNodeSeparateColor')
l.new(tb.outputs['Color'], b.inputs['Base Color'])
l.new(to.outputs['Color'], sep.inputs['Color'])
l.new(sep.outputs['Green'], b.inputs['Roughness'])
l.new(sep.outputs['Blue'], b.inputs['Metallic'])
tt = n.new('ShaderNodeTexImage'); tt.image = np_image('surface_tooth', tooth_normal(), True)
tt.extension = 'REPEAT'
uvn = n.new('ShaderNodeUVMap')
mp = n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (repeat, repeat, 1)
nmap = n.new('ShaderNodeNormalMap'); nmap.inputs['Strength'].default_value = .6
l.new(uvn.outputs['UV'], mp.inputs['Vector'])
l.new(mp.outputs['Vector'], tt.inputs['Vector'])
l.new(tt.outputs['Color'], nmap.inputs['Color'])
l.new(nmap.outputs['Normal'], b.inputs['Normal'])
for o in parts:
    o.data.materials.clear()
    o.data.materials.append(BAKED)

# ---------- export ----------
bpy.ops.wm.save_as_mainfile(filepath=f'{OUT}/tocadiscos.blend')
bpy.ops.export_scene.gltf(filepath=f'{OUT}/tocadiscos-raw.glb', export_format='GLB',
                          export_yup=True, export_apply=True)
print('EXPORTED', OUT)
