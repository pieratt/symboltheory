import { CAP, GLYPHS, UP } from "./glyphs";
import { SERIF, STICKER } from "./extras";

/** How far the tallest letter stands over the cap line. */
const OVER = UP - CAP;

/**
 * The setting of THIS IS A SYMBOL: where each letter stands and what it is
 * made of, at every moment of the zoom.
 *
 * There is one phrase, on one line, in capitals, and it is on the page many
 * times over, each a fixed number of times larger than the one under it.
 * Each has a `phase`. At 0 it is the label: small, a serif, spaced out, at
 * the foot of the page. At 1 it is the object: large, a heavy sans leaning
 * forward, set close, white in a black box in the middle. Between the two it
 * is partly each. Past 1 it goes on growing and leaves by the top of the box;
 * before 0 it is a speck under the label, the label's own label. Going in
 * adds to every phase alike, so the label becomes the object as the speck
 * becomes the label, and the page at any whole number is the page at 0.
 *
 * The box never moves and is a window: see `BOX`. Outside it a phrase is the
 * serif, black on the page; what of it is over the box is white, and it
 * turns into the sans once it is in. (The box can also be only ruled, as in
 * the sixteenth draft.)
 *
 * The page goes evenly with the hand, and stops where the hand leaves it:
 * nothing holds and nothing settles (drafts seventeen to twenty-one did).
 *
 * Only two phrases are to be seen at a rest, the object and its label: a
 * phrase smaller than the label is not drawn, and comes up out of nothing
 * as it becomes the label (`SHOWN`).
 *
 * Two things besides. Each phrase has a .com of its own (`mark`). Under the
 * label, centred, it is .COM in the label's serif, and goes up with it. As
 * the label comes to the box it leaves for the box's top right corner and
 * turns into the object's: a black sticker saying .com!, there for as long
 * as the object is, and gone with it. And every object that has left by the
 * top of the box comes down the right edge of the page as a small row of
 * the same words, one row to a level (`rows`).
 *
 * Lengths here are thousandths of an em until `place` turns them to pixels.
 * Where there are two of a thing, the first is the serif's (the label's) and
 * the second the sans's (the object's).
 */

export const TEXT = "THIS IS A SYMBOL";

/** Space between every two letters: let out for the label, as small capitals want, and close for the object, as a mark is set. */
const TRACK: [number, number] = [120, -18];

/** The space between words. */
const SPACE: [number, number] = [250, 215];

/**
 * Pairs, set by eye in each face. Neither font's own kerning is used.
 * A minus closes the pair up.
 */
const KERN: Record<string, [number, number]> = {
  TH: [0, 0],
};

/** A phrase a level in is never more than this many times smaller. */
const RATIO = 8;

/** How tall the label's capitals are, in pixels: on a phone, and on a wide window. */
const LABEL: [number, number] = [14, 22];

/** How much of the window's width the object has: on a phone, and on a wide window. */
const SHARE: [number, number] = [0.9, 0.62];

/** The page goes evenly with the hand: nothing sits and nothing holds. (`held` is kept so the drafts before read the same.) */
const SIT = 0;
const HOLD = 0;

/** After the label, on its line, is this. */
const SUFFIX = ".COM";

/** The sticker opens out of the box's corner over this stretch of the phase: as the phrase comes into the box. */
const LAND: [number, number] = [0.86, 0.99];

/** The .COM under the label goes slowly over these phases, where it is. */
const FADE: [number, number] = [0.08, 0.72];

/** The sticker goes with its object, out along the zoom, and is gone over this stretch of the phase. */
const LEFT: [number, number] = [1, 1.16];


/** A phrase on its way to being the label comes up out of nothing over this stretch of the phase: before it, it is not there. */
const SHOWN: [number, number] = [-0.5, -0.02];

/** Where the page stands when the hand has put the zoom at `z`. */
export function held(z: number) {
  const n = Math.floor(z);
  const t = Math.min(1, Math.max(0, (z - n - SIT) / (1 - 2 * SIT)));
  return n + t - (HOLD * Math.sin(2 * Math.PI * t)) / (2 * Math.PI);
}

/** The other way: where the hand's zoom is when the page stands at `d`. */
export function unheld(d: number) {
  let lo = d - 0.5;
  let hi = d + 0.5;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (held(mid) < d) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

/**
 * A way of telling the label and the object apart. All four hold at each
 * rest, and each of the last three adds one thing to that.
 */
export type Way = {
  /** The label's face turns into the object's over this stretch of the phase. */
  turn: [number, number];
  /** The label's letters close up to the object's spacing over this stretch. */
  close: [number, number];
  /** If not 0: a phrase is in its next place by this point of the phase, and does the rest of its growing there. */
  lead: number;
  /** The label stands in the bottom left corner, as a caption does, and the object in the middle still. */
  corner: boolean;
};

export const WAYS = {
  /** The hold alone: the eleventh draft, but for that. */
  hold: { turn: [0.12, 0.97], close: [0, 0.7], lead: 0, corner: false },
  /** And the faces change in the middle of the way, so each end is plainly one face for longer. */
  turn: { turn: [0.24, 0.76], close: [0.08, 0.76], lead: 0, corner: false },
  /** And a phrase goes to its place first, then swells and changes face there. */
  place: { turn: [0.46, 0.96], close: [0.3, 0.92], lead: 0.6, corner: false },
  /** And the label is a caption in the corner. */
  corner: { turn: [0.24, 0.76], close: [0.08, 0.76], lead: 0, corner: true },
  /** This draft's: the faces change late, when the phrase is inside the box. */
  box: { turn: [0.7, 0.985], close: [0.1, 0.9], lead: 0, corner: false },
} satisfies Record<string, Way>;

export type WayName = keyof typeof WAYS;

/**
 * The box. Its rule stands this far off the object: to each side, and over
 * and under its capitals, each on a phone and on a wide window. `rule` is
 * how thick it is where the box is only ruled, never thinner than `fine` pixels. `margin` is
 * the least white, in pixels, between the box and the sides of the window.
 */
const BOX = {
  side: [300, 300] as [number, number],
  over: [250, 250] as [number, number],
  rule: 48,
  fine: 1.5,
  margin: 14,
};

/** The corner label stands this far in from the left and from the foot, in pixels: on a phone, and on a wide window. */
const EDGE: [number, number] = [16, 28];

/**
 * The site's menu is a card over the top left of every page, this wide and
 * this tall with its margin, in pixels. Where the object would stand under
 * it, the object stands lower, as far down as `LOW` of the window.
 */
const CARD = { right: 340, bottom: 448 };
const LOW = 0.64;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const both = (pair: [number, number], t: number) => mix(pair[0], pair[1], t);

/** 0 before `a`, 1 after `b`, and between them a rise that starts and stops gently. */
function ease(a: number, b: number, v: number) {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * t * (t * (t * 6 - 15) + 10);
}

/** How much of the sans the phrase is, at a phase: none as the label, all as the object. */
export function face(phase: number, way: Way) {
  return ease(way.turn[0], way.turn[1], phase);
}

type Line = { pens: number[]; left: number; right: number };

/** The line: where each letter's origin stands, and where its ink starts and stops. `m` is how much of the serif it is, `close` how far its spacing has closed up. */
function line(m: number, close: number): Line {
  const track = both(TRACK, close);
  const space = both(SPACE, close);
  const pens: number[] = [];
  let x = 0;
  for (let i = 0; i < TEXT.length; i++) {
    pens.push(x);
    const ch = TEXT[i];
    const next = TEXT[i + 1];
    if (next === undefined) break;
    const kern = KERN[ch + next];
    x += (ch === " " ? space : both(GLYPHS[ch].adv, m)) + track + (kern ? both(kern, m) : 0);
  }
  const last = TEXT.length - 1;
  return { pens, left: both(GLYPHS[TEXT[0]].x0, m), right: pens[last] + both(GLYPHS[TEXT[last]].x1, m) };
}

/** The object's width, for sizing it to a window, and the label's, for standing it in a corner. */
const [OBJECT, LABELLED] = [line(1, 1), line(0, 0)].map((set) => set.right - set.left);

export type Composition = {
  /** The window. */
  w: number;
  h: number;
  /** How many times larger each phrase is than the one under it. */
  k: number;
  /** Pixels to a thousandth of an em, for the object. */
  scale: number;
  /** The middle of the object. */
  cx: number;
  /** The middle of the object's capitals. */
  yObject: number;
  /** The point every phrase comes out of: at the foot of the window under the object, or, for a label in the corner, off the corner. */
  xFixed: number;
  yFixed: number;
  /** Which of the four ways this is. */
  way: Way;
  /** The box, and how thick its rule is where it is only ruled (the box is then the middle of the rule), in pixels. */
  box: { x: number; y: number; w: number; h: number; rule: number };
};

/** The page at rest, for a window: the object across the middle, and everything else follows from it. */
export function compose(w: number, h: number, way: Way): Composition {
  const wide = clamp((w - 480) / 620, 0, 1);
  // Most of the window's width, with room for its box, and never so tall that it crowds the label.
  const side = both(BOX.side, wide);
  const scale = Math.min((both(SHARE, wide) * w) / OBJECT, (w - 2 * BOX.margin) / (OBJECT + 2 * side), (0.2 * h) / CAP);
  const cap = scale * CAP;
  // A little over the middle, or under the menu's card where the line would run in behind it.
  const under = clamp((CARD.right - (w - OBJECT * scale) / 2) / 60, 0, 1);
  const clear = clamp(CARD.bottom + cap / 2 + 0.02 * h, 0.47 * h, LOW * h);
  const k = Math.min(RATIO, cap / both(LABEL, wide));
  const cx = w / 2;
  const yObject = mix(0.47 * h, clear, under);
  let xFixed = cx;
  let yFixed = h - Math.max(16, 0.022 * h);
  if (way.corner) {
    // Where the label's middle is to be; the point follows from that, since the object is `k` times as far from it.
    const edge = both(EDGE, wide);
    const x = edge + (LABELLED * scale) / k / 2;
    const y = h - edge - cap / k / 2;
    xFixed = (k * x - cx) / (k - 1);
    yFixed = (k * y - yObject) / (k - 1);
  }
  const half = { w: (OBJECT / 2 + side) * scale, h: (CAP / 2 + both(BOX.over, wide)) * scale };
  const box = { x: cx - half.w, y: yObject - half.h, w: 2 * half.w, h: 2 * half.h, rule: Math.max(BOX.fine, BOX.rule * scale) };
  return { w, h, k, scale, cx, yObject, xFixed, yFixed, way, box };
}

export type Placed = {
  /** Pixels to a thousandth of an em. */
  scale: number;
  /** How much of the sans it is: 0 the label's serif, 1 the object's sans. */
  face: number;
  /** Each letter: which, and where its origin is, in pixels. */
  letters: { ch: string; x: number; y: number }[];
  /** It is the object, or has been: it is seen only through the box. */
  boxed: boolean;
  /** How much of it is to be seen, from 0 to 1: less than all only while it is coming to be the label. */
  alpha: number;
};

/** A letter of the suffix in the label's serif: its width, where its ink stops, and its outlines. */
export function suffixed(ch: string): { adv: number; x1: number; outlines: number[][] } {
  const own = SERIF[ch];
  if (own) return own;
  const g = GLYPHS[ch];
  return { adv: g.adv[0], x1: g.x1[0], outlines: g.outlines.map((o) => o[0]) };
}

/**
 * The phrase at a phase, in a composition: its size, how much of each face
 * it is, and where each letter stands. Nothing comes back for one that is
 * off the page or too small to see.
 */
/** Where a phrase is at a phase: its size, and its middle, which rides a straight line out of the fixed point, so the whole page is one zoom. */
function ride(phase: number, c: Composition) {
  const grown = Math.pow(c.k, phase - 1);
  // Or it runs ahead along that line, and is in its next place before it is its next size.
  const lead = c.way.lead;
  const whole = Math.floor(phase);
  const gone = lead ? Math.pow(c.k, whole + ease(0, lead, phase - whole) - 1) : grown;
  return { grown, scale: c.scale * grown, cx: c.xFixed + (c.cx - c.xFixed) * gone, cy: c.yFixed + (c.yObject - c.yFixed) * gone };
}

/** The .COM, set after the label: each letter's place from its start, its whole width, and the word space before it, in thousandths of an em. */
function tailed(close: number) {
  const track = both(TRACK, close);
  const tail: { ch: string; at: number }[] = [];
  let x = 0;
  let end = 0;
  for (const ch of SUFFIX) {
    tail.push({ ch, at: x });
    end = x + suffixed(ch).x1;
    x += suffixed(ch).adv + track;
  }
  return { tail, end, gap: both(SPACE, close) + track };
}

/**
 * How far the phrase stands to the left of where the zoom alone would put
 * it, in pixels. At the label the whole line is centred, its .COM and the
 * space before it counted, so the phrase is left of the middle by half of
 * those; in the box the phrase is in the middle. Between the two it goes
 * in one straight line, as if the zoom came out of a point a little to the
 * left: nothing is made up for as the .COM fades.
 */
function aside(phase: number, c: Composition) {
  if (phase >= 1) return 0;
  const { end, gap } = tailed(0);
  const half = ((gap + end) / 2) * c.scale;
  return -(half / (c.k - 1)) * (1 - Math.pow(c.k, phase - 1));
}

export function place(phase: number, c: Composition, as?: 0 | 1): Placed | null {
  const alpha = ease(SHOWN[0], SHOWN[1], phase);
  if (alpha <= 0) return null;
  const { scale, cx, cy } = ride(phase, c);
  if (scale * CAP < 0.05) return null;
  // Off the page altogether? (The serif's A stands a little over the cap line.)
  if (cy + (CAP / 2 + OVER) * scale < 0 || cy - (CAP / 2 + 60) * scale > c.h) return null;

  // Asked for in one face, it is wholly that face. The sans is set as the object is; the serif's letters stay the serif's, and only the room between them closes as it rises, so that it is no wider than the box when it comes to it.
  const m = as ?? face(phase, c.way);
  const close = as === 1 ? 1 : ease(c.way.close[0], c.way.close[1], phase);
  const set = line(m, close);
  const y = cy + (CAP / 2) * scale;
  const mid = (set.left + set.right) / 2;
  const off = aside(phase, c);

  const letters: Placed["letters"] = [];
  for (let i = 0; i < TEXT.length; i++) {
    if (TEXT[i] !== " ") letters.push({ ch: TEXT[i], x: cx + off + (set.pens[i] - mid) * scale, y });
  }
  return { scale, face: m, letters, boxed: phase >= 1 - 1e-6, alpha };
}

export type Mark = {
  /** Its middle, in pixels, and how far round it is turned. */
  x: number;
  y: number;
  turn: number;
  /** How much of it is to be seen, from 0 to 1. */
  alpha: number;
  /** The .COM in the label's serif: each letter's origin from the middle, in pixels, pixels to a thousandth of an em, and how much of it is left. */
  caps: { letters: { ch: string; x: number; y: number }[]; scale: number; alpha: number } | null;
  /** The sticker: how far out its black disc reaches, in pixels (the word shows only on the disc), and the word's pixels to a thousandth. */
  disc: number;
  word: number;
};

/**
 * A phrase's .com at a phase. After the label, on its line, it is .COM,
 * growing as the label grows; it stays there and goes slowly over `FADE`. Over `LAND`, as the phrase comes into the box, the sticker
 * opens out of the box's corner. Past the rest the sticker rides out with
 * the object and is gone over `LEFT`.
 */
export function mark(phase: number, c: Composition): Mark[] {
  const shown = ease(SHOWN[0], SHOWN[1], phase);
  const left = 1 - ease(LEFT[0], LEFT[1], phase);
  if (shown <= 0 || left <= 0) return [];
  const s = sticker(c);

  if (phase > 1) {
    // The object's sticker, going out with it.
    const g = Math.pow(c.k, phase - 1);
    return [{ x: c.xFixed + (s.x - c.xFixed) * g, y: c.yFixed + (s.y - c.yFixed) * g, turn: s.turn, alpha: left, caps: null, disc: s.r * g, word: s.word * g }];
  }

  const out: Mark[] = [];
  // After the label, on its line, where the phrase's own words would go on: growing as the label grows, and going slowly.
  const gone = ease(FADE[0], FADE[1], phase);
  if (gone < 1) {
    const { scale, cx, cy } = ride(phase, c);
    // It follows the label's serif, which the phrase keeps all the way up outside the box.
    const close = ease(c.way.close[0], c.way.close[1], phase);
    const set = line(0, close);
    const { tail, gap } = tailed(close);
    // The .COM starts a word space after the phrase ends, and the two are centred together.
    out.push({ x: cx + aside(phase, c) + ((set.right - set.left) / 2 + gap) * scale, y: cy, turn: 0, alpha: shown, caps: { letters: tail.map((l) => ({ ch: l.ch, x: l.at * scale, y: (CAP / 2) * scale })), scale, alpha: 1 - gone }, disc: 0, word: s.word });
  }
  // Out of the box: the sticker opens on the corner from a point just inside it.
  const open = ease(LAND[0], LAND[1], phase);
  if (open > 0) out.push({ x: s.x - 0.7 * s.r * (1 - open), y: s.y + 0.7 * s.r * (1 - open), turn: s.turn * open, alpha: shown, caps: null, disc: s.r * open, word: s.word * open });
  return out;
}

/** The phases that can be on the page when the zoom stands at `z`: the largest first. */
export function phases(z: number) {
  const t = z - Math.floor(z);
  return [t + 3, t + 2, t + 1, t, t - 1, t - 2, t - 3, t - 4, t - 5];
}

/** The sticker at rest: a disc on the box's top right corner, its word across most of it (`word` is the word's pixels to a thousandth, `wide` its width in thousandths). */
export function sticker(c: Composition) {
  const b = c.box;
  const r = clamp(0.46 * b.h, 20, 64);
  return { x: Math.min(b.x + b.w - 0.1 * r, c.w - r - 6), y: b.y + 0.05 * r, r, turn: 0.21, word: (1.5 * r) / STICKER.w, wide: STICKER.w };
}

/** How tall a row's capitals are, in pixels: on a phone, and on a wide window. A row has `LEADING` times that to itself. */
const ROW: [number, number] = [6.5, 9];
const LEADING = 2;

/** An object is out of the box by this far past its rest, and its row comes in at the top of the page then. */
const GONE = 0.45;

/** The rows run off the right edge of the page by this much of their width, and the whole stack is turned this far about a point on the page's right edge, a third of the way down, in radians. */
const BLEED = 0.2;
export const LEAN = 0;

/** A column that has reached the foot of the page starts again at the top, this far out of place: of a row's width to the left, and of a row's height down. No more than `LAPS` columns are drawn. */
const JUMP: [number, number] = [0.17, 0.42];
const LAPS = 8;

/**
 * The rows down the right edge: one for every object that has left, the
 * latest at the top, each a row lower for every level since. They go as the
 * hand does, and they go on stacking, down the page to its foot, where the
 * column starts again at the top a little out of place (`JUMP`); they
 * run off its right edge. They stand level (`LEAN` is 0; the twenty-ninth
 * draft set the stack at a slight angle).
 */
export function rows(z: number, c: Composition) {
  const wide = clamp((c.w - 480) / 620, 0, 1);
  const cap = both(ROW, wide);
  const scale = cap / CAP;
  const pitch = LEADING * cap;
  const set = line(1, 1);
  const width = (set.right - set.left) * scale;
  const right = c.w + BLEED * width;
  // A column is as many rows as reach the foot of the page. The row after the last starts again at the top, a little out of place: `JUMP` of a row's width to the left and of a row's height down, and so on for every column after.
  const column = Math.ceil(c.h / pitch) + 1;
  const list: { scale: number; letters: { ch: string; x: number; y: number }[] }[] = [];
  for (let n = Math.floor(z - GONE); n >= 0; n--) {
    const down = z - GONE - n;
    const lap = Math.floor(down / column);
    if (lap >= LAPS) break;
    const y = (down - lap * column + lap * JUMP[1]) * pitch;
    const x = right - lap * JUMP[0] * width;
    const letters: { ch: string; x: number; y: number }[] = [];
    for (let i = 0; i < TEXT.length; i++) if (TEXT[i] !== " ") letters.push({ ch: TEXT[i], x: x + (set.pens[i] - set.right) * scale, y });
    list.push({ scale, letters });
  }
  return { list, pivot: { x: c.w, y: 0.35 * c.h } };
}
