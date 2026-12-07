/**
 * The notes on the map, in one place. Edit here; the figure follows.
 *
 * The map stands still. A note is a place on it and a few steps: each step is
 * one line, and a pose, which says what of the map is in, which lines are
 * strong, and how much of it is looked at. Adding a note is adding a row.
 */

/** A part of the map to look at, in rooms: left, bottom, right, top. The middle of the box is 0, 0. */
export type Rect = [left: number, bottom: number, right: number, top: number];

/** The whole of it: the source, four rooms, and you. */
export const WHOLE: Rect = [-1.09, -1.55, 1.09, 1.74];
/** The lower storey and you. */
export const ROW: Rect = [-1.09, -1.55, 1.09, 0.02];

export type Pose = {
  /** How much of the world's things are in, 0 to 1; how many more than that; and whether more keep coming. */
  things: number;
  extra: number;
  drip: number;
  /** How many symbols are in. */
  symbols: number;
  /** The idol, the ideal, the point in the middle, you, the others like you, and the source over the box: each 0 to 1. */
  source: number;
  idol: number;
  ideal: number;
  hub: number;
  you: number;
  crowd: number;
  /** The upper storey: 1 standing, 0 folded away. */
  rise: number;
  /** The box in four rooms, 1; or still one room, under one sky, 0. */
  apart: number;
  /** Everything drawn in to the middle: at 1 there is one thing there, which is also a symbol. */
  gather: number;
  /** The dashed rounds, the symbols' names, the numbers of the notes, and the two counts set large. */
  hoops: number;
  names: number;
  marks: number;
  tally: number;
  /**
   * The lines, and how strongly each is drawn: things to symbols, things to
   * the idol, symbols to the ideal, the idol to the ideal, you to things, you
   * to symbols, everyone to the symbols they hold, the idol to its own mark,
   * the middle to the four rooms, and the further things to symbols.
   */
  ts: number;
  td: number;
  si: number;
  di: number;
  yt: number;
  ys: number;
  cs: number;
  ds: number;
  spokes: number;
  ets: number;
  /** A symbol lit with all it carries: which, or -1. */
  lit: number;
  /** That symbol moved, with what it carries; one thing moved alone; the idol fallen; the symbols grown heavy; the things gone pale. */
  lift: number;
  stray: number;
  fall: number;
  weigh: number;
  pale: number;
  /**
   * Whose map it is: which idol, with its own things and its own symbols. The
   * ideal is the same for all of them. Changing it empties the three rooms at
   * once, and the new come in.
   */
  cast: number;
  /** What part of the map is looked at. */
  rect: Rect;
};

/** The map as it stands, with nothing asked of it. */
export const BASE: Pose = {
  things: 1,
  extra: 0,
  drip: 0,
  symbols: 8,
  source: 1,
  idol: 1,
  ideal: 1,
  hub: 1,
  you: 1,
  crowd: 0,
  rise: 1,
  apart: 1,
  gather: 0,
  hoops: 1,
  names: 1,
  marks: 1,
  tally: 0,
  ts: 0.16,
  td: 0.16,
  si: 0.5,
  di: 0.7,
  yt: 0.3,
  ys: 0.55,
  cs: 0,
  ds: 0,
  spokes: 0,
  ets: 0,
  lit: -1,
  lift: 0,
  stray: 0,
  fall: 0,
  weigh: 0,
  pale: 0,
  cast: 0,
  rect: WHOLE,
};

export type Step = {
  /** What the step says. One line. */
  says: string;
  /** How the map stands for it, where that is not as the note's own base has it. */
  set?: Partial<Pose>;
  /** What it starts from, where that matters: things that are to come in must first be out. */
  from?: Partial<Pose>;
};

export type Note = {
  id: string;
  title: string;
  /** The note in a line: what the list says, and what the page says while the pointer is on its number. */
  claim: string;
  /** Where its number sits on the map, in rooms. */
  at: [x: number, y: number];
  /** How the map stands through all its steps, where that is not as BASE has it. */
  base?: Partial<Pose>;
  /** What of it shows at once while the pointer is on its number. Lines and lights only: nothing that moves the map. */
  peek: Partial<Pose>;
  steps: Step[];
};

/** What the page says over the whole map. */
export const OVERVIEW = "Things answer to an idol. Symbols answer to an ideal.";

/** How far the middle of each room is from the middle of the box. The figure has the same number. */
const ROOM = 0.545;

/** The symbols the notes single out, by their place in the ring: the idol's own mark, and a number. */
const OWN_MARK = 1;
const NUMBER = 2;

export const NOTES: Note[] = [
  {
    id: "origin",
    title: "Origin",
    claim: "At first it is both at once: a thing and a symbol.",
    at: [-0.095, -0.095],
    base: { ts: 0, td: 0, si: 0, di: 0 },
    peek: { spokes: 1 },
    steps: [
      { says: "At first it is both at once: a thing and a symbol.", set: { gather: 1, apart: 0, hoops: 0, names: 0 } },
      { says: "Then it comes apart, four ways.", set: { spokes: 1, ts: 0.1, td: 0.08, si: 0.2, di: 0.25 } },
    ],
  },
  {
    id: "scarcity",
    title: "Scarcity",
    claim: "There are far fewer symbols than things.",
    at: [0, -ROOM],
    base: { rise: 0, rect: ROW, drip: 1, td: 0, si: 0, di: 0 },
    peek: { ts: 0.75, tally: 1 },
    steps: [
      { says: "Anyone can make a thing.", set: { symbols: 0, ts: 0 }, from: { things: 0, extra: 0, symbols: 0 } },
      { says: "Few can make a symbol.", set: { ts: 0.34 } },
      { says: "There are far fewer symbols than things.", set: { ts: 0.5, tally: 1 } },
      { says: "That is why they are valuable.", set: { ts: 0.5, tally: 1, weigh: 1 } },
    ],
  },
  {
    id: "leverage",
    title: "Leverage",
    claim: "Move a symbol, and everything it carries moves.",
    at: [0.955, -0.955],
    base: { rise: 0, rect: ROW, ts: 0.12, td: 0, si: 0, di: 0, lit: NUMBER },
    peek: { lit: NUMBER },
    steps: [
      { says: "A symbol is a handle." },
      { says: "Move it, and everything it carries moves.", set: { lift: 1 } },
      { says: "Move a thing, and nothing follows.", set: { stray: 1 } },
    ],
  },
  {
    id: "allegiance",
    title: "Allegiance",
    claim: "Things answer to an idol. Symbols answer to an ideal.",
    at: [-ROOM, 0],
    base: { ts: 0.1 },
    peek: { td: 0.85, si: 1 },
    steps: [
      { says: "Things answer to an idol.", set: { td: 0.85, si: 0.12, di: 0.15 } },
      { says: "Symbols answer to an ideal.", set: { td: 0.85, si: 1, di: 0.15 } },
      { says: "So does the idol.", set: { td: 0.85, si: 1, di: 1 } },
    ],
  },
  {
    id: "mortality",
    title: "Mortality",
    claim: "Idols fall. Ideals don't.",
    at: [0, ROOM],
    base: { ts: 0.1 },
    peek: { di: 1 },
    steps: [
      { says: "An idol is an ideal with a face.", set: { di: 1, td: 0.2, si: 0.2 } },
      { says: "Idols fall.", set: { di: 0.2, fall: 1, td: 0.1, si: 0.2, pale: 0.7 } },
      { says: "Ideals don't.", set: { di: 0.2, fall: 1, td: 0.1, si: 1, ts: 0.6 } },
      { says: "The mark outlives the man.", set: { di: 0.2, fall: 1, td: 0.1, si: 1, ts: 0.2, ds: 1, lit: OWN_MARK } },
    ],
  },
  {
    id: "perception",
    title: "Perception",
    claim: "You see things. You feel symbols.",
    at: [0, -1.3],
    base: { ts: 0.1 },
    peek: { yt: 0.8, ys: 1 },
    steps: [
      { says: "You see things.", set: { rise: 0, rect: ROW, yt: 0.8 } },
      { says: "You feel symbols.", set: { rise: 0, rect: ROW, yt: 0.8, ys: 1 } },
      { says: "What you want is further up.", set: { yt: 0.8, ys: 1, td: 0.8, si: 1, di: 0.4 } },
    ],
  },
  {
    id: "emergence",
    title: "Emergence",
    claim: "One person can make a thing. A symbol takes everyone.",
    at: [-0.15, -1.5],
    base: { rise: 0, rect: ROW, ts: 0, td: 0, si: 0, di: 0, things: 0.001 },
    peek: { crowd: 1, cs: 1 },
    steps: [
      { says: "One person can make a thing.", set: { symbols: 0, yt: 1 } },
      { says: "A symbol takes everyone.", set: { symbols: 1, crowd: 1, cs: 1, yt: 0.3 } },
      { says: "No one holds many.", set: { crowd: 1, cs: 1, yt: 0.3 } },
    ],
  },
  {
    id: "abundance",
    title: "Abundance",
    claim: "Things are getting cheap. Symbols are not.",
    at: [-0.955, -0.955],
    base: { rise: 0, rect: ROW, td: 0, si: 0, di: 0 },
    peek: { extra: 360 },
    steps: [
      { says: "Things are getting cheap.", set: { extra: 360 } },
      { says: "Soon they are free.", set: { extra: 2401 } },
      { says: "Symbols are not.", set: { extra: 2401, ts: 0.5, ets: 1, weigh: 1, tally: 1 } },
    ],
  },
  {
    id: "constancy",
    title: "Constancy",
    claim: "Change the idol, and the ideal is the same.",
    at: [0.955, 0.955],
    base: { ts: 0.12, td: 0.3, si: 0.6, di: 0.8 },
    peek: { si: 1, di: 1 },
    steps: [
      { says: "Change the idol.", set: { cast: 1 } },
      { says: "Change it again.", set: { cast: 2 } },
      { says: "The ideal is the same.", set: { cast: 2, ts: 0.1, td: 0.1, si: 1, di: 1 } },
    ],
  },
];

/** Where the walk can stand: on the whole map, then on each step of each note in turn. */
export type Stop = { note: number; step: number };

export const STOPS: Stop[] = [{ note: -1, step: 0 }];
NOTES.forEach((note, n) => note.steps.forEach((_, s) => STOPS.push({ note: n, step: s })));

/** The stop a note begins at. */
export function firstStop(note: number) {
  return STOPS.findIndex((stop) => stop.note === note);
}
