import { CAP, GLYPHS, OVER } from "./glyphs";

/**
 * The setting of THIS IS A SYMBOL: where each letter stands and what it is
 * made of, at every moment of the zoom.
 *
 * There is one phrase, on one line, in capitals, black on the white page,
 * and it is on the page many times over, each a fixed number of times
 * larger than the one under it. Each has a `phase`. At 0 it is the label:
 * small, a sans, spaced out, at the foot of the page. At 1 it is the
 * object: large, a serif, across the middle. Between the two it is partly
 * each: every letter is on its way from the one face to the other, and
 * that is all that happens to it but growing. Past 1 it goes on growing and
 * leaves by the top; before 0 it is a speck under the label, the label's
 * own label. Going in adds to every phase alike, so the label becomes the
 * object as the speck becomes the label, and the page at any whole number
 * is the page at 0.
 *
 * Lengths here are thousandths of an em until `place` turns them to pixels.
 * Where there are two of a thing, the first is the sans's and the second
 * the serif's.
 */

export const TEXT = "THIS IS A SYMBOL";

/** Space between every two letters: let out for the label, as small capitals want, and a little for the object, as capitals in a title are. */
const TRACK: [number, number] = [96, 34];

/** The space between words. */
const SPACE: [number, number] = [236, 262];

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
const RATIO = 8;

/** How tall the label's capitals are, in pixels: on a phone, and on a wide window. */
const LABEL: [number, number] = [9.8, 13.6];

/** How much of the window's width the object has: on a phone, and on a wide window. */
const SHARE: [number, number] = [0.9, 0.62];

/** The sans turns into the serif over this stretch of the phase. */
const TURN: [number, number] = [0.12, 0.97];

/** The label's letters close up to the object's spacing over this stretch. */
const CLOSE: [number, number] = [0, 0.7];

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

/** How much of the serif the phrase is, at a phase: none as the label, all as the object. */
export function serif(phase: number) {
  return ease(TURN[0], TURN[1], phase);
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

/** The object's width, for sizing it to a window. */
const OBJECT = (() => {
  const set = line(1, 1);
  return set.right - set.left;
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
  /** The middle of the object's capitals. */
  yObject: number;
  /** The point every phrase comes out of, near the foot of the window. */
  yFixed: number;
};

/** The page at rest, for a window: the object across the middle, and everything else follows from it. */
export function compose(w: number, h: number): Composition {
  const wide = clamp((w - 480) / 620, 0, 1);
  // Most of the window's width, and never so tall that it crowds the label.
  const scale = Math.min((both(SHARE, wide) * w) / OBJECT, (0.2 * h) / CAP);
  const cap = scale * CAP;
  // A little over the middle, or under the menu's card where the line would run in behind it.
  const under = clamp((CARD.right - (w - OBJECT * scale) / 2) / 60, 0, 1);
  const clear = clamp(CARD.bottom + cap / 2 + 0.02 * h, 0.47 * h, LOW * h);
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
};

/**
 * The phrase at a phase, in a composition: its size, how much of each face
 * it is, and where each letter stands. Nothing comes back for one that is
 * off the page or too small to see.
 */
export function place(phase: number, c: Composition): Placed | null {
  const grown = Math.pow(c.k, phase - 1);
  const scale = c.scale * grown;
  if (scale * CAP < 0.05) return null;

  // Its middle rides a straight line out of the fixed point, so the whole page is one zoom.
  const cy = c.yFixed + (c.yObject - c.yFixed) * grown;
  // Off the page altogether? (The serif's A stands a little over the cap line.)
  if (cy + (CAP / 2 + OVER) * scale < 0 || cy - (CAP / 2 + 60) * scale > c.h) return null;

  const m = serif(phase);
  const set = line(m, ease(CLOSE[0], CLOSE[1], phase));
  const mid = (set.left + set.right) / 2;
  const y = cy + (CAP / 2) * scale;

  const letters: Placed["letters"] = [];
  for (let i = 0; i < TEXT.length; i++) {
    if (TEXT[i] !== " ") letters.push({ ch: TEXT[i], x: c.cx + (set.pens[i] - mid) * scale, y });
  }
  return { scale, serif: m, letters };
}

/** The phases that can be on the page when the zoom stands at `z`: the largest first. */
export function phases(z: number) {
  const t = z - Math.floor(z);
  return [t + 3, t + 2, t + 1, t, t - 1, t - 2, t - 3, t - 4, t - 5];
}
