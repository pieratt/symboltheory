"""
The symbols' quarter of Fig. 1: the same sky as the other three, cloud for cloud, with the open sky a
rainbow that runs across it and the cloud's shade a paler tint of whatever colour is behind it.
Made from public/symboliclogic/sky-day.jpg, as the other treatments were (see sky.py with the pictures' tools).

usage: python3 -I tools/sky-rainbow.py
"""
import os, sys, colorsys

sys.path.append(__import__("site").getusersitepackages())
import numpy as np
from PIL import Image

here = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "public", "symboliclogic")
a = np.asarray(Image.open(os.path.join(here, "sky-day.jpg")).convert("RGB")).astype(np.float32) / 255

red = a[..., 0]
lo, hi = np.percentile(red, 30), np.percentile(red, 97)
cloud = np.clip((red - lo) / (hi - lo), 0, 1)
grey = a @ np.array([0.3, 0.59, 0.11], np.float32)
tone = np.clip(0.8 * cloud + 0.2 * grey, 0, 1)

h, w = tone.shape
ys, xs = np.mgrid[0:h, 0:w].astype(np.float32)
# The figure's box is a window on to a part of this picture, and the symbols' quarter is about a fifth
# of its width: so the rainbow runs once through in that much, on a slant, and begins again either side.
t = ((xs / w - 0.30) / 0.2 + (ys / h - 0.5) * 0.5) % 1.0
stops = [(255, 60, 70), (255, 138, 40), (255, 214, 50), (70, 214, 110), (40, 190, 235), (72, 110, 250), (170, 84, 240), (255, 84, 190), (255, 60, 70)]
at = np.linspace(0, 1, len(stops))
sky = np.stack([np.interp(t, at, [s[k] / 255 for s in stops]) for k in range(3)], -1)
white = np.ones(3, np.float32)
# The sky full colour, the cloud's shade paler, its top white: the same ramp the pink had.
share = np.interp(tone, [0, 0.3, 0.65, 1], [0, 0.17, 0.58, 0.97])[..., None]
out = sky * (1 - share) + white * share
Image.fromarray((np.clip(out, 0, 1) * 255).astype(np.uint8)).save(os.path.join(here, "sky-rainbow.jpg"), quality=84, optimize=True, progressive=True)
