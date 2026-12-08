import { CAP, LETTERS, MARK } from "./glyphs";

/**
 * The setting of THIS IS A SYMBOL: where each letter stands and what it is
 * made of, at every moment of the zoom.
 *
 * There is one phrase, and it is on the page many times over, each a fixed
 * number of times larger than the one under it. Each has a `phase`. At 0 it
 * is the label: one line of a sans, small, at the foot of the page, with a
 * full stop. At 1 it is the object, a mark Ben drew: SYMBOL in outlined
 * block letters on an arch, and THIS IS A small and slanted in the hollow
 * under it. All of it is black on the white page.
 *
 * Between the two, each letter goes from the sans to the drawn one, and the
 * two halves go up the page at two speeds from the first moment. SYMBOL
 * grows `k` times and goes up fast, a zoom about a point of its own. THIS
 * IS A grows a third as much, and later, and goes up slowly: the word goes
 * up and over it, and it comes in under the word. Then the word's ends
 * come down either side of it, the two grow as one thing, and last the
 * letters of the word open into outlines. Past 1 the mark goes on growing and
 * leaves by the top; before 0 it is a speck under the label, the label's
 * own label. Going in adds to every phase alike, so the page at any whole
 * number is the page at 0.
 *
 * Lengths here are thousandths of an em until `place` turns them to pixels.
 */

export const TEXT = "THIS IS A SYMBOL.";

/** The label: space between every two letters, the space between words, and pairs set by eye. */
const TRACK = 96;
const SPACE = 236;
const KERN: Record<string, number> = { IS: -4, SY: 4, YM: -14, BO: -4, OL: -8, "L.": -36 };

/** A phrase a level in is never more than this many times smaller. */
const RATIO = 10;

/** How tall the label's capitals are, in pixels: on a phone, and on a wide window. */
const LABEL: [number, number] = [9.8, 13.6];

/** The letters turn from the sans into the drawn ones over this stretch of the phase, and the full stop closes up. */
const TURN: [number, number] = [0.04, 0.8];

/**
 * The word is on a straight line until its S is past THIS IS A, and bends
 * into its arch over this stretch of the phase. Until then it rides at the height of the
 * arch's crown, `CROWN` from the middle of the mark, so that the bending is
 * its ends coming down, not its middle going up.
 */
const ARCH: [number, number] = [0.42, 0.9];
const CROWN = -185;

/**
 * And its ends come down only as THIS IS A gets small enough to stand
 * between them: from when it is the first of these beside the word, to when
 * it is the second. (In the mark it is `MARK.small`.)
 */
const ROOM: [number, number] = [0.5, 0.37];

/**
 * THIS IS A grows a third as much as the word, and later: its own phase is
 * the phrase's to this power, which keeps it small enough for the hollow of
 * the arch from the time the arch is there.
 */
const LAG = 2.6;

/**
 * Where THIS IS A is: at first where the label has it, at last where the
 * mark has it under the word, wherever the word then is; and between, on
 * its way from the one to the other. It goes up over this stretch of the
 * phase.
 */
const JOIN: [number, number] = [0, 0.5];

/**
 * The two cross only as the word gets clear: from when there is this much
 * white between the foot of the word and the top of THIS IS A, in capitals
 * of THIS IS A, to when there is this much. Until then the word grows from
 * its left end, which stays where it is, and THIS IS A keeps its place
 * across; then the word goes over to the middle and THIS IS A in under
 * it. So the S is over the A before either is in the other's way, in a
 * window of any shape. The arch waits on this too.
 */
const CLEAR: [number, number] = [0.1, 0.34];

/** The letters of the word open into outlines over this stretch. */
const OPEN: [number, number] = [0.8, 1];

/** Until they open, the white inside them is closed up by this much from every side: more than half its width. */
export const INLINE = 60;

/**
 * The site's menu is a card over the top left of every page, this wide and
 * this tall with its margin, in pixels. Where the mark would stand under
 * it, the mark stands lower, as far down as `LOW` of the window.
 */
const CARD = { right: 340, bottom: 448 };
const LOW = 0.64;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** 0 before `a`, 1 after `b`, and between them a rise that starts and stops gently. */
export function ease(a: number, b: number, v: number) {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * t * (t * (t * 6 - 15) + 10);
}

/**
 * The label, set: for each letter of `LETTERS`, where the middle of its ink
 * is from the middle of its half, and where the middle of each half is from
 * the middle of the line. A full stop hangs outside the line.
 */
const SET = (() => {
  const mids: [number, number][] = [];
  const ends: [number, number][] = [
    [Infinity, -Infinity],
    [Infinity, -Infinity],
  ];
  let x = 0;
  let n = 0;
  for (let i = 0; i < TEXT.length; i++) {
    const ch = TEXT[i];
    const next = TEXT[i + 1] ?? "";
    if (ch === " ") {
      x += SPACE + TRACK;
      continue;
    }
    const letter = LETTERS[n++];
    mids.push([x + letter.mid[0], CAP / 2 + letter.mid[1]]);
    if (ch !== ".") {
      ends[letter.part][0] = Math.min(ends[letter.part][0], x + letter.x0);
      ends[letter.part][1] = Math.max(ends[letter.part][1], x + letter.x1);
    }
    x += letter.adv + TRACK + (KERN[ch + next] ?? 0);
  }
  const middle = (ends[0][0] + ends[1][1]) / 2;
  const half = ends.map((e) => (e[0] + e[1]) / 2);
  return {
    /** Each half's middle, from the middle of the line. */
    half: half.map((v) => v - middle),
    /** Each letter's middle, from the middle of its half. */
    at: mids.map((p, i) => [p[0] - half[LETTERS[i].part], p[1]] as [number, number]),
  };
})();

/** The first letter of the word, and half the width of its ink in the label. */
const FIRST = LETTERS.findIndex((letter) => letter.part === 1);
const INK = (LETTERS[FIRST].x1 - LETTERS[FIRST].x0) / 2;

export type Composition = {
  /** The window. */
  w: number;
  h: number;
  /** How many times larger each phrase is than the one under it. */
  k: number;
  /** Pixels to a thousandth of an em, for the mark's word. */
  scale: number;
  /** Every phrase is centred on this line. */
  cx: number;
  /** The middle of the mark. */
  yObject: number;
  /** The point every phrase comes out of, near the foot of the window. */
  yFixed: number;
};

/** The page at rest, for a window: the mark in the middle, and everything else follows from it. */
export function compose(w: number, h: number): Composition {
  const wide = clamp((w - 480) / 620, 0, 1);
  // Under half the window on a wide one, most of it on a phone, and never so tall that it crowds the label.
  const scale = Math.min((mix(0.84, 0.46, wide) * w) / MARK.width, (0.34 * h) / MARK.height);
  // A little over the middle, or under the menu's card where a narrow window puts the two in the same place.
  const under = clamp((CARD.right - (w - MARK.width * scale) / 2) / 60, 0, 1);
  const clear = clamp(CARD.bottom + (MARK.height * scale) / 2 + 0.01 * h, 0.47 * h, LOW * h);
  return {
    w,
    h,
    k: Math.min(RATIO, (scale * CAP) / mix(LABEL[0], LABEL[1], wide)),
    scale,
    cx: w / 2,
    yObject: mix(0.47 * h, clear, under),
    yFixed: h - Math.max(16, 0.022 * h),
  };
}

export type Placed = {
  /** Pixels to a thousandth of an em, for the word: what `INLINE` is measured in. */
  scale: number;
  /** How far the word's letters have opened into outlines: 0 solid, 1 as drawn. */
  open: number;
  /** Each letter: which of `LETTERS`, where the middle of it is in pixels, its size, and how much of the drawn letter it is. */
  letters: { n: number; x: number; y: number; scale: number; turn: number }[];
};

/**
 * The phrase at a phase, in a composition. Nothing comes back for one that
 * is off the page or too small to see.
 */
export function place(phase: number, c: Composition): Placed | null {
  const grown = Math.pow(c.k, phase - 1);
  const scale = c.scale * grown;
  if (scale * CAP < 0.05) return null;

  const inside = clamp(phase, 0, 1);
  const turn = ease(TURN[0], TURN[1], phase);

  // Where the label and the mark are when the page is at rest. Outside the two, the phrase is one thing and only grows.
  const rigid = phase > 1 ? grown : phase < 0 ? grown * c.k : 1;
  const fixed = (v: number, about: number) => about + (v - about) * rigid;
  const yLabel = c.yFixed + (c.yObject - c.yFixed) / c.k;
  const small = c.scale / c.k;

  // The word: a zoom about a point of its own, from its place in the label to the crown of the arch.
  const up = (Math.pow(c.k, inside) - 1) / (c.k - 1);
  const wordScale = small * Math.pow(c.k, inside);
  const wordY = mix(yLabel, c.yObject + (MARK.word[1] + CROWN) * c.scale, up);

  // THIS IS A: a third the size and later, and from its place in the label to its place under the word.
  const sloganScale = small * Math.pow(MARK.small * c.k, Math.pow(inside, LAG));
  const sloganY = mix(yLabel, wordY + (MARK.slogan[1] - MARK.word[1] - CROWN) * wordScale, ease(JOIN[0], JOIN[1], phase));

  // How clear of each other the two are, and so how far across each has come.
  const white = (sloganY - wordY - (CAP / 2) * (sloganScale + wordScale)) / (CAP * sloganScale);
  const cross = ease(CLEAR[0], CLEAR[1], white);
  const arch = ease(ARCH[0], ARCH[1], phase) * cross * ease(ROOM[0], ROOM[1], sloganScale / wordScale);
  const end = mix(SET.at[FIRST][0], LETTERS[FIRST].at[0], turn) - INK;
  const wordX = mix((SET.half[1] + SET.at[FIRST][0] - INK) * small - end * wordScale, mix(SET.half[1] * small, MARK.word[0] * c.scale, up), cross);
  const sloganX = mix(SET.half[0] * small, wordX + (MARK.slogan[0] - MARK.word[0]) * wordScale, cross);

  const letters: Placed["letters"] = [];
  let top = Infinity;
  let foot = -Infinity;
  for (let n = 0; n < LETTERS.length; n++) {
    const letter = LETTERS[n];
    const from = SET.at[n];
    let x: number;
    let y: number;
    let size: number;
    if (letter.part === 0) {
      size = sloganScale;
      x = sloganX + mix(from[0], letter.at[0], turn) * size;
      y = sloganY + mix(from[1], letter.at[1], turn) * size;
    } else {
      size = wordScale;
      x = wordX + mix(from[0], letter.at[0], turn) * size;
      y = wordY + mix(from[1], (letter.at[1] - CROWN) * arch, turn) * size;
    }
    x = fixed(c.cx + x, c.cx);
    y = fixed(y, c.yFixed);
    size *= rigid;
    top = Math.min(top, y - 0.7 * CAP * size);
    foot = Math.max(foot, y + 0.7 * CAP * size);
    letters.push({ n, x, y, scale: size, turn });
  }
  if (foot < 0 || top > c.h) return null;
  return { scale, open: ease(OPEN[0], OPEN[1], phase), letters };
}

/** The phases that can be on the page when the zoom stands at `z`: the largest first. */
export function phases(z: number) {
  const t = z - Math.floor(z);
  return [t + 2, t + 1, t, t - 1, t - 2, t - 3, t - 4];
}
