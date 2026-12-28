"""Garden's artwork.

    python docs/art/garden.py OAK assets/garden     # pip install bpy numpy pillow

OAK is Sandfall's oak (assets/garden/oak.webp). The ivy and daisies are modelled the way Sandfall's are.

back-light.webp, back-dark.webp     the card back: a wreath of ivy on linen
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

def tube(points, r, mat, end=1.):
    c = bpy.data.curves.new('c', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = r; c.bevel_resolution = 3; p = c.splines.new('POLY'); p.points.add(len(points) - 1)
    for i, at in enumerate(points): p.points[i].co = (*at, 1); p.points[i].radius = 1 - (1 - end) * i / (len(points) - 1)
    c.materials.append(mat); o = bpy.data.objects.new('t', c); bpy.context.scene.collection.objects.link(o); return o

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

class Kit:
    def __init__(self, seed):
        random.seed(seed); self.leaves = [ivy(c, v) for c, v in (('#5f8f33', '#a9c876'), ('#77a83c', '#bdd88a'), ('#8dbb4a', '#cfe49c'), ('#4c7a2c', '#93b765'))]
        for o in self.leaves: o.hide_render = True
        self.stem = paint('#7a6a3e', .7); self.white, self.gold = paint('#fbf7ee', .6), paint('#eeb02c', .6)
    def leaf(self, x, y, a, size, z):
        o = random.choice(self.leaves).copy(); o.hide_render = False; bpy.context.scene.collection.objects.link(o); o.location = (x, y, z); o.scale = (size,) * 3
        o.rotation_euler = (random.uniform(-.35, .25), random.uniform(-.38, .38), a - math.pi / 2)
    def daisy(self, x, y, r, z=.5):
        n = 11; V, F = [], []
        for k in range(n):
            a = k / n * 2 * math.pi + random.uniform(-.05, .05); b = len(V); nu, nv = 7, 4
            for i in range(nu + 1):
                u = i / nu; w = .23 * math.sin(math.pi * min(1, u * .84 + .1)) ** .7
                for j in range(nv + 1): v = j / nv * 2 - 1; rr = .12 + .88 * u; V.append((x + r * (rr * math.cos(a) - v * w * math.sin(a)), y + r * (rr * math.sin(a) + v * w * math.cos(a)), z + r * (.14 * math.sin(u * 2.6) - .05 * v * v)))
            for i in range(nu):
                for j in range(nv): q = b + i * (nv + 1) + j; F.append((q, q + nv + 1, q + nv + 2, q + 1))
        mesh(V, F, [self.white]); bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=12, radius=r * .30, location=(x, y, z + r * .1)); o = bpy.context.object; o.scale[2] = .6; o.data.materials.append(self.gold); bpy.ops.object.shade_smooth()
    def vine(self, path, size, gap, thin=lambda t: 1., out=0.):
        """Ivy along a line of points. `thin` fades it from 0 to 1 along the way."""
        length = [0]
        for a, b in zip(path, path[1:]): length.append(length[-1] + math.dist(a, b))
        total = length[-1]
        def at(d):
            for i in range(len(path) - 1):
                if length[i + 1] >= d: t = (d - length[i]) / (length[i + 1] - length[i]); a, b = path[i], path[i + 1]; return a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, math.atan2(b[1] - a[1], b[0] - a[0])
            return (*path[-1], 0)
        wave = lambda d: .10 * math.sin(d * 2.3) + .06 * math.sin(d * 5.1 + 1)
        for ph in (0, 2.2):
            p = []
            for i in range(int(total / .08)): d = i * .08; x, y, a = at(d); w = wave(d + ph); p.append((x - math.sin(a) * w, y + math.cos(a) * w, .12 + .05 * math.sin(d * 3 + ph)))
            tube(p, .045, self.stem, .5)
        d, side = .1, 1
        while d < total:
            x, y, a = at(d); k = thin(d / total); w = wave(d)
            if random.random() < .35 + .65 * k:
                q = a + side * random.uniform(.5, 1.5) + out; self.leaf(x - math.sin(a) * w, y + math.cos(a) * w, q, size * random.uniform(.62, 1.12) * (.55 + .45 * k), random.uniform(.15, .5))
            side = -side; d += gap * random.uniform(.6, 1.3) / (.5 + .5 * k)

W, H = 400, 540  # a card back, four times its size on a phone
s = fresh(1200, 1620, 10, 1); s.camera.data.ortho_scale = 13.5; kit = Kit(21); RX, RY = 3.2, 3.55
ring = [(RX * math.sin(t), RY * math.cos(t)) for t in [math.pi + .12 + i / 60 * (2 * math.pi - .24) for i in range(61)]]
kit.vine(ring, .62, .40, lambda t: .55 + .45 * abs(math.cos(math.pi * t)))
kit.daisy(0, -RY - .02, .72); kit.daisy(-.98, -RY + .22, .46); kit.daisy(.95, -RY + .26, .42); kit.daisy(.1, RY + .02, .40)
f = os.path.join(tempfile.mkdtemp(), 'x.png'); s.render.filepath = f; bpy.ops.render.render(write_still=True); wreath = Image.open(f).convert('RGBA').resize((W, H), Image.LANCZOS)

rng = np.random.default_rng(3)
def soft(shape, sx, sy):
    f = np.fft.fft2(rng.normal(size=shape)); a = np.fft.ifft2(f * np.exp(-(np.fft.fftfreq(shape[1])[None] * sx) ** 2 - (np.fft.fftfreq(shape[0])[:, None] * sy) ** 2)).real; return a / a.std()
def linen(color, k):
    y, x = np.mgrid[0:H, 0:W]; t = soft((H, W), 40, 1.2) * .5 + soft((H, W), 1.2, 40) * .5 + .5 * np.sin(x * 2.2) * np.sin(y * 2.2); return np.array(color, np.float32) * (1 + k * t)[..., None]
for name, ground, line, dim in (('light', (217, 227, 194), (120, 152, 88), 1.), ('dark', (52, 78, 57), (132, 166, 112), .82)):
    im = Image.fromarray(np.clip(linen(ground, .022), 0, 255).astype(np.uint8)).convert('RGBA'); d = Image.new('RGBA', (W * 2, H * 2)); p = ImageDraw.Draw(d)
    p.rounded_rectangle((40, 40, W * 2 - 41, H * 2 - 41), 44, outline=(*line, 150), width=5); im.alpha_composite(d.resize((W, H), Image.LANCZOS))
    a = wreath.getchannel('A'); shade = Image.new('RGBA', (W, H), (24, 38, 16, 255)); shade.putalpha(a.filter(ImageFilter.GaussianBlur(6)).point(lambda v: v * .42)); im.paste(shade, (3, 6), shade)
    w = Image.merge('RGBA', [c.point(lambda v: v * dim) for c in wreath.split()[:3]] + [a]); im.alpha_composite(w); im.convert('RGB').save(f'{OUT}/back-{name}.webp', quality=84, method=6)

s = fresh(400, 400, 1.75); o = ivy('#77a83c', '#bdd88a'); o.location = (0, -.62, 0); o.rotation_euler = (.12, .16, 0); shoot(s, 'leaf', (160, 160))

N, T, R = 384, 48, 60  # the frame: four mitred lengths of oak, rounded like a moulding
oak = Image.open(OAK).convert('RGB').resize((N, N), Image.LANCZOS); along, up = np.asarray(oak).astype(np.float32), np.asarray(oak.transpose(Image.ROTATE_90)).astype(np.float32); y, x = np.mgrid[0:N, 0:N].astype(np.float32)
near = np.stack([y, N - 1 - y, x, N - 1 - x]); side = near.argmin(0); depth = near.min(0) / T; wood = np.where((side < 2)[..., None], along, up)
curve = np.interp(np.where((side == 0) | (side == 2), depth, 1 - depth), [0, .10, .40, .72, 1], [.80, 1.24, 1.05, .90, .62])[..., None]
m = Image.new('L', (N * 2, N * 2)); p = ImageDraw.Draw(m); p.rounded_rectangle((0, 0, N * 2 - 1, N * 2 - 1), R * 2, fill=255); p.rounded_rectangle((T * 2, T * 2, (N - T) * 2 - 1, (N - T) * 2 - 1), 36 * 2, fill=0); m = np.asarray(m.resize((N, N), Image.LANCZOS))
for name, k in (('light', 1.), ('dark', .62)): Image.fromarray(np.dstack([np.clip(wood * curve * k, 0, 255), m]).astype(np.uint8), 'RGBA').save(f'{OUT}/frame-{name}.webp', quality=82, method=6)

a = soft((320, 320), 1.6, 1.6) * .75 + soft((320, 320), 9, 2) * .35 + soft((320, 320), 2, 9) * .35 + soft((320, 320), 90, 90) * .28
Image.fromarray(np.repeat(np.clip(240 + a * 5.5, 0, 255)[..., None], 3, 2).astype(np.uint8)).save(f'{OUT}/felt.webp', quality=66, method=6)
