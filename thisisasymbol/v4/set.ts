import { CAP, GLYPHS } from "./glyphs";

/**
 * The setting of THIS IS A SYMBOL: where each letter stands, how large it
 * is and what it is made of, at every moment of the zoom.
 *
 * There is one phrase, and it is on the page many times over, each a fixed
 * number of times larger than the one under it. Each has a `phase`. At 0 it
 * is the label: one line of a sans, small, at the foot of the page, with a
 * full stop. At 1 it is the object, a mark: the word Symbol large in a
 * script across the middle, and THIS IS A small over it, still the sans.
 *
 * Between the two, the phrase is two things going at two speeds. The word
 * grows as the page does, about a point of its own, and its capitals turn
 * into the script's letters as it goes. THIS IS A hardly grows at all, and
 * climbs faster, about another point. Each keeps the one speed from the
 * moment the label leaves its place, and that alone brings them from side
 * by side to one over the other: the small one is over the word's first
 * letter before the word has grown out under it. Past 1 the mark goes on
 * growing as one thing and leaves by the top; before 0 it is a speck under
 * the label, the label's own label. Going in adds to every phase alike, so
 * the page at any whole number is the page at 0.
 *
 * Lengths here are thousandths of the sans's em until `place` turns them to
 * pixels. Where there are two of a thing, the first is the label's and the
 * second the object's.
 */

export const SLOGAN = "THIS IS A";
export const WORD = "SYMBOL.";

/** Space between every two letters of the sans: as the label, and as the small line over the word. The script has none added. */
const TRACK: [number, number] = [96, 150];

/** The space between words in the sans. */
const SPACE: [number, number] = [236, 250];

/** Pairs in the sans, set by eye. The font's own kerning is not used. A minus closes the pair up. The script keeps its own. */
const KERN: Record<string, number> = {
  IS: -4,
  SY: 4,
  YM: -14,
  BO: -4,
  OL: -8,
  "L.": -36,
};

/** In the object, THIS IS A is this much of the size the sans would be there. */
const SMALL = 0.16;

/** In the object, the word's baseline is this far under the middle of the mark, and the small line's baseline this far over the word's. */
const DROP = 560;
const RISE = 1330;

/** How far the mark goes above and below its middle, for fitting it to a window: the small line's top, the y's tail. */
const ABOVE = RISE - DROP + CAP * SMALL;
const BELOW = DROP + 625;

/** A phrase a level in is never more than this many times smaller. */
const RATIO = 10;

/** How tall the label's capitals are, in pixels: on a phone, and on a wide window. */
const LABEL: [number, number] = [9.8, 13.6];

/** How far ahead of an even rate THIS IS A sets off: this much faster at first, and as much slower at the last. */
const LEAD = 0.4;

/** The word turns from the sans into the script over this stretch of the phase. */
const TURN: [number, number] = [0.04, 0.92];

/**
 * The site's menu is a card over the top left of every page, this wide and
 * this tall with its margin, in pixels. Where the mark would stand under
 * it, the mark stands lower, as far down as `LOW` of the window.
 */
const CARD = { right: 340, bottom: 448 };
const LOW = 0.64;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const both = (pair: [number, number], t: number) => mix(pair[0], pair[1], t);

/** 0 before `a`, 1 after `b`, and between them a rise that starts and stops gently. */
export function ease(a: number, b: number, v: number) {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * t * (t * (t * 6 - 15) + 10);
}

type Line = { pens: number[]; left: number; right: number };

/**
 * A line: where each letter's origin stands, and where its ink starts and
 * stops. `m` is how much of the script it is, `track` and `space` what is
 * added between letters and what a space is, and `upTo` the last letter
 * whose ink counts (a full stop hangs outside).
 */
function line(text: string, m: number, track: number, space: number, upTo = text.length - 1): Line {
  const pens: number[] = [];
  let x = 0;
  for (let i = 0; i < text.length; i++) {
    pens.push(x);
    const ch = text[i];
    const next = text[i + 1];
    if (next === undefined) break;
    x += (ch === " " ? space : both(GLYPHS[ch].adv, m)) + track * (1 - m) + (KERN[ch + next] ?? 0) * (1 - m);
  }
  return { pens, left: both(GLYPHS[text[0]].x0, m), right: pens[upTo] + both(GLYPHS[text[upTo]].x1, m) };
}

/** The label, whole: one line of the sans. Its middle is the middle of its letters; the full stop hangs. */
const LABELLED = (() => {
  const text = `${SLOGAN} ${WORD}`;
  const all = line(text, 0, TRACK[0], SPACE[0], text.length - 2);
  const mid = (all.left + all.right) / 2;
  const start = SLOGAN.length + 1;
  const slogan = line(SLOGAN, 0, TRACK[0], SPACE[0]);
  const word = line(WORD, 0, TRACK[0], SPACE[0], WORD.length - 2);
  return {
    /** Where the middle of each part is from the middle of the line. */
    slogan: (slogan.left + slogan.right) / 2 - mid,
    word: all.pens[start] + (word.left + word.right) / 2 - mid,
  };
})();

/** The word as the script, for sizing the object to a window. */
const WRITTEN = (() => {
  const word = line(WORD, 1, 0, 0, WORD.length - 2);
  return word.right - word.left;
})();

export type Composition = {
  /** The window. */
  w: number;
  h: number;
  /** How many times larger each phrase is than the one under it. */
  k: number;
  /** Pixels to a thousandth of an em, for the object's word. */
  scale: number;
  /** THIS IS A, in the object, is this much of that. */
  small: number;
  /** Every phrase is centred on this line. */
  cx: number;
  /** The middle of the object. */
  yObject: number;
  /** The point every phrase comes out of, near the foot of the window. */
  yFixed: number;
};

/** The page at rest, for a window: the mark in the middle, and everything else follows from it. */
export function compose(w: number, h: number): Composition {
  const wide = clamp((w - 480) / 620, 0, 1);
  // The word is half the window on a wide one, most of it on a phone, and the mark never over half the window's height.
  const scale = Math.min((mix(0.82, 0.5, wide) * w) / WRITTEN, (0.5 * h) / (ABOVE + BELOW));
  const k = Math.min(RATIO, (scale * CAP) / both(LABEL, wide));
  // The small line is never smaller in the object than it was in the label.
  const small = Math.max(SMALL, 1.15 / k);
  // A little over the middle, or under the menu's card where a narrow window puts the two in the same place.
  const under = clamp((CARD.right - (w - WRITTEN * scale) / 2) / 60, 0, 1);
  const clear = clamp(CARD.bottom + ABOVE * scale, 0.47 * h, LOW * h);
  return {
    w,
    h,
    k,
    scale,
    small,
    cx: w / 2,
    yObject: mix(0.47 * h, clear, under),
    yFixed: h - Math.max(16, 0.022 * h),
  };
}

/** Some letters of one size and one make. */
export type Part = {
  /** Pixels to a thousandth of an em. */
  scale: number;
  /** How much of the script it is: 0 the sans, 1 the script. */
  script: number;
  /** Each letter: which, and where its origin is, in pixels. */
  letters: { ch: string; x: number; y: number }[];
};

/**
 * The phrase at a phase, in a composition: THIS IS A and the word, each
 * with its size, its make, and where its letters stand. Nothing comes back
 * for one that is off the page or too small to see.
 */
export function place(phase: number, c: Composition): Part[] | null {
  const { k } = c;
  const grown = Math.pow(k, phase - 1);
  const scale = c.scale * grown;
  if (scale * CAP < 0.05) return null;

  // The middle of the phrase rides a straight line out of the fixed point, so the whole page is one zoom.
  const middle = (g: number) => c.yFixed + (c.yObject - c.yFixed) * g;

  // Where the middle of each part's baseline is, and how large THIS IS A is, as the label and as the object.
  const labelled = c.scale / k;
  const from = {
    word: [c.cx + LABELLED.word * labelled, middle(1 / k) + (CAP / 2) * labelled],
    slogan: [c.cx + LABELLED.slogan * labelled, middle(1 / k) + (CAP / 2) * labelled],
  };
  const to = {
    word: [c.cx, middle(1) + DROP * c.scale],
    slogan: [c.cx, middle(1) + (DROP - RISE) * c.scale],
  };

  let word: number[];
  let slogan: number[];
  let size: number;
  let far: number;
  if (phase <= 0 || phase >= 1) {
    // One thing: the label, or the mark, larger or smaller about the fixed point.
    const rest = phase <= 0 ? from : to;
    const was = phase <= 0 ? 1 / k : 1;
    const about = [c.cx, c.yFixed];
    word = rest.word.map((v, i) => about[i] + ((v - about[i]) * grown) / was);
    slogan = rest.slogan.map((v, i) => about[i] + ((v - about[i]) * grown) / was);
    size = phase <= 0 ? scale : scale * c.small;
    far = phase <= 0 ? 0 : 1;
  } else {
    // Two things at two speeds. The word grows as the page does, on a line of its own.
    const left = (1 - grown) / (1 - 1 / k);
    word = to.word.map((v, i) => v + (from.word[i] - v) * left);
    // THIS IS A grows only from its size in the label to its size in the object, at one rate, on its own line.
    // It is a little ahead of that rate at first, so its A is clear of the S as the word grows out under it.
    const all = c.small * k;
    const ahead = phase + LEAD * phase * (1 - phase);
    const now = Math.pow(all, ahead);
    far = Math.abs(all - 1) < 1e-3 ? ahead : (now - 1) / (all - 1);
    slogan = to.slogan.map((v, i) => v + (from.slogan[i] - v) * (1 - far));
    size = labelled * now;
  }

  // Off the page altogether?
  if (word[1] + 660 * scale < 0 || Math.min(slogan[1] - CAP * size, word[1] - 1130 * scale) > c.h) return null;

  const m = ease(TURN[0], TURN[1], phase);
  const parts: Part[] = [];

  const top = line(SLOGAN, 0, mix(TRACK[0], TRACK[1], far), mix(SPACE[0], SPACE[1], far));
  const topMid = (top.left + top.right) / 2;
  parts.push({
    scale: size,
    script: 0,
    letters: [...SLOGAN].flatMap((ch, i) => (ch === " " ? [] : [{ ch, x: slogan[0] + (top.pens[i] - topMid) * size, y: slogan[1] }])),
  });

  const foot = line(WORD, m, TRACK[0], SPACE[0], WORD.length - 2);
  const footMid = (foot.left + foot.right) / 2;
  parts.push({
    scale,
    script: m,
    letters: [...WORD].map((ch, i) => ({ ch, x: word[0] + (foot.pens[i] - footMid) * scale, y: word[1] })),
  });
  return parts;
}

/** The phases that can be on the page when the zoom stands at `z`: the largest first. */
export function phases(z: number) {
  const t = z - Math.floor(z);
  return [t + 2, t + 1, t, t - 1, t - 2, t - 3];
}
