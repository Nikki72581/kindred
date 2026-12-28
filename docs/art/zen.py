"""Zen Stone's artwork.

    python docs/art/zen.py ROCK assets/zen     # pip install bpy numpy opencv-python-headless pillow

ROCK is Sandfall's mossy rock (assets/zen/rock.webp).

back-light.webp, back-dark.webp     the card back: sand raked round one river stone, a single brushstroke, and a clay seal
frame-light.webp, frame-dark.webp   bamboo round the table, stretched by border-image: 48 wide on every side
rake.webp                           raked sand, nearly white, to multiply over a color. Repeats
sand.webp                           smooth sand, the same way
rock.webp                           the rock with sand raked round it, for the table's corner
lotus-*.webp, ripples.webp, bamboo-shadow.webp   the same as Sandfall's
"""
import bpy, cv2, math, os, sys, tempfile, numpy as np
from mathutils import Vector, noise
from PIL import Image
ROCK, OUT = sys.argv[-2:]
hexc = lambda h: np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], np.float32)
blur = lambda a, s: cv2.GaussianBlur(a, (0, 0), s)
rng = np.random.default_rng(4)
SUN = np.array([-.42, -.62, .66]) / np.linalg.norm([-.42, -.62, .66])
def lamp(z, flat=1.):
    gy, gx = np.gradient(z); n = np.dstack([-gx, -gy, np.full_like(z, flat)]); n /= np.linalg.norm(n, axis=2, keepdims=True); return n @ SUN - SUN[2]
def grains(h, w): return rng.normal(size=(h, w)).astype(np.float32)

# ---- the stone
bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.samples = 140; s.cycles.use_denoising = False
s.render.film_transparent = True; s.render.resolution_x = s.render.resolution_y = 900; s.view_settings.view_transform = 'Standard'
cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.ortho_scale = 2.6; c = bpy.data.objects.new('c', cam); s.collection.objects.link(c); s.camera = c; c.location = (0, 0, 20)
world = bpy.data.worlds.new('w'); s.world = world; world.use_nodes = True; b = world.node_tree.nodes['Background']; b.inputs[0].default_value = (1, .97, .92, 1); b.inputs[1].default_value = .5
sun = bpy.data.lights.new('sun', 'SUN'); sun.energy = 2.9; sun.angle = .3; o = bpy.data.objects.new('sun', sun); s.collection.objects.link(o); o.rotation_euler = Vector((.62, -.74, -1.1)).to_track_quat('-Z', 'Y').to_euler()
lin = lambda c: (*[((int(c[i:i + 2], 16) / 255 + .055) / 1.055) ** 2.4 for i in (1, 3, 5)], 1)
m = bpy.data.materials.new('m'); m.use_nodes = True; t = m.node_tree; p = t.nodes['Principled BSDF']; p.inputs['Roughness'].default_value = .38; co = t.nodes.new('ShaderNodeTexCoord')
band = t.nodes.new('ShaderNodeTexNoise'); band.inputs['Scale'].default_value = 2.2; band.inputs['Detail'].default_value = 2.5; mp = t.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (.5, 2.6, 1); mp.inputs['Rotation'].default_value = (0, 0, .35); ramp = t.nodes.new('ShaderNodeValToRGB')
for e, pos, col in zip((ramp.color_ramp.elements[0], ramp.color_ramp.elements[1], ramp.color_ramp.elements.new(.52), ramp.color_ramp.elements.new(.56)), (.30, .75, .50, .60), ('#77797a', '#93948f', '#83857f', '#9c9d96')): e.position = pos; e.color = lin(col)
for a, z in ((co.outputs['Object'], mp.inputs[0]), (mp.outputs[0], band.inputs[0]), (band.outputs[0], ramp.inputs[0]), (ramp.outputs[0], p.inputs['Base Color'])): t.links.new(a, z)
V, F = [], []; nu, nv = 90, 160
for i in range(nu + 1):
    for j in range(nv): u, a = math.pi * i / nu, 2 * math.pi * j / nv; d = Vector((math.sin(u) * math.cos(a), math.sin(u) * math.sin(a), math.cos(u))); k = 1 + .12 * noise.noise(d * 1.1 + Vector((3.1, 0, 0))); V.append((d.x * 1.14 * k, d.y * .80 * k, d.z * .62 * k))
for i in range(nu):
    for j in range(nv): q = (j + 1) % nv; F.append((i * nv + j, (i + 1) * nv + j, (i + 1) * nv + q, i * nv + q))
me = bpy.data.meshes.new('m'); me.from_pydata(V, [], F); o = bpy.data.objects.new('m', me); s.collection.objects.link(o); me.materials.append(m)
for f in me.polygons: f.use_smooth = True
f = os.path.join(tempfile.mkdtemp(), 'x.png'); s.render.filepath = f; bpy.ops.render.render(write_still=True); pebble = np.asarray(Image.open(f).convert('RGBA')).astype(np.float32)

# ---- the card back
K, W, H = 12, 1200, 1620  # 12 dots to a unit of the old 100 by 140 drawing, whose top and bottom 2.5 are cut off
Y, X = np.mgrid[0:H, 0:W].astype(np.float32); cx, cy = 50 * K, 65.5 * K; dx, dy = X - cx, Y - cy; r = np.hypot(dx, dy) / K; ang = np.arctan2(dy, dx)
wob = blur(cv2.resize(grains(H // 40, W // 40), (W, H), interpolation=cv2.INTER_CUBIC), 12); wob = wob / wob.std() * .16
gap = 5.4; groove = np.abs(np.sin(np.pi * (r + wob) / gap)) ** .75  # a rake's teeth leave narrow grooves and round ridges
height = groove * 11 * np.clip((r - 9.5) / 3, 0, 1) + blur(grains(H, W), 1.1) * 2.2 + blur(grains(H, W), 3) * 3.0
def ink():
    """One stroke of a loaded brush: it lands wet at the upper left, goes round clockwise, and lifts off dry."""
    start, sweep = -2.45, 5.55; t = ((ang - start) % (2 * np.pi)) / sweep; mid = 27 - 1.6 * np.clip(t, 0, 1); wide = np.interp(t, [0, .06, .35, .75, 1.], [3.3, 4.15, 3.75, 2.9, 1.25]) * (1 + .05 * np.sin(t * 19) + .03 * np.sin(t * 47)); v = (r - mid) / wide
    lane = ((np.clip(v, -1.2, 1.2) + 1.2) / 2.4 * 63).astype(np.float32); run = (t * 900 % 2048).astype(np.float32)  # hairs: long streaks along the stroke
    hair = cv2.GaussianBlur(rng.normal(size=(64, 1100)).astype(np.float32), (0, 0), sigmaX=60, sigmaY=.75); hair /= hair.std(); streak = cv2.remap(hair, np.clip(run, 0, 1090), lane, cv2.INTER_LINEAR)
    dry = np.interp(t, [0, .30, .62, 1.], [-3.2, -2.1, -.75, .55]); body = np.clip((streak - dry) * 1.6 + .5, 0, 1); ragged = np.interp(t, [0, .5, 1.], [.02, .06, .16]) * streak; edge = np.clip((1 + ragged - np.abs(v)) * wide * K / 2.2, 0, 1)
    a = edge * body * (t <= 1); sx, sy = cx + math.cos(start) * 27 * K, cy + math.sin(start) * 27 * K; d = np.hypot((X - sx) * 1.0, (Y - sy) * 1.0) / K; blob = np.clip((3.45 + .25 * np.sin(np.arctan2(Y - sy, X - sx) * 5) - d) * K / 2, 0, 1)
    return np.maximum(a, blob), np.where(t > 1, 0, t), np.where(t > 1, 0, blur(streak, .8))
stroke, t, streak = ink()
def rounded(x0, y0, x1, y1, rad): m = np.zeros((H, W), np.uint8); p = [int(v * K) for v in (x0, y0, x1, y1)]; q = int(rad * K); cv2.rectangle(m, (p[0] + q, p[1]), (p[2] - q, p[3]), 255, -1); cv2.rectangle(m, (p[0], p[1] + q), (p[2], p[3] - q), 255, -1); [cv2.circle(m, (a, b), q, 255, -1) for a in (p[0] + q, p[2] - q) for b in (p[1] + q, p[3] - q)]; return blur(m.astype(np.float32) / 255, 1)
tile = rounded(79.2, 112.6, 89.8, 125.4, 1.7); inner = rounded(80.7, 114.1, 88.3, 123.9, .8); mark = np.zeros((H, W), np.uint8)
for a, b in (((82.4, 116.5), (86.6, 116.5)), ((84.5, 116.5), (84.5, 121.6)), ((82.2, 121.6), (86.8, 121.6))): cv2.line(mark, tuple(int(v * K) for v in a), tuple(int(v * K) for v in b), 255, int(1.15 * K), cv2.LINE_AA)
mark = blur(mark.astype(np.float32) / 255, 1); ridge = np.clip(inner - blur(rounded(81.3, 114.7, 87.7, 123.3, .5), 1), 0, 1)
seal = blur(tile, 5) * 34 - blur(mark, 1.6) * 15 - blur(ridge, 1.4) * 7 + blur(grains(H, W), 1.6) * 1.8

def back(c):
    im = hexc(c['sand']) * (1 + (blur(cv2.resize(grains(H // 90, W // 90), (W, H), interpolation=cv2.INTER_CUBIC), 20) * .018))[..., None]; speck = grains(H, W); im = im * (1 + blur(speck, .9) * .09)[..., None]
    im = im * (1 - np.clip(1 - groove, 0, 1) ** 2 * np.clip((r - 9.5) / 3, 0, 1) * c['hollow'])[..., None]; lit = np.clip(lamp(height, 1.6), -.5, .3) * c['relief']; full = im * (1 + lit)[..., None]
    wet = hexc(c['ink'])[None, None] * (1 + .16 * streak[..., None] * c['sheen']) * (1 + lit * .75)[..., None]; k = stroke * (.97 - .10 * np.clip(t, 0, 1)); full = full * (1 - blur(stroke, 3) * .10)[..., None]; full = full * (1 - k[..., None]) + wet * k[..., None]
    size = int(21.5 * K); st = cv2.resize(pebble, (size, size), interpolation=cv2.INTER_AREA); x0, y0 = int(cx - size / 2), int(cy + .8 * K - size / 2); A = np.zeros((H, W), np.float32); A[y0:y0 + size, x0:x0 + size] = st[..., 3] / 255
    for size2, off, d in ((2.0, 1.5, .55), (.55, .55, .45)): full = full * (1 - blur(np.roll(A, (int(off * K), int(off * .75 * K)), (0, 1)), size2 * K / 2)[..., None] * d * (1 - A[..., None]))
    rgb = np.zeros_like(full); rgb[y0:y0 + size, x0:x0 + size] = st[..., :3]; full = full * (1 - A[..., None]) + rgb * c['stone'] * A[..., None]
    full = full * (1 - blur(np.roll(tile, (9, 7), (0, 1)), 8) * .45 * (1 - tile))[..., None]; clay = hexc(c['clay']) * (1 + np.clip(lamp(seal, 1.3), -.55, .35) * .9)[..., None]; pale = (mark * .72 + ridge * .30)[..., None]; clay = clay * (1 - pale) + hexc(c['pale']) * (1 + np.clip(lamp(seal, 1.3), -.4, .1) * .7)[..., None] * pale; full = full * (1 - tile[..., None]) + clay * tile[..., None]
    return Image.fromarray(np.clip(full, 0, 255).astype(np.uint8)).resize((400, 540), Image.LANCZOS)
DAY = dict(sand='#e9dcc2', ink='#2f2d2a', sheen=1., hollow=.10, relief=.62, stone=1., clay='#b9572f', pale='#f6e6d2')
NIGHT = dict(sand='#4d493f', ink='#eadfc6', sheen=.35, hollow=.22, relief=.85, stone=.74, clay='#b4643f', pale='#e8d3b8')
for name, c in (('light', DAY), ('dark', NIGHT)): back(c).save(f'{OUT}/back-{name}.webp', quality=74, method=6)

# ---- the table
w, h, G = 720, 720, 30; y, x = np.mgrid[0:h, 0:w].astype(np.float32); bend = 20 * np.sin(2 * np.pi * x / w + .6) + 7 * np.sin(4 * np.pi * x / w + 2 + 2 * np.pi * y / h); z = np.tile(np.abs(np.sin(np.pi * (y + bend) / G)) ** .75 * 5, (3, 3)) + np.tile(blur(np.tile(grains(h, w), (3, 3)), .9)[h:2 * h, w:2 * w] * 1.2, (3, 3))
v = lamp(z, 2.2)[h:2 * h, w:2 * w]; Image.fromarray(np.repeat(np.clip(236 + v * 95, 0, 255)[..., None], 3, 2).astype(np.uint8)).save(f'{OUT}/rake.webp', quality=52, method=6)
g = grains(256, 256); z = np.tile(blur(np.tile(g, (3, 3)), 1.0)[256:512, 256:512] * 1.4, (3, 3)); v = lamp(z, 2.2)[256:512, 256:512]; Image.fromarray(np.repeat(np.clip(240 + v * 80, 0, 255)[..., None], 3, 2).astype(np.uint8)).save(f'{OUT}/sand.webp', quality=50, method=6)

n = 420; y, x = np.mgrid[0:n, 0:n].astype(np.float32) - n / 2; r = np.hypot(x, y * 1.12); z = np.abs(np.sin(np.pi * r / 21)) ** .75 * 5 + blur(grains(n, n), .9) * 1.2; v = lamp(z, 2.2) * 1.5; fade = np.clip((n / 2 - 8 - r) / 60, 0, 1) * np.clip((r - 40) / 20, 0, 1)
im = Image.fromarray(np.dstack([np.where(v > 0, 255, 60).astype(np.float32)] * 3 + [np.clip(np.abs(v) * 330, 0, 190) * fade]).astype(np.uint8), 'RGBA'); rock = Image.open(ROCK).convert('RGBA').resize((236, 236), Image.LANCZOS); at = ((n - 236) // 2, (n - 236) // 2)
a = np.zeros((n, n), np.float32); a[at[1]:at[1] + 236, at[0]:at[0] + 236] = np.asarray(rock.getchannel('A')); d = Image.fromarray(np.dstack([np.full((n, n, 3), (52, 40, 26), np.uint8), (blur(np.roll(a, (9, 7), (0, 1)), 7) * .55).astype(np.uint8)]), 'RGBA'); im.alpha_composite(d); im.alpha_composite(rock, at); im.resize((252, 252), Image.LANCZOS).save(f'{OUT}/rock.webp', quality=70, alpha_quality=50, method=6)

# ---- the frame. Its sides are drawn three times finer along than across, for border-image shrinks one and not the other
N, T = 1152, 48; y, x = np.mgrid[0:N, 0:N].astype(np.float32); near = np.stack([y, N - 1 - y, x, N - 1 - x]); side = near.argmin(0); d = near.min(0); along = np.where(side < 2, x, y); depth = np.where((side == 0) | (side == 2), d, T - 1 - d) / T
def box(a, r): m = np.zeros((N * 2, N * 2), np.uint8); q, z = a * 2, (N - a) * 2 - 1; r *= 2; cv2.rectangle(m, (q + r, q), (z - r, z), 255, -1); cv2.rectangle(m, (q, q + r), (z, z - r), 255, -1); [cv2.circle(m, p, r, 255, -1) for p in ((q + r, q + r), (z - r, q + r), (q + r, z - r), (z - r, z - r))]; return cv2.resize(m, (N, N), interpolation=cv2.INTER_AREA).astype(np.float32) / 255
ring = box(0, 30) * (1 - box(T, 14)); tube = np.interp(depth, [0, .10, .30, .60, .88, 1], [.80, 1.06, 1.20, 1.0, .74, .58]); corner = ((x < T) | (x >= N - T)) & ((y < T) | (y >= N - T))
shift = np.choose(side, [0, 95, 40, 150]); node = np.abs((along + shift) % 264 - 132); fibre = blur(np.repeat(rng.normal(size=(1, N)), 3, 0).astype(np.float32), .8)[1]; tone = 1 + .035 * np.sin((along + shift) / 264 * 2 * np.pi)
for name, cane, knot in (('light', '#9d9f66', '#d9d3a4'), ('dark', '#5e6240', '#8d8a62')):
    im = hexc(cane) * (tube * tone)[..., None]; k = np.exp(-(node / 4.5) ** 2)[..., None] * ~corner[..., None]; im = im * (1 - k * .8) + hexc(knot) * tube[..., None] * k * .8; im = im * (1 - np.exp(-((node - 9) / 2.4) ** 2) * .38 * ~corner)[..., None]
    im[corner] = (hexc(cane) * .92 * tube[..., None])[corner]; Image.fromarray(np.dstack([np.clip(im, 0, 255), ring * 255]).astype(np.uint8), 'RGBA').save(f'{OUT}/frame-{name}.webp', quality=80, method=6)
