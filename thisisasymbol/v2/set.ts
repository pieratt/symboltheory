import { CAP, GLYPHS, OVER } from "./glyphs";

/**
 * The setting of THIS IS A SYMBOL: where each letter stands and what it is
 * made of, at every moment of the zoom.
 *
 * There is one phrase, on one line, and it is on the page many times over,
 * each a fixed number of times larger than the one under it. Each has a
 * `phase`. At 0 it is the label: small, a sans, spaced out, at the foot of
 * the page. At 1 it is the object: large, a serif, in the middle. Between
 * the two it is partly each. Past 1 it goes on growing and leaves by the
 * top; before 0 it is a speck under the label, the label's own label. Going
 * in adds to every phase alike, so the label becomes the object as the speck
 * becomes the label, and the page at any whole number is the page at 0.
 *
 * Lengths here are thousandths of an em until `place` turns them to pixels.
 * Where there are two of a thing, the first is the sans's and the second
 * the serif's.
 */

export const TEXT = "THIS IS A SYMBOL";

/** Space between every two letters: let out for the label, and a little for the object, as capitals in a title are. */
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

/** A phrase a level in is this many times smaller, where the window has the room. */
const RATIO = 6.5;

/** The label's capitals are never shorter than this, in pixels. */
const LABEL_MIN = 7.4;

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

/** The line: where each letter's origin stands, and where its ink starts and stops. `m` is how much of the serif it is. */
function line(m: number, loose: number): Line {
  const track = both(TRACK, loose);
  const space = both(SPACE, loose);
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
  const first = GLYPHS[TEXT[0]];
  const last = GLYPHS[TEXT[TEXT.length - 1]];
  return { pens, left: both(first.x0, m), right: pens[pens.length - 1] + both(last.x1, m) };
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
  /** The middle of the object. */
  yObject: number;
  /** The point every phrase comes out of, near the foot of the window. */
  yFixed: number;
};

/** The page at rest, for a window: the object across the middle, and everything else follows from it. */
export function compose(w: number, h: number): Composition {
  // Half the window on a wide one, most of it on a phone, and never so tall that it crowds the label.
  const share = mix(0.86, 0.52, clamp((w - 480) / 620, 0, 1));
  const scale = Math.min((share * w) / OBJECT, (0.2 * h) / CAP);
  const cap = scale * CAP;
  const k = cap / Math.max(cap / RATIO, LABEL_MIN);
  return {
    w,
    h,
    k,
    scale,
    cx: w / 2,
    yObject: 0.5 * h,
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
  const set = line(m, ease(0, 0.7, phase));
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
  return [t + 2, t + 1, t, t - 1, t - 2, t - 3, t - 4, t - 5];
}
