"""Classic Paper's artwork.

    python docs/art/classic.py assets/shared/paper.webp assets/classic     # pip install numpy opencv-python-headless pillow

back-light.webp, back-dark.webp     the card back: dunes under a low sun, in layers of cut paper
frame-light.webp, frame-dark.webp   the card moulding round the table with a brass line let into it, stretched by border-image: 48 wide on every side
flower-*.webp                       the same as Sandfall's. assets/shared/paper.webp, for the card faces, is Sandfall's too
"""
import cv2, sys, numpy as np
from PIL import Image
PAPER, OUT = sys.argv[-2:]
K, W, H = 16, 1600, 2160  # drawn at 16 dots to a unit of the old 100 by 140 drawing, whose top and bottom 2.5 are cut off
grain = np.asarray(Image.open(PAPER).convert('L').resize((512, 512), Image.LANCZOS)).astype(np.float32); grain = grain / grain.mean()
hexc = lambda h: np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], np.float32)
sheet = lambda seed, h, w, k: 1 + (np.roll(np.tile(grain, (h // 512 + 1, w // 512 + 1)), (seed * 97, seed * 61), (0, 1))[:h, :w] - 1) * k
def curve(*pts):
    """The line of a cubic path: start, then (c1, c2, end) for each stretch."""
    out, p = [], np.array(pts[0], float); t = np.linspace(0, 1, 80)[:, None]
    for i in range(1, len(pts), 3): a, b, c = (np.array(q, float) for q in pts[i:i + 3]); out.append((1 - t) ** 3 * p + 3 * (1 - t) ** 2 * t * a + 3 * (1 - t) * t * t * b + t ** 3 * c); p = c
    return np.concatenate(out)
def fill(points): m = np.zeros((H, W), np.uint8); cv2.fillPoly(m, [np.round((np.asarray(points) - (0, 2.5)) * K * 16).astype(np.int32)], 255, cv2.LINE_AA, 4); return m
ground = lambda line: fill(np.concatenate([line, [(104, 150), (-4, 150)]]))
disc = lambda x, y, r: fill([(x + r * np.cos(a), y + r * np.sin(a)) for a in np.linspace(0, 6.2832, 160)])
move = lambda m, x, y: cv2.warpAffine(m, np.float32([[1, 0, x], [0, 1, y]]), (W, H), borderMode=cv2.BORDER_REPLICATE)
class Card:
    def __init__(self, color, lit): self.lit = lit; self.im = hexc(color)[None, None] * sheet(1, H, W, 1.5)[..., None]; self.n = 1
    def lay(self, mask, color, lift=9., fade=0., dark=.42):
        """One sheet of paper on top: its shadow, its color, and a bright cut edge along the top left."""
        self.n += 1; a = mask.astype(np.float32)[..., None] / 255
        for blur, off, k in ((lift * 1.5, lift, dark), (lift * .35, lift * .3, dark * .6)): s = cv2.GaussianBlur(move(mask, off * .55, off), (0, 0), blur).astype(np.float32)[..., None] / 255; self.im *= 1 - s * k
        c = hexc(color)[None, None] * sheet(self.n, H, W, 1.5)[..., None]
        if fade: y = np.linspace(0, 1, H)[:, None, None]; c = c * (1 + fade * (.5 - y))
        lit = np.clip(mask.astype(np.float32) - cv2.GaussianBlur(move(mask, 2.6, 3.4), (0, 0), 1.2), 0, 255)[..., None] / 255; low = np.clip(mask.astype(np.float32) - cv2.GaussianBlur(move(mask, -3, -4), (0, 0), 1.6), 0, 255)[..., None] / 255
        c = c + (255 - c) * lit * self.lit; c = c * (1 - low * .16); self.im = self.im * (1 - a) + c * a
    def score(self, line, mask, k=.14, wide=5):
        """A line pressed into the sheet."""
        for d, s in ((0, -k), (4.5, k * 1.1)):
            m = np.zeros((H, W), np.uint8); cv2.polylines(m, [np.round(((np.asarray(line) - (0, 2.5)) * K + (0, d)) * 16).astype(np.int32)], False, 255, wide, cv2.LINE_AA, 4); a = (cv2.GaussianBlur(m, (0, 0), 1.3).astype(np.float32) * mask / 255 / 255)[..., None]; self.im = self.im * (1 - a * -s) if s < 0 else self.im + (255 - self.im) * a * s

def draw(c):
    card = Card(c['sky'][0], c['lit']); full = np.full((H, W), 255, np.uint8); x = np.linspace(-4, 104, 220)
    for i in range(9):  # the sky: strips cut into waves, each lying over the one above
        y = 3 + i * 7.1 + 2.1 * np.sin(x / 50 * 2 * np.pi + i * .55 + 1.9); card.lay(ground(np.stack([x, y], 1)), c['sky'][1 + i % 2], 5, 0, .20)
        card.score(np.stack([x, y + 2.6], 1), full, .05, 4)
    card.lay(disc(66, 49, 23), c['halo'][0], 5, 0, .22); card.lay(disc(66, 49, 18.4), c['halo'][1], 5, 0, .24); card.lay(disc(66, 49, 13.6), c['sun'], 8, .3, .38)
    for r in (10.8, 8.0): card.score([(66 + r * np.cos(a), 49 + r * np.sin(a)) for a in np.linspace(0, 6.2832, 120)], disc(66, 49, 13), .09, 4)
    def cloud(px, py, s):
        m = np.zeros((H, W), np.uint8)
        for dx, dy, r in ((-6, 0, 2.5), (-2.4, -1.8, 3.5), (2.2, -1.1, 3.0), (6, .2, 2.2)): m = np.maximum(m, disc(px + dx * s, py + dy * s, r * s))
        m = np.maximum(m, fill([(px - 7 * s, py), (px + 7 * s, py), (px + 7 * s, py + 2.4 * s), (px - 7 * s, py + 2.4 * s)])); return m & fill([(-5, -5), (105, -5), (105, py + 2.2 * s), (-5, py + 2.2 * s)])
    card.lay(cloud(80, 60.5, 1.05), c['cloud'], 7, 0, .30); card.lay(cloud(22, 35, .92), c['cloud'], 7, 0, .26)
    far = curve((-4, 76), (14, 62), (30, 60), (48, 70), (66, 80), (84, 72), (104, 64)); card.lay(ground(far), c['dunes'][0], 9)
    def pine(px, py, s, col):
        for k, (w, h, up) in enumerate(((4.6, 6.6, 0), (3.7, 5.8, 3.4), (2.7, 5.0, 6.6))): card.lay(fill([(px - w * s, py - up * s), (px + w * s, py - up * s), (px, py - (up + h) * s)]), col, 4, 0, .30)
    for px, py, s, k in ((9, 76, .82, 0), (25.5, 73, .70, 0), (17, 77, 1.10, 1)): pine(px, py, s, c['pine'][k])
    lines = [curve((-4, 85), (22, 62), (42, 66), (60, 78), (78, 90), (88, 88), (104, 73)), curve((-4, 94), (16, 88), (30, 78), (52, 88), (74, 98), (88, 96), (104, 86)), curve((-4, 100), (18, 90), (36, 84), (58, 96), (80, 108), (90, 106), (104, 93)), curve((-4, 113), (16, 106), (32, 98), (54, 108), (76, 118), (92, 114), (104, 105)), curve((-4, 121), (26, 104), (46, 108), (64, 116), (82, 124), (92, 122), (104, 111)), curve((-4, 133), (22, 122), (44, 120), (66, 128), (84, 134), (94, 132), (104, 126))]
    for i, line in enumerate(lines):
        m = ground(line); card.lay(m, c['dunes'][i + 1], 10 + i * .8, .10)
        for d in (2.4, 4.6): card.score(line + (d * .8, d), m, .10, 5)  # ripples along the crest
    for px, py, s in ((80, 119.5, 1.), (86, 121, .75), (14, 124, .9)):  # tufts of dune grass
        for a in (-34, -16, 2, 20, 38): t = np.radians(a); L = (6.6 - abs(a) * .05) * s; tip = (px + L * np.sin(t), py - L * np.cos(t)); card.lay(fill([(px - .55 * s, py + 1), (px + .1 * s + .5 * L * np.sin(t) * .8 + .5 * s, py - .5 * L * np.cos(t)), tip, (px + .5 * L * np.sin(t) * .8 - .35 * s, py - .5 * L * np.cos(t))]), c['grass'], 3, 0, .26)
    card.lay(ground(lines[5] + (0, 1.2)) & ground(lines[5]), c['dunes'][6], 5, .10, .2)
    return Image.fromarray(np.clip(card.im, 0, 255).astype(np.uint8)).resize((400, 540), Image.LANCZOS)
DAY = dict(lit=.55, sky=['#f3e6cd', '#eedcbb', '#e8d2ab'], halo=['#f6ead2', '#fbf3e1'], sun='#eda14f', cloud='#fffaf0', dunes=['#b7d2c4', '#7eaea3', '#e3bd84', '#dc9164', '#cf7a53', '#b9664a', '#9c5140'], pine=['#6f9a8c', '#4c7a6e'], grass='#5d8a7d')
NIGHT = dict(lit=.24, sky=['#2c424f', '#314a58', '#2a404d'], halo=['#3d5866', '#4d6975'], sun='#dd9a50', cloud='#6f8893', dunes=['#3f6670', '#4f7d78', '#a58457', '#a1663f', '#8b4f38', '#743f31', '#57302a'], pine=['#2f5557', '#234444'], grass='#4d7a70')
for name, c in (('light', DAY), ('dark', NIGHT)): draw(c).save(f'{OUT}/back-{name}.webp', quality=86, method=6)

N, T, R = 384, 48, 56  # the moulding
def box(a, r): m = np.zeros((N * 4, N * 4), np.uint8); q, z = a * 4, (N - a) * 4 - 1; r *= 4; cv2.rectangle(m, (q + r, q), (z - r, z), 255, -1); cv2.rectangle(m, (q, q + r), (z, z - r), 255, -1); [cv2.circle(m, p, r, 255, -1) for p in ((q + r, q + r), (z - r, q + r), (q + r, z - r), (z - r, z - r))]; return cv2.resize(m, (N, N), interpolation=cv2.INTER_AREA).astype(np.float32) / 255
def bevel(m, k, size): b = cv2.GaussianBlur(m, (0, 0), size); gy, gx = np.gradient(b); return (gx * .62 + gy * .78) * k * size
outer, inner = box(0, R), box(T, 34); ring = outer * (1 - inner)
for name, color, metal, k in (('light', '#f3e8d4', ('#fff0bd', '#cfa14a', '#7c5720'), 1.), ('dark', '#33505e', ('#f5dfa4', '#b98c40', '#5f4218'), .55)):
    im = hexc(color)[None, None] * sheet(3, N, N, .7)[..., None]; light = bevel(outer, 1.5, 4) - bevel(inner, 1.5, 4); im = im * (1 + np.clip(light, -.34, .2) * 1.2)[..., None]
    a, b = box(20, 40), box(27, 35); line = a * (1 - b); im *= 1 - (cv2.GaussianBlur(np.roll(line, (3, 2), (0, 1)), (0, 0), 2.2) * .5)[..., None]
    g = np.clip(.5 + (bevel(a, 1, 2) - bevel(b, 1, 2)) * 1.6 + .22 * np.sin(np.add(*np.mgrid[0:N, 0:N]) / 41), 0, 1)[..., None]; hi, mid, lo = map(hexc, metal); brass = np.where(g > .5, mid + (hi - mid) * (g - .5) * 2, lo + (mid - lo) * g * 2); im = im * (1 - line[..., None]) + brass * line[..., None]
    Image.fromarray(np.dstack([np.clip(im, 0, 255), ring * 255]).astype(np.uint8), 'RGBA').save(f'{OUT}/frame-{name}.webp', quality=84, method=6)
