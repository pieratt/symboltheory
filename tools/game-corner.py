"""
Used to put the site's menu into Scalewars, which is one plain page and not part of the app.
Since 10 December 2026 the site has no menu (site/Corner.tsx, SHOWN), so this now takes it
OUT of the game: set MENU to True to put it back.

  python3 -I tools/game-corner.py

It rewrites the corner in the game's template and in the page already built from it
("claude test/_sketch-grid-kit/tpl/kyd.html", "claude test/scalewars/index.html"),
between the two marks it leaves there, then run tools/sync-game.sh. With MENU off, what
is left between the marks is the game's own block alone (the <!-- own --> block, .kyd-own),
and the two lines of the page that reached for the menu are taken out with it.

With MENU on, the markup must say what site/Corner.tsx says: one white menu of rows under
the black pill, the open pieces newest first, each a condensed row that expands in place
only by its own Read more (data-x, site/corner-script.js, one at a time, never kept), a
reader dialog, and the game's own sections in a second card, .kyd-own. The rows are read
from site/pages.ts, so the list is kept in one place.
"""
import html, os, re, sys

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
GAME = os.path.join(HERE, '..', 'claude test')
FILES = [os.path.join(GAME, '_sketch-grid-kit', 'tpl', 'kyd.html'), os.path.join(GAME, 'scalewars', 'index.html')]
ME = 'scalewars'
MENU = False
MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
STATES = {'open': 'Open', 'sponsor': 'Sponsor', 'spring': 'Spring', 'draft': 'Draft'}
esc = lambda s: html.escape(s, quote=True)

src = open(os.path.join(HERE, 'site', 'pages.ts')).read()
strings = lambda s: [m.encode().decode('unicode_escape').encode('latin-1').decode('utf-8') if '\\' in m else m for m in re.findall(r'"((?:[^"\\]|\\.)*)"', s)]
field = lambda block, name: (re.search(name + r': "((?:[^"\\]|\\.)*)"', block) or [None, None])[1]
pieces = []
for block in re.findall(r'\{[^{}]*?id: "[^"]+"[^{}]*?\}', src[src.index('export const PIECES'):src.index('as const satisfies')], re.S):
    text = re.search(r'text: \[(.*?)\]', block, re.S)
    pieces.append(dict(id=field(block, 'id'), title=field(block, 'title'), state=field(block, 'state'),
                       href=field(block, 'href'), date=field(block, 'date'), line=field(block, 'line'),
                       text=strings(text.group(1)) if text else []))
links = dict(re.findall(r'(\w+): "([^"]+)"', src[src.index('export const LINKS'):src.index('export const INFO')]))
info = strings(src[src.index('export const INFO'):src.index('export type Sketch')])
log = [(d, t, None, None) for d, t in re.findall(r'date: "([\d-]+)", text: "([^"]+)"', src)]
sk_src = src[src.index('export const SKETCHES'):src.index('export const SITE_LOG')]
sketches, key = {}, None
for line in sk_src.split('\n'):
    m = re.match(r'\s*"?([\w-]+)"?: \[', line)
    if m and 'date:' not in line:
        key = m.group(1); sketches[key] = []; continue
    e = re.search(r'\{ date: "([^"]+)", note: "((?:[^"\\]|\\.)*)"(?:, id: "([^"]+)")?(?:, raw: "[^"]+")?(?:, summary: "((?:[^"\\]|\\.)*)")?(?:, by: "([^"]+)")?(?:, at: "([^"]+)")? \}', line)
    if e and key:
        d, n, i, summary, by, at = e.groups()
        # A commentary read beneath the title, and whose hand wrote it and when.
        said = (summary, ' \u00b7 '.join(x for x in (by, at) if x)) if summary else None
        sketches[key].append((d, n, '/sketches/%s/%s' % (key, i) if i else None, said))
for p in pieces:
    for d, n, h, said in sketches.get(p['id'], []):
        log.append((d, '%s: %s' % (p['title'], n), h, said))
log.sort(key=lambda e: e[0], reverse=True)

# As the menu lists them: the open pieces newest first, then the ones in progress.
lives = sorted([p for p in pieces if p['state'] == 'open' and p['href']], key=lambda p: p['date'] or '', reverse=True)
shown = lives + [p for p in pieces if not (p['state'] == 'open' and p['href'])]

day = lambda iso: '%s %d' % (MONTHS[int(iso[5:7]) - 1], int(iso[8:10]))
full_day = lambda iso: '%d %s %s' % (int(iso[8:10]), MONTHS[int(iso[5:7]) - 1], iso[0:4])

# What site/Corner.tsx inlines, word for word: put back the tab, the grown
# column, the fold, the scroll, the visited marks, the open row ("slx") and
# its open commentary ("sll") before first paint, so a page load NEVER
# changes the menu. The menu is a notepad: nothing opens or closes except
# under the hand, and what the hand opened stays open until it closes it.
RESTORE = '(function(){try{var c=document.currentScript.closest("[data-sl-corner]");var h=c.getAttribute("data-here")||"";var t="";try{t=sessionStorage.getItem("slt")||""}catch(e){}if(t==="info"){var p=c.querySelector(".sl-panel");if(p)p.setAttribute("data-tab",t);var bs=c.querySelectorAll("[data-tab-to]");for(var j=0;j<bs.length;j++)bs[j].setAttribute("aria-selected",String(bs[j].getAttribute("data-tab-to")===t))}var g="";try{g=sessionStorage.getItem("slb")||""}catch(e){}if(g==="1")c.setAttribute("data-big","");var m="";try{m=sessionStorage.getItem("slm")||""}catch(e){}if(m==="1"){c.setAttribute("data-min","");c.removeAttribute("data-big")}var sv=null;try{sv=JSON.parse(localStorage.getItem("slv")||"null")}catch(e){}if(!Array.isArray(sv))sv=[];if(h&&sv.indexOf(h)<0){sv.push(h);try{localStorage.setItem("slv",JSON.stringify(sv))}catch(e){}}for(var k=0;k<sv.length;k++){var vr=c.querySelector(\'[data-row="\'+sv[k]+\'"]\');if(vr)vr.setAttribute("data-seen","")}var x=null;try{x=JSON.parse(sessionStorage.getItem("slx")||"null")}catch(e){try{x=sessionStorage.getItem("slx")}catch(e2){}}if(typeof x==="string"&&x)x=[x];if(Array.isArray(x))for(var q=0;q<x.length;q++){var xr=c.querySelector(\'[data-row="\'+x[q]+\'"]\');if(xr)xr.setAttribute("data-x","")}var L=null;try{L=JSON.parse(sessionStorage.getItem("sll")||"null")}catch(e){try{L=sessionStorage.getItem("sll")}catch(e2){}}if(typeof L==="string"&&L)L=[L];if(Array.isArray(L))for(var w=0;w<L.length;w++){var la=c.querySelector(\'.sl-logs a[href="\'+L[w]+\'"]\');if(la){var li=la.closest("li");if(li)li.setAttribute("data-x","")}}var sY=null;try{sY=JSON.parse(sessionStorage.getItem("sly")||"null")}catch(e){}if(sY){var ro=c.querySelector(".sl-roll");var tb=t==="info"?t:"index";if(ro&&sY[tb])ro.scrollTop=sY[tb]}}catch(e){}})();'


def logs_html(entries, pad):
    if not entries:
        return ''
    out = ['%s<ol class="sl-logs">' % pad]
    for d, t, h, said in entries:
        # The line itself is the link to its page; the triangle unfolds the
        # commentary in place (data-x, the script's doing).
        bar = '<span class="sl-ldate">%s</span><span class="sl-lnote">%s</span>' % (day(d), esc(t))
        bar = '<a class="sl-lbar" href="%s">%s</a>' % (h, bar) if h else '<div class="sl-lbar">%s</div>' % bar
        more = ''
        if said:
            # A commentary in a model's hand owns up to it.
            lx = '<p class="sl-lsum">%s</p>' % esc(('sloppy/ ' if said[1] else '') + said[0])
            if said[1]:
                lx += '<p class="sl-lby">%s</p>' % esc(said[1])
            lx += '<button type="button" class="sl-lcopy">Copy</button>'
            more = '<button type="button" class="sl-lmore" aria-expanded="false" aria-label="Commentary"></button><div class="sl-lx">%s</div>' % lx
        out.append('%s  <li>%s%s</li>' % (pad, bar, more))
    out.append('%s</ol>' % pad)
    return '\n'.join(out)


def row(p):
    here = p['id'] == ME
    live = p['state'] == 'open' and p['href']
    n = pieces.index(p) + 1
    text = p['text'] or ([p['line']] if p['line'] else [])
    by = '%s, Ben Pieratt' % full_day(p['date']) if p['date'] else '%s, Ben Pieratt' % STATES[p['state']]
    drafts = sketches.get(p['id'], [])
    acts = []
    if text:
        acts.append('<button type="button" data-act="read">Expand</button>')
    acts.append('<button type="button" data-act="link">Copy link</button>')
    if p['state'] == 'sponsor':
        acts.append('<a data-act="sponsor" href="mailto:%s?subject=%s">Sponsor</a>' % (links['email'], esc(('Sponsor: ' + p['title']).replace(' ', '%20'))))
    acts.append('<button type="button" data-act="shut">Close</button>')
    # The page being stood on keeps its description under its name.
    lead = text[0] if here and text else ''
    cut = re.match(r'^.*?[.?!](?=\s|$)', lead)
    sub = '<span class="sl-sub">%s</span>' % esc(cut.group(0) if cut else lead) if lead else ''
    when = ('<span data-ago="%s">%s</span>' % (p['date'], day(p['date']))) if p['date'] else '<span>%s</span>' % STATES[p['state']]
    # The count is the way into the piece's log alone, beneath the row.
    count = ('<span>%s</span>' % ('1 log' if len(drafts) == 1 else '%d logs' % len(drafts))) if drafts else ('<span>New</span>' if live else '')
    rowlogs = ('          <div class="sl-rowlogs">\n%s\n          </div>\n' % logs_html(drafts[::-1], '            ')) if drafts else ''
    return '''        <li class="sl-row" data-row="%s"%s%s%s>
          <div class="sl-bar"%s><span class="sl-tt"><span class="sl-name">%s</span>%s<span class="sl-meta">%s%s<button type="button" data-more aria-expanded="false">Read more</button></span></span><button type="button" class="sl-rmore" data-more aria-expanded="false" aria-label="Expand"></button></div>
          <div class="sl-x">
            <div class="sl-post" data-kicker="Symboltheory %d:" data-title="%s" data-by="%s">
%s
            </div>
            <div class="sl-acts">%s</div>
          </div>
%s        </li>''' % (
        p['id'],
        ' data-live=""' if live else ' data-prog=""',
        ' data-here=""' if here else '',
        ' data-href="%s"' % p['href'] if p['href'] else '',
        ' data-go="%s"' % p['href'] if live and not here else '',
        esc(p['title']), sub, when, count,
        n, esc(p['title']), esc(by),
        '\n'.join('              <p>%s</p>' % esc(t) for t in text),
        ''.join(acts),
        rowlogs)


def corner(own_block):
    own = re.search(r'<!-- own -->(.*?)<!-- /own -->', own_block, re.S)
    own = own_block if own else '<!-- own -->\n%s\n<!-- /own -->' % own_block
    if not MENU:
        return '''<!-- corner: made by symboltheory/tools/game-corner.py; the site's menu is off, so only the game's own block is here -->
<div class="kyd-own" id="kyd-own">
  <p class="sl-h"><span id="p-date"></span></p>
  %s
</div>
<!-- /corner -->''' % own
    # The live pieces, then the NEXT: shelf: the rest, gray and still.
    def next_row(p):
        return ('        <li class="sl-row" data-row="%s" data-prog="">\n'
                '          <div class="sl-bar"><span class="sl-tt"><span class="sl-name">%s</span>'
                '<span class="sl-meta"><span>%s</span></span></span></div>\n'
                '        </li>') % (p['id'], esc(p['title']), STATES[p['state']])
    making = [p for p in shown if not (p['state'] == 'open' and p['href'])]
    rows = '\n'.join(row(p) for p in lives)
    if making:
        rows += '\n        <li class="sl-next">Next:</li>\n' + '\n'.join(next_row(p) for p in making)
    # The site's own words: a row like any other, unfolding in place.
    cut = re.match(r'^.*?[.?!](?=\s|$)', info[0]) if info else None
    about_sub = esc(cut.group(0) if cut else (info[0] if info else ''))
    about_post = '\n'.join('                <p>%s</p>' % esc(t) for t in info)
    about = '''            <li class="sl-row" data-row="info">
              <div class="sl-bar"><span class="sl-tt"><span class="sl-name">About</span><span class="sl-sub">%s</span><span class="sl-meta"><button type="button" data-more aria-expanded="false">Read more</button></span></span><button type="button" class="sl-rmore" data-more aria-expanded="false" aria-label="Expand"></button></div>
              <div class="sl-x"><div class="sl-post">
%s
              </div></div>
            </li>''' % (about_sub, about_post)
    info_rows = '''          <ol class="sl-list">
%(about)s
            <li class="sl-row"><a class="sl-bar" href="mailto:%(email)s"><span class="sl-tt"><span class="sl-name">Email</span><span class="sl-sub">%(email)s</span></span></a></li>
            <li class="sl-row"><a class="sl-bar" href="%(x)s" target="_blank" rel="noopener noreferrer"><span class="sl-tt"><span class="sl-name">X</span><span class="sl-sub">@pieratt</span></span></a></li>
            <li class="sl-row"><a class="sl-bar" href="%(ig)s" target="_blank" rel="noopener noreferrer"><span class="sl-tt"><span class="sl-name">Instagram</span><span class="sl-sub">@pieratt</span></span></a></li>
            <li class="sl-row"><a class="sl-bar" href="%(work)s"><span class="sl-tt"><span class="sl-name">Work</span><span class="sl-sub">pieratt.com</span></span></a></li>
          </ol>''' % dict(links, about=about)
    return '''<!-- corner: made by symboltheory/tools/game-corner.py from site/pages.ts -->
<div class="sl-corner" data-sl-corner data-here="%s">
  <div class="sl-panel" id="panel" data-sl-clear="corner" data-tab="index">
    <h1 class="sl-head" id="head"><a href="/">Symboltheory</a><button type="button" class="sl-fold" data-fold aria-label="Fold the menu"></button></h1>
    <div class="sl-box">
      <div class="sl-tabs" role="tablist" aria-label="Symboltheory">
        <button type="button" role="tab" data-tab-to="index" aria-selected="true"><span class="sl-tabname">Index</span><span class="sl-tabnum">%d</span></button>
        <button type="button" role="tab" data-tab-to="info" aria-selected="false"><span class="sl-tabname">Info</span><span class="sl-tabnum">5</span></button>
      </div>
      <nav class="sl-roll" aria-label="Symboltheory">
        <ol class="sl-list" data-view="index">
%s
        </ol>
        <div class="sl-view" data-view="info">
%s
        </div>
      </nav>
      <button type="button" class="sl-grow" data-grow aria-label="Full height"></button>
    </div>
  </div>
  <dialog class="sl-reader">
    <div class="sl-reader-in">
      <button type="button" class="sl-reader-shut" data-act="close">Close</button>
      <p class="sl-reader-kicker" data-slot="kicker"></p>
      <h2 class="sl-reader-title" data-slot="title"></h2>
      <p class="sl-reader-by" data-slot="by"></p>
      <div class="sl-reader-body" data-slot="body"></div>
    </div>
  </dialog>
  <script>%s</script>
</div>
<div class="kyd-own" id="kyd-own">
  <p class="sl-h"><span id="p-date"></span></p>
  %s
</div>
<!-- /corner -->''' % (ME, len(shown), rows, info_rows, RESTORE, own)


STYLE = '''/* corner: the site's own sheet is corner.css; here only what the game's page changes */
.kyd, .kyd .sl-corner {
  --sl-ink-rgb: 0, 0, 0; --sl-paper: #fff; --sl-paper-rgb: 255, 255, 255;
  --sl-ink: rgb(var(--sl-ink-rgb)); --sl-text: rgba(var(--sl-ink-rgb), .8); --sl-soft: rgba(var(--sl-ink-rgb), .58); --sl-faint: rgba(var(--sl-ink-rgb), .44); --sl-rule: rgba(var(--sl-ink-rgb), .18);
  --sl-box-w: 19.5rem; --sl-pad: 16px; --sl-id: 2.5rem; --sl-below: 4.5rem;
  --sl-mono-stack: "Fragment Mono", ui-monospace, "SF Mono", Menlo, monospace;
}
/* Fixed over the board. */
.sl-corner { position: fixed; z-index: 40; }
.sl-rows.tight .sl-item + .sl-item { margin-top: .15em; }
.sl-item small, .sl-more small { color: var(--sl-faint); font-size: inherit; }
/* /corner */
'''
PLAY = '''/* While the board is live the two cards step back; paused, all there again. */
body[data-s="play"]:not([data-paused]) :is(.sl-corner, .kyd-own), body[data-s="warp"] :is(.sl-corner, .kyd-own) { opacity: .35; transition: opacity .2s ease; }
body[data-s="play"]:not([data-paused]) :is(.sl-corner, .kyd-own):hover, body[data-s="warp"] :is(.sl-corner, .kyd-own):hover { opacity: 1; }
'''

for path in FILES:
    s = open(path).read()
    if '<!-- /corner -->' in s:  # run before: only the markup is made again
        own = re.search(r'<!-- own -->(.*?)<!-- /own -->', s, re.S).group(0)
        s = re.sub(r'<!-- corner: made by.*?<!-- /corner -->', lambda m: corner(own), s, flags=re.S)
        if not MENU:
            s = re.sub(r"<script type=\"module\">import \{ attach \} from '\./corner-script\.js'; attach\(document\.querySelector\('\[data-sl-corner\]'\)\);</script>\n", '', s)
            s = s.replace("  headR = $('head').getBoundingClientRect().right; retally();", "  retally();")
        open(path, 'w').write(s)
        print('again', path)
        continue
    # the sheet
    s = s.replace('<style>', '<link rel="stylesheet" href="corner.css">\n<style>', 1)
    a, b = s.index('.sl-page {'), s.index('.sl-foot {')
    b = s.index('\n', b) + 1
    s = s[:a] + STYLE + s[b:]
    a = s.index('/* While the board is live the text steps back')
    b = s.index('\n', s.index('body[data-s="play"]:not([data-paused]) .sl-panel, body[data-s="warp"] .sl-panel { opacity', a)) + 1
    s = s[:a] + PLAY + s[b:]
    s = s.replace('<body class="sl-page"', '<body class="kyd"')
    # the markup: what the game itself says goes in its own row
    a, b = s.index('<div class="sl-corner">'), s.index('<div class="hud" id="h-tr">')
    old = s[a:b]
    own = old[old.index('<section class="sl-sec" id="about"'):old.index('</footer>') + len('</footer>')]
    own = '<!-- own -->\n          ' + own.strip() + '\n<!-- /own -->'
    s = s[:a] + corner(own) + '\n\n' + s[b:]
    s = s.replace('</body>', '<script type="module">import { attach } from \'./corner-script.js\'; attach(document.querySelector(\'[data-sl-corner]\'));</script>\n</body>', 1)
    open(path, 'w').write(s)
    print('made', path)
