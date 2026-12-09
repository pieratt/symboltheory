"""
Makes the Brandmaker's marks from the art in brandmaker/art.

  python3 -I tools/brandmaker-marks.py

It reads the files listed below and writes brandmaker/v9/marks.ts. (The marks.ts of the
earlier drafts, brandmaker/v1 to v8, were written by this tool as it stood then, and are
left alone.)

The art is one SVG to a mark, put there by tools/brandmaker-art.py, which cuts it out of the
Illustrator files it was drawn in. A file can as well be changed for any other SVG, saved
from Illustrator as it comes: it is read through that tool's own reader, so shapes, groups,
styles and transforms are all understood. Only type has to be made outlines first.

Each mark is kept twice.

As drawn, no piece carries a colour of its own. The few colours a mark is made of are
counted, heaviest first, and every piece reads its colour from one of them
(--bm-<id>-k0, --bm-<id>-k1 and so on), so that a palette can repaint the drawing. A
gradient keeps only the stops it turns at, and they read from the same colours.

In one ink a piece is either the ink (currentColor) or a hole the ground shows through
(--bm-under): white is always a hole, and a piece painted on top of a piece of another
colour is the other of what that one is, so a face drawn on a disc is cut out of it and
does not vanish into it. A mark that is one shape in several colours says so (solid),
and is then the ink all through.

A mark is added by putting its file in brandmaker/art, adding a line to MARKS, and running
this again.
"""
import importlib.util, math, os, re, sys
import xml.etree.ElementTree as ET

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ART = os.path.join(HERE, 'brandmaker', 'art')
OUT = os.path.join(HERE, 'brandmaker', 'v12', 'marks.ts')
SVG = '{http://www.w3.org/2000/svg}'
KEYS = 4      # a gradient keeps at most this many of its stops; the files' have a hundred and more
BEND = 9.0    # and only those where its colour turns by more than this
NEAR = 26.0   # colours closer than this are one colour of the mark
MOST = 6      # a mark has at most this many colours of its own; any others take the nearest

# The reader is the art tool's, which is a file beside this one and not a module on any path.
_reader = importlib.util.spec_from_file_location('brandmaker_art', os.path.join(HERE, 'tools', 'brandmaker-art.py'))
reader = importlib.util.module_from_spec(_reader)
_reader.loader.exec_module(reader)

# What a line may say besides which mark it is (its file is brandmaker/art/<id>.svg):
#   drop: the drawn pieces to leave out, counted from 0
#   only: keep only the pieces filled with these colours
#   paint: colours to change before anything else
#   keep: colours the one-ink drawing keeps as they are
#   shade: pieces that are only there as drawn, and left out of the one-ink drawing: a shadow
#   solid: in one ink it is the ink all through, white and all, with nothing cut out of it

# The twelve that shipped, two marks each: the symbol, then the name as it is drawn. In Ben's order.
# After them the store's, one mark each: the Pre-Brand marks, then the ideas off his sheet of them.
MARKS = [
    dict(id='symbol-1'),
    dict(id='symbol-2'),
    dict(id='listen-public-1'),
    dict(id='listen-public-2'),
    dict(id='electric-objects-1'),
    dict(id='electric-objects-2'),
    # The first two pieces are the letter's shadow.
    dict(id='this-1', shade=[0, 1]),
    dict(id='this-2'),
    dict(id='svpply-1'),
    dict(id='svpply-2'),
    dict(id='zora-1'),
    dict(id='zora-2'),
    dict(id='dai-1'),
    dict(id='dai-2'),
    dict(id='pye-1'),
    dict(id='pye-2'),
    dict(id='new-sounds-1'),
    dict(id='new-sounds-2'),
    # Its bar keeps its colour in one ink, or the H closes up.
    dict(id='hessian-1', keep=['#f0dd1e']),
    dict(id='hessian-2', keep=['#f0dd1e']),
    dict(id='caldera-1'),
    dict(id='caldera-2'),
    dict(id='ten-thousand-1'),
    dict(id='ten-thousand-2'),

    # The store: one mark each, for their names are set in type. First what is for sale on pre-brand.com.
    dict(id='rolling-flowers-1'),
    dict(id='library-1'),
    # Its tear keeps its colour in one ink.
    dict(id='good-damn-1', keep=['#27aae1']),
    dict(id='thanks-bud-1'),
    dict(id='artcorp-1'),
    dict(id='you-always-look-good-1'),
    dict(id='morning-grid-1'),
    # Then Ben's ideas off his sheet (pre-brand-ideas.ai): the row of six, then the four more in its pattern.
    # The store shows five of the ten (brands.ts); the other five are ready.
    dict(id='rosette-1'),
    # In one ink it is the dark half alone: the pale half is only there as drawn.
    dict(id='tide-1', shade=[1]),
    dict(id='cluster-1'),
    dict(id='wave-1'),
    # In one ink every other ray is left out (the green and the orange), so that the rays still read.
    dict(id='sunrise-1', shade=[2, 3]),
    # Each pyramid is one triangle with two faces painted on it: in one ink it is the triangle.
    dict(id='pyramids-1', solid=True),
    dict(id='rose-1'),
    dict(id='swirl-1'),
    dict(id='yin-yang-1'),
    dict(id='ball-1'),
]

NUM = re.compile(r'-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?')


def hexed(colour):
    """A colour as six lower-case hex digits, or None for none, a gradient, or something else."""
    c = (colour or '').strip().lower()
    if re.fullmatch(r'#[0-9a-f]{3}', c):
        c = '#' + ''.join(ch * 2 for ch in c[1:])
    if re.fullmatch(r'#[0-9a-f]{6}', c):
        return c
    return {'black': '#000000', 'white': '#ffffff'}.get(c)


def rgb(h):
    return tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))


def apart(a, b):
    return math.dist(rgb(a), rgb(b))


def is_white(colour):
    h = hexed(colour)
    return bool(h) and all(v >= 245 for v in rgb(h))


def box_of(d):
    """The box round a path. Plain art is absolute M, L, C and Z only, so every pair is a point."""
    if re.search(r'[HhVvAaSsQqTtmlc]', d):
        raise ValueError('a path command this tool does not measure: ' + d[:60])
    n = [float(x) for x in NUM.findall(d)]
    xs, ys = n[0::2], n[1::2]
    return (min(xs), min(ys), max(xs), max(ys)) if xs else None


def meet(a, b):
    if a is None or b is None:
        return a or b
    return (max(a[0], b[0]), max(a[1], b[1]), min(a[2], b[2]), min(a[3], b[3]))


def area(b):
    return max(0.0, b[2] - b[0]) * max(0.0, b[3] - b[1]) if b else 0.0


def fmt(x):
    return ('%.2f' % x).rstrip('0').rstrip('.')


def turns(stops):
    """Which of a gradient's stops it turns at: the two ends, and the worst of what a straight run between kept ones misses."""
    if len(stops) <= 2:
        return list(range(len(stops)))
    kept = [0, len(stops) - 1]
    while len(kept) < KEYS:
        worst, at = BEND, None
        for a, b in zip(kept, kept[1:]):
            (oa, ca, _), (ob, cb, _) = stops[a], stops[b]
            for i in range(a + 1, b):
                o, c, _ = stops[i]
                t = (o - oa) / (ob - oa) if ob > oa else 0.0
                run = tuple(x + (y - x) * t for x, y in zip(rgb(ca), rgb(cb)))
                miss = math.dist(run, rgb(c))
                if miss > worst:
                    worst, at = miss, i
        if at is None:
            break
        kept = sorted(kept + [at])
    return kept


def convert(spec):
    src = spec['id'] + '.svg'
    # Through the art tool's reader, so that a file saved straight from Illustrator is as good as a plain one.
    root = ET.fromstring(reader.tidied(os.path.join(ART, src)))
    view = tuple(float(x) for x in root.get('viewBox').split())
    seen = (view[0], view[1], view[0] + view[2], view[1] + view[3])
    paint = {k.lower(): v for k, v in spec.get('paint', {}).items()}
    keep = {k.lower() for k in spec.get('keep', [])}
    only = {k.lower() for k in spec.get('only', [])} or None
    drop = set(spec.get('drop', []))
    shade = set(spec.get('shade', []))
    solid = bool(spec.get('solid'))
    mid = spec['id']

    defs = [el for el in root if el.tag == SVG + 'defs']
    drawn = [el for el in root if el.tag not in (SVG + 'defs', SVG + 'title')]
    drawn = [el for i, el in enumerate(drawn) if i not in drop]
    if only:
        drawn = [el for el in drawn if (hexed(el.get('fill')) or '') in only]

    grads, clips = {}, {}
    for d in defs:
        for el in d:
            if el.tag.endswith('Gradient'):
                grads[el.get('id')] = el
            elif el.tag == SVG + 'clipPath':
                clips[el.get('id')] = el

    def ref(value):
        m = re.fullmatch(r'url\(#([^)]+)\)', (value or '').strip())
        return m.group(1) if m else None

    def clip_box(cid):
        b = None
        for p in clips[cid]:
            pb = box_of(p.get('d'))
            b = pb if b is None else (min(b[0], pb[0]), min(b[1], pb[1]), max(b[2], pb[2]), max(b[3], pb[3]))
        return b

    held = {}

    def stops_of(gid):
        """The stops a gradient keeps: (offset, colour, opacity), only where it turns."""
        if gid not in held:
            every = []
            for s in grads[gid]:
                c = hexed(s.get('stop-color'))
                if c:
                    every.append((float(s.get('offset') or 0), paint.get(c, c), s.get('stop-opacity') or '1'))
            held[gid] = [every[i] for i in turns(every)]
        return held[gid]

    # What it is made of, and how much of each.
    weights = {}
    used = dict(grads=set(), clips=set())
    bounds = [None]

    def note(colour, w):
        h = hexed(colour)
        if h:
            weights[h] = weights.get(h, 0.0) + max(w, 0.0)

    def weigh(el, clip):
        cid = ref(el.get('clip-path'))
        if cid:
            used['clips'].add(cid)
            clip = meet(clip, clip_box(cid))
        if el.tag == SVG + 'g':
            for child in el:
                weigh(child, clip)
            return
        if el.tag != SVG + 'path':
            raise ValueError('%s: a %s, which this tool does not know' % (src, el.tag))
        b = meet(meet(box_of(el.get('d')), clip), seen)
        if b and b[2] > b[0] and b[3] > b[1]:
            o = bounds[0]
            bounds[0] = b if o is None else (min(o[0], b[0]), min(o[1], b[1]), max(o[2], b[2]), max(o[3], b[3]))
        fill = el.get('fill')
        fill = paint.get((hexed(fill) or ''), fill)
        gid = ref(fill)
        if gid:
            used['grads'].add(gid)
            st = stops_of(gid)
            for _, c, _ in st:
                note(c, area(b) / len(st))
        elif fill is None:
            note('#000000', area(b))
        elif fill != 'none':
            note(fill, area(b))
        stroke = el.get('stroke')
        if stroke and stroke != 'none':
            width = float(el.get('stroke-width') or 1)
            note(paint.get((hexed(stroke) or ''), stroke), width * 2 * math.hypot(b[2] - b[0], b[3] - b[1]) if b else 0)

    for el in drawn:
        weigh(el, None)

    # Its own few colours, heaviest first. One close to a heavier one is that one.
    slots, slot_of = [], {}
    for h, w in sorted(weights.items(), key=lambda kv: -kv[1]):
        for i, s in enumerate(slots):
            if apart(s[0], h) < NEAR:
                s[1] += w
                slot_of[h] = i
                break
        else:
            if len(slots) < MOST:
                slots.append([h, w])
                slot_of[h] = len(slots) - 1
            else:
                slot_of[h] = min(range(len(slots)), key=lambda i: apart(slots[i][0], h))
                slots[slot_of[h]][1] += w
    if not slots:
        slots.append(['#000000', 1.0])
    # Taking others in may have changed which is heaviest.
    order = sorted(range(len(slots)), key=lambda i: -slots[i][1])
    slots = [slots[i] for i in order]
    slot_of = {h: order.index(i) for h, i in slot_of.items()}

    def read(colour):
        """The colour a piece reads: one of the mark's own, by name, with what it was as a fallback."""
        h = hexed(colour)
        if h not in slot_of:
            slot_of[h] = min(range(len(slots)), key=lambda i: apart(slots[i][0], h))
        return 'var(--bm-%s-k%d,%s)' % (mid, slot_of[h], slots[slot_of[h]][0])

    # One ink: which pieces are the ink and which are holes in it.
    kinds, laid, kept = {}, [], set()

    def colour_of(el, name):
        v = el.get(name)
        if v is None:
            return '#000000' if name == 'fill' else None
        v = paint.get((hexed(v) or ''), v)
        return None if v == 'none' else (hexed(v) or v)

    def other(kind):
        return 'under' if kind == 'ink' else 'ink'

    def decide(el, clip):
        cid = ref(el.get('clip-path'))
        if cid:
            clip = meet(clip, clip_box(cid))
        if el.tag == SVG + 'g':
            for child in el:
                decide(child, clip)
            return
        b = meet(meet(box_of(el.get('d')), clip), seen)
        fill, stroke = colour_of(el, 'fill'), colour_of(el, 'stroke')
        key = fill or stroke
        if key in keep:
            kinds[id(el)] = ('keep', 'keep')
            return
        if solid:
            kind = 'ink'
        elif key and is_white(key):
            kind = 'under'
        else:
            kind = 'ink'
            for pb, pkey, pkind, filled in reversed(laid):
                # Only something filled can be painted on; a line has nothing inside it.
                if filled and area(b) and area(meet(b, pb)) >= 0.9 * area(b):
                    kind = pkind if pkey == key else other(pkind)
                    break
        line = kind
        if fill and stroke and stroke != fill and not solid:
            line = 'under' if is_white(stroke) else other(kind)
        kinds[id(el)] = (kind, line)
        if b and key:
            laid.append((b, key, kind, bool(fill)))

    for el in drawn:
        decide(el, None)

    ids = {}
    for i, cid in enumerate(sorted(used['clips'])):
        ids[cid] = 'c%d' % i
    for i, gid in enumerate(sorted(used['grads'])):
        ids[gid] = 'g%d' % i

    def attrs(el, ink, tag):
        out, style = [], []
        inside_clip = tag == 'clip'
        painted = el.tag == SVG + 'path' and not inside_clip

        def lay(name, value):
            """One of fill and stroke, as this drawing wants it."""
            if value == 'none':
                out.append((name, 'none'))
                return
            if ink:
                kind = kinds.get(id(el), ('ink', 'ink'))[0 if name == 'fill' else 1]
                if kind == 'under':
                    style.append('%s:var(--bm-under,#fff)' % name)
                    return
                if kind == 'ink':
                    out.append((name, 'currentColor'))
                    return
            if ref(value):
                # A gradient is only written out with the drawing as drawn; a kept piece in the one-ink drawing points at that one.
                out.append((name, 'url(#bm-a-%s-%s)' % (mid, ids[ref(value)])))
            elif hexed(value):
                style.append('%s:%s' % (name, read(value)))
                if ink:
                    kept.add(slot_of[hexed(value)])
            else:
                out.append((name, value))

        for k, v in el.attrib.items():
            if k == 'id':
                continue
            if k == 'clip-path':
                out.append(('clip-path', 'url(#bm-%s-%s-%s)' % ('i' if ink else 'a', mid, ids[ref(v)])))
                continue
            if k in ('fill', 'stroke') and not inside_clip:
                lay(k, paint.get((hexed(v) or ''), v))
                continue
            out.append((k, v))
        if painted and el.get('fill') is None:
            lay('fill', '#000000')
        if style:
            out.append(('style', ';'.join(style)))
        return ''.join(' %s="%s"' % (k, v) for k, v in out)

    def write(el, ink):
        name = el.tag.replace(SVG, '')
        if name == 'g':
            return '<g%s>%s</g>' % (attrs(el, ink, 'g'), ''.join(write(c, ink) for c in el))
        return '<path%s/>' % attrs(el, ink, 'path')

    def defs_for(ink):
        out = []
        for cid in sorted(used['clips']):
            out.append('<clipPath id="bm-%s-%s-%s">%s</clipPath>' % (
                'i' if ink else 'a', mid, ids[cid],
                ''.join('<path d="%s"%s/>' % (p.get('d'), ' clip-rule="evenodd"' if p.get('clip-rule') == 'evenodd' else '') for p in clips[cid])))
        if not ink:
            for gid in sorted(used['grads']):
                g = grads[gid]
                a = ''.join(' %s="%s"' % (k, v) for k, v in g.attrib.items() if k != 'id')
                out.append('<%s id="bm-a-%s-%s"%s>%s</%s>' % (
                    g.tag.replace(SVG, ''), mid, ids[gid], a,
                    ''.join('<stop offset="%s" style="stop-color:%s"%s/>' % (
                        fmt(o), read(c), '' if op in ('1', '1.0') else ' stop-opacity="%s"' % op) for o, c, op in stops_of(gid)),
                    g.tag.replace(SVG, '')))
        return ('<defs>%s</defs>' % ''.join(out)) if out else ''

    art = defs_for(False) + ''.join(write(el, False) for el in drawn)
    ink = defs_for(True) + ''.join(write(el, True) for i, el in enumerate(drawn) if i not in shade)
    # Where pieces were taken away the sketch's own frame no longer fits what is left.
    box = view
    if (drop or only) and bounds[0]:
        b = bounds[0]
        box = (b[0], b[1], b[2] - b[0], b[3] - b[1])
    total = sum(w for _, w in slots) or 1
    return dict(id=mid, box=box, art=art, ink=ink, shaded=bool(used['grads']),
                slots=[(c, round(w / total, 3)) for c, w in slots], kept=sorted(kept),
                src='brandmaker/art/' + src)


def ts(mark):
    q = lambda s: '"' + s.replace('\\', '\\\\').replace('"', '\\"') + '"'
    return '  %s: { box: [%s], shaded: %s, slots: [%s], kept: [%s], from: %s, art: %s, ink: %s },' % (
        q(mark['id']), ', '.join(fmt(x) for x in mark['box']), 'true' if mark.get('shaded') else 'false',
        ', '.join('[%s, %s]' % (q(c), fmt(w)) for c, w in mark['slots']), ', '.join(str(k) for k in mark['kept']),
        q(mark.get('src', '')), q(mark['art']), q(mark['ink']))


marks = [convert(s) for s in MARKS]

lines = [
    '/**',
    ' * The marks the Brandmaker dresses things in. Made by tools/brandmaker-marks.py from the',
    ' * art in brandmaker/art; change a file there and run it again rather than editing this.',
    ' *',
    ' * `art` is the mark as it was drawn, except that no piece has a colour of its own: each',
    ' * reads one of the mark\'s few colours, `slots`, as --bm-<id>-k<n>. `ink` is the same mark',
    ' * in one ink: every colour is currentColor, and whatever was white shows the ground',
    ' * under it (--bm-under).',
    ' */',
    'export type Mark = {',
    '  box: readonly [number, number, number, number];',
    '  /** Whether any of it is a gradient. */',
    '  shaded: boolean;',
    '  /** The colours it is drawn in and how much of it each is, heaviest first. */',
    '  slots: readonly (readonly [string, number])[];',
    '  /** The slots the one-ink drawing keeps in their own colour. */',
    '  kept: readonly number[];',
    '  from: string;',
    '  art: string;',
    '  ink: string;',
    '};',
    '',
    'export const MARKS: Record<string, Mark> = {',
] + [ts(m) for m in marks] + [
    '};',
    '',
]
os.makedirs(os.path.dirname(OUT), exist_ok=True)
open(OUT, 'w').write('\n'.join(lines))
for m in marks:
    print('%-22s %6d + %6d bytes  %s%s' % (m['id'], len(m['art']), len(m['ink']), ' '.join('%s %s' % c for c in m['slots']),
                                         '  kept %s' % m['kept'] if m['kept'] else ''))
print('wrote', OUT, os.path.getsize(OUT), 'bytes')
