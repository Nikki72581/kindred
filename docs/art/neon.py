"""Neon's artwork.

    python docs/art/neon.py assets/neon     # pip install numpy opencv-python-headless pillow

back-light.webp, back-dark.webp     the card back: glass tubes on a dark panel, a star over a horizon between two brackets
frame-light.webp, frame-dark.webp   a lit tube in a metal channel round the table, stretched by border-image: 48 wide on every side
glass.webp                          the table's dark glass with a faint grid, nearly white, to multiply over a color. Repeats
star-*.webp                         the same as Sandfall's
"""
import cv2, sys, numpy as np
from PIL import Image
OUT = sys.argv[-1]
hexc = lambda h: np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], np.float32)
blur = lambda a, s: cv2.GaussianBlur(a, (0, 0), s)
K, W, H = 12, 1200, 1620  # 12 dots to a unit of the old 100 by 140 drawing, whose top and bottom 2.5 are cut off
Y, X = np.mgrid[0:H, 0:W].astype(np.float32)
at = lambda p: np.round((np.asarray(p, float) - (0, 2.5)) * K * 16).astype(np.int32)
def away(paths, closed=False):
    """How far each dot is from the middle of a tube, in units."""
    pad = 200; m = np.full((H + 2 * pad, W + 2 * pad), 255, np.uint8); [cv2.polylines(m, [at(p) + pad * 16], closed, 0, 1, cv2.LINE_8, 4) for p in paths]; return cv2.distanceTransform(m, cv2.DIST_L2, 5)[pad:-pad, pad:-pad] / K
def bend(*pts, r=6):
    """A line through the points, with its corners turned in an arc as a glassblower would."""
    out = [np.array(pts[0], float)]
    for a, b, c in zip(pts, pts[1:], pts[2:]):
        a, b, c = (np.array(q, float) for q in (a, b, c)); p, q = b + (a - b) / np.hypot(*(a - b)) * r, b + (c - b) / np.hypot(*(c - b)) * r; out += [(1 - t) ** 2 * p + 2 * (1 - t) * t * b + t * t * q for t in np.linspace(0, 1, 14)]
    return out + [np.array(pts[-1], float)]
def star(cx, cy, R, k, r):
    p = [(cx + np.sin(i * np.pi / 5) * (R if i % 2 == 0 else R * k), cy - np.cos(i * np.pi / 5) * (R if i % 2 == 0 else R * k)) for i in range(10)]; out = []
    for i in range(10):
        a, b, c = (np.array(p[(i + d) % 10]) for d in (-1, 0, 1)); s = r if i % 2 == 0 else r * .8; u, v = b + (a - b) / np.hypot(*(a - b)) * s, b + (c - b) / np.hypot(*(c - b)) * s; out += [(1 - t) ** 2 * u + 2 * (1 - t) * t * b + t * t * v for t in np.linspace(0, 1, 10)]
    return out
PINK, CYAN, VIOLET, GOLD = '#ff4fb4', '#2fd6f5', '#a98bff', '#ffd257'
vanish = lambda x: ((50 + (x - 50) * .30), 93.5)
TUBES = [  # how thick, its color, its lines, whether they close, and where its metal ends go
    (.55, VIOLET, [[vanish(x), (x, 130.5)] for x in (14, 32, 50, 68, 86)], False),
    (.62, VIOLET, [[(13, 97), (87, 97)], [(11, 103.5), (89, 103.5)], [(9.5, 112.5), (90.5, 112.5)]], False),
    (1.0, CYAN, [bend((8, 23), (8, 8), (92, 8), (92, 23))], False), (.85, PINK, [[(23, 15.4), (77, 15.4)]], False),
    (1.0, CYAN, [bend((8, 117), (8, 132), (92, 132), (92, 117))], False),
    (.72, GOLD, [star(50, 61.5, 11.5, .46, 1.4)], True), (1.25, PINK, [star(50, 60, 24.5, .46, 2.8)], True)]
SPARKS = [(19, 40, 2.6), (81, 44, 2.9), (24.5, 80, 2.1), (77, 81.5, 2.3)]
CLIPS = [(27, 8), (73, 8), (27, 132), (73, 132), (8, 15.5), (92, 15.5), (8, 124.5), (92, 124.5)]

def sign(c):
    im = hexc(c['panel'][1]) + (hexc(c['panel'][0]) - hexc(c['panel'][1])) * np.clip(1.15 - np.hypot(X - 50 * K, (Y - 58 * K) * .8) / (74 * K), 0, 1)[..., None]
    for x in np.arange(10, 100, 10): im = im * (1 - np.exp(-((X - x * K) / 3) ** 2) * .16)[..., None]  # seams in the panel behind the glass
    for y in np.arange(2.5, 140, 10): im = im * (1 - np.exp(-((Y - y * K) / 3) ** 2) * .16)[..., None]
    lit = [(w, hexc(col), away(p, closed), p, closed) for w, col, p, closed in TUBES]
    for x, y, s in SPARKS: lit.append((.42, hexc(GOLD), away([[(x - s, y), (x + s, y)], [(x, y - s), (x, y + s)]]), None, True))
    for w, col, d, *_ in lit: im = im * (1 - np.exp(-(np.roll(d, (26, 16), (0, 1)) / (w * 1.5)) ** 2) * .38)[..., None]  # the tubes stand a little off the panel
    glow = np.zeros_like(im)
    for w, col, d, *_ in lit: k = w ** .8; glow += col * (np.exp(-d / (1.5 * w)) * .62 + np.exp(-d / 4.6) * .30 * k + np.exp(-d / 13) * .05 * k)[..., None] * c['glow']
    im = 255 - (255 - im) * np.exp(-glow / 255)
    sheen = np.clip(1 - np.abs((X + Y * .55) / K - 58) / 13, 0, 1) ** .5 * .035 + np.clip(1 - np.abs((X + Y * .55) / K - 80) / 3.5, 0, 1) ** .5 * .03; im = im + (255 - im) * sheen[..., None]  # a window's reflection across the glass
    def metal(m, h):
        nonlocal im
        gy, gx = np.gradient(blur(h, 1.4)); l = np.clip(.42 - (gx * .5 + gy * .8) * -1.1, .12, 1); im = im * (1 - blur(np.roll(m, (8, 5), (0, 1)), 4) * .5)[..., None]; im = im * (1 - m[..., None]) + (hexc('#5a5480') + (hexc('#e6e0ff') - hexc('#5a5480')) * l[..., None]) * .82 * m[..., None]
    m = np.zeros((H, W), np.uint8)
    for x, y in CLIPS: cv2.rectangle(m, *(tuple(int(v) for v in ((x + sx * (1.0 if x not in (8, 92) else 2.1)) * K, (y - 2.5 + sy * (2.1 if x not in (8, 92) else 1.0)) * K)) for sx, sy in ((-1, -1), (1, 1))), 255, -1)
    m = blur(m.astype(np.float32) / 255, 1.2); metal(m, blur(m, 5) * 9)
    for w, col, d, paths, closed in lit:
        q = np.clip(d / w, 0, 1.2); a = np.clip((w - d) * K / 1.6 + .5, 0, 1); hot = np.clip(1 - (q / .74) ** 2.4, 0, 1)[..., None]; body = col * (1.06 - .34 * q[..., None] ** 4) * (1 - hot) + (255 - (255 - col) * (.16 if w > .9 else .40)) * hot  # colored glass, white-hot down the middle
        gy, gx = np.gradient(blur(d, 1)); shine = np.exp(-((q - .80) / .13) ** 2) * np.clip((gx * -.55 + gy * -.83) * K * 1.0, 0, 1); body = body + (255 - body) * (shine * .7)[..., None]; im = im * (1 - a[..., None]) + body * a[..., None]
        if not closed:  # metal caps where the tube ends
            m = np.zeros((H, W), np.uint8)
            for p in paths:
                for e, n in ((p[0], p[1]), (p[-1], p[-2])): e, n = np.array(e, float), np.array(n, float); u = (n - e) / np.hypot(*(n - e)); cv2.line(m, tuple(at(e - u * w * .6)), tuple(at(e + u * w * 1.5)), 255, int(w * 2.5 * K), cv2.LINE_AA, 4)
            m = blur(m.astype(np.float32) / 255, 1); metal(m, blur(m, 4) * 8)
    return Image.fromarray(np.clip(im, 0, 255).astype(np.uint8)).resize((400, 540), Image.LANCZOS)
DAY = dict(panel=('#2b2060', '#130d2a'), glow=.92); NIGHT = dict(panel=('#1c143e', '#090714'), glow=.80)
for name, c in (('light', DAY), ('dark', NIGHT)): sign(c).save(f'{OUT}/back-{name}.webp', quality=86, method=6)

# ---- the frame. Its sides are drawn three times finer along than across, for border-image shrinks one and not the other
N, T = 1152, 48; y, x = np.mgrid[0:N, 0:N].astype(np.float32); near = np.stack([y, N - 1 - y, x, N - 1 - x]); side = near.argmin(0); along = np.where(side < 2, x, y)
def box(a, r): m = np.zeros((N * 2, N * 2), np.uint8); q, z = a * 2, (N - a) * 2 - 1; r *= 2; cv2.rectangle(m, (q + r, q), (z - r, z), 255, -1); cv2.rectangle(m, (q, q + r), (z, z - r), 255, -1); [cv2.circle(m, p, r, 255, -1) for p in ((q + r, q + r), (z - r, q + r), (q + r, z - r), (z - r, z - r))]; return cv2.resize(m, (N, N), interpolation=cv2.INTER_AREA).astype(np.float32) / 255
outer, inner = box(0, 58), box(T, 26); ring = outer * (1 - inner); mid = box(24, 42); d = np.where(mid > .5, cv2.distanceTransform((mid > .5).astype(np.uint8), cv2.DIST_L2, 5), cv2.distanceTransform((mid <= .5).astype(np.uint8), cv2.DIST_L2, 5)); lip = np.clip((d - 15) / 9, 0, 1); gy, gx = np.gradient(blur(outer - inner, 4)); bevel = (gx * .6 + gy * .8) * 5
post = np.abs((along - T) % 176 - 88) < 7; post = post & ~(((x < T * 1.6) | (x >= N - T * 1.6)) & ((y < T * 1.6) | (y >= N - T * 1.6)))
for name, tube, shell, power in (('light', '#b06bff', '#6f66a0', 1.), ('dark', '#a05cf5', '#3d3563', .9)):
    c = hexc(tube); im = hexc('#120c28') * (1 - lip[..., None]) + hexc(shell) * (1 + np.clip(bevel, -.5, .6))[..., None] * lip[..., None]; g = np.exp(-d / 9) * .9 * power; im = 255 - (255 - im) * np.exp(-c * g[..., None] / 170); q = np.clip(d / 9, 0, 1); hot = np.clip(1 - (q / .72) ** 2.4, 0, 1)[..., None]; a = np.clip(9.5 - d, 0, 1)[..., None]; im = im * (1 - a) + (c * (1 - hot) + (255 - (255 - c) * .14) * hot) * a
    im = np.where((post & (d < 15))[..., None], hexc(shell) * 1.15, im); Image.fromarray(np.dstack([np.clip(im, 0, 255), ring * 255]).astype(np.uint8), 'RGBA').save(f'{OUT}/frame-{name}.webp', quality=80, method=6)

a = np.full((288, 288), 194, np.float32); g = np.arange(288) % 96; line = (np.abs(g - 48) < 1.6).astype(np.float32); a = np.maximum(a, 194 + 61 * np.maximum(line[None], line[:, None])); Image.fromarray(np.repeat(a[..., None], 3, 2).astype(np.uint8)).save(f'{OUT}/glass.webp', quality=88, method=6)
