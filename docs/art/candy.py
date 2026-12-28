"""Candy Shop's artwork.

    python docs/art/candy.py DROPS assets/candy     # pip install bpy numpy opencv-python-headless pillow

DROPS is Sandfall's row of sugared drops (assets/candy/drops.webp).

back-light.webp, back-dark.webp     the card back: a swirled sweet in a twisted wrapper, on crinkled wax paper with stripes
frame-light.webp, frame-dark.webp   a stick of twisted candy round the table, stretched by border-image: 48 wide on every side
treats.webp                         a sweet and two drops for the table's corner
sweet.webp, swirl.webp, sprinkle-*.webp   for the celebration
icing.webp                          the same as Sandfall's
"""
import bpy, cv2, math, os, random, sys, tempfile, numpy as np
from mathutils import Vector
from PIL import Image
DROPS, OUT = sys.argv[-2:]
PINK, CREAM, LILAC, BLUE, MINT = '#ee9db6', '#fff4ec', '#bfa2e2', '#97b9ea', '#a5dccb'
hexc = lambda h: np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], np.float32)
blur = lambda a, s: cv2.GaussianBlur(a, (0, 0), s)

def fresh(w, h, wide, samples=110):
    bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.samples = samples; s.cycles.use_denoising = False
    s.render.film_transparent = True; s.render.resolution_x, s.render.resolution_y = w, h; s.view_settings.view_transform = 'Standard'
    cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.ortho_scale = wide * max(w, h) / w; c = bpy.data.objects.new('c', cam); s.collection.objects.link(c); s.camera = c; c.location = (0, 0, 20)
    world = bpy.data.worlds.new('w'); s.world = world; world.use_nodes = True; b = world.node_tree.nodes['Background']; b.inputs[0].default_value = (1, .95, .97, 1); b.inputs[1].default_value = .62
    sun = bpy.data.lights.new('sun', 'SUN'); sun.energy = 2.5; sun.angle = .35; o = bpy.data.objects.new('sun', sun); s.collection.objects.link(o); o.rotation_euler = Vector((.62, -.74, -1.15)).to_track_quat('-Z', 'Y').to_euler(); return s
def paint(color, rough=.34):
    m = bpy.data.materials.new('m'); m.use_nodes = True; p = m.node_tree.nodes['Principled BSDF']; p.inputs['Base Color'].default_value = (*[((int(color[i:i + 2], 16) / 255 + .055) / 1.055) ** 2.4 for i in (1, 3, 5)], 1); p.inputs['Roughness'].default_value = rough; return m
def mesh(V, F, mats, index=None):
    me = bpy.data.meshes.new('m'); me.from_pydata(V, [], F); o = bpy.data.objects.new('m', me); bpy.context.scene.collection.objects.link(o)
    for m in mats: me.materials.append(m)
    for i, p in enumerate(me.polygons):
        p.use_smooth = True
        if index: p.material_index = index[i]
    return o
def shot(s): f = os.path.join(tempfile.mkdtemp(), 'x.png'); s.render.filepath = f; bpy.ops.render.render(write_still=True); return Image.open(f).convert('RGBA')
def ball(at, size, color, rough=.45, turn=0.): bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=20, radius=1, location=at); o = bpy.context.object; o.scale = size; o.rotation_euler[2] = turn; o.data.materials.append(paint(color, rough)); bpy.ops.object.shade_smooth(); return o

def swirl(R, z0=0.):
    """The sweet itself: twelve plump arms, every other one cream, turning as they reach the rim. The mesh follows the arms, so their edges stay clean."""
    colors = [PINK, CREAM, LILAC, CREAM, PINK, CREAM, BLUE, CREAM, PINK, CREAM, LILAC, CREAM]; n, m, nr = 12, 28, 110; V, F, M = [], [], []
    for i in range(nr + 1):
        q = i / nr; r = math.sin(q * math.pi / 2)
        for j in range(n * m):
            e = abs((j % m) / m - .5) * 2; a = 2 * math.pi * j / (n * m) - 1.15 * r ** 1.2 + .5; plump = .16 * (1 - e ** 2.6) * min(1, r * 2.2)
            V.append((R * r * (1 + .018 * (1 - e * e)) * math.cos(a), R * r * (1 + .018 * (1 - e * e)) * math.sin(a), z0 + R * (.40 * math.sqrt(max(0, 1 - r ** 3.2)) + plump * .55 * math.sqrt(max(0, 1 - r ** 6)))))
    for i in range(nr):
        for j in range(n * m): k = (j + 1) % (n * m); F.append((i * n * m + j, (i + 1) * n * m + j, (i + 1) * n * m + k, i * n * m + k)); M.append(j // m)
    return mesh(V, F, [paint(c) for c in colors], M)
def wrapper(R):
    """What shows of the paper: a pleated rim under the sweet, and a fan twisted out on either side."""
    V, F = [], []; nr, na = 24, 960
    for i in range(nr + 1):
        for j in range(na): t = i / nr; a = 2 * math.pi * j / na; w = math.cos(a * 44); r = R * (.80 + .355 * t + .012 * t * w); V.append((r * math.cos(a), r * math.sin(a), .10 + .30 * (1 - t) + .055 * t * w))
    for i in range(nr):
        for j in range(na): k = (j + 1) % na; F.append((i * na + j, (i + 1) * na + j, (i + 1) * na + k, i * na + k))
    mesh(V, F, [paint('#fffafc', .5)])
    for side in (-1, 1):
        V, F, M = [], [], []; nu, nv = 70, 280; pleats = 7
        for i in range(nu + 1):
            for j in range(nv + 1):
                u, v = i / nu, -1 + 2 * j / nv; w = math.cos(v * math.pi * pleats); spread = .26 + 1.16 * u ** .85; long = 1.62 - .16 * v * v + .07 * w
                V.append((side * (R * 1.06 + u * long), v * spread, .42 + .17 * w * (.25 + u) - .10 * u + .10 * math.sin(u * 3)))
        for i in range(nu):
            for j in range(nv): q = i * (nv + 1) + j; f = (q, q + nv + 1, q + nv + 2, q + 1); F.append(f if side > 0 else f[::-1]); u = (i + .5) / nu; M.append(1 if u > .87 or .70 < u < .76 else 0)
        mesh(V, F, [paint('#e98fae' , .42), paint(CREAM, .42)], M); ball((side * R * 1.10, 0, .50), (.20, .36, .26), '#d97c9f', .42)

W, H = 400, 540  # a card back, four times its size on a phone
s = fresh(1200, 1620, 10); wrapper(2.72); swirl(2.72, .15); random.seed(7)
for i, (x, y, c) in enumerate(((-3.9, 6.05, LILAC), (-1.55, 5.55, PINK), (.55, 6.2, BLUE), (2.35, 5.45, MINT), (4.2, 6.1, PINK), (-4.1, 4.2, BLUE), (3.9, 3.95, LILAC), (-3.95, -4.0, MINT), (4.15, -4.25, BLUE), (-2.4, -5.5, LILAC), (-.35, -6.15, PINK), (1.75, -5.45, BLUE), (3.55, -6.1, LILAC), (-4.3, -6.2, PINK))): ball((x, y, .14), (.33, .115, .115), c, .4, random.uniform(0, 3.1))
sweets = shot(s).resize((W, H), Image.LANCZOS)

rng = np.random.default_rng(4); B = 3; h, w = H * B, W * B; Y, X = np.mgrid[0:h, 0:w].astype(np.float32)
def crinkle():
    """Wax paper that has been folded round something: flat facets meeting in creases."""
    z = np.full((h, w), -9e9, np.float32)
    for _ in range(3):
        k = np.full((h, w), -9e9, np.float32)
        for _ in range(26): a = rng.uniform(0, 6.3); g = rng.uniform(.05, .16); k = np.maximum(k, ((X - rng.uniform(-.1, 1.1) * w) * math.cos(a) + (Y - rng.uniform(-.1, 1.1) * h) * math.sin(a)) * g - rng.uniform(0, 70))
        z = k if z.max() < -1e8 else z * .6 + k * rng.choice([-1, 1]) * .5
    n = blur(cv2.resize(rng.normal(size=(h // 60, w // 60)).astype(np.float32), (w, h), interpolation=cv2.INTER_CUBIC), 8) * .5; gy, gx = np.gradient(blur(z + n, 2.0)); l = gx * .62 + gy * .78; return np.clip((l - blur(l, 90)) * .8, -.10, .10)
fold = crinkle(); unit = w / 100
def paper(c):
    im = np.broadcast_to(hexc(c['paper']), (h, w, 3)).copy(); across = (X / unit + (Y / unit + 2.5) * .625) * .848  # square to the stripes, which lean as the old ones did
    for i in range(14): wide = 8 if i % 2 == 0 else 2.6; at = (-60 + i * 18 + 150 * .625) * .848; a = np.clip((wide / 2 - np.abs(across - at)) * unit + .5, 0, 1)[..., None]; im = im * (1 - a) + hexc(c['stripes'][i % 6]) * a
    im = im * (1 + np.clip(fold, -1, 0)[..., None] * c['fold'] * np.array([.75, 1.1, .8])); im = im + (255 - im) * (np.clip(fold, 0, 1) * c['shine'])[..., None]
    return cv2.resize(im.astype(np.float32), (W, H), interpolation=cv2.INTER_AREA)
DAY = dict(paper='#fff6f7', stripes=['#f5b0c4', '#8dbbe9', '#d0b8ec', '#f3cf83', '#b9d3f3', '#ee93b0'], fold=.62, shine=2.2, shade=(96, 48, 96), dark=.42, dim=1.)
NIGHT = dict(paper='#4a3a66', stripes=['#93587f', '#5f8cc0', '#6f58a3', '#b08e54', '#4e669f', '#b3668f'], fold=1.5, shine=.75, shade=(16, 8, 32), dark=.62, dim=.84)
alpha = np.asarray(sweets.getchannel('A')).astype(np.float32) / 255; rgb = np.asarray(sweets.convert('RGB')).astype(np.float32)
for name, c in (('light', DAY), ('dark', NIGHT)):
    im = paper(c)
    for size, off, k in ((9, 7, 1.), (2.2, 2, .6)): a = blur(np.roll(alpha, (off, off * 2 // 3), (0, 1)), size)[..., None] * c['dark'] * k; im = im * (1 - a) + np.array(c['shade'], np.float32) * a
    im = im * (1 - alpha[..., None]) + rgb * c['dim'] * alpha[..., None]; Image.fromarray(np.clip(im, 0, 255).astype(np.uint8)).save(f'{OUT}/back-{name}.webp', quality=86, method=6)

# ---- for the celebration, and the table's corner
save = lambda im, name, size: im.resize(size, Image.LANCZOS).save(f'{OUT}/{name}.webp', quality=86, method=6)
s = fresh(480, 480, 9.6); wrapper(2.72); swirl(2.72, .15); save(shot(s), 'sweet', (160, 160))
s = fresh(480, 480, 5.7); swirl(2.72); sw = shot(s); save(sw, 'swirl', (160, 160))
for i, c in enumerate((PINK, LILAC, BLUE)): s = fresh(240, 240, 2.5); ball((0, 0, 0), (.98, .34, .34), c, .4); save(shot(s), f'sprinkle-{i + 1}', (72, 72))
row = Image.open(DROPS).convert('RGBA'); t = Image.new('RGBA', (300, 220))
def put(im, x, y, size):
    im = im.resize((size, size), Image.LANCZOS); a = Image.new('RGBA', t.size); a.paste(im, (x, y)); k = np.asarray(a.getchannel('A')).astype(np.float32); d = Image.fromarray(np.dstack([np.full((*k.shape, 3), (84, 44, 100), np.uint8), (blur(np.roll(k, (5, 3), (0, 1)), 4) * .5).astype(np.uint8)]), 'RGBA'); t.alpha_composite(d); t.alpha_composite(a)
put(sw, 126, 34, 160); put(row.crop((96, 0, 192, 96)), 44, 104, 96); put(row.crop((192, 0, 288, 96)), 8, 138, 70)
t.save(f'{OUT}/treats.webp', quality=86, method=6)

# ---- the frame. Its sides are drawn three times finer along than across, for border-image shrinks one and not the other
N, T = 1152, 48; y, x = np.mgrid[0:N, 0:N].astype(np.float32); near = np.stack([y, N - 1 - y, x, N - 1 - x]); side = near.argmin(0); d = near.min(0); along = np.where(side < 2, x, y) - T; depth = np.where((side == 0) | (side == 2), d, T - 1 - d) / T
colors = [PINK, CREAM, LILAC, CREAM, BLUE, CREAM]; gap = (N - 2 * T) / 36; k = along / gap + (depth - .5) * 1.0 * np.where(side < 2, 1, -1); idx = np.floor(k).astype(int) % 6; e = np.abs(k % 1 - .5) * 2
corner = ((x < T) | (x >= N - T)) & ((y < T) | (y >= N - T)); base = np.stack([hexc(c) for c in colors])[idx]; base[corner] = hexc(PINK)
m = Image.new('L', (N, N)); im = np.zeros((N * 2, N * 2), np.uint8)
def box(a, r): m = np.zeros((N * 2, N * 2), np.uint8); q, z = a * 2, (N - a) * 2 - 1; r *= 2; cv2.rectangle(m, (q + r, q), (z - r, z), 255, -1); cv2.rectangle(m, (q, q + r), (z, z - r), 255, -1); [cv2.circle(m, p, r, 255, -1) for p in ((q + r, q + r), (z - r, q + r), (q + r, z - r), (z - r, z - r))]; return cv2.resize(m, (N, N), interpolation=cv2.INTER_AREA).astype(np.float32) / 255
ring = box(0, 44) * (1 - box(T, 20)); tube = np.interp(depth, [0, .10, .32, .62, .9, 1], [.86, 1.05, 1.10, 1.0, .82, .70]) * np.where(corner, 1, 1 - .20 * e ** 4)
for name, dim in (('light', 1.), ('dark', .72)): Image.fromarray(np.dstack([np.clip(base * (tube * dim)[..., None] + np.exp(-((depth - .27) / .07) ** 2)[..., None] * 26 * dim, 0, 255), ring * 255]).astype(np.uint8), 'RGBA').save(f'{OUT}/frame-{name}.webp', quality=80, method=6)
