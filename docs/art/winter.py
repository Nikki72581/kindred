"""Winter Frost's artwork.

    python docs/art/winter.py INSIDE FROST assets/winter     # pip install numpy opencv-python-headless pillow

INSIDE and FROST are Untangle's pictures of the inside of a block of ice and of frost on glass (public/art/winter).

back-light.webp, back-dark.webp     the card back: one large snowflake standing in a dish carved out of blue ice, with small ones round it
frame-light.webp, frame-dark.webp   the ice round the table, stretched by border-image: 48 wide on every side
pond.webp                           clouds and fine cracks in ice, nearly white, to multiply over a color. Repeats
drift-light.webp, drift-dark.webp   snow along the bottom of the table, deepest in the corners
flake-*.webp, snowflakes.webp       the same as Sandfall's
"""
import cv2, sys, numpy as np
from PIL import Image
INSIDE, FROST, OUT = sys.argv[-3:]
hexc = lambda h: np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], np.float32)
blur = lambda a, s: cv2.GaussianBlur(a, (0, 0), s)
rng = np.random.default_rng(8)
SUN = np.array([-.46, -.60, .66]) / np.linalg.norm([-.46, -.60, .66])
def lamp(z, soft=1.2):
    """How each spot of a surface faces the sun, and how nearly it mirrors it to the eye."""
    b = blur(z, soft); gy, gx = np.gradient(b); n = np.dstack([-gx, -gy, np.ones_like(b)]); n /= np.linalg.norm(n, axis=2, keepdims=True); half = SUN + (0, 0, 1); half = half / np.linalg.norm(half); return np.clip(n @ SUN, 0, 1), np.clip(n @ half, 0, 1) ** 40
inside = np.asarray(Image.open(INSIDE).convert('L')).astype(np.float32) / 255; ferns = np.asarray(Image.open(FROST).convert('L')).astype(np.float32) / 255

K, W, H = 16, 1600, 2160  # drawn at 16 dots to a unit of the old 100 by 140 drawing, whose top and bottom 2.5 are cut off
at = lambda p: np.round((np.asarray(p, float) - (0, 2.5)) * K * 16).astype(np.int32)
Y, X = np.mgrid[0:H, 0:W].astype(np.float32); far = lambda x, y: np.hypot(X - x * K, Y - (y - 2.5) * K) / K
def poly(p): m = np.zeros((H, W), np.uint8); cv2.fillPoly(m, [at(p)], 255, cv2.LINE_AA, 4); return m.astype(np.float32) / 255
def crystal(x, y, s, detail=True):
    """The old drawing's flake as cut ice: every bar has a ridge along its middle and comes to a point. Returns its height in dots."""
    turn = lambda p, a: (x + s * (p[0] * np.cos(a) - p[1] * np.sin(a)), y + s * (p[0] * np.sin(a) + p[1] * np.cos(a)))
    z = np.zeros((H, W), np.float32)
    def bar(a, b, w):  # a long, thin roof with pointed ends
        nonlocal z
        a, b = (np.array(p, float) for p in (a, b)); r = w * s; m = np.zeros((H, W), np.uint8); d = b - a; L = np.hypot(*d); u = d / L; v = np.array([-u[1], u[0]]) * r
        cv2.fillPoly(m, [at([a - u * r * .3, a + u * r * .5 + v, b - u * r * 1.5 + v, b + u * r * .5, b - u * r * 1.5 - v, a + u * r * .5 - v])], 255, cv2.LINE_8, 4)
        x0, x1 = (int(np.clip((f(a[0], b[0]) + g * r * 2) * K, 0, W)) for f, g in ((min, -1), (max, 1))); y0, y1 = (int(np.clip((f(a[1], b[1]) - 2.5 + g * r * 2) * K, 0, H)) for f, g in ((min, -1), (max, 1)))
        if x1 > x0 and y1 > y0: box = np.s_[y0:y1, x0:x1]; z[box] = np.maximum(z[box], cv2.distanceTransform(cv2.copyMakeBorder(m[box], 1, 1, 1, 1, cv2.BORDER_CONSTANT, value=0), cv2.DIST_L2, 5)[1:-1, 1:-1])
    for i in range(6):
        a = np.pi / 3 * i; P = lambda px, py: turn((px, py), a)
        for q, w, out, up in ((11.5, 1.45, 8.2, 8.2), (20.5, 1.45, 7.8, 8.2), (28.2, 1.25, 5.0, 6.2)):
            for side in (1, -1): bar(P(0, -q), P(side * out, -q - up), w)
        if detail:
            for q in (16.2, 24.6):
                for side in (1, -1): bar(P(0, -q), P(side * 3.7, -q - 3.7), .8)
        bar(P(0, 0), P(0, -36), 1.9); bar(P(0, -10.4), P(9.0, -5.2), 1.35)
    return z
def facet(corners, tilt): return poly(corners), tilt

flake = crystal(50, 72, 1.06); minis = np.zeros((H, W), np.float32)
for x, y, s in ((14, 12.5, .27), (50, 10, .22), (86, 12.5, .27), (13, 127, .29), (87, 127, .29)): minis = np.maximum(minis, crystal(x, y, s, False) * 1.25)
cloud = cv2.resize(inside, (W, W), interpolation=cv2.INTER_CUBIC); cloud = np.concatenate([cloud, cloud[::-1]])[:H]; fern = cv2.resize(ferns[8:168, 8:168], (760, 760), interpolation=cv2.INTER_CUBIC); fy, fx = np.mgrid[0:760, 0:760]; fern = fern * np.clip((740 - np.hypot(fx, fy)) / 420, 0, 1)
rime = np.zeros((H, W), np.float32); rime[:760, -760:] = fern[:, ::-1]; rime[-760:, :760] = np.maximum(rime[-760:, :760], fern[::-1])
CUTS = [([(-2, 0), (34, 0), (-2, 44)], 'pale', .16), ([(102, 90), (102, 142), (58, 142)], 'pale', .10), ([(102, 0), (102, 32), (68, 0)], 'violet', .02), ([(-2, 110), (28, 142), (-2, 142)], 'violet', -.02)]

def ice(c):
    t = np.clip(X / W * .35 + Y / H * .75, 0, 1)[..., None]; im = hexc(c['ice'][0]) * (1 - t) + hexc(c['ice'][1]) * t; im = im + (255 - im) * (cloud * c['cloud'])[..., None]
    for p, col, lift in CUTS:  # corners of the block planed away
        m = poly(p); im = im * (1 - m[..., None] * .62) + (hexc(c[col]) * (1 + lift * .4)) * m[..., None] * .62; e = np.clip(m - blur(np.roll(m, (7, 7), (0, 1)), 2), 0, 1) + np.clip(blur(np.roll(m, (-5, -5), (0, 1)), 2) - m, 0, 1) * .6; im = im + (255 - im) * (e * c['edge'])[..., None]
    im = im + (255 - im) * (rime * c['rime'])[..., None]
    r = far(50, 72); dish = np.clip((43 - r) * K + .5, 0, 1)  # the dish: a rounded lip, a slope, and a clear floor
    z = np.interp(r, [0, 36, 40.2, 42.2, 43.4, 45, 46], [-34, -30, -14, 6, 9, 3, 0]).astype(np.float32); lit, shine = lamp(z, 2)
    floor = np.clip((42 - r) / 7, 0, 1)[..., None]; im = im * (1 - floor * .62) + hexc(c['deep']) * floor * .62; turn = (lit - SUN[2]) * c['relief']; im = im * (1 - np.clip(-turn, 0, .9)[..., None] * (1 - hexc(c['tint']) / 255) * 1.1); im = im + (255 - im) * np.clip(turn, 0, 1)[..., None]; im = im + (255 - im) * (shine * np.clip(np.abs(r - 42) < 4, 0, 1) * c['shine'] * .8)[..., None]
    crack = np.clip(cv2.resize(inside[::-1], (W, H)) - .55, 0, 1) * dish; im = im + (255 - im) * (crack * .5 * c['cloud'])[..., None]
    for k in range(3): s = 24.5 + k * 5.2; ring = np.exp(-((r - s) / .16) ** 2) * dish; im = im + (255 - im) * (ring * .13)[..., None]  # faint rings left by the carving
    for z, tall, drop in ((minis, .55, 9), (flake, .85, 16)):
        a = np.clip(z / 1.5, 0, 1); im *= 1 - (blur(np.roll(a, (drop, drop * 3 // 4), (0, 1)), drop * .7) * c['shade'])[..., None] * (1 - hexc(c['tint']) / 255); glow = blur(a, drop * 1.5); im = im + (hexc(c['glow']) - im) * (glow * .28 * (1 - a))[..., None]
        lit, shine = lamp(z * tall, 1.1); k = np.clip((lit - .12) / .60, 0, 1)[..., None] ** .8; body = hexc(c['flake'][1]) * (1 - k) + hexc(c['flake'][0]) * k
        core = np.clip(1 - z / 9, 0, 1)[..., None]; body = body * (1 - core * .10); body = body + (255 - body) * (shine * c['shine'])[..., None]; seen = (.98 - .05 * np.clip(z / 20, 0, 1))[..., None]; im = im * (1 - a[..., None] * seen) + body * a[..., None] * seen
    hub = far(50, 72) < 4.6  # a clear stone in the middle, six-sided
    q = np.max([np.abs((X - 50 * K) * np.cos(t) + (Y - 69.5 * K) * np.sin(t)) for t in np.arange(3) * np.pi / 3], 0) / K; z = np.clip(np.minimum((5.3 - q) * 1.6, 2.6), 0, 9).astype(np.float32) * K; a = np.clip((5.3 - q) * K, 0, 1); lit, shine = lamp(z, 1.4); g = hexc(c['stone']) * (.52 + .72 * lit[..., None]); g = g + (255 - g) * (np.clip(1 - np.hypot(X / K - 48.4, Y / K - 67.8) / 3.2, 0, 1) * .55)[..., None]; im = im * (1 - a[..., None]) + g * a[..., None]
    for x, y, s in [(32, 14, .95), (68, 14, .95), (8, 35, .8), (92, 35, .8), (34, 126, .95), (66, 126, .95), (24, 23, .45), (77, 24, .5), (42, 20, .4), (59, 21, .45), (5, 24, .4), (95, 46, .4), (6, 104, .5), (94, 107, .45), (25, 119, .5), (76, 120, .4), (50, 124, .6), (44, 131, .4), (57, 132, .45)]:
        r = far(x, y) / s; a = np.clip((1 - r) * s * K * .7, 0, 1); im *= (1 - np.clip(blur(np.roll(a, (5, 4), (0, 1)), 4), 0, 1) * .25)[..., None]; z = np.sqrt(np.clip(1 - r * r, 0, 1)) * s * K; lit, _ = lamp(z.astype(np.float32)); im = im * (1 - a[..., None]) + (hexc(c['flake'][1]) * .35 + 255 * .65) * (.72 + .30 * lit[..., None]) * a[..., None]
    return Image.fromarray(np.clip(im, 0, 255).astype(np.uint8)).resize((400, 540), Image.LANCZOS)
DAY = dict(ice=('#a3cfe5', '#71add0'), cloud=.26, pale='#c9e5f2', violet='#bdb8e6', deep='#3a83af', rime=.42, edge=.55, relief=1.15, shade=1.15, tint='#2f6d94', glow='#dff3fb', flake=('#ffffff', '#c8e6f5'), stone='#7dbce0', shine=.75)
NIGHT = dict(ice=('#2b4a60', '#33617c'), cloud=.15, pale='#4c7389', violet='#5e5c92', deep='#14344c', rime=.24, edge=.26, relief=.85, shade=1.15, tint='#0c2234', glow='#7fc0e0', flake=('#f2faff', '#a3cfe6'), stone='#5aa3cc', shine=.55)
for name, c in (('light', DAY), ('dark', NIGHT)): ice(c).save(f'{OUT}/back-{name}.webp', quality=86, method=6)

N, T = 384, 48  # the frame: a bar of ice with rounded edges, clouded inside
def box(a, r): m = np.zeros((N * 4, N * 4), np.uint8); q, z = a * 4, (N - a) * 4 - 1; r *= 4; cv2.rectangle(m, (q + r, q), (z - r, z), 255, -1); cv2.rectangle(m, (q, q + r), (z, z - r), 255, -1); [cv2.circle(m, p, r, 255, -1) for p in ((q + r, q + r), (z - r, q + r), (q + r, z - r), (z - r, z - r))]; return cv2.resize(m, (N, N), interpolation=cv2.INTER_AREA).astype(np.float32) / 255
ring = box(0, 58) * (1 - box(T, 34)); d = cv2.distanceTransform(cv2.copyMakeBorder((ring > .5).astype(np.uint8), 1, 1, 1, 1, cv2.BORDER_CONSTANT, value=0), cv2.DIST_L2, 5)[1:-1, 1:-1]; z = np.sqrt(np.clip(1 - (1 - np.clip(d / 17, 0, 1)) ** 2, 0, 1)) * 15; lit, shine = lamp(z.astype(np.float32), 1.6); fog = cv2.resize(inside, (N, N))
for name, a, b, k in (('light', '#79b2d0', '#f7fcff', .55), ('dark', '#1f4259', '#7fb0cb', .25)):
    im = hexc(a) * (1 - np.clip((lit - .2) / .8, 0, 1)[..., None]) + hexc(b) * np.clip((lit - .2) / .8, 0, 1)[..., None]; im = im + (255 - im) * (fog * k * .5 + shine * k)[..., None]; Image.fromarray(np.dstack([np.clip(im, 0, 255), ring * 255]).astype(np.uint8), 'RGBA').save(f'{OUT}/frame-{name}.webp', quality=84, method=6)

B, F = 480, 90  # the pond, blended over its own far side so that it repeats
def loop(a): f = np.linspace(0, 1, F)[None]; b = a[:, :B].copy(); b[:, :F] = a[:, B:B + F] * (1 - f) + a[:, :F] * f; return b
a = loop(loop(cv2.resize(inside, (B + F, B + F), interpolation=cv2.INTER_AREA)).T).T; a = (a - a.min()) / (a.max() - a.min()); Image.fromarray(np.repeat(np.clip(206 + a * 62, 0, 255)[..., None], 3, 2).astype(np.uint8)).save(f'{OUT}/pond.webp', quality=66, method=6)

w, h = 960, 150; x = np.arange(w); t = x / w  # the drift
edge = 14 + 5 * np.sin(t * 23 + 1) + 4 * np.sin(t * 41) + 92 * np.exp(-(t / .085) ** 1.6) + 64 * np.exp(-((1 - t) / .13) ** 1.6) + 20 * np.exp(-((t - .30) / .07) ** 2); edge = edge * np.sqrt(np.clip(np.minimum(x, w - 1 - x) / 52, 0, 1)); m = (np.arange(h)[:, None] > h - 14 - edge) & (np.arange(h)[:, None] < h - 12 + 4 * np.sin(t * 31)) & (x > 3 + 6 * (np.arange(h)[:, None] < 60)) & (x < w - 4)
m = blur(m.astype(np.float32), 5) > .5; d = np.clip(cv2.distanceTransform(m.astype(np.uint8), cv2.DIST_L2, 5) / 30, 0, 1); z = np.sqrt(1 - (1 - d) ** 2) * 24
for s, k in ((13, 4.2), (4, .75)): r = blur(rng.normal(size=(h, w)).astype(np.float32), s); z += r / r.std() * k * d
lit, _ = lamp(z.astype(np.float32), 1.6); k = np.clip(lit * 1.24, 0, 1)[..., None] ** .8
for name, a, b in (('light', '#8fb4d0', '#ffffff'), ('dark', '#4b7390', '#b9d6e8')): Image.fromarray(np.dstack([hexc(a) * (1 - k) + hexc(b) * k, blur(m.astype(np.float32), 1) * 255]).clip(0, 255).astype(np.uint8), 'RGBA').save(f'{OUT}/drift-{name}.webp', quality=82, method=6)
