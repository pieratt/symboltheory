"""
Paint the shoe model's colours: the sheet that economics/shoe-model.ts throws
straight through the model from its outer side.

The model has its panels moulded in: the toe cap, the eyestay, the stripe, the
heel counter and the rest each stand a little proud of what they are sewn on
to. This looks at the model from the side, finds those steps, and floods each
panel out from a few points marked inside it until it meets the next one. So
the colours follow the model's own seams and not a separate drawing. The
colours themselves are those of a 1985 high-top in red, white and black.

    python3 -I tools/shoe-paint.py public/models/shoe.bin public/models/shoe-side.png [folder for check pictures]

Needs numpy, scipy and Pillow.
"""
import sys

sys.path.append(__import__("site").getusersitepackages())
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as ndi

src, out = sys.argv[1], sys.argv[2]
check = sys.argv[3] if len(sys.argv) > 3 else None

# The sheet is 1024 by 640: the toe to the left, the top of the collar at the top edge. Worked at twice that.
WIDE, TALL, K = 1024, 640, 2

RED = (217, 32, 42)
WHITE = (244, 242, 237)
BLACK = (24, 24, 26)
CREAM = (236, 228, 206)
SOLE = (200, 30, 38)

# Each panel: its colour, and points surely inside it, in the sheet's own pixels.
PANELS = {
    "toe cap": (RED, [(45, 470), (120, 468), (200, 470), (235, 478), (30, 478)]),
    "toe box": (WHITE, [(150, 424), (200, 426), (250, 430), (272, 446), (285, 468), (115, 420)]),
    "eyestay": (
        RED,
        [(330, 500), (340, 455), (370, 470), (380, 440), (420, 500), (430, 430), (450, 470), (478, 506), (330, 432),
         (385, 408), (440, 374), (490, 342), (540, 320), (585, 290), (620, 278), (640, 255), (520, 360), (560, 318),
         (600, 300), (488, 392)],
    ),
    "quarter": (
        WHITE,
        [(560, 360), (600, 325), (640, 350), (680, 330), (720, 310), (760, 330), (700, 360), (540, 440), (530, 500),
         (620, 490), (700, 470), (740, 450), (505, 420), (830, 305), (860, 300), (900, 286), (940, 270), (780, 300),
         (700, 268), (740, 288), (522, 394), (562, 348), (800, 425), (790, 455), (470, 470), (466, 440)],
    ),
    "stripe": (BLACK, [(590, 400), (584, 365), (600, 440), (640, 420), (700, 410), (760, 390), (800, 375), (606, 345)]),
    "heel counter": (RED, [(900, 420), (860, 450), (950, 350), (840, 480), (880, 345), (832, 420), (960, 460), (850, 360), (836, 400), (826, 445)]),
    "collar lining": (BLACK, [(700, 234), (740, 253), (778, 266), (672, 216)]),
    "ankle flap": (
        RED,
        [(700, 140), (850, 150), (930, 190), (960, 220), (660, 125), (700, 190), (900, 240), (740, 205), (700, 78),
         (760, 96), (827, 116), (880, 136), (927, 158), (958, 170), (838, 244), (870, 252), (640, 180)],
    ),
    "wings": (BLACK, [(810, 180), (840, 200), (868, 207), (786, 171)]),
    "collar": (BLACK, [(760, 66), (827, 86), (880, 104), (927, 122), (958, 132), (962, 80), (900, 70), (700, 55), (850, 60)]),
    "tongue": (WHITE, [(640, 18), (660, 32), (628, 28)]),
    "midsole": (
        CREAM,
        [(60, 520), (150, 545), (300, 570), (500, 585), (700, 580), (900, 575), (985, 560), (400, 545), (600, 540),
         (800, 525), (950, 515), (250, 530), (30, 535)],
    ),
    # The laces and what shows of the tongue between them: marked along the whole edge of the throat, below.
    "laces": (BLACK, []),
}

raw = open(src, "rb").read()
count, triangles = np.frombuffer(raw, "<u4", 2)
position = np.frombuffer(raw, "<i2", count * 3, 8).reshape(-1, 3).astype(np.float64) / 32767
at = 8 + count * 6 + ((4 - (count * 6) % 4) % 4)
index = np.frombuffer(raw, "<u4", triangles * 3, at).reshape(-1, 3)

# The outer side, as how far out each point of it stands. Length runs along y, height along z, and x is across.
low, high = position[:, 2].min(), position[:, 2].max()
W, H = WIDE * K, TALL * K
u = (position[:, 1] + 1) / 2 * W
v = (1 - (position[:, 2] - low) / (high - low)) * H
a, b, c = position[index[:, 0]], position[index[:, 1]], position[index[:, 2]]
facing = np.cross(b - a, c - a)[:, 0]
out_there = (a[:, 0] + b[:, 0] + c[:, 0]) / 3
sheet = Image.new("F", (W, H), -9.0)
pen = ImageDraw.Draw(sheet)
for t in np.argsort(out_there):
    if facing[t] <= 0:
        continue
    i, j, k = index[t]
    pen.polygon([(u[i], v[i]), (u[j], v[j]), (u[k], v[k])], fill=float(out_there[t]))
depth = np.asarray(sheet).copy()
inside = ndi.binary_fill_holes(depth > -5)
# Past the edge of the shoe, and in the few holes in it, carry on with the nearest of it, so that the edge is not taken for a seam.
_, (near_y, near_x) = ndi.distance_transform_edt(~(depth > -5), return_indices=True)
flat = depth[near_y, near_x]

# The seams: where the side steps. What is left of the side once its broad
# shape is taken away is nearly level across a panel and steps at its edge; a
# flood that goes by the steps between neighbouring points stops there.
level = flat - ndi.gaussian_filter(flat, 12 * K)
level = ndi.gaussian_filter(level, 1.2)
cost = (np.clip((level + 0.06) / 0.12, 0, 1) * 60000).astype(np.uint16)
ys, xs = np.mgrid[0:H, 0:W]
# Nothing floods round the outside of the shoe: out there every point is a step from the next.
cost[~inside] = np.where((xs + ys) % 2 == 0, 0, 65535)[~inside]
away = ndi.distance_transform_edt(inside)

names = list(PANELS)
marks = np.zeros((H, W), np.int32)
for n, name in enumerate(names):
    for x, y in PANELS[name][1]:
        yy, xx = np.ogrid[-4:5, -4:5]
        disc = xx * xx + yy * yy <= 16
        marks[y * K - 4 : y * K + 5, x * K - 4 : x * K + 5][disc] = n + 1
throat = inside & (xs > 297 * K) & (xs < 612 * K) & (ys > 62 * K) & (ys < (700 - 0.8 * xs / K) * K)
marks[throat & (away < 5 * K) & (marks == 0)] = names.index("laces") + 1
panel = ndi.watershed_ift(cost, marks)
panel[~inside] = 0
# Where there is no step to stop at, two floods meet in a ragged line. Each point goes to the panel most of its neighbourhood is.
share = np.stack([ndi.gaussian_filter((panel == n + 1).astype(np.float32), 3.0 * K) for n in range(len(names))])
panel = np.where(inside, share.argmax(0) + 1, 0)


def of(name):
    return panel == names.index(name) + 1


colour = np.zeros((H, W, 3), np.float64)
for n, name in enumerate(names):
    colour[panel == n + 1] = PANELS[name][0]

# The outsole: the bottom of the sole, a little deeper under the toe where it turns up.
bottom = np.where(inside.any(0), H - 1 - np.argmax(inside[::-1], axis=0), 0)
thick = (26 + 10 * np.clip(1 - np.arange(W) / (90 * K), 0, 1)) * K
colour[of("midsole") & (bottom[None, :] - ys < thick[None, :])] = SOLE

# The stripe's tail carries on over the top of the heel counter to the back of the shoe, narrowing as it goes.
counter = of("heel counter")
top = np.where(counter.any(0), np.argmax(counter, axis=0), H)
reach = (46 - 0.1 * (np.arange(W) / K - 826)) * K
under = (394 - 0.4 * (xs / K - 815)) * K
colour[counter & (xs >= 826 * K) & (ys - top[None, :] < reach[None, :]) & (ys < under)] = BLACK

# Past the edge, the nearest colour: the far side of the model is not quite the near side's shape.
_, (near_y, near_x) = ndi.distance_transform_edt(~inside, return_indices=True)
colour = colour[near_y, near_x]
picture = Image.fromarray(colour.astype(np.uint8)).resize((WIDE, TALL), Image.LANCZOS)
picture.save(out, optimize=True)
print("wrote", out)

if check:
    rel = flat - ndi.gaussian_filter(flat, 14)
    span = np.percentile(np.abs(rel[inside]), 96)
    grey = np.clip(0.5 + rel / (2 * span), 0, 1)[..., None] * 255
    over = np.where(inside[..., None], colour * 0.55 + grey * 0.45, 255).astype(np.uint8)
    edge = (ndi.maximum_filter(panel, 3) != ndi.minimum_filter(panel, 3)) & inside
    over[edge] = (0, 200, 255)
    im = Image.fromarray(over)
    d = ImageDraw.Draw(im)
    for name in names:
        for x, y in PANELS[name][1]:
            d.ellipse([x * K - 5, y * K - 5, x * K + 5, y * K + 5], outline=(255, 230, 0), width=2)
    for gx in range(0, WIDE + 1, 100):
        d.line([(gx * K, 0), (gx * K, H)], fill=(255, 120, 120), width=1)
        for gy in range(0, TALL + 1, 100):
            d.text((gx * K + 3, gy * K + 2), f"{gx},{gy}", fill=(160, 0, 0))
    for gy in range(0, TALL + 1, 100):
        d.line([(0, gy * K), (W, gy * K)], fill=(120, 150, 255), width=1)
    im.resize((WIDE, TALL), Image.LANCZOS).save(f"{check}/check.png")
    im.crop((0, 300 * K, 560 * K, 640 * K)).save(f"{check}/check-left.png")
    im.crop((460 * K, 0, 1024 * K, 340 * K)).save(f"{check}/check-top.png")
    im.crop((460 * K, 250 * K, 1024 * K, 640 * K)).save(f"{check}/check-right.png")
    im.crop((200 * K, 120 * K, 760 * K, 460 * K)).save(f"{check}/check-mid.png")
