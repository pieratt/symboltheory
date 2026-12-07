"""Cut the shoe model down by vertex clustering and write a compact mesh file for the figure.

usage: python3 -I tools/shoe-decimate.py IN.obj [grid]
writes public/models/shoe.bin: uint32 vertex count, uint32 triangle count, then int16 xyz per vertex
(the longest side scaled to 32767 either way from the middle), padded to 4 bytes, then uint32 indices.
Axes are left as the file has them; the figure turns it the right way up.
"""
import os, sys

sys.path.append(__import__("site").getusersitepackages())
import numpy as np

src = sys.argv[1]
grid = int(sys.argv[2]) if len(sys.argv) > 2 else 150
vs, fs = [], []
with open(src, errors="ignore") as f:
    for line in f:
        if line.startswith("v "):
            vs.append(line.split()[1:4])
        elif line.startswith("f "):
            fs.append([p.split("/")[0] for p in line.split()[1:4]])
verts = np.array(vs, np.float64)
faces = np.array(fs, np.int64) - 1
lo, hi = verts.min(0), verts.max(0)
cell = (hi - lo).max() / grid
q = np.floor((verts - lo) / cell).astype(np.int64)
key = q[:, 0] + (grid + 2) * (q[:, 1] + (grid + 2) * q[:, 2])
uniq, inv = np.unique(key, return_inverse=True)
pos = np.stack([np.bincount(inv, weights=verts[:, i], minlength=len(uniq)) for i in range(3)], 1)
pos /= np.bincount(inv, minlength=len(uniq))[:, None]
f = inv[faces]
f = f[(f[:, 0] != f[:, 1]) & (f[:, 1] != f[:, 2]) & (f[:, 0] != f[:, 2])]
_, first = np.unique(np.sort(f, 1), axis=0, return_index=True)
f = f[np.sort(first)]
mid = (lo + hi) / 2
unit = (hi - lo).max() / 2
packed = np.round((pos - mid) / unit * 32767).astype("<i2")
out = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "public", "models", "shoe.bin")
with open(out, "wb") as o:
    o.write(np.array([len(packed), len(f)], "<u4").tobytes())
    body = packed.tobytes()
    o.write(body + b"\0" * (-len(body) % 4))
    o.write(f.astype("<u4").tobytes())
print("vertices", len(packed), "triangles", len(f), "bytes", os.path.getsize(out), "size", hi - lo)
