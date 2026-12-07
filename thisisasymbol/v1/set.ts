import { CAP, GLYPHS, OVER } from "./glyphs";

/**
 * The setting of THIS IS A SYMBOL: where each letter stands, at every moment
 * of the zoom.
 *
 * There is one phrase, and it is on the page many times over, each a fixed
 * number of times larger than the one under it. Each has a `phase`. At 0 it
 * is the label: one line, small, spaced out, at the foot of the page. At 1 it
 * is the object: two lines of one width, tight, in the middle. Past 1 it goes
 * on growing and leaves by the top; before 0 it is a speck under the label,
 * the label's own label. Going in adds to every phase alike, so the label
 * becomes the object as the speck becomes the label, and the page at any
 * whole number is the page at 0.
 *
 * Lengths here are thousandths of an em until `place` turns them to pixels.
 */

export const TOP = "THIS IS A";
export const FOOT = "SYMBOL";

/** Space between every two letters: let out for the label, taken in for the object. */
const TRACK_LABEL = 96;
const TRACK_OBJECT = -24;

/** The label's word space. The object's is whatever makes its two lines one width. */
const SPACE_LABEL = 236;

/** White between the object's two lines, baseline to cap line. */
const GAP = 136;

/**
 * Pairs, set by eye at the object's size. The font kerns none of these.
 * A minus closes the pair up.
 */
const KERN: Record<string, number> = {
  IS: -4,
  SY: 4,
  YM: -14,
  BO: -4,
  OL: -8,
};

/**
 * How far a letter at the end of a line stands out past the edge the line is
 * set to, so that the edge looks straight: a round or a point reads short
 * of a flat.
 */
const HANG_LEFT: Record<string, number> = { S: 13 };
const HANG_RIGHT: Record<string, number> = { A: 16 };

/** A phrase a level in is this many times smaller, where the window has the room. */
const RATIO = 12;

/** The label's capitals are never shorter than this, in pixels. */
const LABEL_MIN = 7.4;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** 0 before `a`, 1 after `b`, and between them a rise that starts and stops gently. */
function ease(a: number, b: number, v: number) {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * t * (t * (t * 6 - 15) + 10);
}

type Line = { pens: number[]; left: number; right: number };

/** One line: where each letter's origin stands, and the two edges the line is set to. */
function line(text: string, track: number, space: number): Line {
  const pens: number[] = [];
  let x = 0;
  for (let i = 0; i < text.length; i++) {
    pens.push(x);
    const ch = text[i];
    const next = text[i + 1];
    if (next === undefined) break;
    x += (ch === " " ? space : GLYPHS[ch].adv) + track + (KERN[ch + next] ?? 0);
  }
  const first = text[0];
  const last = text[text.length - 1];
  return {
    pens,
    left: GLYPHS[first].x0 + (HANG_LEFT[first] ?? 0),
    right: pens[pens.length - 1] + GLYPHS[last].x1 - (HANG_RIGHT[last] ?? 0),
  };
}

/** The word space that sets THIS IS A to the width of SYMBOL. */
function justified(track: number) {
  const top = line(TOP, track, 0);
  const foot = line(FOOT, track, 0);
  return (foot.right - foot.left - (top.right - top.left)) / 2;
}

/** The object's width and height, for sizing it to a window. */
const OBJECT = (() => {
  const foot = line(FOOT, TRACK_OBJECT, 0);
  return { width: foot.right - foot.left, height: 2 * CAP + GAP };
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
  // Half the window on a wide one, three quarters of it on a phone, and never taller than the window allows.
  const share = mix(0.74, 0.5, clamp((w - 480) / 620, 0, 1));
  const width = Math.min(share * w, 0.95 * h);
  const scale = width / OBJECT.width;
  const cap = scale * CAP;
  const k = cap / Math.max(cap / RATIO, LABEL_MIN);
  return {
    w,
    h,
    k,
    scale,
    cx: w / 2,
    yObject: 0.46 * h,
    yFixed: h - Math.max(16, 0.022 * h),
  };
}

export type Placed = {
  /** Pixels to a thousandth of an em. */
  scale: number;
  /** Each letter: which, and where its origin is, in pixels. */
  letters: { ch: string; x: number; y: number }[];
};

/**
 * The phrase at a phase, in a composition: its size, and where each letter
 * stands. Nothing comes back for one that is off the page or too small to see.
 */
export function place(phase: number, c: Composition): Placed | null {
  const grown = Math.pow(c.k, phase - 1);
  const scale = c.scale * grown;
  if (scale * CAP < 0.05) return null;

  // Its middle rides a straight line out of the fixed point, so the whole page is one zoom.
  const cy = c.yFixed + (c.yObject - c.yFixed) * grown;

  // The label is let out and the object taken in, as type is from small to large.
  const track = mix(TRACK_LABEL, TRACK_OBJECT, ease(0, 0.6, phase));
  const space = mix(SPACE_LABEL, justified(track), ease(0.08, 0.66, phase));

  // The line breaks before SYMBOL: the two halves part, one up and one down, then slide over each other.
  const part = ease(0.33, 0.6, phase);
  const slide = ease(0.52, 0.92, phase);

  const one = line(`${TOP} ${FOOT}`, track, space);
  const top = line(TOP, track, space);
  const foot = line(FOOT, track, space);
  const oneMid = (one.left + one.right) / 2;
  const topX = mix(-oneMid, -(top.left + top.right) / 2, slide);
  const footX = mix(one.pens[TOP.length + 1] - oneMid, -(foot.left + foot.right) / 2, slide);
  const topY = mix(CAP / 2, -GAP / 2, part);
  const footY = mix(CAP / 2, CAP + GAP / 2, part);

  // Off the page altogether?
  const half = (Math.max(one.right - one.left, top.right - top.left) / 2 + 60) * scale;
  if (cy + (footY + OVER) * scale < 0 || cy + (topY - CAP - OVER) * scale > c.h) return null;
  if (c.cx + half < 0 || c.cx - half > c.w) return null;

  const letters: Placed["letters"] = [];
  for (let i = 0; i < TOP.length; i++) {
    if (TOP[i] !== " ") letters.push({ ch: TOP[i], x: c.cx + (top.pens[i] + topX) * scale, y: cy + topY * scale });
  }
  for (let i = 0; i < FOOT.length; i++) {
    letters.push({ ch: FOOT[i], x: c.cx + (foot.pens[i] + footX) * scale, y: cy + footY * scale });
  }
  return { scale, letters };
}

/** The phases that can be on the page when the zoom stands at `z`: the largest first. */
export function phases(z: number) {
  const t = z - Math.floor(z);
  return [t + 2, t + 1, t, t - 1, t - 2, t - 3];
}
