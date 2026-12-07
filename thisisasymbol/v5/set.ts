import { CAP, GLYPHS, OVER } from "./glyphs";

/**
 * The setting of THIS IS A SYMBOL: where each letter stands and what it is
 * made of, at every moment of the zoom.
 *
 * There is one phrase, and it is on the page many times over, each a fixed
 * number of times larger than the one under it. Each has a `phase`. At 0 it
 * is the label: one line of a sans, small, at the foot of the page, with a
 * full stop. At 1 it is the object: two lines of a serif, large, in the
 * middle, THIS IS A over SYMBOL. All of it is black on the white page.
 *
 * Between the two, its letters go from the one face to the other, and its
 * two halves go up the page at two speeds. Each is on a straight line of
 * its own from where it is in the label to where it is in the object, and
 * keeps to it from the moment the label leaves its place: THIS IS A the
 * faster, SYMBOL the slower, so the one is over the other before long.
 * Then the two come to the middle together. Past 1 the object goes on
 * growing and leaves by the top; before 0 it is a speck under the label,
 * the label's own label. Going in adds to every phase alike, so the page at
 * any whole number is the page at 0.
 *
 * Lengths here are thousandths of an em until `place` turns them to pixels.
 * Where there are two of a thing, the first is the sans's and the second
 * the serif's.
 */

export const TOP = "THIS IS A";
export const FOOT = "SYMBOL.";

/** Space between every two letters: let out for the label, and a little for the object, as capitals in a title are. */
const TRACK: [number, number] = [96, 34];

/** The space between words. */
const SPACE: [number, number] = [236, 262];

/** White between the object's two lines, baseline to cap line. */
const GAP = 330;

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
  "L.": [-36, -30],
  " A": [0, -8],
  "A ": [0, 30],
};

/** A phrase a level in is never more than this many times smaller. */
const RATIO = 8;

/** How tall the label's capitals are, in pixels: on a phone, and on a wide window. */
const LABEL: [number, number] = [9.8, 13.6];

/**
 * The two halves begin to come to the middle once they are this much of the
 * way apart, up and down, and no sooner: SYMBOL cannot come in under the A
 * before the A is over it.
 */
const MEET = 0.72;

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
  return ease(0.12, 0.97, phase);
}

type Line = { pens: number[]; left: number; right: number };

/** A line: where each letter's origin stands, and where its ink starts and stops. `m` is how much of the serif it is. A full stop at its end hangs outside. */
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
  const last = text.endsWith(".") ? text.length - 2 : text.length - 1;
  return { pens, left: both(GLYPHS[text[0]].x0, m), right: pens[last] + both(GLYPHS[text[last]].x1, m) };
}

/** The object's width and height, for sizing it to a window. */
const OBJECT = (() => {
  const top = line(TOP, 1, 1);
  const foot = line(FOOT, 1, 1);
  return { width: Math.max(top.right - top.left, foot.right - foot.left), height: 2 * CAP + GAP };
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

/** The page at rest, for a window: the object in the middle, and everything else follows from it. */
export function compose(w: number, h: number): Composition {
  const wide = clamp((w - 480) / 620, 0, 1);
  // Under half the window on a wide one, most of it on a phone, and never so tall that it crowds the label.
  const scale = Math.min((mix(0.84, 0.44, wide) * w) / OBJECT.width, (0.32 * h) / OBJECT.height);
  // A little over the middle, or under the menu's card where a narrow window puts the two in the same place.
  const under = clamp((CARD.right - (w - OBJECT.width * scale) / 2) / 60, 0, 1);
  const clear = clamp(CARD.bottom + (OBJECT.height * scale) / 2 + 0.01 * h, 0.47 * h, LOW * h);
  return {
    w,
    h,
    k: Math.min(RATIO, (scale * CAP) / both(LABEL, wide)),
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

  const m = serif(phase);
  const loose = ease(0, 0.7, phase);

  // How far apart the two halves are, up and down. Each is on a straight line up the page, from its place in the
  // label to its place in the object, and that is this much of the way from one line to two.
  const part = clamp(((1 - Math.pow(c.k, -phase)) * c.k) / (c.k - 1), 0, 1);
  // How far they have come to the middle.
  const meet = ease(MEET, 1, part);

  const one = line(`${TOP} ${FOOT}`, m, loose);
  const top = line(TOP, m, loose);
  const foot = line(FOOT, m, loose);
  const oneMid = (one.left + one.right) / 2;
  const topX = mix(-oneMid, -(top.left + top.right) / 2, meet);
  const footX = mix(one.pens[TOP.length + 1] - oneMid, -(foot.left + foot.right) / 2, meet);
  const topY = mix(CAP / 2, -GAP / 2, part);
  const footY = mix(CAP / 2, CAP + GAP / 2, part);

  // Off the page altogether? (The serif's A stands a little over the cap line.)
  if (cy + (footY + OVER) * scale < 0 || cy + (topY - CAP - 60) * scale > c.h) return null;

  const letters: Placed["letters"] = [];
  for (let i = 0; i < TOP.length; i++) {
    if (TOP[i] !== " ") letters.push({ ch: TOP[i], x: c.cx + (top.pens[i] + topX) * scale, y: cy + topY * scale });
  }
  for (let i = 0; i < FOOT.length; i++) {
    letters.push({ ch: FOOT[i], x: c.cx + (foot.pens[i] + footX) * scale, y: cy + footY * scale });
  }
  return { scale, serif: m, letters };
}

/** The phases that can be on the page when the zoom stands at `z`: the largest first. */
export function phases(z: number) {
  const t = z - Math.floor(z);
  return [t + 2, t + 1, t, t - 1, t - 2, t - 3, t - 4];
}
