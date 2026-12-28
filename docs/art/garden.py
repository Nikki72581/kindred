"""Garden's artwork.

    python docs/art/garden.py OAK assets/garden     # pip install bpy numpy pillow

OAK is Sandfall's oak (assets/garden/oak.webp). The ivy leaf is modelled the way Sandfall's is.

back-light.webp, back-dark.webp     the card back: a pink flower between two sprigs, pressed on linen
frame-light.webp, frame-dark.webp   the oak round the table, stretched by border-image: 48 wide on every side
felt.webp                           soft felt, nearly white, to multiply over a color. Repeats
leaf.webp                           one ivy leaf, for the celebration
paper.webp, daisy*.webp, vine-low.webp, shade-*.webp   the same as Sandfall's
"""
import bpy, math, os, random, sys, tempfile, numpy as np
from mathutils import Vector
from PIL import Image, ImageDraw, ImageFilter
OAK, OUT = sys.argv[-2:]

def fresh(w, h, wide, samples=80):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.samples = samples; s.cycles.use_denoising = False
    s.render.film_transparent = True; s.render.resolution_x, s.render.resolution_y = w, h; s.view_settings.view_transform = 'Standard'
    cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.ortho_scale = wide if w >= h else wide * h / w; c = bpy.data.objects.new('c', cam); s.collection.objects.link(c); s.camera = c; c.location = (0, 0, 20)
    world = bpy.data.worlds.new('w'); s.world = world; world.use_nodes = True; b = world.node_tree.nodes['Background']; b.inputs[0].default_value = (.93, .97, 1, 1); b.inputs[1].default_value = .55
    sun = bpy.data.lights.new('sun', 'SUN'); sun.energy = 3.0; sun.angle = .12; o = bpy.data.objects.new('sun', sun); s.collection.objects.link(o); o.rotation_euler = Vector((.62, -.74, -1.25)).to_track_quat('-Z', 'Y').to_euler()
    return s

def paint(color, rough=.5):
    m = bpy.data.materials.new('m'); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*[((int(color[i:i + 2], 16) / 255 + .055) / 1.055) ** 2.4 for i in (1, 3, 5)], 1); b.inputs['Roughness'].default_value = rough; return m

def mesh(verts, faces, mats, index=None, smooth=True):
    me = bpy.data.meshes.new('m'); me.from_pydata(verts, [], faces); o = bpy.data.objects.new('m', me); bpy.context.scene.collection.objects.link(o)
    for m in mats: me.materials.append(m)
    for i, p in enumerate(me.polygons):
        p.use_smooth = smooth
        if index: p.material_index = index[i]
    return o

def shoot(s, name, size, q=86):
    f = os.path.join(tempfile.mkdtemp(), 'x.png'); s.render.filepath = f; bpy.ops.render.render(write_still=True)
    Image.open(f).resize(size, Image.LANCZOS).save(f'{OUT}/{name}.webp', quality=q, method=6)

IVY = [(0, 1.0), (.12, .72), (.22, .46), (.40, .50), (.66, .52), (.62, .34), (.50, .10), (.58, -.10), (.60, -.30), (.42, -.40), (.18, -.38), (0, -.28)]
def ivy(color, vein):
    """One leaf about 1.4 long, tip along +y, its stalk at the origin."""
    pts = IVY + [(-x, y) for x, y in IVY[-2:0:-1]]; m = len(pts); fine = []
    for i in range(m):
        a, b = pts[i], pts[(i + 1) % m]; fine += [(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t) for t in (0, .25, .5, .75)]
    for _ in range(2): fine = [tuple(.25 * fine[i - 1][k] + .5 * fine[i][k] + .25 * fine[(i + 1) % len(fine)][k] for k in (0, 1)) for i in range(len(fine))]
    lines = [((0, -.3), (0, .92)), ((0, -.26), (.56, .44)), ((0, -.26), (-.56, .44)), ((0, -.28), (.46, -.26)), ((0, -.28), (-.46, -.26))]
    def off(x, y):
        best = 9
        for (ax, ay), (bx, by) in lines:
            dx, dy = bx - ax, by - ay; t = max(0, min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy))); best = min(best, math.hypot(x - ax - dx * t, y - ay - dy * t) + t * .012)
        return best
    z = lambda x, y: .14 * abs(x) - .20 * x * x - .10 * (y - .2) ** 2 - .05 * math.exp(-(off(x, y) / .05) ** 2)
    rings, n, V, F, M = 16, len(fine), [], [], []
    for i in range(rings + 1):
        for x, y in fine: t = i / rings; px, py = x * t, .02 + (y - .02) * t; V.append((px, py + .3, z(px, py)))
    for i in range(rings):
        for j in range(n):
            k = (j + 1) % n; q = (i * n + j, i * n + k, (i + 1) * n + k, (i + 1) * n + j); F.append(q); cx = sum(V[a][0] for a in q) / 4; cy = sum(V[a][1] for a in q) / 4 - .3; M.append(int(off(cx, cy) < .034))
    return mesh(V, F, [paint(color, .42), paint(vein, .5)], M)

def place(o, x, y, turn, size=1., z=0., tip=(0, 0)):
    o.location = (x, y, z); o.scale = (size,) * 3; o.rotation_euler = (*tip, math.radians(turn)); return o
def leaf(color, vein, wide=.50, n=120, m=40):
    """One pressed leaf, 2 long, from its stalk at the origin along +x: a sunken rib with side veins, and a soft curl."""
    V, F, M = [], [], []; half = lambda t: wide * math.sin(math.pi * min(1, t) ** .82) ** .85
    for i in range(n + 1):
        t = i / n; w = max(.004, half(t))
        for j in range(-m, m + 1):
            v = j / m; y = v * w; k = (t * 9 - abs(v) * w * 5.4) % 1; rib = math.exp(-(y / .035) ** 2); side = math.exp(-((k - .5) / .13) ** 2) * (1 - abs(v)) * (.12 < t < .92)
            V.append((2 * t, y, .20 * abs(y) + .10 * math.sin(math.pi * t) - .18 * v * v * w - .05 * rib - .022 * side))
    for i in range(n):
        for j in range(2 * m):
            q = i * (2 * m + 1) + j; F.append((q, q + 2 * m + 1, q + 2 * m + 2, q + 1)); t = (i + .5) / n; v = (j + .5) / m - 1; w = half(t)  # which faces are vein
            M.append(int(abs(v * w) < .034 or (abs((t * 9 - abs(v) * w * 5.4) % 1 - .5) < .085 and abs(v) < .82 and .12 < t < .90)))
    return mesh(V, F, [paint(color, .5), paint(vein, .55)], M)
def petal(color, long, wide, notch=.06, n=24, m=12):
    V, F = [], []
    for i in range(n + 1):
        t = i / n; w = wide * math.sin(math.pi * min(1, t * .80 + .06)) ** .9
        for j in range(-m, m + 1): v = j / m; V.append((long * t * (1 - notch * (t > .5) * math.exp(-(v / .25) ** 2)), v * w, .22 * math.sin(t * 2.4) - .16 * v * v + .030 * math.exp(-(v / .10) ** 2) * (1 - t)))
    for i in range(n):
        for j in range(2 * m): q = i * (2 * m + 1) + j; F.append((q, q + 2 * m + 1, q + 2 * m + 2, q + 1))
    return mesh(V, F, [paint(color, .55)])
def ball(x, y, z, r, color, flat=1.):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=14, radius=r, location=(x, y, z)); o = bpy.context.object; o.scale[2] = flat; o.data.materials.append(paint(color, .55)); bpy.ops.object.shade_smooth()
def bloom(x, y, r, layers, heart, turn=0., z=.5):
    """A flower: layers of (petals, color, length, width), biggest first, round a beaded heart."""
    for k, (n, color, long, wide) in enumerate(layers):
        for i in range(n): o = place(petal(color, long * r, wide * r), x, y, turn + 360 / n * (i + .5 * (k % 2)), 1, z + .10 * r * k, (0, -.10 - .16 * k))
    ball(x, y, z + .20 * r, .27 * r, heart, .6)
    for i in range(int(26 * min(1, r))): a = i * 2.39996; d = .23 * r * math.sqrt(i / 26); ball(x + d * math.cos(a), y + d * math.sin(a), z + .33 * r - d * .35, .034 * r, '#f7d878' if i % 3 else '#c98a1f')
def stem(points, r):
    c = bpy.data.curves.new('c', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = r; c.bevel_resolution = 4; p = c.splines.new('NURBS'); p.points.add(len(points) - 1); p.use_endpoint_u = True; p.order_u = 4
    for q, (x, y) in zip(p.points, points): q.co = (x, y, .05, 1)
    c.materials.append(paint('#6b8a45', .6)); bpy.context.scene.collection.objects.link(bpy.data.objects.new('t', c))

W, H = 400, 540  # a card back, four times its size on a phone
s = fresh(1200, 1620, 10, 1); s.camera.data.ortho_scale = 13.5; random.seed(4)
DEEP, FRESH, PALE = ('#5d8a40', '#a9c887'), ('#86ad58', '#c9dea6'), ('#a4c274', '#dcebbf'); PINK = ('#f0a0b6', '#f7bccb', '#fbd3dc')
def sprig(up):  # half of the card, turned round for the other half
    P = lambda x, y: (x * up, y * up); A = 0 if up > 0 else 180
    stem([P(0, 1.2), P(.10, 2.6), P(-.08, 4.2), P(0, 6.0)], .075)
    for y, size, c in ((2.15, 1.22, DEEP), (3.70, 1.05, FRESH), (5.10, .74, DEEP)):
        for side in (1, -1): x, h = P(0, y); place(leaf(*(c if side > 0 else (FRESH if c is DEEP else DEEP))), x, h, A + (90 - side * 56), size, .12 + random.uniform(0, .05), (random.uniform(-.1, .1), 0))
    for y, size in ((3.02, .46), (4.52, .40)):  # little leaves and buds between the pairs
        for side in (1, -1): x, h = P(0, y); place(leaf(*PALE), x, h, A + (90 - side * 38), size, .22)
    for side in (1, -1):  # a spray in each corner, and a blossom on its own stalk
        for turn, size, c in ((-48, 1.02, DEEP), (-14, .92, FRESH), (-80, .74, PALE)): x, h = P(side * -4.62, 6.32); place(leaf(*c), x, h, A + (turn if side > 0 else 180 - turn), size, .15 + .05 * (c is PALE), (0, .05))
        stem([P(side * .3, 1.7), P(side * 1.5, 2.0), P(side * 2.5, 2.7), P(side * 3.05, 3.35)], .045)
        x, h = P(side * 3.05, 3.45); bloom(x, h, .62, [(5, PINK[1], 1., .46)], '#e8b23a', random.uniform(0, 70), .3)
        for q, w, turn, size in ((1.75, 2.12, 20, .42), (2.45, 2.62, -46, .40), (2.2, 2.45, 98, .36)): x, h = P(side * q, w); place(leaf(*PALE), x, h, A + (turn if side > 0 else 180 - turn), size, .14)
        x, h = P(side * 3.55, 1.15); place(leaf(*FRESH), x, h, A + (62 if side > 0 else 118), .62, .1); x, h = P(side * 3.72, 1.35); ball(x, h, .3, .13, PINK[0]); x, h = P(side * 4.02, .72); ball(x, h, .3, .10, PINK[1])
    x, h = P(0, 6.12); bloom(x, h, .42, [(5, '#fffaf0', 1., .46)], '#e8b23a', 18, .35)
sprig(1); sprig(-1); bloom(0, 0, 1.72, [(9, PINK[0], 1., .33), (9, PINK[2], .70, .24)], '#eab23f', 9, .6)
f = os.path.join(tempfile.mkdtemp(), 'x.png'); s.render.filepath = f; bpy.ops.render.render(write_still=True); sprigs = Image.open(f).convert('RGBA').resize((W, H), Image.LANCZOS)

rng = np.random.default_rng(3)
def soft(shape, sx, sy):
    f = np.fft.fft2(rng.normal(size=shape)); a = np.fft.ifft2(f * np.exp(-(np.fft.fftfreq(shape[1])[None] * sx) ** 2 - (np.fft.fftfreq(shape[0])[:, None] * sy) ** 2)).real; return a / a.std()
def linen(color, k):
    y, x = np.mgrid[0:H, 0:W]; t = soft((H, W), 40, 1.2) * .5 + soft((H, W), 1.2, 40) * .5 + .5 * np.sin(x * 2.2) * np.sin(y * 2.2); return np.array(color, np.float32) * (1 + k * t)[..., None]
for name, ground, oval, line, dim in (('light', (228, 236, 208), (205, 221, 174), (120, 152, 88), 1.), ('dark', (47, 70, 50), (60, 89, 62), (132, 166, 112), .84)):
    im = Image.fromarray(np.clip(linen(ground, .022), 0, 255).astype(np.uint8)).convert('RGBA'); d = Image.new('RGBA', (W * 2, H * 2)); p = ImageDraw.Draw(d)
    p.rounded_rectangle((40, 40, W * 2 - 41, H * 2 - 41), 44, outline=(*line, 150), width=5); im.alpha_composite(d.resize((W, H), Image.LANCZOS))
    o = Image.new('L', (W * 2, H * 2)); ImageDraw.Draw(o).ellipse((100, 78, W * 2 - 101, H * 2 - 79), fill=255); o = o.resize((W, H), Image.LANCZOS); im = Image.composite(Image.fromarray(np.clip(linen(oval, .022), 0, 255).astype(np.uint8)).convert('RGBA'), im, o)
    e = Image.new('RGBA', (W * 2, H * 2)); ImageDraw.Draw(e).ellipse((100, 78, W * 2 - 101, H * 2 - 79), outline=(*line, 130), width=4); ImageDraw.Draw(e).ellipse((116, 94, W * 2 - 117, H * 2 - 95), outline=(*line, 70), width=2); im.alpha_composite(e.resize((W, H), Image.LANCZOS))
    a = sprigs.getchannel('A'); shade = Image.new('RGBA', (W, H), (24, 38, 16, 255)); shade.putalpha(a.filter(ImageFilter.GaussianBlur(6)).point(lambda v: v * .42)); im.paste(shade, (3, 6), shade)
    w = Image.merge('RGBA', [c.point(lambda v: v * dim) for c in sprigs.split()[:3]] + [a]); im.alpha_composite(w); im.convert('RGB').save(f'{OUT}/back-{name}.webp', quality=84, method=6)

s = fresh(400, 400, 1.75); o = ivy('#77a83c', '#bdd88a'); o.location = (0, -.62, 0); o.rotation_euler = (.12, .16, 0); shoot(s, 'leaf', (160, 160))

N, T, R = 384, 48, 60  # the frame: four mitred lengths of oak, rounded like a moulding
oak = Image.open(OAK).convert('RGB').resize((N, N), Image.LANCZOS); along, up = np.asarray(oak).astype(np.float32), np.asarray(oak.transpose(Image.ROTATE_90)).astype(np.float32); y, x = np.mgrid[0:N, 0:N].astype(np.float32)
near = np.stack([y, N - 1 - y, x, N - 1 - x]); side = near.argmin(0); depth = near.min(0) / T; wood = np.where((side < 2)[..., None], along, up)
curve = np.interp(np.where((side == 0) | (side == 2), depth, 1 - depth), [0, .10, .40, .72, 1], [.80, 1.24, 1.05, .90, .62])[..., None]
m = Image.new('L', (N * 2, N * 2)); p = ImageDraw.Draw(m); p.rounded_rectangle((0, 0, N * 2 - 1, N * 2 - 1), R * 2, fill=255); p.rounded_rectangle((T * 2, T * 2, (N - T) * 2 - 1, (N - T) * 2 - 1), 36 * 2, fill=0); m = np.asarray(m.resize((N, N), Image.LANCZOS))
for name, k in (('light', 1.), ('dark', .62)): Image.fromarray(np.dstack([np.clip(wood * curve * k, 0, 255), m]).astype(np.uint8), 'RGBA').save(f'{OUT}/frame-{name}.webp', quality=82, method=6)

a = soft((320, 320), 1.6, 1.6) * .75 + soft((320, 320), 9, 2) * .35 + soft((320, 320), 2, 9) * .35 + soft((320, 320), 90, 90) * .28
Image.fromarray(np.repeat(np.clip(240 + a * 5.5, 0, 255)[..., None], 3, 2).astype(np.uint8)).save(f'{OUT}/felt.webp', quality=66, method=6)
