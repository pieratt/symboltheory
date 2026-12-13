import { CAP, GLYPHS, UP } from "./glyphs";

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
 * The page goes evenly with the hand, but the object holds fast in its box
 * a while before it leaves (`fast`), and `settle` says where the page comes
 * to rest when the hand lets go.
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

/**
 * The page goes evenly with the hand (`SIT` and `HOLD` are 0; the twentieth
 * draft held the whole page still at each rest). Only the object holds: see
 * `fast`.
 */
const SIT = 0;
const HOLD = 0;

/**
 * The object holds fast in its box for `STAY` of a level after it lands,
 * while everything else goes on as the hand does; then it leaves by the top
 * of the box, quickly, and is back in step by `OUT`, before the next label
 * comes up into the box.
 */
const STAY = 0.3;
const OUT = 0.55;

/** The phase a phrase is drawn at, for the phase it is at: the same, except while it is the object. */
export function fast(phase: number) {
  if (phase <= 1 || phase >= 1 + OUT) return phase;
  if (phase <= 1 + STAY) return 1;
  const u = (phase - 1 - STAY) / (OUT - STAY);
  return 1 + OUT * u * u;
}

/** Let go less than this far past a rest, in the hand's zoom, and the page falls back into it; further, and it goes on to the next. */
const RIDGE = 0.1;

/** The rest the page comes to, let go with the hand's zoom at `aim` and last moving in `heading` (1 in, -1 out, 0 neither). */
export function settle(aim: number, heading: number) {
  if (!heading) return Math.round(aim);
  const passed = heading > 0 ? Math.floor(aim + 1e-9) : Math.ceil(aim - 1e-9);
  return Math.abs(aim - passed) < RIDGE ? passed : passed + heading;
}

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
  rule: 36,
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
};

/**
 * The phrase at a phase, in a composition: its size, how much of each face
 * it is, and where each letter stands. Nothing comes back for one that is
 * off the page or too small to see.
 */
export function place(at: number, c: Composition): Placed | null {
  const phase = fast(at);
  const grown = Math.pow(c.k, phase - 1);
  const scale = c.scale * grown;
  if (scale * CAP < 0.05) return null;

  // Its middle rides a straight line out of the fixed point, so the whole page is one zoom;
  // or it runs ahead along that line, and is in its next place before it is its next size.
  const lead = c.way.lead;
  const whole = Math.floor(phase);
  const gone = lead ? Math.pow(c.k, whole + ease(0, lead, phase - whole) - 1) : grown;
  const cx = c.xFixed + (c.cx - c.xFixed) * gone;
  const cy = c.yFixed + (c.yObject - c.yFixed) * gone;
  // Off the page altogether? (The serif's A stands a little over the cap line.)
  if (cy + (CAP / 2 + OVER) * scale < 0 || cy - (CAP / 2 + 60) * scale > c.h) return null;

  const m = face(phase, c.way);
  const set = line(m, ease(c.way.close[0], c.way.close[1], phase));
  const mid = (set.left + set.right) / 2;
  const y = cy + (CAP / 2) * scale;

  const letters: Placed["letters"] = [];
  for (let i = 0; i < TEXT.length; i++) {
    if (TEXT[i] !== " ") letters.push({ ch: TEXT[i], x: cx + (set.pens[i] - mid) * scale, y });
  }
  return { scale, face: m, letters, boxed: phase >= 1 - 1e-6 };
}

/** The phases that can be on the page when the zoom stands at `z`: the largest first. */
export function phases(z: number) {
  const t = z - Math.floor(z);
  return [t + 3, t + 2, t + 1, t, t - 1, t - 2, t - 3, t - 4, t - 5];
}
