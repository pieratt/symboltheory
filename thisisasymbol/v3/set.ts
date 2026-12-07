import { CAP, GLYPHS, OVER } from "./glyphs";

/**
 * The setting of THIS IS A SYMBOL: where each letter stands and what it is
 * made of, at every moment of the zoom.
 *
 * There is one phrase, and it is on the page many times over, each a fixed
 * number of times larger than the one under it. Each has a `phase`. At 0 it
 * is the label: one line, small, a sans, black on the page, at its foot. At
 * 1 it is the object: two lines, large, a serif, white in a black rectangle
 * in the middle. Between the two it is partly each: its letters go from the
 * one face to the other, its line breaks before SYMBOL and the two halves
 * come to the middle together, and the rectangle opens behind it. Past 1 it
 * goes on growing and leaves by the top; before 0 it is a speck under the
 * label, the label's own label. Going in adds to every phase alike, so the
 * page at any whole number is the page at 0.
 *
 * Lengths here are thousandths of an em until `place` turns them to pixels.
 * Where there are two of a thing, the first is the sans's and the second
 * the serif's.
 */

export const TOP = "THIS IS A";
export const FOOT = "SYMBOL";

/** Space between every two letters: let out for the label, and a little for the object, as capitals in a title are. */
const TRACK: [number, number] = [96, 34];

/** The space between words. */
const SPACE: [number, number] = [236, 262];

/** White between the object's two lines, baseline to cap line. */
const GAP = 330;

/** The black rectangle stands this far off the object, all round. */
const PAD = 640;

/**
 * Pairs, set by eye in each face. Neither font's own kerning is used.
 * A minus closes the pair up.
 */
const KERN: Record<string, [number, number]> = {
  TH: [0, 50],
  IS: [-4, -10],
  SY: [4, 44],
  YM: [-14, 78],
  MB: [0, 10],
  BO: [-4, 8],
  OL: [-8, -12],
  " A": [0, -8],
  "A ": [0, 30],
};

/** A phrase a level in is never more than this many times smaller. */
const RATIO = 7.5;

/** How tall the label's capitals are, in pixels: on a phone, and on a wide window. */
const LABEL: [number, number] = [8.6, 11.5];

/**
 * The line breaks over this stretch of the phase, and the two halves come to
 * the middle in one move. Each goes round a corner, not along a diagonal,
 * since along a diagonal SYMBOL would go through the A; how square the
 * corner is, is `SQUARE`.
 */
const BREAK: [number, number] = [0.2, 0.8];
const SQUARE = 3.1;

/** The rectangle opens over this stretch. */
const OPEN: [number, number] = [0.68, 0.97];

/**
 * The site's menu is a card over the top left of every page, this wide and
 * this tall with its margin, in pixels. Where the rectangle would stand
 * under it, the object stands lower, as far down as `LOW` of the window.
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

/** How much of the serif the phrase is, at a phase: none as the label, all as the object. */
export function serif(phase: number) {
  return ease(0.12, 0.97, phase);
}

type Line = { pens: number[]; left: number; right: number };

/** A line: where each letter's origin stands, and where its ink starts and stops. `m` is how much of the serif it is. */
function line(text: string, m: number, loose: number): Line {
  const track = both(TRACK, loose);
  const space = both(SPACE, loose);
  const pens: number[] = [];
  let x = 0;
  for (let i = 0; i < text.length; i++) {
    pens.push(x);
    const ch = text[i];
    const next = text[i + 1];
    if (next === undefined) break;
    const kern = KERN[ch + next];
    x += (ch === " " ? space : both(GLYPHS[ch].adv, m)) + track + (kern ? both(kern, m) : 0);
  }
  const first = GLYPHS[text[0]];
  const last = GLYPHS[text[text.length - 1]];
  return { pens, left: both(first.x0, m), right: pens[pens.length - 1] + both(last.x1, m) };
}

/** The object's width and height, and the rectangle's, for sizing them to a window. */
const OBJECT = (() => {
  const top = line(TOP, 1, 1);
  const foot = line(FOOT, 1, 1);
  const width = Math.max(top.right - top.left, foot.right - foot.left);
  const height = 2 * CAP + GAP;
  return { width, height, boxWidth: width + 2 * PAD, boxHeight: height + 2 * PAD };
})();

export type Composition = {
  /** The window. */
  w: number;
  h: number;
  /** How many times larger each phrase is than the one under it. */
  k: number;
  /** Pixels to a thousandth of an em, for the object. */
  scale: number;
  /** Every phrase is centred on this line. */
  cx: number;
  /** The middle of the object. */
  yObject: number;
  /** The point every phrase comes out of, near the foot of the window. */
  yFixed: number;
};

/** The page at rest, for a window: the rectangle in the middle, and everything else follows from it. */
export function compose(w: number, h: number): Composition {
  const wide = clamp((w - 480) / 620, 0, 1);
  // The rectangle is a little over half the window on a wide one, most of it on a phone, and never over half its height.
  const scale = Math.min((mix(0.9, 0.5, wide) * w) / OBJECT.boxWidth, (0.5 * h) / OBJECT.boxHeight);
  const cap = scale * CAP;
  // A little over the middle, or under the menu's card where a narrow window puts the two in the same place.
  const under = clamp((CARD.right - (w - OBJECT.boxWidth * scale) / 2) / 60, 0, 1);
  const clear = clamp(CARD.bottom + (OBJECT.boxHeight * scale) / 2, 0.47 * h, LOW * h);
  return {
    w,
    h,
    k: Math.min(RATIO, cap / both(LABEL, wide)),
    scale,
    cx: w / 2,
    yObject: mix(0.47 * h, clear, under),
    yFixed: h - Math.max(16, 0.022 * h),
  };
}

export type Placed = {
  /** Pixels to a thousandth of an em. */
  scale: number;
  /** How much of the serif it is: 0 the sans, 1 the serif. */
  serif: number;
  /** Each letter: which, and where its origin is, in pixels. */
  letters: { ch: string; x: number; y: number }[];
  /** The black rectangle behind it, in pixels, once it has begun to open. What of the phrase is over it is white. */
  box: { x: number; y: number; w: number; h: number } | null;
};

/**
 * The phrase at a phase, in a composition: its size, how much of each face
 * it is, where each letter stands, and its rectangle. Nothing comes back for
 * one that is off the page or too small to see.
 */
export function place(phase: number, c: Composition): Placed | null {
  const grown = Math.pow(c.k, phase - 1);
  const scale = c.scale * grown;
  if (scale * CAP < 0.05) return null;

  // Its middle rides a straight line out of the fixed point, so the whole page is one zoom.
  const cy = c.yFixed + (c.yObject - c.yFixed) * grown;

  const m = serif(phase);
  const loose = ease(0, 0.7, phase);

  // The break: one move, each half going round its corner to the middle.
  const turn = ease(BREAK[0], BREAK[1], phase);
  const part = 1 - Math.pow(1 - turn, SQUARE);
  const slide = Math.pow(turn, SQUARE);

  const one = line(`${TOP} ${FOOT}`, m, loose);
  const top = line(TOP, m, loose);
  const foot = line(FOOT, m, loose);
  const oneMid = (one.left + one.right) / 2;
  const topX = mix(-oneMid, -(top.left + top.right) / 2, slide);
  const footX = mix(one.pens[TOP.length + 1] - oneMid, -(foot.left + foot.right) / 2, slide);
  const topY = mix(CAP / 2, -GAP / 2, part);
  const footY = mix(CAP / 2, CAP + GAP / 2, part);

  // The rectangle opens from the line through the middle of the phrase, up and down, and out past its ends.
  const open = ease(OPEN[0], OPEN[1], phase);
  const left = Math.min(topX + top.left, footX + foot.left) - PAD * open;
  const right = Math.max(topX + top.right, footX + foot.right) + PAD * open;
  const half = ((footY - topY + CAP) / 2 + PAD) * open;

  // Off the page altogether? (The serif's A stands a little over the cap line.)
  const above = Math.max(-(topY - CAP - 60), half);
  const below = Math.max(footY + OVER, half);
  if (cy + below * scale < 0 || cy - above * scale > c.h) return null;

  const letters: Placed["letters"] = [];
  for (let i = 0; i < TOP.length; i++) {
    if (TOP[i] !== " ") letters.push({ ch: TOP[i], x: c.cx + (top.pens[i] + topX) * scale, y: cy + topY * scale });
  }
  for (let i = 0; i < FOOT.length; i++) {
    letters.push({ ch: FOOT[i], x: c.cx + (foot.pens[i] + footX) * scale, y: cy + footY * scale });
  }
  const box = open > 0 ? { x: c.cx + left * scale, y: cy - half * scale, w: (right - left) * scale, h: 2 * half * scale } : null;
  return { scale, serif: m, letters, box };
}

/** The phases that can be on the page when the zoom stands at `z`: the largest first. */
export function phases(z: number) {
  const t = z - Math.floor(z);
  return [t + 2, t + 1, t, t - 1, t - 2, t - 3, t - 4];
}
