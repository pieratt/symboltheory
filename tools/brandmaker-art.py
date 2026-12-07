"""
Gathers the Brandmaker's art into brandmaker/art, one plain SVG to a mark.

  python3 -I tools/brandmaker-art.py                 every mark listed below, out of Ben's own files
  python3 -I tools/brandmaker-art.py zora-1 pye-2    only those
  python3 -I tools/brandmaker-art.py --see zora-1    the same, and each piece of it listed by number
  python3 -I tools/brandmaker-art.py --from drawing.svg zora-2
                                                     any SVG at all, as Illustrator saves one, put
                                                     in as that mark

Then `python3 -I tools/brandmaker-marks.py` makes the marks from what is in the folder.

A file in the folder can be changed for any drawing: save an SVG over it, or use --from. Run
with no names, this leaves such a file alone and says so; it only writes over a file it made
itself and that has not been touched since. Naming a mark cuts it again whatever is there.

The art is cut from the Illustrator files it was drawn in, which sit beside this folder in
Dropbox and are not in the repo: a page of a file of boards, or a corner of one large canvas.
A file is read through `pdftocairo` (poppler: `brew install poppler`), and a word that was
never drawn is set through `swift`, which asks the Mac for a typeface's outlines. The store's
marks come from the sketch library, also beside this folder, and from a sheet of ideas Ben
put in this one (pre-brand-ideas.ai).

"Plain" is the one form brandmaker-marks.py reads: a viewBox drawn tight round the art, a
thousand along its longer side, and in it nothing but paths of absolute M, L, C and Z with
their colours written out, the gradients and clips they point at, and no groups, transforms,
styles, shapes, text or pictures. Whatever a file has of those is worked out into that here.
"""
import hashlib, math, os, re, subprocess, sys, tempfile
import xml.etree.ElementTree as ET

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(HERE, 'brandmaker', 'art')
SVG = '{http://www.w3.org/2000/svg}'
HREF = '{http://www.w3.org/1999/xlink}href'
SIDE = 1000.0

# ── Where things are ─────────────────────────────────────────────────────

FILES = os.path.dirname(HERE)
BOARDS = os.path.join(FILES, 'portfolio 2026', 'pieratt logos all.ai')      # two hundred boards, 160 by 120
SQUARES = os.path.join(FILES, 'portfolio 2026', 'pieratt logos all 3.ai')   # ninety-nine, 1280 square
CANVAS = os.path.join(HERE, 'symboltheory_1a.ai')                           # one sheet, 14000 square
LISTEN = os.path.join(FILES, 'Mark', 'ListenPublic', 'SVG', 'listenpublic_logo.svg')
LISTEN_SHEET = os.path.join(FILES, 'Mark', 'listenpublic_sep_final_brand_3.ai')
SKETCHED = os.path.join(FILES, 'claude test', 'sketch-library', 'marks', 'pre-brand-store')   # cut from "claude test/Pre-Brand/Store"
IDEAS = os.path.join(HERE, 'pre-brand-ideas.ai')                            # one sheet, 14000 square: a row of six ideas, and a pattern of five

# ── Numbers and matrices ─────────────────────────────────────────────────

NUM = re.compile(r'[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?')
SAME = (1.0, 0.0, 0.0, 1.0, 0.0, 0.0)


def mul(m, n):
    """Two matrices as one: n first, then m. A matrix is (a b c d e f), as SVG writes it."""
    a, b, c, d, e, f = m
    g, h, i, j, k, l = n
    return (a * g + c * h, b * g + d * h, a * i + c * j, b * i + d * j, a * k + c * l + e, b * k + d * l + f)


def at(m, x, y):
    return (m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5])


def grown(m):
    """How much larger a matrix makes things, as one number: what a line's width is multiplied by."""
    return math.sqrt(abs(m[0] * m[3] - m[1] * m[2]))


def shift(x, y):
    return (1.0, 0.0, 0.0, 1.0, x, y)


def size(k, l=None):
    return (k, 0.0, 0.0, k if l is None else l, 0.0, 0.0)


def matrix(text):
    """A transform attribute as one matrix."""
    m = SAME
    for name, inside in re.findall(r'(matrix|translate|scale|rotate|skewX|skewY)\s*\(([^)]*)\)', text or ''):
        v = [float(x) for x in NUM.findall(inside)]
        if name == 'matrix':
            t = tuple(v)
        elif name == 'translate':
            t = shift(v[0], v[1] if len(v) > 1 else 0.0)
        elif name == 'scale':
            t = size(v[0], v[1] if len(v) > 1 else v[0])
        elif name == 'rotate':
            r = math.radians(v[0])
            t = (math.cos(r), math.sin(r), -math.sin(r), math.cos(r), 0.0, 0.0)
            if len(v) == 3:
                t = mul(mul(shift(v[1], v[2]), t), shift(-v[1], -v[2]))
        elif name == 'skewX':
            t = (1.0, 0.0, math.tan(math.radians(v[0])), 1.0, 0.0, 0.0)
        else:
            t = (1.0, math.tan(math.radians(v[0])), 0.0, 1.0, 0.0, 0.0)
        m = mul(m, t)
    return m


def fmt(x, places=2):
    s = ('%.*f' % (places, x)).rstrip('0').rstrip('.')
    return '0' if s in ('-0', '') else s


# ── Colour ───────────────────────────────────────────────────────────────

NAMED = dict(black='#000000', white='#ffffff', red='#ff0000', blue='#0000ff', lime='#00ff00', green='#008000',
             yellow='#ffff00', gray='#808080', grey='#808080', silver='#c0c0c0', navy='#000080', none=None)


def hexed(colour):
    """A colour as six hex digits; None for none; a gradient's name left as it is."""
    c = (colour or '').strip()
    low = c.lower()
    if low in NAMED:
        return NAMED[low]
    if re.fullmatch(r'#[0-9a-f]{3}', low):
        return '#' + ''.join(ch * 2 for ch in low[1:])
    if re.fullmatch(r'#[0-9a-f]{6}', low):
        return low
    m = re.fullmatch(r'rgba?\(([^)]*)\)', low)
    if m:
        parts = [p.strip() for p in m.group(1).replace('/', ',').split(',')][:3]
        vals = [float(p[:-1]) * 2.55 if p.endswith('%') else float(p) for p in parts]
        return '#' + ''.join('%02x' % max(0, min(255, int(round(v)))) for v in vals)
    return c or None


# ── Paths ────────────────────────────────────────────────────────────────

ARGS = dict(M=2, L=2, H=1, V=1, C=6, S=4, Q=4, T=2, A=7, Z=0)


def arc(x1, y1, rx, ry, turn, large, sweep, x2, y2):
    """An elliptical arc as cubic curves, a quarter turn at most to each."""
    if (x1, y1) == (x2, y2):
        return []
    rx, ry = abs(rx), abs(ry)
    if rx == 0 or ry == 0:
        return [('L', x2, y2)]
    phi = math.radians(turn)
    cos, sin = math.cos(phi), math.sin(phi)
    dx, dy = (x1 - x2) / 2, (y1 - y2) / 2
    px, py = cos * dx + sin * dy, -sin * dx + cos * dy
    over = px * px / (rx * rx) + py * py / (ry * ry)
    if over > 1:
        rx, ry = rx * math.sqrt(over), ry * math.sqrt(over)
    top = rx * rx * ry * ry - rx * rx * py * py - ry * ry * px * px
    low = rx * rx * py * py + ry * ry * px * px
    k = math.sqrt(max(0.0, top / low)) * (1 if large != sweep else -1)
    qx, qy = k * rx * py / ry, -k * ry * px / rx
    cx, cy = cos * qx - sin * qy + (x1 + x2) / 2, sin * qx + cos * qy + (y1 + y2) / 2
    a1 = math.atan2((py - qy) / ry, (px - qx) / rx)
    a2 = math.atan2((-py - qy) / ry, (-px - qx) / rx)
    da = a2 - a1
    if sweep and da < 0:
        da += 2 * math.pi
    if not sweep and da > 0:
        da -= 2 * math.pi
    n = max(1, int(math.ceil(abs(da) / (math.pi / 2) - 1e-9)))
    step = da / n
    t = 4.0 / 3.0 * math.tan(step / 4)
    out = []

    def on(a):
        return (cx + rx * math.cos(a) * cos - ry * math.sin(a) * sin, cy + rx * math.cos(a) * sin + ry * math.sin(a) * cos)

    def along(a):
        return (-rx * math.sin(a) * cos - ry * math.cos(a) * sin, -rx * math.sin(a) * sin + ry * math.cos(a) * cos)

    for i in range(n):
        a, b = a1 + i * step, a1 + (i + 1) * step
        (sx, sy), (ex, ey) = on(a), on(b)
        (ux, uy), (vx, vy) = along(a), along(b)
        out.append(('C', sx + t * ux, sy + t * uy, ex - t * vx, ey - t * vy, ex, ey))
    return out


def segments(d):
    """A path's data, whatever it was written in, as absolute M, L, C and Z."""
    out, pos, n = [], 0, len(d)
    x = y = sx = sy = 0.0
    last, hold = None, None   # the last command, and the control point a smooth curve reflects
    cmd = None

    def skip():
        nonlocal pos
        while pos < n and d[pos] in ' ,\t\r\n':
            pos += 1

    def number():
        nonlocal pos
        skip()
        m = NUM.match(d, pos)
        if not m:
            raise ValueError('a path that does not read as one, at %d: %s' % (pos, d[max(0, pos - 20):pos + 20]))
        pos = m.end()
        return float(m.group())

    def flag():
        nonlocal pos
        skip()
        ch = d[pos]
        pos += 1
        return ch == '1'

    while True:
        skip()
        if pos >= n:
            break
        if d[pos].isalpha():
            cmd = d[pos]
            pos += 1
            if cmd in 'Zz':
                out.append(('Z',))
                x, y = sx, sy
                last, hold = 'Z', None
                continue
        elif cmd is None:
            raise ValueError('a path that starts with a number')
        elif cmd in 'Mm':
            cmd = 'L' if cmd == 'M' else 'l'   # pairs after a move's first are lines
        up, rel = cmd.upper(), cmd.islower()
        if up == 'A':
            v = [number(), number(), number(), flag(), flag(), number(), number()]
        else:
            v = [number() for _ in range(ARGS[up])]
        ox, oy = (x, y) if rel else (0.0, 0.0)
        if up == 'M':
            x, y = v[0] + ox, v[1] + oy
            sx, sy = x, y
            out.append(('M', x, y))
            hold = None
        elif up == 'L':
            x, y = v[0] + ox, v[1] + oy
            out.append(('L', x, y))
            hold = None
        elif up == 'H':
            x = v[0] + ox
            out.append(('L', x, y))
            hold = None
        elif up == 'V':
            y = v[0] + oy
            out.append(('L', x, y))
            hold = None
        elif up in 'CS':
            if up == 'C':
                x1, y1, x2, y2, ex, ey = v[0] + ox, v[1] + oy, v[2] + ox, v[3] + oy, v[4] + ox, v[5] + oy
            else:
                x1, y1 = (2 * x - hold[0], 2 * y - hold[1]) if last in ('C', 'S') and hold else (x, y)
                x2, y2, ex, ey = v[0] + ox, v[1] + oy, v[2] + ox, v[3] + oy
            out.append(('C', x1, y1, x2, y2, ex, ey))
            hold, x, y = (x2, y2), ex, ey
        elif up in 'QT':
            if up == 'Q':
                qx, qy, ex, ey = v[0] + ox, v[1] + oy, v[2] + ox, v[3] + oy
            else:
                qx, qy = (2 * x - hold[0], 2 * y - hold[1]) if last in ('Q', 'T') and hold else (x, y)
                ex, ey = v[0] + ox, v[1] + oy
            out.append(('C', x + 2 / 3 * (qx - x), y + 2 / 3 * (qy - y), ex + 2 / 3 * (qx - ex), ey + 2 / 3 * (qy - ey), ex, ey))
            hold, x, y = (qx, qy), ex, ey
        elif up == 'A':
            ex, ey = v[5] + ox, v[6] + oy
            out.extend(arc(x, y, v[0], v[1], v[2], v[3], v[4], ex, ey) or [('L', ex, ey)])
            x, y, hold = ex, ey, None
        last = up
    # A move with nothing after it draws nothing: poppler ends every closed shape with one.
    while out and out[-1][0] == 'M':
        out.pop()
    tidy = []
    for i, s in enumerate(out):
        if s[0] == 'M' and i + 1 < len(out) and out[i + 1][0] == 'M':
            continue
        tidy.append(s)
    return tidy


ROUND = 0.5522847498   # how far out a cubic's handles lie to turn a quarter circle


def oval(cx, cy, rx, ry):
    k, l = rx * ROUND, ry * ROUND
    return [('M', cx + rx, cy), ('C', cx + rx, cy + l, cx + k, cy + ry, cx, cy + ry), ('C', cx - k, cy + ry, cx - rx, cy + l, cx - rx, cy),
            ('C', cx - rx, cy - l, cx - k, cy - ry, cx, cy - ry), ('C', cx + k, cy - ry, cx + rx, cy - l, cx + rx, cy), ('Z',)]


def oblong(x, y, w, h, rx=0.0, ry=0.0):
    rx, ry = min(rx, w / 2), min(ry, h / 2)
    if rx <= 0 or ry <= 0:
        return [('M', x, y), ('L', x + w, y), ('L', x + w, y + h), ('L', x, y + h), ('Z',)]
    k, l = rx * (1 - ROUND), ry * (1 - ROUND)
    return [('M', x + rx, y), ('L', x + w - rx, y), ('C', x + w - k, y, x + w, y + l, x + w, y + ry),
            ('L', x + w, y + h - ry), ('C', x + w, y + h - l, x + w - k, y + h, x + w - rx, y + h),
            ('L', x + rx, y + h), ('C', x + k, y + h, x, y + h - l, x, y + h - ry),
            ('L', x, y + ry), ('C', x, y + l, x + k, y, x + rx, y), ('Z',)]


def moved(segs, m):
    out = []
    for s in segs:
        pts = []
        for i in range(1, len(s), 2):
            pts.extend(at(m, s[i], s[i + 1]))
        out.append((s[0],) + tuple(pts))
    return out


def written(segs, places=2):
    return ' '.join(' '.join([s[0]] + [fmt(v, places) for v in s[1:]]) for s in segs)


def bounds(segs):
    """The box a path fills, by where its curves really go and not by where their handles are."""
    xs, ys = [], []
    x = y = 0.0
    for s in segs:
        if s[0] in 'ML':
            x, y = s[1], s[2]
            xs.append(x)
            ys.append(y)
        elif s[0] == 'C':
            for into, p in ((xs, (x, s[1], s[3], s[5])), (ys, (y, s[2], s[4], s[6]))):
                a = -p[0] + 3 * p[1] - 3 * p[2] + p[3]
                b = 2 * (p[0] - 2 * p[1] + p[2])
                c = p[1] - p[0]
                ts = []
                if abs(a) < 1e-12:
                    if abs(b) > 1e-12:
                        ts.append(-c / b)
                else:
                    disc = b * b - 4 * a * c
                    if disc >= 0:
                        ts += [(-b + math.sqrt(disc)) / (2 * a), (-b - math.sqrt(disc)) / (2 * a)]
                for t in ts:
                    if 0 < t < 1:
                        u = 1 - t
                        into.append(u * u * u * p[0] + 3 * u * u * t * p[1] + 3 * u * t * t * p[2] + t * t * t * p[3])
                into.append(p[3])
            x, y = s[5], s[6]
    return (min(xs), min(ys), max(xs), max(ys)) if xs else None


def join(a, b):
    if a is None or b is None:
        return a or b
    return (min(a[0], b[0]), min(a[1], b[1]), max(a[2], b[2]), max(a[3], b[3]))


def meet(a, b):
    if a is None or b is None:
        return None
    c = (max(a[0], b[0]), max(a[1], b[1]), min(a[2], b[2]), min(a[3], b[3]))
    return c if c[2] > c[0] and c[3] > c[1] else None


def holds(a, b, slack=0.01):
    return a[0] <= b[0] + slack and a[1] <= b[1] + slack and a[2] >= b[2] - slack and a[3] >= b[3] - slack


def square(segs):
    """Whether a path is one upright rectangle."""
    pts = [(s[1], s[2]) for s in segs if s[0] in 'ML']
    if any(s[0] == 'C' for s in segs) or sum(1 for s in segs if s[0] == 'M') != 1:
        return False
    if len(pts) > 1 and pts[0] == pts[-1]:
        pts = pts[:-1]
    if len(pts) != 4:
        return False
    return len({round(p[0], 3) for p in pts}) == 2 and len({round(p[1], 3) for p in pts}) == 2


# ── What a drawing is made of ────────────────────────────────────────────

class Blend:
    """A gradient: what kind, where it runs, and the colours along it."""

    def __init__(self, kind, where, m, stops, units='userSpaceOnUse', spread=None):
        self.kind, self.where, self.m, self.stops, self.units, self.spread = kind, where, m, stops, units, spread
        self.kin = {}

    def moved(self, m):
        if m not in self.kin:
            self.kin[m] = Blend(self.kind, self.where, mul(m, self.m) if self.units == 'userSpaceOnUse' else self.m, self.stops, self.units, self.spread)
        return self.kin[m]


class Clip:
    """What something is cut to: a few paths, each with its rule."""

    def __init__(self, paths):
        self.paths = paths
        self.kin = {}
        box = None
        for segs, _ in paths:
            box = join(box, bounds(segs))
        self.box = box

    def moved(self, m):
        if m not in self.kin:
            self.kin[m] = Clip([(moved(segs, m), rule) for segs, rule in self.paths])
        return self.kin[m]

    def plain(self):
        return len(self.paths) == 1 and square(self.paths[0][0])


class Piece:
    """One path as it is to be drawn: its filling, its line, and what it is cut to."""

    def __init__(self, segs, fill, stroke, width, more, clips):
        self.segs, self.fill, self.stroke, self.width, self.more, self.clips = segs, fill, stroke, width, more, clips

    def moved(self, m):
        more = dict(self.more)
        if 'stroke-dasharray' in more:
            more['stroke-dasharray'] = ' '.join(fmt(float(v) * grown(m)) for v in NUM.findall(more['stroke-dasharray']))
        return Piece(moved(self.segs, m), self.fill.moved(m) if isinstance(self.fill, Blend) else self.fill, self.stroke,
                     self.width * grown(m), more, tuple(c.moved(m) for c in self.clips))

    def box(self):
        """What of it is seen: its own box, a line's width more where it has one, less what it is cut to."""
        b = bounds(self.segs)
        if b and self.stroke:
            h = self.width / 2
            b = (b[0] - h, b[1] - h, b[2] + h, b[3] + h)
        for c in self.clips:
            b = meet(b, c.box)
        return b

    def paint(self):
        return self.fill if isinstance(self.fill, str) else ('gradient' if self.fill else None)


HANDED = ('fill', 'fill-rule', 'fill-opacity', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin',
          'stroke-miterlimit', 'stroke-opacity', 'stroke-dasharray', 'clip-rule')


def read(source):
    """A drawing in any SVG as a list of pieces, everything worked out: styles, groups, shapes, transforms, things used twice."""
    root = ET.parse(source).getroot() if isinstance(source, str) else source
    named = {el.get('id'): el for el in root.iter() if el.get('id')}

    # A stylesheet, as Illustrator writes one: classes and what they set.
    classes = {}
    for style in root.iter(SVG + 'style'):
        for sels, body in re.findall(r'([^{}]+)\{([^}]*)\}', style.text or ''):
            props = dict((k.strip(), v.strip()) for k, v in (p.split(':', 1) for p in body.split(';') if ':' in p))
            for sel in sels.split(','):
                sel = sel.strip()
                if sel.startswith('.'):
                    classes.setdefault(sel[1:], {}).update(props)

    def said(el):
        """What an element sets for itself: by attribute, by class, by style, each over the one before."""
        out = {k: v for k, v in el.attrib.items() if '}' not in k}
        for name in (el.get('class') or '').split():
            out.update(classes.get(name, {}))
        for part in (el.get('style') or '').split(';'):
            if ':' in part:
                k, v = part.split(':', 1)
                out[k.strip()] = v.strip()
        return out

    def target(value):
        m = re.fullmatch(r'url\(\s*["\']?#([^)"\']+)["\']?\s*\)', (value or '').strip())
        return named.get(m.group(1)) if m else None

    def link(el):
        ref = el.get(HREF) or el.get('href') or ''
        return named.get(ref[1:]) if ref.startswith('#') else None

    blends, clips = {}, {}

    def blend(el):
        if el not in blends:
            # A gradient may take its colours, and whatever else it does not say, from another.
            chain, seen = [el], {el}
            while link(chain[-1]) is not None and link(chain[-1]) not in seen:
                chain.append(link(chain[-1]))
                seen.add(chain[-1])
            got = {}
            for g in reversed(chain):
                got.update(said(g))
            stops = []
            for g in chain:
                for s in g:
                    if s.tag != SVG + 'stop':
                        continue
                    p = said(s)
                    off = p.get('offset', '0').strip()
                    off = float(off[:-1]) / 100 if off.endswith('%') else float(off)
                    stops.append((off, hexed(p.get('stop-color', '#000000')) or '#000000', p.get('stop-opacity', '1')))
                if stops:
                    break
            kind = el.tag.replace(SVG, '')
            keys = ('x1', 'y1', 'x2', 'y2') if kind == 'linearGradient' else ('cx', 'cy', 'r', 'fx', 'fy', 'fr')
            where = {k: got[k] for k in keys if k in got}
            blends[el] = Blend(kind, where, matrix(got.get('gradientTransform')), stops, got.get('gradientUnits', 'objectBoundingBox'), got.get('spreadMethod'))
        return blends[el]

    def clip(el, m):
        key = (el, m)
        if key not in clips:
            paths = []
            inner = mul(m, matrix(el.get('transform')))

            def take(node, mm, rule):
                p = said(node)
                mm = mul(mm, matrix(p.get('transform')))
                rule = p.get('clip-rule', rule)
                name = node.tag.replace(SVG, '')
                if name in ('g', 'clipPath'):
                    for child in node:
                        take(child, mm, rule)
                elif name == 'use':
                    to = link(node)
                    if to is not None:
                        take(to, mul(mm, shift(float(p.get('x', 0)), float(p.get('y', 0)))), rule)
                else:
                    segs = shape(node, p)
                    if segs:
                        paths.append((moved(segs, mm), rule))

            for child in el:
                take(child, inner, 'nonzero')
            clips[key] = Clip(paths)
        return clips[key]

    def shape(el, p):
        name = el.tag.replace(SVG, '')
        num = lambda k: float(NUM.match(p[k]).group()) if p.get(k) and NUM.match(p[k]) else 0.0
        if name == 'path':
            return segments(p.get('d', ''))
        if name == 'rect':
            rx, ry = p.get('rx'), p.get('ry')
            rx, ry = (num('rx') if rx else num('ry') if ry else 0.0), (num('ry') if ry else num('rx') if rx else 0.0)
            return oblong(num('x'), num('y'), num('width'), num('height'), rx, ry)
        if name == 'circle':
            return oval(num('cx'), num('cy'), num('r'), num('r'))
        if name == 'ellipse':
            return oval(num('cx'), num('cy'), num('rx'), num('ry'))
        if name == 'line':
            return [('M', num('x1'), num('y1')), ('L', num('x2'), num('y2'))]
        if name in ('polygon', 'polyline'):
            v = [float(x) for x in NUM.findall(p.get('points', ''))]
            segs = [('M' if i == 0 else 'L', v[i], v[i + 1]) for i in range(0, len(v) - 1, 2)]
            return segs + [('Z',)] if name == 'polygon' and segs else segs
        return None

    pieces = []
    skipped = set()

    def walk(el, m, state, faint, cut, deep=0):
        name = el.tag.replace(SVG, '')
        if name in ('defs', 'style', 'title', 'desc', 'metadata', 'clipPath', 'mask', 'filter', 'linearGradient', 'radialGradient', 'pattern', 'symbol') and deep:
            return
        p = said(el)
        if p.get('display') == 'none' or p.get('visibility') == 'hidden':
            return
        m = mul(m, matrix(p.get('transform')))
        state = dict(state)
        for k in HANDED:
            if k in p:
                state[k] = p[k]
        faint = faint * float(p.get('opacity', 1) or 1)
        c = target(p.get('clip-path'))
        if c is not None and c.tag == SVG + 'clipPath':
            cut = cut + (clip(c, m),)
        # Cairo draws a blended thing by way of a filter that composes two groups kept elsewhere. The groups are the drawing.
        f = target(p.get('filter'))
        if f is not None:
            feeds = [fe for fe in f if fe.tag == SVG + 'feImage' and link(fe) is not None]
            if feeds:
                feeds.sort(key=lambda fe: fe.get('result') != 'destination')
                for fe in feeds:
                    walk(link(fe), m, state, faint, cut, deep + 1)
                return
        if name in ('svg', 'g', 'a', 'switch'):
            for child in el:
                walk(child, m, state, faint, cut, deep + 1)
            return
        if name == 'use':
            to = link(el)
            if to is not None and to.tag != SVG + 'image':
                inner = mul(m, shift(float(p.get('x', 0) or 0), float(p.get('y', 0) or 0)))
                if to.tag == SVG + 'symbol':
                    for child in to:
                        walk(child, inner, state, faint, cut, deep + 1)
                else:
                    walk(to, inner, state, faint, cut, 0)
            return
        segs = shape(el, p)
        if segs is None:
            if name not in ('image', 'text'):
                skipped.add(name)
            elif name == 'text':
                skipped.add('text (outline it first)')
            return
        if not segs:
            return
        fill = state.get('fill', '#000000')
        g = target(fill)
        if g is not None:
            fill = blend(g).moved(m) if g.tag.endswith('Gradient') else None
        else:
            fill = hexed(fill)
        stroke = hexed(state.get('stroke')) if target(state.get('stroke')) is None else '#000000'
        wide = state.get('stroke-width', '1')
        wide = float(NUM.match(wide).group()) if NUM.match(wide) else 1.0
        if name in ('line', 'polyline') and not stroke:
            return
        more = {}
        if state.get('fill-rule') == 'evenodd' and fill:
            more['fill-rule'] = 'evenodd'
        for k in ('fill-opacity', 'stroke-opacity'):
            if float(state.get(k, 1) or 1) < 1:
                more[k] = fmt(float(state[k]), 3)
        if faint < 1:
            more['opacity'] = fmt(faint, 3)
        if stroke:
            for k, usual in (('stroke-linecap', 'butt'), ('stroke-linejoin', 'miter'), ('stroke-miterlimit', '4')):
                if state.get(k) and state[k] != usual:
                    more[k] = state[k]
            if state.get('stroke-dasharray', 'none') != 'none':
                more['stroke-dasharray'] = state['stroke-dasharray']
        if (not fill or more.get('fill-opacity') == '0') and (not stroke or wide <= 0 or more.get('stroke-opacity') == '0'):
            return
        if more.get('opacity') == '0':
            return
        piece = Piece(moved(segs, m), fill, stroke if wide > 0 else None, wide, more, cut)
        if 'stroke-dasharray' in more:
            more['stroke-dasharray'] = ' '.join(fmt(float(v) * grown(m)) for v in NUM.findall(more['stroke-dasharray']))
        piece.width = wide * grown(m)
        pieces.append(piece)

    walk(root, SAME, {}, 1.0, (), 0)
    if skipped:
        print('   left out: ' + ', '.join(sorted(skipped)), file=sys.stderr)
    return pieces


def trimmed(pieces):
    """Without what is there only for the page: the sheet of white a board is drawn on, and clips that cut nothing."""
    out = []
    for p in pieces:
        b = bounds(p.segs)
        if b is None:
            continue
        clips = tuple(c for c in p.clips if not (c.plain() and c.box and holds(c.box, b)))
        if any(c.box is None or meet(b, c.box) is None for c in clips):
            continue   # cut away altogether
        out.append(Piece(p.segs, p.fill, p.stroke, p.width, p.more, clips))
    while len(out) > 1:
        first, rest = out[0], None
        for p in out[1:]:
            rest = join(rest, p.box())
        white = isinstance(first.fill, str) and all(int(first.fill[i:i + 2], 16) >= 250 for i in (1, 3, 5))
        if white and not first.stroke and square(first.segs) and rest and holds(bounds(first.segs), rest):
            out = out[1:]
        else:
            break
    return out


def placed(pieces, x, y, w=None, h=None):
    """Pieces made the size asked, by width or by height, with their top left corner put there."""
    box = None
    for p in pieces:
        box = join(box, p.box())
    k = w / (box[2] - box[0]) if w else h / (box[3] - box[1])
    m = mul(shift(x, y), mul(size(k), shift(-box[0], -box[1])))
    return [p.moved(m) for p in pieces]


def tinted(pieces, colours):
    """The same pieces with some colours changed for others."""
    low = {k.lower(): v for k, v in colours.items()}
    out = []
    for p in pieces:
        fill = low.get(p.fill, p.fill) if isinstance(p.fill, str) else p.fill
        out.append(Piece(p.segs, fill, low.get(p.stroke, p.stroke) if p.stroke else None, p.width, p.more, p.clips))
    return out


def plain(pieces, note=None):
    """The pieces as one plain SVG: drawn tight, a thousand along the longer side."""
    box = None
    for p in pieces:
        box = join(box, p.box())
    if box is None:
        raise ValueError('nothing is drawn')
    k = SIDE / max(box[2] - box[0], box[3] - box[1])
    m = mul(size(k), shift(-box[0], -box[1]))
    pieces = [p.moved(m) for p in pieces]
    w, h = (box[2] - box[0]) * k, (box[3] - box[1]) * k

    blends, clips = [], []

    def name(thing, things, letter):
        if thing not in things:
            things.append(thing)
        return '%s%d' % (letter, things.index(thing))

    body = []
    for p in pieces:
        a = [('d', written(p.segs))]
        if isinstance(p.fill, Blend):
            a.append(('fill', 'url(#%s)' % name(p.fill, blends, 'g')))
        else:
            a.append(('fill', p.fill or 'none'))
        if p.stroke:
            a += [('stroke', p.stroke), ('stroke-width', fmt(p.width))]
        a += sorted(p.more.items())
        line = '<path%s/>' % ''.join(' %s="%s"' % kv for kv in a)
        for c in reversed(p.clips):
            line = '<g clip-path="url(#%s)">%s</g>' % (name(c, clips, 'c'), line)
        body.append(line)

    defs = []
    for i, c in enumerate(clips):
        defs.append('<clipPath id="c%d">%s</clipPath>' % (i, ''.join(
            '<path d="%s"%s/>' % (written(segs), ' clip-rule="evenodd"' if rule == 'evenodd' else '') for segs, rule in c.paths)))
    for i, g in enumerate(blends):
        a = [('id', 'g%d' % i), ('gradientUnits', g.units)] + sorted(g.where.items())
        if g.spread:
            a.append(('spreadMethod', g.spread))
        if g.m != SAME:
            a.append(('gradientTransform', 'matrix(%s)' % ' '.join(('%.6g' % v) for v in g.m)))
        defs.append('<%s%s>%s</%s>' % (g.kind, ''.join(' %s="%s"' % kv for kv in a), ''.join(
            '<stop offset="%s" stop-color="%s"%s/>' % (fmt(o, 4), c, '' if float(op) >= 1 else ' stop-opacity="%s"' % op) for o, c, op in g.stops), g.kind))

    lines = ['<?xml version="1.0" encoding="UTF-8"?>']
    if note:
        lines.append('<!-- %s -->' % note.replace('--', '-'))
    lines.append('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 %s %s">' % (fmt(w), fmt(h)))
    if defs:
        lines += ['<defs>'] + defs + ['</defs>']
    lines += body + ['</svg>', '']
    return '\n'.join(lines)


def tidied(source, note=None):
    """Any SVG as a plain one. What is already plain comes back as it was."""
    return plain(trimmed(read(source)), note)


# ── Out of Ben's files ───────────────────────────────────────────────────

def page(pdf, number=1, crop=None):
    """A page of an Illustrator file, or the part of it inside (x, y, width, height) in points, as pieces."""
    if not os.path.exists(pdf):
        raise FileNotFoundError(pdf)
    with tempfile.TemporaryDirectory() as tmp:
        out = os.path.join(tmp, 'page.svg')
        cmd = ['pdftocairo', '-svg', '-f', str(number), '-l', str(number)]
        if crop:
            cmd += ['-x', str(int(crop[0])), '-y', str(int(crop[1])), '-W', str(int(crop[2])), '-H', str(int(crop[3]))]
        subprocess.run(cmd + [pdf, out], check=True, capture_output=True)
        return trimmed(read(out))


SETTER = r'''
import CoreText
import Foundation
let a = CommandLine.arguments
let font = CTFontCreateWithName(a[1] as CFString, 1000, nil)
let text = NSAttributedString(string: a[2], attributes: [
  NSAttributedString.Key(kCTFontAttributeName as String): font,
  NSAttributedString.Key(kCTKernAttributeName as String): NSNumber(value: Double(a[3])!)])
let line = CTLineCreateWithAttributedString(text)
print("name \(CTFontCopyPostScriptName(font)) cap \(CTFontGetCapHeight(font))")
for run in CTLineGetGlyphRuns(line) as! [CTRun] {
  let n = CTRunGetGlyphCount(run)
  var glyphs = [CGGlyph](repeating: 0, count: n)
  var spots = [CGPoint](repeating: .zero, count: n)
  CTRunGetGlyphs(run, CFRangeMake(0, 0), &glyphs)
  CTRunGetPositions(run, CFRangeMake(0, 0), &spots)
  let f = (CTRunGetAttributes(run) as NSDictionary)[kCTFontAttributeName as String] as! CTFont
  for i in 0..<n {
    var d = ""
    if let path = CTFontCreatePathForGlyph(f, glyphs[i], nil) {
      path.applyWithBlock { e in
        let p = e.pointee.points
        let x = spots[i].x
        switch e.pointee.type {
        case .moveToPoint: d += "M \(p[0].x + x) \(-p[0].y) "
        case .addLineToPoint: d += "L \(p[0].x + x) \(-p[0].y) "
        case .addQuadCurveToPoint: d += "Q \(p[0].x + x) \(-p[0].y) \(p[1].x + x) \(-p[1].y) "
        case .addCurveToPoint: d += "C \(p[0].x + x) \(-p[0].y) \(p[1].x + x) \(-p[1].y) \(p[2].x + x) \(-p[2].y) "
        case .closeSubpath: d += "Z "
        @unknown default: break
        }
      }
    }
    print("glyph \(d)")
  }
}
'''


def set_in(face, text, track=0.0, colour='#000000'):
    """A word in one of the Mac's typefaces (by its PostScript name), as outlines a thousand to the em, each letter a piece. `track` is the room added after every letter, in thousandths of an em."""
    with tempfile.TemporaryDirectory() as tmp:
        src = os.path.join(tmp, 'set.swift')
        open(src, 'w').write(SETTER)
        got = subprocess.run(['swift', src, face, text, str(track)], check=True, capture_output=True, text=True).stdout.splitlines()
    if not got or face not in got[0]:
        raise ValueError('%s is not on this Mac: it came back as %s' % (face, got[:1]))
    return [Piece(segments(line[6:]), colour, None, 0.0, {}, ()) for line in got[1:] if line.startswith('glyph ') and line[6:].strip()]


def drawn(d, fill, m=SAME, **more):
    """A piece from path data written by hand."""
    return Piece(moved(segments(d), m), fill, None, 0.0, dict(more), ())


def sketched(name):
    """A mark of the store's, out of the sketch library."""
    return trimmed(read(os.path.join(SKETCHED, name)))


_sheets = {}


def cut(pdf, x, y, w, h):
    """What of a one-sheet file lies wholly inside a box, in points from its top left: one drawing among many on a sheet."""
    if pdf not in _sheets:
        _sheets[pdf] = page(pdf, 1)
    box = (x, y, x + w, y + h)
    return [p for p in _sheets[pdf] if p.box() and holds(box, p.box())]


# ── The marks ────────────────────────────────────────────────────────────

def only(pieces, *numbers):
    return [pieces[i] for i in numbers]


def less(pieces, *numbers):
    return [p for i, p in enumerate(pieces) if i not in numbers]


def filled(pieces, *colours):
    """Only the pieces filled with these colours."""
    want = {c.lower() for c in colours}
    return [p for p in pieces if p.fill in want]


ART = {}


def art(name, note):
    """Lists a mark: what to call it, where it is from in a line, and how it is made."""
    def keep(make):
        ART[name] = (note, make)
        return make
    return keep


# Two to a brand: its symbol, then its name as it is drawn. In the order of Ben's list.

@art('symbol-1', 'Symbol, the sign: a ring with a line through it. Drawn here to its measure on the canvas (symboltheory_1a.ai), where it will not come off as a shape.')
def _():
    ring = Piece(oval(0, 0, 338.5, 338.5) + oval(0, 0, 282.5, 282.5), '#000000', None, 0.0, {'fill-rule': 'evenodd'}, ())
    return [ring, Piece(oblong(-28, -466, 56, 932), '#000000', None, 0.0, {}, ())]


@art('symbol-2', 'Symbol, the word. It is live type on the canvas (symboltheory_1a.ai): Futura Bold, set here again with each letter where it stands there.')
def _():
    lefts = (0, 527.4, 1170.1, 2158.6, 2751.7, 3627.6)
    return [p.moved(shift(x - p.box()[0], 0)) for p, x in zip(set_in('Futura-Bold', 'SYMBOL'), lefts)]


@art('listen-public-1', 'Listen Public, the symbol. From "portfolio 2026/pieratt logos all.ai", board 53.')
def _():
    return page(BOARDS, 53)


@art('listen-public-2', 'Listen Public, the symbol in its ring beside the name, laid out as the portfolio shows it. The ring is "Mark/ListenPublic/SVG/listenpublic_logo.svg"; the words are from "Mark/listenpublic_sep_final_brand_3.ai", where they stand on two lines.')
def _():
    ring = placed(trimmed(read(LISTEN)), 0, 0, w=1000)
    words = tinted(page(LISTEN_SHEET, 1, (8150, 6470, 370, 300)), {'#000000': '#231f20'})
    listen, public = words[:6], words[6:12]
    box = lambda ps: (min(p.box()[0] for p in ps), min(p.box()[1] for p in ps), max(p.box()[2] for p in ps), max(p.box()[3] for p in ps))
    top, foot = listen[0].box()[1], listen[0].box()[3]      # the L stands from the line to the height of a capital
    cap = foot - top
    k = 390 / cap                                           # a capital is 0.39 of the ring
    m = mul(shift(1217, 695), mul(size(k), shift(-listen[0].box()[0], -foot)))
    listen = [p.moved(m) for p in listen]
    # The second word comes up onto the first one's line, 0.41 of a capital after it.
    m = mul(shift(box(listen)[2] + 0.41 * 390, 695), mul(size(k), shift(-public[0].box()[0], -public[0].box()[3])))
    return ring + listen + [p.moved(m) for p in public]


@art('electric-objects-1', 'Electric Objects, the symbol. From "portfolio 2026/pieratt logos all.ai", board 186.')
def _():
    return page(BOARDS, 186)


@art('electric-objects-2', 'Electric Objects, the symbol over the name. From "portfolio 2026/pieratt logos all.ai", board 185.')
def _():
    return page(BOARDS, 185)


@art('this-1', 'This., the T of its app icon, with the hard shadow it has there (the first two pieces). From "portfolio 2026/pieratt logos all 3.ai", board 62, less the tile it sits on.')
def _():
    return only(page(SQUARES, 62), 2, 3, 4, 5)


@art('this-2', 'This., the word. From "portfolio 2026/pieratt logos all.ai", board 77.')
def _():
    return page(BOARDS, 77)


@art('svpply-1', 'Svpply, the SV of its app icon. From "portfolio 2026/pieratt logos all 3.ai", board 65: the two letters, drawn white on a black tile there and black here.')
def _():
    return tinted(only(page(SQUARES, 65), 1, 2), {'#ffffff': '#000000'})


@art('svpply-2', 'Svpply, the word. From "portfolio 2026/pieratt logos all 3.ai", board 68: drawn white on a black bar there and black here.')
def _():
    return tinted(filled(page(SQUARES, 68), '#ffffff'), {'#ffffff': '#000000'})


@art('zora-1', 'Zora, the orb. From "portfolio 2026/pieratt logos all.ai", board 5.')
def _():
    return page(BOARDS, 5)


@art('zora-2', 'Zora, the word with its orb (letterforms by Joshua Kaplan). From "portfolio 2026/pieratt logos all.ai", board 45.')
def _():
    return page(BOARDS, 45)


@art('dai-1', 'Dai, the sign. From "portfolio 2026/pieratt logos all.ai", board 26.')
def _():
    return page(BOARDS, 26)


@art('dai-2', 'Dai, the Accepted Here badge. From "portfolio 2026/pieratt logos all.ai", board 174.')
def _():
    return page(BOARDS, 174)


@art('pye-1', 'Pye, the shield. From "portfolio 2026/pieratt logos all.ai", board 21.')
def _():
    return page(BOARDS, 21)


@art('pye-2', 'Pye, the word, its Y the shield. From "portfolio 2026/pieratt logos all.ai", board 22.')
def _():
    return page(BOARDS, 22)


@art('new-sounds-1', 'New Sounds, the symbol in pink and violet. From "portfolio 2026/pieratt logos all 3.ai", board 39.')
def _():
    return page(SQUARES, 39)


@art('new-sounds-2', 'New Sounds, the name with the symbol in blue and green. From "portfolio 2026/pieratt logos all.ai", board 95.')
def _():
    return page(BOARDS, 95)


@art('hessian-1', 'Hessian, the H. From "portfolio 2026/pieratt logos all 3.ai", board 46.')
def _():
    return page(SQUARES, 46)


@art('hessian-2', 'Hessian, the H on its line over the name. No drawing of it is left, only a picture (pieratt.com, public/img/pieratt-logo-hessian-b.jpg): the H is board 46 again, and the line and the letters (Futura Bold) are put where the picture has them.')
def _():
    navy = '#241538'
    h = placed(page(SQUARES, 46), 580, 292, w=440)
    rule = Piece(oblong(459, 747, 438, 22), navy, None, 0.0, {}, ())
    k = 86 / 754.0   # a capital of Futura Bold is 754 thousandths of its size, and 86 high in the picture
    lefts = (459, 576, 661, 757, 848, 903, 1025)
    letters = [p.moved(mul(shift(x, 900), mul(size(k), shift(-p.box()[0], 0)))) for p, x in zip(set_in('Futura-Bold', 'HESSIAN', colour=navy), lefts)]
    return [rule] + h + letters


@art('caldera-1', 'Caldera, the symbol. From "portfolio 2026/pieratt logos all.ai", board 177.')
def _():
    return page(BOARDS, 177)


@art('caldera-2', 'Caldera, the symbol over the name. From "portfolio 2026/pieratt logos all.ai", board 178.')
def _():
    return page(BOARDS, 178)


@art('ten-thousand-1', 'Ten Thousand, the X under its bar. No drawing of it is left, only a picture (pieratt.com, public/img/pieratt-logo-tenthousand-a.jpg): drawn here to its measure there.')
def _():
    s, t = 1000.0, 130.5   # the X fills a square, and each of its strokes is this far to either side of the diagonal
    x = ('M 0 0 L {t} 0 L {h} {a} L {st} 0 L {s} 0 L {s} {t} L {b} {h} L {s} {st} L {s} {s} L {st} {s} L {h} {b} L {t} {s} L 0 {s} L 0 {st} L {a} {h} L 0 {t} Z'
         .format(s=s, t=t, h=s / 2, a=s / 2 - t, b=s / 2 + t, st=s - t))
    return [Piece(oblong(0, -369.5, s, 151), '#000000', None, 0.0, {}, ()), drawn(x, '#000000')]


@art('ten-thousand-2', 'Ten Thousand, the number under its bar. From "portfolio 2026/pieratt logos all 3.ai", board 69.')
def _():
    return page(SQUARES, 69)


MADE = re.compile(r' Made by tools/brandmaker-art\.py \(([0-9a-f]{8})\)\. -->')


def seal(text):
    """A few letters that change if the drawing does."""
    return hashlib.sha1(text.encode()).hexdigest()[:8]


def ours(path):
    """Whether the file there is one this tool made, and nobody has changed since."""
    lines = open(path).read().split('\n')
    said = MADE.search(lines[1]) if len(lines) > 1 else None
    return bool(said) and said.group(1) == seal('\n'.join(lines[:1] + lines[2:]))


# The store: what is for sale on pre-brand.com, one mark each. Their names are set in type, not drawn.

@art('rolling-flowers-1', 'Rolling Flowers (by Joshua Kaplan), for sale on pre-brand.com. From the sketch library, "marks/pre-brand-store/pb-store-1d-grid-002.svg".')
def _():
    return sketched('pb-store-1d-grid-002.svg')


@art('library-1', 'LibraryFM, for sale on pre-brand.com. From the sketch library, "marks/pre-brand-store/pb-store-1b-2-020.svg": only what is white there, and black here.')
def _():
    return tinted(filled(sketched('pb-store-1b-2-020.svg'), '#ffffff'), {'#ffffff': '#000000'})


@art('good-damn-1', 'Good Damn!, for sale on pre-brand.com. From the sketch library, "marks/pre-brand-store/pb-store-1b-087.svg", less the tile it sits on.')
def _():
    return less(sketched('pb-store-1b-087.svg'), 0)


@art('thanks-bud-1', 'Thanks Bud, for sale on pre-brand.com. From the sketch library, "marks/pre-brand-store/pb-store-1b-082.svg".')
def _():
    return sketched('pb-store-1b-082.svg')


@art('artcorp-1', 'ArtCorp, for sale on pre-brand.com: a triangle. Drawn here, as the store shows it; no file has it.')
def _():
    return [drawn('M 0 0 L 89 19 L 16 63 Z', '#181bc5')]


@art('you-always-look-good-1', 'You Always Look Good, for sale on pre-brand.com: a Y. Set here in Didot, as near as this Mac comes to the store\'s picture; no file has it.')
def _():
    return set_in('Didot', 'Y')


@art('morning-grid-1', 'Morning Grid, for sale on pre-brand.com. From the sketch library, "marks/pre-brand-store/pb-store-1f-027.svg".')
def _():
    return sketched('pb-store-1f-027.svg')


# Ben's ideas for the store, off his sheet of them (pre-brand-ideas.ai): the row of six, left to right, then the
# four more in the pattern beside it. None has a name there; the names here are only what each one shows.

@art('rosette-1', 'An idea for the store: a scalloped disc, rayed. From "pre-brand-ideas.ai", the first of the row of six.')
def _():
    return cut(IDEAS, 1780, 4530, 380, 380)


@art('tide-1', 'An idea for the store: a square, dark over pale, parted by a wave. From "pre-brand-ideas.ai", the second of the row of six.')
def _():
    return cut(IDEAS, 2465, 4585, 320, 320)


@art('cluster-1', 'An idea for the store: six spheres in a cluster. From "pre-brand-ideas.ai", the third of the row of six.')
def _():
    return cut(IDEAS, 3145, 4530, 415, 440)


@art('wave-1', 'An idea for the store: a wave in a frame. From "pre-brand-ideas.ai", the fourth of the row of six.')
def _():
    return cut(IDEAS, 3845, 4590, 310, 300)


@art('sunrise-1', 'An idea for the store: a sun and five rays in a diamond. From "pre-brand-ideas.ai", the fifth of the row of six.')
def _():
    return cut(IDEAS, 4420, 4540, 370, 370)


@art('pyramids-1', 'An idea for the store: three pyramids making a triangle. From "pre-brand-ideas.ai", the last of the row of six.')
def _():
    return cut(IDEAS, 5070, 4550, 320, 365)


@art('rose-1', 'An idea for the store: a rose, red and green under a black bud. From "pre-brand-ideas.ai", one of the pattern.')
def _():
    return cut(IDEAS, 11325, 6725, 212, 282)


@art('swirl-1', 'An idea for the store: a rose in one line. From "pre-brand-ideas.ai", one of the pattern.')
def _():
    return cut(IDEAS, 10773, 7308, 212, 222)


@art('yin-yang-1', 'An idea for the store: a disc in two halves, a square eye and a round one. From "pre-brand-ideas.ai", one of the pattern (it is there turned an eighth, too).')
def _():
    return cut(IDEAS, 11130, 7693, 204, 204)


@art('ball-1', 'An idea for the store: a ball of three lobes. From "pre-brand-ideas.ai", one of the pattern.')
def _():
    return cut(IDEAS, 10468, 7608, 224, 224)


def listed(pieces):
    for i, p in enumerate(pieces):
        b = p.box()
        print('   %3d  %-9s %s%s  %s  %d segs%s' % (
            i, p.paint() or 'none', ('line %s %s  ' % (p.stroke, fmt(p.width))) if p.stroke else '',
            ' '.join('%s=%s' % kv for kv in sorted(p.more.items())),
            ' '.join(fmt(v, 1) for v in b) if b else '-', len(p.segs), '  clipped x%d' % len(p.clips) if p.clips else ''))


def main(argv):
    see = '--see' in argv
    argv = [a for a in argv if a != '--see']
    os.makedirs(OUT, exist_ok=True)
    if argv[:1] == ['--from']:
        src, name = argv[1], argv[2]
        pieces = trimmed(read(src))
        if see:
            listed(pieces)
        text = plain(pieces, 'Put in from %s by tools/brandmaker-art.py.' % os.path.basename(src))
        open(os.path.join(OUT, name + '.svg'), 'w').write(text)
        print('%-20s %6d bytes  from %s' % (name, len(text), src))
        return
    for name in (argv or list(ART)):
        note, make = ART[name]
        path = os.path.join(OUT, name + '.svg')
        if not argv and os.path.exists(path) and not ours(path):
            print('%-20s kept as it is: the file there was not made here, or was changed since' % name)
            continue
        try:
            pieces = make()
        except Exception as why:
            # Run for everything, one that cannot be cut again (its file has moved, say) does not stop the rest.
            if argv:
                raise
            print('%-20s not cut again, and kept as it is: %s' % (name, str(why).splitlines()[0][:120]))
            continue
        if see:
            listed(pieces)
        text = plain(pieces, '%s Made by tools/brandmaker-art.py (%s).' % (note, seal(plain(pieces))))
        open(path, 'w').write(text)
        print('%-20s %6d bytes  %d pieces' % (name, len(text), len(pieces)))


if __name__ == '__main__':
    main(sys.argv[1:])
