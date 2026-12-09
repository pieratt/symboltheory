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
export const WHOLE: Rect = [-1.09, -1.78, 1.09, 2.52];
/** The gathered cube and its two points, and the lower storey with them: at the same size as the whole map. */
export const CUBE: Rect = [-1.09, -2.785, 1.09, 1.515];
export const LOWER: Rect = [-1.09, -2.785, 1.09, 1.515];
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
  /** Stuff and symbols: 0 one icon each, a cube and an asterisk; 1 burst into their clouds. */
  burst: number;
  /** The energy going down from the source of good to you, and narrative round the outside. */
  flow: number;
  /** On the way back: the two columns, unconscious and conscious, come together as one. */
  column: number;
  /** And then the good gone down into what is under it. */
  nest: number;
  /** Myth, risen out of the roof once the whole map stands: not a point, but what binds the three. */
  myth: number;
  /** The good, the true and the beautiful: three points over the roof. The lines between them are myth. */
  triad: number;
  /** The choice shown on the cube before it splits: across, or up. */
  fork: number;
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
  burst: 1,
  flow: 0,
  column: 0,
  nest: 0,
  myth: 1,
  triad: 1,
  fork: 0,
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

/** This cut has no notes: the map is only looked at, turned, and opened and shut. */
export const NOTES: Note[] = [];

/**
 * The states the map goes through, round and round. Out: the cube, you drawn
 * down out of it, the cube split one of two ways, the whole map, the three
 * bound by myth, the source, the good going down. And back by 7 and 8 to the
 * cube again.
 */
/** The single cube. It holds the one column and the good within it, so that the way back ends in it without a jump. */
const SHUT = {
  gather: 1,
  column: 1,
  nest: 1,
  myth: 0,
  triad: 0,
  burst: 0,
  apart: 0,
  hoops: 0,
  names: 0,
  rise: 0,
  rect: CUBE,
  source: 0,
  ts: 0,
  td: 0,
  si: 0,
  di: 0,
  yt: 0,
  ys: 0,
};
/** The one column: nothing in it is many, and no lines cross it. */
const COLUMN = { column: 1, burst: 0, ts: 0, td: 0, si: 0, di: 0, yt: 0, ys: 0 };
export const STATES: Partial<Pose>[] = [
  // 0. One small cube under one sky. Lines from its eight corners meet in the middle, where the one mark is.
  { ...SHUT, you: 0 },
  // 1. Story and you drawn down out of it. Nothing comes out of the top yet.
  { ...SHUT },
  // 2. Split across: the lower storey, objects and symbols, one mark each.
  { rise: 0, burst: 0, rect: LOWER, source: 0, myth: 0, triad: 0, td: 0, si: 0, di: 0 },
  // 3. The whole map: four rooms, objects and symbols burst into many. Nothing over the roof yet.
  { source: 0, myth: 0, triad: 0 },
  // 4. The good, the true and the beautiful, risen out of the top, and myth binding them.
  { source: 0 },
  // 5. The source of good, risen through them: the last thing to come.
  {},
  // 6. The good going down, round the outside.
  { flow: 1 },
  // 7. Back. The unconscious and the conscious come together as one column.
  { ...COLUMN },
  // 8. The good comes down into it.
  { ...COLUMN, nest: 1, myth: 0, triad: 0 },
  // 9. The cube with you under it again, and the choice shown: across, or up.
  { ...SHUT, fork: 1 },
  // 10. Split up: one column, the potential over the actual.
  { ...COLUMN, source: 0, myth: 0, triad: 0 },
];

/**
 * The order the states are gone through, round and round. It begins on the
 * whole map, with the source risen; and from the good in the column it goes
 * to the cube with you under it, then the cube alone, and out again.
 */
export const ROUND = [5, 6, 7, 8, 1, 0, 9, 2, 3, 4];
/** Where in the round the cube splits; and the state it is in if it was split up, not across. */
export const FORK = 7;
export const UPWARD = 10;

export type Stop = { note: number; step: number };
export const STOPS: Stop[] = [{ note: -1, step: 0 }];
export function firstStop(_note: number) {
  return 0;
}
