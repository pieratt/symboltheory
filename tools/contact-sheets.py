"""
Contact sheets of every screenshot the working chats took, one page per piece,
so the moments worth rebuilding as sketches can be picked by eye.

  python3 -I tools/contact-sheets.py

It reads the chat transcripts under ~/.claude/projects (locally; nothing of
this is in the repo), finds each browser screenshot, and files it under the
piece whose page was open, going by the last localhost address seen before it.
The sheets go to public/sketch-review, which is ignored by git, and are served
by the dev server at /sketch-review/.
"""
import datetime, html, os, re, subprocess, sys

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(HERE, 'public', 'sketch-review')
ROOT = os.path.expanduser('~/.claude/projects')
PIECES = ['economics', 'natural-symbols', 'map', 'kill-your-darlings']
NAMES = {'economics': 'Symbolic Value', 'natural-symbols': 'The Nature of Symbols', 'map': 'Map', 'kill-your-darlings': 'Kill Your Darlings'}

URL = re.compile(r'https?://localhost:\d+[^\s"\'\\)\]]*')
IMG = re.compile(r'[\w/.-]*/tool-results/(mcp-[\w.-]+\.(?:jpg|png))')
MS = re.compile(r'-(\d{13})-')


def classify(u):
    u = u.lower()
    if 'darlings' in u: return 'kill-your-darlings'
    if 'natural' in u: return 'natural-symbols'
    if '/map' in u: return 'map'
    if 'symboliclogic' in u or 'economics' in u or 'symbolic-value' in u: return 'economics'
    if re.match(r'https?://localhost:3010/?([#?].*)?$', u): return 'economics'
    return None


found = {p: {} for p in PIECES}  # piece -> name -> (ms, path, session)
for projdir in sorted(os.listdir(ROOT)):
    pdir = os.path.join(ROOT, projdir)
    if not os.path.isdir(pdir): continue
    for f in sorted(os.listdir(pdir)):
        if not f.endswith('.jsonl'): continue
        session = f[:8]
        results = os.path.join(pdir, f[:-6], 'tool-results')
        current = None
        try:
            fh = open(os.path.join(pdir, f), errors='replace')
        except OSError:
            continue
        for line in fh:
            marks = [(m.start(), 'u', m.group(0)) for m in URL.finditer(line)]
            marks += [(m.start(), 'i', m.group(1)) for m in IMG.finditer(line)]
            for _, kind, value in sorted(marks):
                if kind == 'u':
                    current = classify(value) or current
                elif current:
                    path = os.path.join(results, value)
                    ms = MS.search(value)
                    if ms and os.path.isfile(path):
                        found[current][value] = (int(ms.group(1)), path, session)
        fh.close()

os.makedirs(os.path.join(OUT, 'thumbs'), exist_ok=True)
have = set(os.listdir(os.path.join(OUT, 'thumbs')))
want = [path for piece in PIECES for _, path, _ in found[piece].values() if os.path.basename(path) not in have]
for i in range(0, len(want), 120):
    subprocess.run(['sips', '-Z', '240', *want[i:i + 120], '--out', os.path.join(OUT, 'thumbs')],
                   stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

STYLE = '''<style>
body { margin: 24px; background: #111; color: #eee; font: 12px/1.4 "Helvetica Neue", sans-serif; }
h1 { font-size: 20px; letter-spacing: -.02em; } h2 { margin: 28px 0 10px; font-size: 12px; text-transform: uppercase; color: #999; }
.g { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 10px; }
.g a { display: block; color: #888; text-decoration: none; }
.g img { width: 100%; height: 110px; object-fit: cover; object-position: top; background: #222; display: block; }
.g a:hover { color: #fff; } nav a { color: #9df; margin-right: 1.2em; text-decoration: none; }
</style>'''

counts = {}
for piece in PIECES:
    rows = sorted(found[piece].values())
    counts[piece] = len(rows)
    parts = ['<h1>%s &middot; %d screenshots</h1><nav><a href="index.html">All pieces</a></nav>' % (NAMES[piece], len(rows))]
    daynow = ''
    for ms, path, session in rows:
        t = datetime.datetime.fromtimestamp(ms / 1000)
        if t.strftime('%d %b') != daynow:
            if daynow: parts.append('</div>')
            daynow = t.strftime('%d %b')
            parts.append('<h2>%s</h2><div class="g">' % daynow)
        parts.append('<a href="file://%s" title="session %s"><img loading="lazy" src="thumbs/%s">%s</a>'
                     % (html.escape(path), session, html.escape(os.path.basename(path)), t.strftime('%H:%M')))
    if daynow: parts.append('</div>')
    open(os.path.join(OUT, piece + '.html'), 'w').write('<!doctype html><meta charset="utf-8"><title>%s</title>%s%s' % (NAMES[piece], STYLE, ''.join(parts)))

open(os.path.join(OUT, 'index.html'), 'w').write(
    '<!doctype html><meta charset="utf-8"><title>Sketch review</title>%s<h1>Sketch review</h1><div>%s</div>'
    % (STYLE, ''.join('<p><a style="color:#9df" href="%s.html">%s</a> &middot; %d</p>' % (p, NAMES[p], counts[p]) for p in PIECES)))
print({p: counts[p] for p in PIECES})
