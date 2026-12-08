import { DOWN, GLYPHS, UP, X } from "./glyphs";

/**
 * The setting of This is a Symbol: where each letter stands and what it is
 * made of, at every moment of the zoom.
 *
 * There is one phrase, on one line, black on the white page, and it is on
 * the page many times over, each a fixed number of times larger than the
 * one under it. Each has a `phase`. At 0 it is the label: small, a sans, at
 * the foot of the page. At 1 it is the object: large, a serif, across the
 * middle. Between the two it is partly each, and that is all that happens
 * to it but growing. Past 1 it goes on growing and leaves by the top;
 * before 0 it is a speck under the label, the label's own label.
 *
 * Each says the phrase its own way, one of `SPELLINGS`: with capitals or
 * without, run together or not, with a full stop or none. A phrase keeps
 * its spelling as it grows, so the label that says "thisisasymbol" becomes
 * the object that says it. Going in a level, every phrase is where the one
 * over it was, and the page at any whole number is the page at 0 but for
 * what is spelt.
 *
 * Lengths here are thousandths of an em until `place` turns them to pixels.
 * Where there are two of a thing, the first is the sans's and the second
 * the serif's.
 */

/** The ways the phrase is spelt, in the order going in finds them. The first is the object when the zoom stands at 0. */
export const SPELLINGS = [
  "This is a symbol",
  "thisisasymbol",
  "THIS IS A SYMBOL.",
  "This is a Symbol?",
  "This, is a symbol.",
  "this is a symbol",
  "THISISASYMBOL",
  "This is a symbol.",
  "this is a symbol.",
];

/**
 * Space between every two letters. Small letters are let out a little for
 * the label, as small type is, and not at all for the object; a phrase all
 * in capitals is let out more, as capitals in a title are.
 */
const TRACK: [number, number] = [16, 0];
const TRACK_CAPS: [number, number] = [96, 38];

/** The space between words. */
const SPACE: [number, number] = [262, 250];

/**
 * Pairs, set by eye in each face. Neither font's own kerning is used.
 * A minus closes the pair up.
 */
const KERN: Record<string, [number, number]> = {
  Th: [0, -28],
  "l?": [10, 44],
  TH: [0, 55],
  IS: [-4, -11],
  SY: [4, 48],
  YM: [-14, 86],
  MB: [0, 11],
  BO: [-4, 9],
  OL: [-8, -13],
  "L.": [-36, -33],
  " A": [0, -9],
  "A ": [0, 33],
};

/** A phrase a level in is never more than this many times smaller. */
const RATIO = 8;

/** How tall the label's small letters are, an x of it, in pixels: on a phone, and on a wide window. */
const LABEL: [number, number] = [7, 10.4];

/** How much of the window's width the widest spelling has, as the object: on a phone, and on a wide window. */
const SHARE: [number, number] = [0.92, 0.8];

/** The letters turn from the sans into the serif over this stretch of the phase. */
const TURN: [number, number] = [0.12, 0.97];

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

/**
 * A line: where each letter's origin stands, and where its ink starts and
 * stops. `m` is how much of the serif it is. A full stop at its end hangs
 * outside.
 */
function line(text: string, m: number, loose: number): Line {
  const caps = text === text.toUpperCase();
  const track = caps ? both(TRACK_CAPS, loose) : both(TRACK, m);
  const space = both(SPACE, m);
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
  const last = text.endsWith(".") ? text.length - 2 : text.length - 1;
  return { pens, left: both(GLYPHS[text[0]].x0, m), right: pens[last] + both(GLYPHS[text[last]].x1, m) };
}

/** The width of the widest spelling as the object, for sizing it to a window. */
const OBJECT = Math.max(
  ...SPELLINGS.map((text) => {
    const set = line(text, 1, 1);
    return set.right - set.left;
  }),
);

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
  /** The middle of the object's small letters. */
  yObject: number;
  /** The point every phrase comes out of, near the foot of the window. */
  yFixed: number;
};

/** The page at rest, for a window: the object across the middle, and everything else follows from it. */
export function compose(w: number, h: number): Composition {
  const wide = clamp((w - 480) / 620, 0, 1);
  // Most of the window's width, and never so tall that it crowds the label.
  const scale = Math.min((both(SHARE, wide) * w) / OBJECT, (0.2 * h) / UP);
  const tall = scale * UP;
  // A little over the middle, or under the menu's card where the line would run in behind it.
  const under = clamp((CARD.right - (w - OBJECT * scale) / 2) / 60, 0, 1);
  const clear = clamp(CARD.bottom + tall - (scale * X) / 2 + 0.02 * h, 0.47 * h, LOW * h);
  return {
    w,
    h,
    k: Math.min(RATIO, (scale * X) / both(LABEL, wide)),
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
 * A phrase at a phase, in a composition: its size, how much of each face it
 * is, and where each letter stands. `which` is its spelling. Nothing comes
 * back for one that is off the page or too small to see.
 */
export function place(phase: number, which: number, c: Composition): Placed | null {
  const grown = Math.pow(c.k, phase - 1);
  const scale = c.scale * grown;
  if (scale * X < 0.04) return null;

  // Its middle rides a straight line out of the fixed point, so the whole page is one zoom.
  const cy = c.yFixed + (c.yObject - c.yFixed) * grown;
  // Off the page altogether?
  if (cy + (X / 2 + DOWN) * scale < 0 || cy + (X / 2 - UP) * scale > c.h) return null;

  const text = SPELLINGS[which];
  const m = serif(phase);
  const set = line(text, m, ease(0, 0.7, phase));
  const mid = (set.left + set.right) / 2;
  const y = cy + (X / 2) * scale;

  const letters: Placed["letters"] = [];
  for (let i = 0; i < text.length; i++) {
    if (text[i] !== " ") letters.push({ ch: text[i], x: c.cx + (set.pens[i] - mid) * scale, y });
  }
  return { scale, serif: m, letters };
}

/**
 * The phrases that can be on the page when the zoom stands at `z`, the
 * largest first: the phase of each, and which spelling it is. A phrase
 * keeps its spelling as the zoom goes by.
 */
export function phases(z: number) {
  const whole = Math.floor(z);
  const t = z - whole;
  const n = SPELLINGS.length;
  return [3, 2, 1, 0, -1, -2, -3, -4, -5].map((j) => ({ phase: t + j, which: (((1 - j + whole) % n) + n) % n }));
}
