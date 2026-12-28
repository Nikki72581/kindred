"""Woodland Cabin's artwork.

    python docs/art/cabin.py WALNUT MAPLE assets/cabin     # pip install numpy opencv-python-headless pillow

WALNUT and MAPLE are Untangle's boards (public/art/cabin).

back-light.webp, back-dark.webp     the card back: a patchwork quilt of pinwheels, padded, stitched and buttoned
frame-light.webp, frame-dark.webp   the walnut round the table with a strip of maple let into it, stretched by border-image: 48 wide on every side
boards.webp                         a table of boards, nearly white, to multiply over a color. Repeats
leaf-*.webp, maple-shadow.webp      the same as Sandfall's
"""
import cv2, sys, numpy as np
from PIL import Image
WALNUT, MAPLE, OUT = sys.argv[-3:]
hexc = lambda h: np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], np.float32)
blur = lambda a, s: cv2.GaussianBlur(a, (0, 0), s)
rng = np.random.default_rng(5)
def soft(h, w, sx, sy): a = blur(cv2.resize(rng.normal(size=(h // 4, w // 4)).astype(np.float32), (w, h), interpolation=cv2.INTER_CUBIC), 1) if min(sx, sy) > 6 else rng.normal(size=(h, w)).astype(np.float32); a = cv2.GaussianBlur(a, (0, 0), sigmaX=sx, sigmaY=sy); return a / a.std()

K, W, H = 16, 1600, 2160  # drawn at 16 dots to a unit of the old 100 by 140 drawing, whose top and bottom 2.5 are cut off
at = lambda p: np.round((np.asarray(p, float) - (0, 2.5)) * K * 16).astype(np.int32)
Y, X = np.mgrid[0:H, 0:W].astype(np.float32)
def turned(deg): a = np.radians(deg); return X * np.cos(a) + Y * np.sin(a), Y * np.cos(a) - X * np.sin(a)
# Small prints, as on old calico: how much of the second color shows, by patch. The numbers are the size of the repeat.
def dots(size, r, deg=45): u, v = turned(deg); return np.clip((r - np.hypot(u % size - size / 2, v % size - size / 2)) / 2 + .5, 0, 1)
def check(size, deg=0): u, v = turned(deg); return ((u % size < size / 2).astype(np.float32) + (v % size < size / 2)) / 2
def flowers(size, r, deg=20):
    u, v = turned(deg); row = np.floor(v / size); u = u + (row % 2) * size / 2; du, dv = u % size - size / 2, v % size - size / 2; d, a = np.hypot(du, dv), np.arctan2(dv, du)
    return np.clip((r * (.72 + .28 * np.cos(a * 5)) - d) / 2 + .5, 0, 1) * np.clip((d - r * .26) / 2 + .5, 0, 1)
def stripes(size, deg): u, _ = turned(deg); return np.clip((np.abs(u % size - size / 2) - size * .32) / 2, 0, 1)
PRINT = dict(cream=(flowers(74, 15), .30), rust=(dots(52, 7.5), .62), gold=(flowers(66, 17, 40), .42), green=(check(44, 0), .26), brick=(dots(40, 5.5, 20), .5), amber=(stripes(38, 45), .30))

tri = []  # the patches: a color, its corners, and which pinwheel it's in
for n, (x, y, c, d) in enumerate(((25, 20, 'rust', 'cream'), (75, 20, 'green', 'gold'), (25, 70, 'gold', 'green'), (75, 70, 'brick', 'cream'), (25, 120, 'green', 'cream'), (75, 120, 'amber', 'rust'))):
    for i in range(4):
        s, o = np.sin(np.pi / 2 * i), np.cos(np.pi / 2 * i); R = lambda px, py: (x + px * o - py * s, y + px * s + py * o)
        tri += [(c, [R(0, 0), R(0, -25), R(25, -25)]), (d, [R(0, 0), R(25, -25), R(25, 0)])]
where = np.zeros((H, W), np.uint8); seam = np.full((H, W), 255, np.uint8)
wob = soft(H, W, 90, 90) * 5, soft(H, W, 90, 90) * 5  # nothing hand-sewn is quite straight
for i, (_, p) in enumerate(tri): cv2.fillPoly(where, [at(p)], i + 1, cv2.LINE_8, 4)
for _, p in tri: cv2.polylines(seam, [at(p)], True, 0, 2, cv2.LINE_8, 4)
bend = lambda a, how: cv2.remap(a, X + wob[0], Y + wob[1], how, borderMode=cv2.BORDER_REPLICATE)
where, seam = bend(where, cv2.INTER_NEAREST), bend(seam, cv2.INTER_NEAREST); d = cv2.distanceTransform(seam, cv2.DIST_L2, 5)

def stitches(lines, long, gap, wide):
    """Running stitch: each a little capsule, high in the middle. Gives the thread, its height, and the pull it puts on the cloth."""
    thread, pull = np.zeros((H, W), np.uint8), np.zeros((H, W), np.uint8)
    for a, b in lines:
        a, b = np.array(a, float), np.array(b, float); L = np.hypot(*(b - a)); u = (b - a) / L; n = max(1, round(L / (long + gap))); step = L / n
        for i in range(n): m = a + u * step * (i + .5) + rng.normal(size=2) * .10; h = u * long / 2 + rng.normal(size=2) * .12; cv2.line(thread, *map(tuple, (at(m - h), at(m + h))), 255, int(wide * K), cv2.LINE_AA, 4)
        cv2.line(pull, tuple(at(a)), tuple(at(b)), 255, int(wide * K * 1.2), cv2.LINE_AA, 4)
    return bend(thread, cv2.INTER_LINEAR), bend(pull, cv2.INTER_LINEAR)
rows, cols = (-5, 45, 95, 145), (0, 50, 100)
big = [((x + o, -6), (x + o, 146)) for x in cols for o in (-2.3, 2.3)] + [((-3, y + o), (103, y + o)) for y in rows for o in (-2.3, 2.3)]
def inset(p, k):
    p = np.array(p, float); c = p.mean(0); e = [np.hypot(*(p[(i + 1) % 3] - p[(i + 2) % 3])) for i in range(3)]; mid = sum(p[i] * e[i] for i in range(3)) / sum(e); u, v = p[1] - p[0], p[2] - p[0]; r = abs(u[0] * v[1] - u[1] * v[0]) / sum(e); return mid + (p - mid) * (1 - k / r)
small = [(q[i], q[(i + 1) % 3]) for _, p in tri for q in [inset(p, 4.0)] for i in range(3)]
thread, pull = stitches(big, 3.0, 1.7, .95); fine, tug = stitches(small, 1.5, 1.2, .42)

puff = 1 - np.exp(-d / 34); height = puff * 46 - blur(pull.astype(np.float32) / 255, 7) * 15 - blur(tug.astype(np.float32) / 255, 6) * 11
near = np.exp(-d / 60); height += soft(H, W, 14, 14) * 1.9 * (.35 + near) + soft(H, W, 46, 46) * 4.5  # puckers, most of them by the seams
buttons = [(x, y) for y in (20, 70, 120) for x in (25, 75)]
for x, y in buttons: height -= 26 * np.exp(-(np.hypot(X - x * K, Y - (y - 2.5) * K) / 62) ** 2)
def light(h, k): b = blur(h, 2.2); gy, gx = np.gradient(b); return (gx * .62 + gy * .80) * k
weave = (np.sin(X * 1.05) * np.sin(Y * 1.05)) * .6 + soft(H, W, 14, .9) * .45 + soft(H, W, .9, 14) * .45
body = np.clip(light(height, .30), -.42, .34); hollow = np.clip((blur(height, 26) - height) / 40, 0, 1)

def button(size, wood):
    """A turned wooden button with four holes and a cross of thread."""
    n = size * 2; y, x = np.mgrid[0:n, 0:n].astype(np.float32) - size + .5; r = np.hypot(x, y) / (size - 6); h = np.interp(r, [0, .58, .72, .86, 1], [.40, .46, .92, 1, .55]) * size * .34; gy, gx = np.gradient(blur(h.astype(np.float32), 1.6)); g = np.asarray(Image.open(WALNUT).convert('L').resize((n, n), Image.LANCZOS)).astype(np.float32); g /= g.mean()
    im = hexc(wood) * (1 + (g - 1) * .8 + np.clip((gx * .62 + gy * .8) * -.75, -.5, .55))[..., None]; o = size * .20
    for sx in (-1, 1):
        for sy in (-1, 1): im *= 1 - np.clip(size * .115 - np.hypot(x - sx * o, y - sy * o) + .5, 0, 1)[..., None] * .75
    t = np.zeros((n, n), np.uint8); q = [int(size + s * o) for s in (-1, 1)]; cv2.line(t, (q[0], q[0]), (q[1], q[1]), 255, max(3, size // 9), cv2.LINE_AA); cv2.line(t, (q[1], q[0]), (q[0], q[1]), 255, max(3, size // 9), cv2.LINE_AA); return im, np.clip((1 - r) * size + .5, 0, 1), t.astype(np.float32) / 255

def quilt(c):
    im = np.zeros((H, W, 3), np.float32)
    for name in PRINT:
        m = np.isin(where, [i + 1 for i, t in enumerate(tri) if t[0] == name]); p, k = PRINT[name]; a, b = hexc(c[name][0]), hexc(c[name][1]); im[m] = (a + (b - a) * (p * k)[..., None])[m]
    for i in range(len(tri)): im[where == i + 1] *= 1 + rng.normal() * .025  # no two scraps quite match
    im *= (1 + weave * .035)[..., None]; im *= (1 - body * c['lit'])[..., None]; im *= (1 - hollow * .50 - np.exp(-d / 5) * .34)[..., None]
    for t, col, wide, k in ((fine, None, 3, .55), (thread, hexc(c['thread']), 6, 1.)):
        a = (t.astype(np.float32) / 255); sh = blur(np.roll(a, (wide, wide - 1), (0, 1)), wide * .7); im *= (1 - sh * .42 * (1 - a) * k)[..., None]; shine = np.clip(light(blur(a, wide * .5) * wide * 3, .32), -.4, .3); twist = 1 + .10 * np.sin((X + Y) * .75)
        top = im * 1.28 + 14 if col is None else np.broadcast_to(col, im.shape); im = im * (1 - a[..., None] * k) + top * (1 - shine)[..., None] * twist[..., None] * a[..., None] * k
    for n, (x, y) in enumerate(buttons):
        size = 50; b, a, t = button(size, c['button']); px, py = int(x * K), int((y - 2.5) * K); s = np.zeros((H, W), np.float32); cv2.circle(s, (px + 9, py + 13), size - 4, 1., -1); im *= (1 - blur(s, 9) * .55)[..., None]
        box = np.s_[py - size:py + size, px - size:px + size]; b = b * (1 - t[..., None]) + hexc(c['thread']) * .94 * t[..., None]; im[box] = im[box] * (1 - a[..., None]) + b * a[..., None]
    return Image.fromarray(np.clip(im, 0, 255).astype(np.uint8)).resize((400, 540), Image.LANCZOS)
DAY = dict(lit=1., cream=('#f1e2c8', '#b98a5c'), rust=('#ad4a2f', '#f0d3ac'), gold=('#dfa449', '#a8482a'), green=('#5b7c54', '#2f4a30'), brick=('#84402e', '#e2b189'), amber=('#d08248', '#8f4426'), thread='#fff6e4', button='#9a6a42')
NIGHT = dict(lit=.95, cream=('#7d644c', '#b18d64'), rust=('#863a26', '#c08a60'), gold=('#a87a35', '#6e3320'), green=('#43603f', '#22382a'), brick=('#5f2f22', '#a5714e'), amber=('#985a30', '#5f2c1a'), thread='#cbb491', button='#6f4a2d')
for name, c in (('light', DAY), ('dark', NIGHT)): quilt(c).save(f'{OUT}/back-{name}.webp', quality=84, method=6)

N, T = 384, 48  # the frame: four mitred lengths of walnut, rounded like a moulding, with maple let in
def lengths(src): b = Image.open(src).convert('RGB').resize((N, N), Image.LANCZOS); return np.where((side < 2)[..., None], np.asarray(b).astype(np.float32), np.asarray(b.transpose(Image.ROTATE_90)).astype(np.float32))
y, x = np.mgrid[0:N, 0:N].astype(np.float32); near = np.stack([y, N - 1 - y, x, N - 1 - x]); side = near.argmin(0); depth = near.min(0) / T
def box(a, r): m = np.zeros((N * 4, N * 4), np.uint8); q, z = a * 4, (N - a) * 4 - 1; r *= 4; cv2.rectangle(m, (q + r, q), (z - r, z), 255, -1); cv2.rectangle(m, (q, q + r), (z, z - r), 255, -1); [cv2.circle(m, p, r, 255, -1) for p in ((q + r, q + r), (z - r, q + r), (q + r, z - r), (z - r, z - r))]; return cv2.resize(m, (N, N), interpolation=cv2.INTER_AREA).astype(np.float32) / 255
ring = box(0, 58) * (1 - box(T, 34)); line = (box(19, 42) * (1 - box(29, 34)))[..., None]; curve = np.interp(np.where((side == 0) | (side == 2), depth, 1 - depth), [0, .10, .40, .72, 1], [.80, 1.28, 1.06, .90, .62])[..., None]
wal, map_ = lengths(WALNUT), lengths(MAPLE); wal = wal / wal.mean((0, 1)); map_ = map_ / map_.mean((0, 1))
for name, a, b in (('light', (122, 78, 48), (238, 204, 156)), ('dark', (92, 60, 39), (176, 132, 86))):
    im = np.array(a, np.float32) * (1 + (wal - 1) * .85) * curve; im *= 1 - blur(np.roll(line[..., 0], (2, 2), (0, 1)), 2)[..., None] * .35; im = im * (1 - line) + np.array(b, np.float32) * (1 + (map_ - 1) * .9) * (.5 + curve * .5) * line
    Image.fromarray(np.dstack([np.clip(im, 0, 255), ring * 255]).astype(np.uint8), 'RGBA').save(f'{OUT}/frame-{name}.webp', quality=84, method=6)

B, P = 768, 4  # the table: four boards, each from its own part of the plank, joined end to end where the picture repeats
src = np.asarray(Image.open(MAPLE).convert('L').resize((1024, 1024), Image.LANCZOS)).astype(np.float32); src /= src.mean(); high = B // P; rows = []
for i, k in enumerate((1.0, .955, 1.02, .97)):
    s = src[i * 230 % (1024 - high):][:high, i * 50:][:, :B + 96]; s = s[:, ::-1] if i % 2 else s; f = np.linspace(0, 1, 96)[None]; b = s[:, :B].copy(); b[:, :96] = s[:, B:B + 96] * (1 - f) + s[:, :96] * f
    v = np.arange(high)[:, None]; e = np.minimum(v, high - 1 - v); rows.append(b * k * (1 - .34 * np.exp(-(e / 2.2) ** 2)) * (1 + .05 * np.exp(-((v - 7) / 4) ** 2)))
a = np.concatenate(rows); Image.fromarray(np.repeat(np.clip(238 * (1 + (a / a.mean() - 1) * .9), 0, 255)[..., None], 3, 2).astype(np.uint8)).save(f'{OUT}/boards.webp', quality=74, method=6)
