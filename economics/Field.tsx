"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  PARTS,
  IDEALS,
  TIERS,
  buildGraph,
  describe,
  inVersion,
  inWords,
  networkOf,
  overlap,
  spoken,
  upperOf,
  type Network,
} from "./field-data";
import { PICTURE_ROOT, type Picture } from "./pictures";

/**
 * The figure used to set a photograph beside whatever the pointer was on, and
 * to show them by itself when left alone. It no longer does: no point has a
 * picture. The frames that held them are still here, and stay empty.
 */
function pictureFor(_ideal: string, _label: string): Picture | null {
  return null;
}
import { SHOE_REACH, loadShoe, type ShoeModel } from "./shoe-model";

/**
 * Fig. 1. An abstraction ladder, drawn after Leibniz: one point at the
 * bottom, one ideal over it, the ring of symbols that stand for that ideal,
 * and over each symbol a smaller ring of the things it carries.
 *
 * It comes in three versions, one for each ideal, and shows one at a time.
 * The top and the cloud stay where they are; the ideal and its ring change.
 *
 * Any point can be lit. Its network is everything above it and everything
 * below it, and the lines run out from it a layer at a time. Light a second
 * and it is drawn dashed with open dots; whatever both reach is a solid dot
 * with a ring. Left alone the figure stays as it is, and shows its pictures
 * one at a time down its left side. It turns only when it is dragged; a press
 * on it anywhere but on a point goes on to the next step, and the last step
 * goes on to the first.
 *
 * It has the whole window. The text on the page sits over it, with nothing
 * behind the text, so the figure shows between the lines.
 *
 * Everything is drawn on a canvas, and drawn as if by hand: no line is quite
 * straight, no dot quite round, no two lines the same weight. The things in
 * the cloud are named only while the pointer is on them, and whatever the
 * pointer is on has its picture set beside it, if it has one.
 *
 * Points are found by where the pointer is, wherever on the page that is, so
 * a point under the text can be lit as well. The points of the top three
 * layers also have real buttons, with nothing to see, for the keyboard.
 */

/**
 * Left alone, the figure shows its pictures one at a time, as if a pointer
 * were going slowly down its left side: how long before it begins, how long
 * each is up, and how long the pause before the next. In seconds.
 */
const TOUR_WAIT = 2.6;
const TOUR_HOLD = 3.8;
const TOUR_GAP = 1.1;
/** How long the last step takes to give way to the first, in seconds. */
const WIPE = 0.85;

/** What each step of the argument says. */
const STEPS = [
  "At first it is both at once: a thing and a symbol.",
  "One thing carries many symbols.",
  "A few symbols cover countless things.",
  "Things answer to an idol. Symbols answer to an ideal.",
];
/** The step at which the things come out in their numbers, and the step at which the storey of myth comes in over them. */
const MANY = 2;
const MYTH = 3;
/** How many symbols there are to begin with, once the picture has come apart, and how many things the third step sets against them. */
const EARLY = 4;
const FEW = 10;
/**
 * How far the figure is turned as it stands at rest: not at all. It is seen
 * square on, looking straight into the box, so that its far wall stands
 * inside its near one and every quarter lies open to the eye.
 */
const REST = 0;
/**
 * The chart reads from left to right and then upwards: the things, which are
 * the conscious side, on the left; the symbols to their right; the ideals
 * over both, so that the last to come, the ideal, stands at the top right.
 * The figure is laid out the other way about, the symbols on its low side,
 * and is turned over as it is drawn: -1 sets what is laid to the left on the
 * right of the page. Only where a point is set on the page, and where a wall
 * is asked which way it faces, does this come in.
 */
const HAND = -1;
/**
 * The figure has two sides: what is not conscious, with the symbols, and
 * what is conscious, with the things. Everything
 * in it is laid out flat to the eye, across and up and down, so that from the
 * front nothing stands behind anything else. How far from the wall between
 * them the middle of each side is, how much the rings are drawn in to sit
 * inside one cube, and how far below the middle of its cube each stands, to
 * leave room over it for the cube's name.
 */
const SIDE = 0.44;
const SQUEEZE = 0.36;
const SINK = 0.045;

/** Idle turn, radians a second. */
const SPIN = 0.05;
/** And how far it is tipped toward the viewer: not at all. */
const TILT = 0;
/**
 * The figure is built with its things at the top and its last point at the
 * bottom, and then drawn the other way up: the ideal at the top, and the
 * whole seen from a little below, so that each layer still shows inside its
 * own volume. With 1 here it would stand as it is built.
 */
const UP = -1;
const CAMERA = 5.4;
const DRAG = 0.0055;
const TAU = Math.PI * 2;

/**
 * It stands one storey high until the ideals come in, and two from then on:
 * symbols and things below, an ideal over each above. The floor, the plane
 * between the storeys, and the roof, for each.
 */
/** Every quarter is a cube. How long its edge is. */
const CELL = 0.88;
const BOUNDS = [
  [CELL / 2, -CELL / 2, -CELL / 2],
  [CELL, 0, -CELL],
];
/** How far each way from the middle the box runs once it has split in two: before that it is one cube, and half as wide. */
const ZONE = CELL;
/**
 * And how deep, front to back. A box: straight edges, square corners.
 */
const BREADTH = CELL / 2;
/** The four corners of a volume's floor or roof, in order round it. */
const CORNERS: [number, number][] = [
  [-ZONE, -BREADTH],
  [ZONE, -BREADTH],
  [ZONE, BREADTH],
  [-ZONE, BREADTH],
];
/** In the first scene the symbol and the thing float together over a picture of what they both are: how far apart, and how high. */
const TOGETHER = 0.1;
const FLOAT = 0.3;
/** The shoe stands turned and tipped a little in its cube, so that it is seen as a solid and not from dead side on. */
/** How large the shoe stands in its cube, as a share of the figure's radius; and in the ideal's light, as a share of that light. */
const SHOE_SIZE = 0.4;
const SHOE_GLORY = 0.8;
/** How far over the box and under it its two points stand: the source of good, and you. */
const POLE = 0.2;
const SHOE_TURN = -0.5;
const SHOE_TIP = -0.4;
/**
 * The first scene's picture: a basketball shoe, drawn here, in layers, so
 * that it can come apart. In a box 100 wide and 70 high, the toe to the left.
 */
const SHOE_TOP =
  "C 3,51 6,46 12,43 C 19,39.5 27,38 33,34 C 37,30 41,24 45,17 C 47,12 49,7 52,4 C 54,2 57,2 59,4 C 60,6 60,9 61,11 C 66,12 72,10 78,7 C 83,5 88,3 92,4 C 94,5 95,8 95,12 C 95,22 93,32 94,42 C 95,48 97,53 97,56.5";
const SHOE = {
  outline: `M 4,56 ${SHOE_TOP} L 97,62 C 97,65 95,67 92,67 L 10,67 C 6,67 3,64 3,60 C 3,58 3.5,57 4,56 Z`,
  upper: `M 4,56 ${SHOE_TOP} C 70,59 30,60 3.6,57.5 C 3.6,57 3.8,56.4 4,56 Z`,
  midsole:
    "M 3.6,57.5 C 30,60 70,59 97,56.5 L 97,62 C 97,63 96.8,63.6 96.5,64 L 4.5,64 C 3.5,63 3,61.5 3,60 C 3,58.8 3.3,58 3.6,57.5 Z",
  welt: "M 3.6,57.5 C 30,60 70,59 97,56.5",
  outsole: "M 4.5,64 L 96.5,64 C 96,66 94,67 92,67 L 10,67 C 7.5,67 5.5,66 4.5,64 Z",
  toe: "M 13,44.5 C 20,41.5 27,40 32.5,36.5 L 37,43 C 30,45 24,48.5 20.5,53 C 17,51 14.5,48 13,44.5 Z",
  heel: "M 68,11.8 C 73,11 79,8 84,6 C 88,4 91,3.5 92,4 C 94,5 95,8 95,12 C 95,22 93,32 94,42 C 94.6,46 96,50 96.8,54 C 90,54 85,48 83,40 C 81,30 76,20 68,11.8 Z",
  swoosh: "M 41,32 C 38.5,39 39.5,48 46,50.5 C 54,53.5 68,46 82,33 C 70,41 60,44.5 53,44 C 47.5,43.6 43.5,39.5 41,32 Z",
  laces: "M 34.5,33 L 40.5,36 M 37,29.4 L 43,32.4 M 39.5,25.8 L 45.5,28.8 M 42,22.2 L 48,25.2 M 44.5,18.6 L 50.5,21.6 M 47,15 L 53,18",
  seams: "M 33,34 C 37,38 40,42 41,50 C 41.5,54 41,56 40.5,58.6 M 50.5,21.6 C 56,24 62,22 68,11.8",
};
const SHOE_RED = "#d9202a";
const SHOE_BLACK = "#18181a";
/**
 * Its layers, from the bottom: the plain shoe, which is the thing; then what
 * is symbol in it: its colours, the stripe on its side, its number, its
 * outline. Each comes away from the shoe and shrinks into a small picture of
 * what it is: a swatch of the two colours, the stripe, the number, the shoe's
 * own shape filled in. For each: where in the box it is held by, how late it
 * sets off, how small it is when it arrives, which of PARTS it becomes (-1:
 * the thing), and how big a round of paper it is set on there, in pixels.
 *
 * The shoe is red, white and black, as the first of its kind was: a red toe,
 * heel and ankle, a white side, a black stripe and collar.
 */
const SHOE_LAYERS: [holdX: number, holdY: number, late: number, small: number, part: number, round: number][] = [
  [50, 38, 0, 0.3, -1, 0],
  [50, 38, 0.16, 0.5, 3, 13],
  [60, 42, 0.06, 0.38, 1, 19],
  [84, 19.5, 0.11, 1, 2, 15],
  [50, 38, 0, 0.17, 0, 21],
];
/**
 * Where on the solid shoe the stripe and the number leave from: along its
 * length and up its height, each 0 to 1, how far out from its middle the side
 * is there, and how big the layer is as it leaves, against the drawing's own
 * size. The stripe leaves the stripe; the number comes out of the mark on the
 * ankle, which is where the shoe keeps whose it is.
 */
const SHOE_SPOTS: Record<number, [along: number, up: number, out: number, size: number]> = {
  2: [0.635, 0.35, 0.31, 0.62],
  3: [0.815, 0.7, 0.27, 0.8],
};
/**
 * The whole box is one window on to one photograph of a cloudy day, which
 * stays where it is on the page while the box moves over it. Each quarter
 * shows that same sky in its own way: as it is, a rainbow from end to end, black and
 * starred, and pure: white, dithered.
 */
const SKY = ["day.jpg", "rainbow.jpg", "night.jpg", "white.png"].map((name) => `/symboliclogic/sky-${name}`);
const DARK = "rgb(9, 9, 9)";
/** How much bigger a picture is when the figure shows it by itself. */
const REEL = 1.6;
/** The rows of the chart, bottom and top: the word, and the planes under and over it. */
const ROWS: [string, number, number][] = [
  ["MARKET", 0, 1],
  ["MYTH", 1, 2],
];
const QUARTER_NAME = ["SEMANTICS", "SYMBOLS", "IDEAL", "IDOL"];
/** Each quarter: its word, the planes under and over it, and its side. */
const QUARTERS: [number, number, number, -1 | 1][] = [
  [0, 0, 1, 1],
  [1, 0, 1, -1],
  [2, 1, 2, -1],
  [3, 1, 2, 1],
];
/** How far the light round the last point reaches, as a share of the figure's radius. */
const NIMBUS = 0.2;
/** On a narrow window those words stand beside the volumes instead of on them: the room kept for them, in pixels. */
const ZONE_ROOM = 92;
/** How wide the ring of symbols is. The top and the ideal are single points, one over the other. */
const RING = 0.62;
/** How wide the ring of things over each symbol is. */
const WHEEL = 0.25;

/** Of the largest size that fits, how much is used. The rest is air round it. */
const FILL = 0.7;

/** How quickly one version gives way to the next. */
const SWAP = 4.2;

/** How many pictures can be up at once: the point under the pointer, and two held. */
const SLOTS = 3;

type Active = { a: number | null; b: number | null };
type Point = [number, number];
/** Keep everything to the right of `x` on the rows above `y` (side -1) or below it (side 1). */
type Hold = { x: number; y: number; side: -1 | 1 };

/**
 * What is lit. Two held points are shown side by side; one held point is
 * shown beside whatever the pointer is on; otherwise it is what the pointer
 * is on, or was last on, or the next step of the sequence.
 */
function resolve(
  pins: number[],
  hover: number | null,
  rest: number | null,
  play: [number, number | null][],
  step: number
): Active {
  if (pins.length >= 2) return { a: pins[0], b: pins[1] };
  if (pins.length === 1) return { a: pins[0], b: hover !== null && hover !== pins[0] ? hover : null };
  if (hover !== null) return { a: hover, b: null };
  if (rest !== null) return { a: rest, b: null };
  if (!play.length) return { a: null, b: null };
  const [a, b] = play[step % play.length];
  return { a, b };
}

/** Hold a point, or let go of it if it is held. Two at most; a third replaces the first. */
function flip(held: number[], node: number) {
  return held.includes(node) ? held.filter((i) => i !== node) : [...held, node].slice(-2);
}

function clamp(v: number, lo: number, hi: number) {
  return v < lo ? lo : v > hi ? hi : v;
}

function smooth(v: number) {
  const t = clamp(v, 0, 1);
  return t * t * (3 - 2 * t);
}

function mix(from: number, to: number, t: number) {
  return from + (to - from) * t;
}

/** A number from 0 up to 1 that is always the same for the same two whole numbers. The hand's unevenness comes from this. */
function jot(i: number, salt: number) {
  let h = Math.imul(i + 1, 0x9e3779b1) ^ Math.imul(salt + 1, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}

/* ── Fitting the figure into the window ──────────────────────────────── */

/** The convex outline of a set of points, in order round it. */
function outlineOf(points: Point[]): Point[] {
  const sorted = points.slice().sort((p, q) => p[0] - q[0] || p[1] - q[1]);
  const turn = (o: Point, p: Point, q: Point) => (p[0] - o[0]) * (q[1] - o[1]) - (p[1] - o[1]) * (q[0] - o[0]);
  const half = (list: Point[]) => {
    const out: Point[] = [];
    for (const point of list) {
      while (out.length >= 2 && turn(out[out.length - 2], out[out.length - 1], point) <= 0) out.pop();
      out.push(point);
    }
    out.pop();
    return out;
  };
  return half(sorted).concat(half(sorted.slice().reverse()));
}

type Pen = Pick<CanvasRenderingContext2D, "moveTo" | "lineTo" | "closePath" | "arc">;

/** A thing is a cube seen corner on. Its six-sided outline. */
function cubeRim(pen: Pen, x: number, y: number, r: number, lean: number) {
  for (let k = 0; k < 6; k++) {
    const t = lean + Math.PI / 2 + (k * Math.PI) / 3;
    if (k === 0) pen.moveTo(x + Math.cos(t) * r, y + Math.sin(t) * r);
    else pen.lineTo(x + Math.cos(t) * r, y + Math.sin(t) * r);
  }
  pen.closePath();
}

/** And the three edges that meet at its nearest corner: seen from the side the figure is seen from. */
function cubeFold(pen: Pen, x: number, y: number, r: number, lean: number) {
  for (let k = 0; k < 3; k++) {
    const t = lean + (UP * Math.PI) / 2 + (k * Math.PI * 2) / 3;
    pen.moveTo(x, y);
    pen.lineTo(x + Math.cos(t) * r, y + Math.sin(t) * r);
  }
}

/** How many marks there are for symbols to be drawn with. */
const GLYPHS = 8;

/** A symbol is a plain mark, one of a handful. The strokes only: whoever calls inks them. */
function glyph(pen: Pen, which: number, x: number, y: number, r: number, lean: number) {
  const c = Math.cos(lean) * r;
  const s = Math.sin(lean) * r;
  const go = (u: number, v: number) => pen.moveTo(x + u * c - v * s, y + u * s + v * c);
  const to = (u: number, v: number) => pen.lineTo(x + u * c - v * s, y + u * s + v * c);
  switch (which % GLYPHS) {
    case 0: // a cross
      go(-1, 0), to(1, 0), go(0, -1), to(0, 1);
      break;
    case 1: // a triangle
      go(0, -0.95), to(0.9, 0.65), to(-0.9, 0.65), pen.closePath();
      break;
    case 2: // a saltire
      go(-0.74, -0.74), to(0.74, 0.74), go(0.74, -0.74), to(-0.74, 0.74);
      break;
    case 3: // a square
      go(-0.76, -0.76), to(0.76, -0.76), to(0.76, 0.76), to(-0.76, 0.76), pen.closePath();
      break;
    case 4: // a lozenge
      go(0, -1), to(0.78, 0), to(0, 1), to(-0.78, 0), pen.closePath();
      break;
    case 5: // a ring
      pen.moveTo(x + r * 0.86, y);
      pen.arc(x, y, r * 0.86, 0, Math.PI * 2);
      break;
    case 6: // three bars
      go(-0.86, -0.7), to(0.86, -0.7), go(-0.86, 0), to(0.86, 0), go(-0.86, 0.7), to(0.86, 0.7);
      break;
    default: // a tau
      go(-0.86, -0.8), to(0.86, -0.8), go(0, -0.8), to(0, 0.92);
  }
}

/**
 * The outline of the figure as it stands at rest, seen from the front: the
 * volumes it stands in, from the highest roof to the lowest floor of any
 * step, so that it keeps its place from one step to the next. In units of
 * the figure's radius, measured from its own centre, down the screen positive.
 */
function restOutline(): Point[] {
  const cosT = Math.cos(TILT);
  const sinT = Math.sin(TILT);
  const cosY = Math.cos(REST);
  const sinY = Math.sin(REST);
  const at = (x: number, y: number, z: number): Point => {
    const x1 = HAND * x * cosY + z * sinY;
    const z1 = -HAND * x * sinY + z * cosY;
    const y2 = y * cosT - z1 * sinT;
    const z2 = y * sinT + z1 * cosT;
    const s = CAMERA / (CAMERA - z2);
    return [x1 * s, -UP * y2 * s];
  };
  const roof = Math.max(...BOUNDS.map((bounds) => bounds[0]));
  const floor = Math.min(...BOUNDS.map((bounds) => bounds[2]));
  const points: Point[] = [];
  for (const [x, z] of CORNERS) points.push(at(x, roof, z), at(x, floor, z));
  // And seen dead level, so that tipping it does not push the bottom off the page.
  points.push([-ZONE, -UP * roof], [ZONE, -UP * roof], [-ZONE, -UP * floor], [ZONE, -UP * floor]);
  return outlineOf(points);
}

/**
 * The leftmost the outline reaches on one side of a row: at or above it
 * (side -1) or at or below it (side 1). Infinity when none of it is there.
 */
function leftmost(outline: Point[], row: number, side: -1 | 1) {
  let best = Infinity;
  for (let i = 0; i < outline.length; i++) {
    const [u1, v1] = outline[i];
    const [u2, v2] = outline[(i + 1) % outline.length];
    if ((side < 0 ? v1 <= row : v1 >= row) && u1 < best) best = u1;
    if ((v1 - row) * (v2 - row) < 0) {
      const u = u1 + ((u2 - u1) * (row - v1)) / (v2 - v1);
      if (u < best) best = u;
    }
  }
  return best;
}

/** How far left and right the outline reaches on one row, or null where the row misses it. */
function spanAt(outline: Point[], row: number): Point | null {
  let lo = Infinity;
  let hi = -Infinity;
  for (let i = 0; i < outline.length; i++) {
    const [u1, v1] = outline[i];
    const [u2, v2] = outline[(i + 1) % outline.length];
    if (v1 === v2 || (v1 - row) * (v2 - row) > 0) continue;
    const u = u1 + ((u2 - u1) * (row - v1)) / (v2 - v1);
    if (u < lo) lo = u;
    if (u > hi) hi = u;
  }
  return lo <= hi ? [lo, hi] : null;
}

/**
 * The largest figure that fits the window without running under anything
 * held clear, and where it goes: as near as it can get to where it is aimed,
 * which is given as a share of the window's width and of the room it has up
 * and down; but no higher than `under`, where there is room below that.
 */
function compose(
  outline: Point[],
  width: number,
  height: number,
  holds: Hold[],
  pad: { top: number; bottom: number; side: number; right: number },
  aim: { x: number; y: number },
  under: number,
  fill = FILL
) {
  let top = Infinity;
  let bottom = -Infinity;
  let left = Infinity;
  let right = -Infinity;
  for (const [u, v] of outline) {
    if (v < top) top = v;
    if (v > bottom) bottom = v;
    if (u < left) left = u;
    if (u > right) right = u;
  }

  const STEPS = 32;
  const placeAt = (R: number) => {
    const lo = pad.top - top * R;
    const hi = height - pad.bottom - bottom * R;
    const least = pad.side - left * R;
    const most = width - pad.right - right * R;
    if (hi < lo || most < least) return null;
    const found: { cx: number; cy: number; off: number }[] = [];
    let nearest = Infinity;
    for (let k = 0; k <= STEPS; k++) {
      const cy = lo + ((hi - lo) * k) / STEPS;
      let from = least;
      for (const hold of holds) {
        const edge = leftmost(outline, (hold.y - cy) / R, hold.side);
        if (edge !== Infinity) from = Math.max(from, hold.x - edge * R);
      }
      if (from > most) continue;
      const cx = clamp(width * aim.x, from, most);
      const off = Math.abs(cx - width * aim.x);
      if (off < nearest) nearest = off;
      found.push({ cx, cy, off });
    }
    const near = found.filter((spot) => spot.off <= nearest + 1);
    if (!near.length) return null;
    const wish = Math.max(mix(near[0].cy, near[near.length - 1].cy, aim.y), under - top * R);
    let best = near[0];
    for (const spot of near) if (Math.abs(spot.cy - wish) < Math.abs(best.cy - wish)) best = spot;
    return best;
  };

  let low = 0;
  let high = Math.min((height - pad.top - pad.bottom) / (bottom - top), (width - pad.side - pad.right) / (right - left));
  if (!(high > 0)) return null;
  if (placeAt(high)) low = high;
  else {
    for (let i = 0; i < 20; i++) {
      const mid = (low + high) / 2;
      if (placeAt(mid)) low = mid;
      else high = mid;
    }
  }
  if (!(low > 0)) return null;
  const R = low * fill;
  const spot = placeAt(R);
  return spot ? { R, cx: spot.cx, cy: spot.cy } : null;
}

export default function Field() {
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const surfaceRef = useRef<HTMLDivElement>(null);
  const nodeRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const tierRefs = useRef<(HTMLParagraphElement | null)[]>([]);
  const picRefs = useRef<(HTMLDivElement | null)[]>([]);

  const graph = useMemo(() => buildGraph(), []);
  const alternative = useMemo(() => inWords(), []);

  /** Which of the three versions is showing. */
  const [version, setVersion] = useState(0);
  /** The points that have a button: the top, this version's ideal, and its symbols. */
  const present = useMemo(() => upperOf(version), [version]);
  const spokenAs = useMemo(() => present.map((node) => spoken(node, version)), [present, version]);

  const [pins, setPins] = useState<number[]>([]);
  const [hover, setHover] = useState<number | null>(null);
  /** The point last hovered, which stays lit until the sequence moves on. */
  const [rest, setRest] = useState<number | null>(null);
  const [step, setStep] = useState(0);
  /**
   * Which step of the argument is drawn: 0, a symbol for every thing; 1,
   * fewer symbols than things; 2, the whole figure.
   */
  const [chapter, setChapter] = useState(0);
  const chapterRef = useRef(chapter);
  chapterRef.current = chapter;
  /** The point the figure is showing by itself, while nothing is asked of it. */
  const [tour, setTour] = useState<number | null>(null);
  const tourRef = useRef(tour);
  tourRef.current = tour;

  // Only what belongs to the version that is showing can be lit.
  const active = useMemo(() => {
    const live = (node: number | null) => (node !== null && inVersion(node, version) ? node : null);
    return resolve(
      pins.filter((node) => inVersion(node, version)),
      live(hover),
      null,
      [],
      0
    );
  }, [pins, hover, version]);
  const activeRef = useRef(active);
  activeRef.current = active;
  const hoverRef = useRef(hover);
  hoverRef.current = hover;
  const pinsRef = useRef(pins);
  pinsRef.current = pins;
  const versionRef = useRef(version);
  versionRef.current = version;

  // The left and right arrow keys step back and forth, unless something is being typed into.
  useEffect(() => {
    function key(event: KeyboardEvent) {
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      const target = event.target;
      if (target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))) return;
      // Round and round: after the last step comes the first.
      if (event.key === "ArrowRight") setChapter((c) => (c + 1) % STEPS.length);
      else if (event.key === "ArrowLeft") setChapter((c) => (c + STEPS.length - 1) % STEPS.length);
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);

  /** Leaving a point leaves it lit, so nothing jumps; the sequence picks up from there. */
  function leave(index: number) {
    setHover((current) => (current === index ? null : current));
    setRest(index);
  }

  function toggle(index: number) {
    setRest(null);
    setPins((current) => flip(current, index));
  }

  /** Show another version. Whatever was lit or held belonged to the last one, so it is let go. */
  function choose(next: number) {
    if (next === version) return;
    setVersion(next);
    setPins([]);
    setHover(null);
    setRest(null);
    setTour(null);
    setStep(0);
  }

  useEffect(() => {
    const stage = stageRef.current;
    const canvas = canvasRef.current;
    const surface = surfaceRef.current;
    // The figure is drawn in white on a sheet of its own, and that sheet is
    // laid over the planes so that it turns whatever is under it inside out:
    // black wherever the page is light, white wherever it is dark.
    const view = canvas?.getContext("2d");
    const sheet = document.createElement("canvas");
    const ctx = sheet.getContext("2d");
    if (!stage || !canvas || !surface || !ctx || !view) return;
    const page = stage.closest<HTMLElement>(".sl-page");
    const scope: ParentNode = page ?? document;

    const { nodes, links, start, angle, delay, home, spoke, member } = buildGraph();
    const N = nodes.length;
    const L = links.length;
    const U = start[3]; // nodes of the top three layers; the rest are things
    const T = N - U;
    const P = T; // a point on a ring for every thing
    const V = IDEALS.length;
    const outline = restOutline();

    // The lines by kind: those into the cloud are many and drawn a shade at a
    // time, those between the top layers are few and drawn one by one.
    const byKind: number[][] = [[], [], [], []];
    links.forEach((link, at) => byKind[link.kind].push(at));
    const cloudLinks = byKind[3];
    const upperLinks = [...byKind[0], ...byKind[1], ...byKind[2]];

    // The hand. Each line bows a little, one way then perhaps the other, and
    // is one of three weights; each dot is a little out of round. All of it
    // is fixed for good, so nothing shimmers as the figure turns.
    const bendA = new Float32Array(L);
    const bendB = new Float32Array(L);
    const heft = new Uint8Array(L);
    for (let at = 0; at < L; at++) {
      bendA[at] = jot(at, 1) * 2 - 1;
      bendB[at] = jot(at, 2) * 2 - 1;
      heft[at] = Math.floor(jot(at, 3) * 3);
    }
    // Every line there is, sorted by kind, version and weight, for drawing the faint ones in batches.
    const standing: number[][] = Array.from({ length: 4 * V * 3 }, () => []);
    links.forEach((link, at) => {
      // Of the lines to the things, only those of a symbol's own ring stand; the rest show when lit.
      if (link.kind === 3 && home[link.version * T + (link.down - U)] !== link.up) return;
      standing[(link.kind * V + link.version) * 3 + heft[at]].push(at);
    });

    const LUMPS = 9;
    const lump = new Float32Array((N + 8) * LUMPS);
    for (let i = 0; i < lump.length; i++) lump[i] = 1 + (jot(i, 4) - 0.5) * 0.12;
    const lumpCos = new Float32Array(LUMPS);
    const lumpSin = new Float32Array(LUMPS);
    for (let k = 0; k < LUMPS; k++) {
      lumpCos[k] = Math.cos((k / LUMPS) * TAU);
      lumpSin[k] = Math.sin((k / LUMPS) * TAU);
    }
    // The rays round the deepest point, long and short by turns, as an engraver sets them.
    const RAYS = 24;
    /** And in the light round it. */
    const GLORY = 72;
    // The ring, which is not quite a circle.
    const HOOP = 96;
    const hoop = new Float32Array(HOOP);
    for (let i = 0; i < HOOP; i++) {
      const t = (i / HOOP) * TAU;
      hoop[i] = 1 + 0.006 * Math.sin(3 * t + 1.3) + 0.004 * Math.sin(7 * t + 4.1);
    }

    // Where each point of the cloud lands on screen, how near it is, and how much of a named thing it is.
    const sx = new Float32Array(P);
    const sy = new Float32Array(P);
    const near = new Float32Array(P);
    const naming = new Float32Array(P);
    // Where each node lands, how near, how big its dot is drawn, how much of
    // it is on screen, and for the symbols which way is out from the middle
    // of the ring.
    const nx = new Float32Array(N);
    const ny = new Float32Array(N);
    const nNear = new Float32Array(N);
    const rad = new Float32Array(N);
    const here = new Float32Array(N);
    const outX = new Float32Array(U);
    const outY = new Float32Array(U);
    const ranked = Array.from({ length: U }, (_, i) => i);

    // The first step: every thing of a version stands on one drum, in the
    // order of the rings it will later sit on, each over a symbol of its own.
    const drum = new Float32Array(V * T);
    for (let k = 0; k < V; k++) {
      const turnOf = (t: number) => {
        const symbol = home[k * T + t];
        const round = (((spoke[k * T + t] - angle[symbol]) % TAU) + TAU) % TAU;
        return (((angle[symbol] % TAU) + TAU) % TAU) * 8 + round;
      };
      const list: number[] = [];
      for (let t = 0; t < T; t++) if (home[k * T + t] >= 0) list.push(t);
      list.sort((p, q) => turnOf(p) - turnOf(q));
      if (!list.length) continue;
      // Turned so that the first ring's things begin level with their symbol.
      let lead = 0;
      while (lead < list.length && home[k * T + list[lead]] === home[k * T + list[0]]) lead++;
      const from = angle[home[k * T + list[0]]] - ((lead / 2) / list.length) * TAU;
      list.forEach((t, i) => {
        drum[k * T + t] = from + (i / list.length) * TAU;
      });
    }
    /** Which mark each symbol is drawn with: no two of one ideal's alike. */
    const glyphOf = new Uint8Array(U);
    {
      const count = new Array<number>(V).fill(0);
      for (let n = start[2]; n < U; n++) glyphOf[n] = count[nodes[n].version]++ % GLYPHS;
    }
    // The first scene shows one symbol alone; then there are a few, the ones
    // the picture comes apart into, until the rest come in. Which they are
    // for each ideal, the first of them, and which things come with them, in order.
    const heroOf = new Int32Array(V).fill(-1);
    const earlyOf: number[][] = [];
    const early = new Uint8Array(U);
    const rankOf = new Int16Array(V * T).fill(-1);
    const firstThing = new Int32Array(V).fill(-1);
    /** Whether an ideal's first symbols are the shoe's own parts, so that they can stand as pictures of themselves. */
    const literal = new Uint8Array(V);
    for (let k = 0; k < V; k++) {
      const own: number[] = [];
      for (let n = start[2]; n < U; n++) if (nodes[n].version === k) own.push(n);
      const named = PARTS.map((label) => own.find((n) => nodes[n].label === label));
      const picks = named.every((n) => n !== undefined) ? (named as number[]) : own.slice(0, EARLY);
      earlyOf.push(picks);
      literal[k] = named.every((n) => n !== undefined) ? 1 : 0;
      for (const n of picks) early[n] = 1;
      heroOf[k] = picks[0] ?? -1;
      // The shoe first, where there is one: it is what the first scene shows.
      let rank = 0;
      for (let t = 0; t < T; t++) {
        if (home[k * T + t] >= 0 && nodes[U + t].label === "shoes") rankOf[k * T + t] = rank++;
      }
      for (let t = 0; t < T && rank < FEW; t++) {
        const symbol = home[k * T + t];
        if (symbol >= 0 && early[symbol] && rankOf[k * T + t] < 0) rankOf[k * T + t] = rank++;
      }
      for (let t = 0; t < T; t++) if (rankOf[k * T + t] === 0) firstThing[k] = t;
    }
    /** Where each symbol stands, across and up and down. */
    const symX = new Float32Array(U);
    const symY = new Float32Array(U);
    /** How far forward or back of the rest each thing stands: a little, so that turned they are a cloud and not a card. */
    const recess = new Float32Array(T);
    for (let t = 0; t < T; t++) recess[t] = (jot(t, 9) - 0.5) * 0.3;
    // Where the symbol under each thing lands: its own in the first step, its ring's from the second on.
    const footX = new Float32Array(T);
    const footY = new Float32Array(T);
    /** The heights as they stand just now, between one step and the next. */
    const H = new Float32Array(4);
    const Z = Float32Array.from(BOUNDS[chapterRef.current >= MYTH ? 1 : 0]);
    /** The quarters' names as they are to be set this frame: the word, where, how strongly, and how big. */
    const titles: [string, number, number, number, number][] = [];
    /** The step the layers' names were last laid out for. */
    let laidFor = chapterRef.current;
    /** A narrow window: no layer names beside the figure. */
    let narrow = false;
    /** How far the one symbol's few things have come in (the second step), and all the rest (the third). */
    let some = chapterRef.current >= MANY ? 1 : 0;
    let all = chapterRef.current >= MANY ? 1 : 0;
    /** How far the one volume has split into two sides (the second step). */
    let split = chapterRef.current >= 1 ? 1 : 0;
    /** How far the storey of ideals has come in (the fourth), and the lines to the symbols' ideal (the fifth). */
    let deep = chapterRef.current >= MYTH ? 1 : 0;
    let beyond = chapterRef.current >= MYTH ? 1 : 0;

    // From the last step back to the first it does not run backward. The
    // light round the last point opens until it has taken the whole page,
    // with the first step inside it and what there was outside. How far
    // through that it is (under 0 when it is not happening), where it opens
    // from, how big the light was to begin with, and the page as it was.
    let shownStep = chapterRef.current;
    /** Where the shoe in the ideal's light is, how wide, and how much of it shows. */
    let haloX = 0;
    let haloY = 0;
    let haloWide = 0;
    let haloInk = 0;
    let wipe = -1;
    let wipeX = 0;
    let wipeY = 0;
    let wipeFrom = 0;
    let wipeWide = 0;
    /** While the page is being drawn once more as it was: the step it was at, and no light round the last point. */
    let asWas = -1;
    const before = document.createElement("canvas");
    const beforeCtx = before.getContext("2d");
    function endWipe() {
      wipe = -1;
      before.width = 1;
      before.height = 1;
      if (stage) delete stage.dataset.wipe;
    }

    // The round of pictures: the point being shown (-1 for none), how long
    // until the next thing happens, how far down the list it has got, and
    // the step and version the list was for.
    let touring = -1;
    let tourClock = TOUR_WAIT;
    let tourAt = 0;
    let tourStep = chapterRef.current;
    let tourVersion = versionRef.current;

    // The sky, four ways.
    const picture = (src: string) => {
      const image = new Image();
      image.decoding = "async";
      image.src = src;
      return image;
    };
    const skies = SKY.map(picture);
    /** What the first scene is of, a layer at a time. */
    const shoe = Object.fromEntries(Object.entries(SHOE).map(([name, d]) => [name, new Path2D(d)])) as Record<
      keyof typeof SHOE,
      Path2D
    >;
    /** One layer, at a place and a size. `e` is how far it has come from being part of the shoe to being a picture of itself. */
    const shoeLayer = (pen: CanvasRenderingContext2D, layer: number, x: number, y: number, scale: number, alpha: number, e: number) => {
      if (alpha < 0.01) return;
      pen.save();
      pen.globalAlpha = alpha;
      pen.translate(x, y);
      pen.scale(scale, scale);
      pen.translate(-SHOE_LAYERS[layer][0], -SHOE_LAYERS[layer][1]);
      pen.lineJoin = "round";
      pen.lineCap = "round";
      if (layer === 0) {
        pen.fillStyle = "#f3f1ec";
        pen.fill(shoe.upper);
        pen.fillStyle = "#ffffff";
        pen.fill(shoe.midsole);
        pen.fillStyle = "#c8c5be";
        pen.fill(shoe.outsole);
        pen.strokeStyle = "#a9a6a0";
        pen.lineWidth = 0.7;
        pen.stroke(shoe.toe);
        pen.stroke(shoe.heel);
        pen.stroke(shoe.seams);
        pen.stroke(shoe.welt);
        pen.lineWidth = 1.3;
        pen.stroke(shoe.laces);
        pen.lineWidth = 0.8;
        pen.strokeStyle = "#8e8b85";
        pen.stroke(shoe.outline);
      } else if (layer === 1) {
        // The colours leave as the shoe they were on, and arrive as a swatch: black over red.
        const swatch = smooth((e - 0.45) / 0.4);
        if (swatch < 0.99) {
          pen.globalAlpha = alpha * (1 - swatch);
          pen.fillStyle = "#f4f2ed";
          pen.fill(shoe.upper);
          pen.fillStyle = SHOE_RED;
          pen.fill(shoe.toe);
          pen.fill(shoe.heel);
          pen.fill(shoe.outsole);
          pen.strokeStyle = SHOE_BLACK;
          pen.lineWidth = 1.3;
          pen.stroke(shoe.laces);
        }
        if (swatch > 0.01) {
          const [hx, hy] = SHOE_LAYERS[1];
          pen.globalAlpha = alpha * swatch;
          pen.fillStyle = SHOE_BLACK;
          pen.beginPath();
          pen.arc(hx, hy, 17, Math.PI * 0.9, Math.PI * 1.9);
          pen.closePath();
          pen.fill();
          pen.fillStyle = SHOE_RED;
          pen.beginPath();
          pen.arc(hx, hy, 17, Math.PI * 1.9, Math.PI * 2.9);
          pen.closePath();
          pen.fill();
        }
      } else if (layer === 2) {
        pen.fillStyle = SHOE_BLACK;
        pen.fill(shoe.swoosh);
      } else if (layer === 3) {
        pen.font = 'italic 800 10px "Helvetica Neue", Helvetica, Arial, sans-serif';
        pen.textAlign = "center";
        pen.textBaseline = "middle";
        pen.lineWidth = 1.6;
        pen.strokeStyle = "#121212";
        pen.strokeText("23", SHOE_LAYERS[3][0], SHOE_LAYERS[3][1]);
        pen.fillStyle = "#ffffff";
        pen.fillText("23", SHOE_LAYERS[3][0], SHOE_LAYERS[3][1]);
      } else {
        // The outline, which fills in as it shrinks: a silhouette.
        const filled = smooth((e - 0.3) / 0.5);
        pen.strokeStyle = "#0c0c0c";
        pen.lineWidth = 1.5;
        pen.stroke(shoe.outline);
        if (filled < 0.99) {
          pen.lineWidth = 0.9;
          pen.globalAlpha = alpha * (1 - filled);
          pen.stroke(shoe.welt);
        }
        if (filled > 0.01) {
          pen.globalAlpha = alpha * filled;
          pen.fillStyle = "#0c0c0c";
          pen.fill(shoe.outline);
        }
      }
      pen.restore();
    };
    /**
     * The same shoe as a solid, which turns with the figure. Until it has
     * come, and wherever it cannot be drawn, the flat drawing stands in.
     * Its colours are a sheet painted to the model's own seams: a red toe
     * cap, eyestay, heel and ankle, a white toe box and side, a black stripe,
     * collar and laces, on a cream sole with a red bottom.
     */
    let solid: ShoeModel | null = null;
    let gone = false;
    const colours = new Image();
    colours.src = "/models/shoe-side.png";
    colours
      .decode()
      .then(() => loadShoe("/models/shoe.bin", (pen, wide, tall) => pen.drawImage(colours, 0, 0, wide, tall)))
      .then((model) => {
        if (gone) model?.dispose();
        else solid = model;
      })
      .catch(() => {});
    /** The sheet of specks that lies over the page: cut away over the box, so that the sky in it is clean. */
    const grain = document.querySelector<HTMLElement>(".sl-grain");
    let grainCut = "";
    let grainX = 0;
    let grainY = 0;
    // Where the page is dark, so that ink there is white and elsewhere black;
    // and a spare sheet to work on.
    const mask = document.createElement("canvas");
    const maskCtx = mask.getContext("2d");
    const scratch = document.createElement("canvas");
    const scratchCtx = scratch.getContext("2d");

    // How far each version is on screen, 0..1. One comes as another goes.
    const presence = new Float32Array(V);
    let showing = versionRef.current;
    presence[showing] = 1;
    /** True for a point that belongs to a version: the top, that version's ideal and symbols, the things it carries. */
    const valid = (n: number, v: number) =>
      n >= U ? (member[n - U] & (1 << v)) !== 0 : nodes[n].version < 0 || nodes[n].version === v;

    // Two inks: the first network is drawn solid, the second dashed. For each,
    // the network it is drawing, how long it has been at it, and for every
    // line how far it has run, how strongly it shows and which end it runs from.
    const net: (Network | null)[] = [null, null];
    const clock = [0, 0];
    const thin = [1, 1];
    const runs = [new Float32Array(L), new Float32Array(L)];
    const strengths = [new Float32Array(L), new Float32Array(L)];
    const dirs = [new Uint8Array(L), new Uint8Array(L)];
    const lits = [new Float32Array(N), new Float32Array(N)];
    const shade = new Uint8Array(L);

    // Names. Those of the top three layers are set in capitals.
    const text = nodes.map((node) => (node.tier < 3 ? node.label.toUpperCase() : node.label));
    const widths = new Float32Array(N);
    let widthsFor = "";
    const labelAlpha = new Float32Array(N);
    const labelSlot = new Int8Array(N).fill(-1);
    const labelHold = new Float32Array(N);
    const labelX = new Float32Array(N);
    const labelY = new Float32Array(N);
    const accepted = new Uint8Array(N);
    const claimed = new Uint8Array(N);
    const order: number[] = [];
    const boxes: number[] = [];

    // Pictures: which point each is beside, when it is free to be used again,
    // how big it is, and which side of its point it is on.
    const slotNode = new Array<number>(SLOTS).fill(-1);
    const slotFree = new Array<number>(SLOTS).fill(0);
    const slotW = new Array<number>(SLOTS).fill(0);
    const slotH = new Array<number>(SLOTS).fill(0);
    const slotSide = new Array<number>(SLOTS).fill(-1);
    // Where each was last put, and how far it has come up: for the slip of clear paper under it where it lies over the mist.
    const slotX = new Array<number>(SLOTS).fill(0);
    const slotY = new Array<number>(SLOTS).fill(0);
    const slotInk = new Float32Array(SLOTS);
    const wanted: number[] = [];
    const picBoxes: number[] = [];

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // It does not turn by itself: only when it is dragged.
    const baseSpin = 0;
    const spaced = "letterSpacing" in ctx;

    let width = 0;
    let height = 0;
    let dpr = 1;
    let cx = 0;
    let cy = 0;
    let R = 0;
    /** How much heavier the marks are drawn as the figure grows: 1 at the size it was first drawn. */
    let unit = 1;
    let inkRgb = "0, 0, 0";
    let paperTone = "#ffffff";
    let family = "ui-monospace, Menlo, monospace";
    /** What the names must not be set over: x0, y0, x1, y1 for each. */
    const blocks: number[] = [];
    /** The text on the page. The figure and its names run under it; the asides keep off it. */
    const textBlocks: number[] = [];
    /** The rules from the figure to its layers' names: x0, y0, x1, y1 for each. */
    const leaders: number[] = [];
    const leaderLevel: number[] = [];
    /** The same rules as they are drawn just now, on their way to where they were last set. */
    const leadersNow: number[] = [];
    /** The things that are not lit, which are white whatever lies behind them: x, y, radius and strength for each. */
    const beads: number[] = [];
    /** And the rounds of clear paper the symbols stand on, so that the mist does not run through them: x, y, radius and strength. */
    const rounds: number[] = [];
    /** And the slips of clear paper under the names of symbols and things: x, y, width, height and strength. */
    const plates: number[] = [];
    let leaderInk = 1;

    let rotY = REST;
    let tilt = TILT;
    let velY = baseSpin;
    let velT = 0;
    let dragging = false;
    let turned = false;
    let moved = false;
    let pressX = 0;
    let pressY = 0;
    let lastX = 0;
    let lastY = 0;
    let lastMove = 0;

    // The pointer, in the stage's own pixels, and the point it is on.
    let pointerIn = false;
    let pointerX = 0;
    let pointerY = 0;
    let over = -1;

    // One point through the turn, the tilt and the camera.
    let cosY = 1;
    let sinY = 0;
    let cosT = Math.cos(TILT);
    let sinT = Math.sin(TILT);
    let ox = 0;
    let oy = 0;
    let od = 0;
    function place(x: number, y: number, z: number) {
      const x1 = HAND * x * cosY + z * sinY;
      const z1 = -HAND * x * sinY + z * cosY;
      const y2 = y * cosT - z1 * sinT;
      const z2 = y * sinT + z1 * cosT;
      const s = CAMERA / (CAMERA - z2);
      ox = cx + x1 * R * s;
      oy = cy - UP * y2 * R * s;
      od = z2;
    }

    /** The same, for the figure standing at rest and facing front. */
    const restCos = Math.cos(TILT);
    const restSin = Math.sin(TILT);
    const restTurnCos = Math.cos(REST);
    const restTurnSin = Math.sin(REST);
    function atRest(x: number, y: number, z: number): Point {
      const x1 = HAND * x * restTurnCos + z * restTurnSin;
      const z1 = -HAND * x * restTurnSin + z * restTurnCos;
      const y2 = y * restCos - z1 * restSin;
      const z2 = y * restSin + z1 * restCos;
      const s = CAMERA / (CAMERA - z2);
      return [cx + x1 * R * s, cy - UP * y2 * R * s];
    }

    /** True when a box falls on any of a list of boxes. */
    function blocked(list: number[], x0: number, y0: number, x1: number, y1: number) {
      for (let i = 0; i < list.length; i += 4) {
        if (x0 < list[i + 2] && x1 > list[i] && y0 < list[i + 3] && y1 > list[i + 1]) return true;
      }
      return false;
    }

    function measure() {
      if (!stage || !canvas || !ctx) return;
      // Layout size, not the on-screen box: the buttons are placed in layout
      // pixels, so the canvas has to count in the same ones.
      width = stage.clientWidth;
      height = stage.clientHeight;
      if (!width || !height) return;
      // Two device pixels to one at most, and fewer on a very large window.
      dpr = Math.max(1, Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(9e6 / (width * height))));
      // Sized only when the size has changed: setting it wipes what is drawn, and
      // this is also called when a step changes, with the last frame still up.
      const dotsWide = Math.max(1, Math.round(width * dpr));
      const dotsTall = Math.max(1, Math.round(height * dpr));
      if (canvas.width !== dotsWide || canvas.height !== dotsTall) {
        canvas.width = dotsWide;
        canvas.height = dotsTall;
        sheet.width = dotsWide;
        sheet.height = dotsTall;
        mask.width = dotsWide;
        mask.height = dotsTall;
        scratch.width = dotsWide;
        scratch.height = dotsTall;
      }
      // The page as it was, kept while the last step gives way to the first, no longer fits.
      if (wipe >= 0 && (before.width !== canvas.width || before.height !== canvas.height)) endWipe();

      const style = getComputedStyle(stage);
      inkRgb = style.getPropertyValue("--sl-ink-rgb").trim() || inkRgb;
      paperTone = style.getPropertyValue("--sl-paper").trim() || paperTone;
      const mono = style.getPropertyValue("--sl-mono").trim();
      family = mono ? `${mono}, ui-monospace, Menlo, monospace` : family;

      const frame = stage.getBoundingClientRect();
      if (grain) {
        const sheetBox = grain.getBoundingClientRect();
        grainX = frame.left - sheetBox.left;
        grainY = frame.top - sheetBox.top;
      }
      const kx = frame.width ? width / frame.width : 1;
      const ky = frame.height ? height / frame.height : 1;
      const boxOf = (el: Element) => {
        const r = el.getBoundingClientRect();
        if (!r.width || !r.height) return null;
        return {
          x0: (r.left - frame.left) * kx,
          y0: (r.top - frame.top) * ky,
          x1: (r.right - frame.left) * kx,
          y1: (r.bottom - frame.top) * ky,
        };
      };

      // Whatever else is on the page. The headline and the text sit over the
      // figure, so it is not fitted round them; only, where the window is
      // tall enough to allow it, the figure comes down from under them. The
      // note in the bottom left it does keep clear of.
      const gap = clamp(Math.min(width, height) * 0.04, 14, 38);
      const holds: Hold[] = [];
      /** What would keep the figure out from behind the text as well. */
      const aside: Hold[] = [];
      blocks.length = 0;
      textBlocks.length = 0;
      let under = 0;
      scope.querySelectorAll<HTMLElement>("[data-sl-clear]").forEach((el) => {
        const kind = el.dataset.slClear;
        if (kind === "label") return; // read below, once they have been placed
        const box = boxOf(el);
        if (!box) return;
        if (kind === "foot") {
          blocks.push(box.x0 - 6, box.y0 - 6, box.x1 + 6, box.y1 + 6);
          holds.push({ x: box.x1 + gap, y: box.y0 - gap, side: 1 });
        } else {
          textBlocks.push(box.x0 - 6, box.y0 - 6, box.x1 + 6, box.y1 + 6);
          // Beside the text box at any height; beside the headline only up where the headline is.
          aside.push({ x: box.x1 + gap, y: box.y1 - box.y0 > 160 ? height : box.y1 + gap, side: -1 });
          under = Math.max(under, box.y1 + gap);
        }
      });

      // The layers' names stand in a column just to the right of the figure, so room is kept for them.
      let labelWide = 0;
      for (const label of tierRefs.current) if (label) labelWide = Math.max(labelWide, label.offsetWidth);
      const lead = clamp(width * 0.03, 16, 40);
      // On a wide window the figure keeps to the upper right, away from the
      // text it lies behind; on a narrow one it takes the middle.
      const wide = width >= 760;
      narrow = !wide;
      const fitWith = (kept: Hold[], fill?: number) =>
        compose(
          outline,
          width,
          height,
          kept,
          {
            // With room over and under it for the layers' names.
            top: clamp(height * 0.04, 16, 44) + 36,
            bottom: clamp(height * 0.06, 36, 64) + 14,
            side: 30,
            right: 18,
          },
          wide ? { x: 0.64, y: 0.22 } : { x: 0.5, y: 0.5 },
          wide ? 0 : under,
          fill
        );
      // It may run behind the text, but would sooner not: where standing
      // clear of the text costs it less than a quarter of its size, it stands
      // clear, and takes all the room there is between the text and the names.
      let fit = fitWith(holds);
      if (wide && fit) {
        const clear = fitWith([...holds, ...aside], 0.97);
        if (clear && clear.R >= fit.R * 0.75) fit = clear;
      }
      R = fit ? fit.R : Math.min(width, height) * 0.2;
      cx = fit ? fit.cx : width / 2;
      cy = fit ? fit.cy : height / 2;
      unit = clamp(Math.sqrt(R / 150), 0.9, 1.7);
      stage.style.setProperty("--sl-u", unit.toFixed(3));
      stage.style.setProperty("--sl-hit", `${clamp(R * 0.105, 18, 30).toFixed(1)}px`);

      // The layers' names stand outside the figure: the two ideals over
      // their sides, the symbols and the things under theirs.
      const lay = BOUNDS[laidFor >= MYTH ? 1 : 0];
      const spots: [number, number, number][] = [
        [-SIDE, lay[2], -1],
        [SIDE, lay[2], -1],
        [-SIDE, lay[0], 1],
        [SIDE, lay[0], 1],
      ];
      leaders.length = 0;
      leaderLevel.length = 0;
      for (let i = 0; i < 4; i++) {
        const label = tierRefs.current[i];
        if (!label) continue;
        // The quarters carry their own names now; these are kept for readers that do not see the figure.
        label.style.visibility = "hidden";
        const off = true;
        const [x, y, way] = spots[i];
        let edge = way < 0 ? Infinity : -Infinity;
        for (let k = 0; k < 24; k++) {
          const t = (k / 24) * TAU;
          const row = atRest(Math.cos(t) * ZONE, y, Math.sin(t) * ZONE)[1];
          edge = way < 0 ? Math.min(edge, row) : Math.max(edge, row);
        }
        const top = clamp(way < 0 ? edge - label.offsetHeight - 10 : edge + 10, 4, height - label.offsetHeight - 4);
        const left = clamp(atRest(x, y, 0)[0] - label.offsetWidth / 2, 4, width - label.offsetWidth - 4);
        label.style.top = `${Math.round(top)}px`;
        label.style.left = `${Math.round(left)}px`;
        const box = boxOf(label);
        if (box && wide && !off) blocks.push(box.x0 - 6, box.y0 - 4, box.x1 + 6, box.y1 + 4);
      }
    }

    function thingAt(x: number, y: number, within: number) {
      let best = -1;
      let least = within * within;
      const bit = 1 << showing;
      for (let n = U; n < N; n++) {
        if (!(member[n - U] & bit)) continue;
        const dx = nx[n] - x;
        const dy = ny[n] - y;
        const d = dx * dx + dy * dy;
        if (d < least) {
          least = d;
          best = n;
        }
      }
      return best;
    }

    /** The same for any point: one of the top three layers if one is near, else a thing. */
    function nodeAt(x: number, y: number, within: number) {
      let best = -1;
      let least = within * within;
      for (let n = 0; n < U; n++) {
        if (!valid(n, showing) || here[n] < 0.5) continue;
        const dx = nx[n] - x;
        const dy = ny[n] - y;
        const d = dx * dx + dy * dy;
        if (d < least) {
          least = d;
          best = n;
        }
      }
      return best >= 0 ? best : thingAt(x, y, within);
    }

    /** The pointer has come onto a point, or off one. */
    function setOver(hit: number) {
      const before = over;
      over = hit;
      if (page) {
        if (hit >= 0) page.dataset.over = "true";
        else delete page.dataset.over;
      }
      if (hit >= 0) setHover(hit);
      else {
        setHover((current) => (current === before ? null : current));
        if (before >= 0) setRest(before);
      }
    }

    /**
     * Add one line to the path, as a hand would draw it: from one end toward
     * the other, as far along as `run`, bowing a little on the way.
     */
    function hand(at: number, fromUp: number, run: number) {
      if (!ctx) return;
      const link = links[at];
      const ux = nx[link.up];
      const uy = ny[link.up];
      const vx = nx[link.down] - ux;
      const vy = ny[link.down] - uy;
      const len = Math.hypot(vx, vy) || 1;
      const amp = clamp(len * 0.005, 0.15, 0.9) / len;
      const ax = -vy * amp;
      const ay = vx * amp;
      let x0 = ux;
      let y0 = uy;
      let x1 = ux + vx / 3 + ax * bendA[at];
      let y1 = uy + vy / 3 + ay * bendA[at];
      let x2 = ux + (vx * 2) / 3 + ax * bendB[at];
      let y2 = uy + (vy * 2) / 3 + ay * bendB[at];
      let x3 = ux + vx;
      let y3 = uy + vy;
      if (!fromUp) {
        [x0, x3] = [x3, x0];
        [y0, y3] = [y3, y0];
        [x1, x2] = [x2, x1];
        [y1, y2] = [y2, y1];
      }
      ctx.moveTo(x0, y0);
      if (run >= 0.999) {
        ctx.bezierCurveTo(x1, y1, x2, y2, x3, y3);
        return;
      }
      // Only the first part of the curve.
      const t = run;
      const ex = x0 + (x1 - x0) * t;
      const ey = y0 + (y1 - y0) * t;
      const fx = x1 + (x2 - x1) * t;
      const fy = y1 + (y2 - y1) * t;
      const gx = x2 + (x3 - x2) * t;
      const gy = y2 + (y3 - y2) * t;
      const hx = ex + (fx - ex) * t;
      const hy = ey + (fy - ey) * t;
      const ix = fx + (gx - fx) * t;
      const iy = fy + (gy - fy) * t;
      ctx.bezierCurveTo(ex, ey, hx, hy, hx + (ix - hx) * t, hy + (iy - hy) * t);
    }

    /** Add one dot to the path: round, but not quite. `which` picks its particular shape. */
    function blob(which: number, x: number, y: number, r: number) {
      if (!ctx) return;
      if (r < 1.5) {
        ctx.moveTo(x + r, y);
        ctx.arc(x, y, r, 0, TAU);
        return;
      }
      const base = which * LUMPS;
      let qx = x + lumpCos[0] * r * lump[base];
      let qy = y + lumpSin[0] * r * lump[base];
      const last = LUMPS - 1;
      ctx.moveTo(
        (x + lumpCos[last] * r * lump[base + last] + qx) / 2,
        (y + lumpSin[last] * r * lump[base + last] + qy) / 2
      );
      for (let k = 0; k < LUMPS; k++) {
        const j = (k + 1) % LUMPS;
        const rx = x + lumpCos[j] * r * lump[base + j];
        const ry = y + lumpSin[j] * r * lump[base + j];
        ctx.quadraticCurveTo(qx, qy, (qx + rx) / 2, (qy + ry) / 2);
        qx = rx;
        qy = ry;
      }
      ctx.closePath();
    }

    /**
     * The light round the last point: rays, long and short by turns, between
     * a circle and a dashed one. Flat to the eye, at whatever size is asked.
     */
    function nimbus(
      pen: CanvasRenderingContext2D,
      x: number,
      y: number,
      glory: number,
      line: number,
      tone: (alpha: number) => string,
      beam = 1
    ) {
      pen.setLineDash([]);
      pen.lineCap = "butt";
      pen.lineWidth = 0.55 * line;
      pen.strokeStyle = tone(0.8 * beam);
      pen.beginPath();
      for (let k = 0; k < GLORY; k++) {
        const turn = (k / GLORY) * TAU + 0.05;
        const c = Math.cos(turn);
        const s = Math.sin(turn);
        const r0 = glory * 0.5;
        const r1 = glory * (k % 4 === 0 ? 1.32 : k % 2 === 0 ? 1.1 : 0.9);
        pen.moveTo(x + c * r0, y + s * r0);
        pen.lineTo(x + c * r1, y + s * r1);
      }
      pen.stroke();
      pen.lineCap = "round";
      pen.strokeStyle = tone(0.9);
      pen.lineWidth = 0.7 * line;
      pen.beginPath();
      pen.arc(x, y, glory * 0.44, 0, TAU);
      pen.stroke();
      pen.setLineDash([1.2 * line, 3 * line]);
      pen.beginPath();
      pen.arc(x, y, glory, 0, TAU);
      pen.stroke();
      pen.setLineDash([]);
    }

    /**
     * The points whose pictures the figure shows by itself, in the order it
     * shows them: a layer at a time from the things up, as the figure itself
     * is built. Only those that are in at this step and have a picture.
     */
    function tourStops() {
      const id = IDEALS[showing].id;
      const pictured = (n: number) => pictureFor(id, nodes[n].label) !== null;
      const some = (list: number[], take: number) => {
        const count = Math.min(take, list.length);
        const out: number[] = [];
        for (let k = 0; k < count; k++) out.push(list[Math.floor(((k + 0.5) * list.length) / count)]);
        return out;
      };
      const things: number[] = [];
      const bit = 1 << showing;
      for (let n = U; n < N; n++) if ((member[n - U] & bit) !== 0 && pictured(n)) things.push(n);
      const symbols: number[] = [];
      for (let n = start[2]; n < U; n++) if (nodes[n].version === showing && here[n] > 0.5 && pictured(n)) symbols.push(n);
      const stops = [...some(things, 6), ...some(symbols, 3)];
      for (const n of [start[1] + showing, 0]) if (here[n] > 0.5 && pictured(n)) stops.push(n);
      return stops;
    }

    /**
     * Move one ink on by a frame. Lines of the network it is drawing run out,
     * a layer at a time from the point asked about; lines of whatever it was
     * drawing before draw back. A point lights as a line reaches it.
     */
    function light(which: 0 | 1, want: number | null, version: number, dt: number) {
      const target = want === null ? null : networkOf(want, version);
      if (target !== net[which]) {
        net[which] = target;
        clock[which] = 0;
        // The more lines a network sends into the cloud, the lighter each is drawn.
        if (target) thin[which] = clamp(Math.sqrt(34 / Math.max(1, target.reach)), 0.3, 1);
      } else clock[which] += dt;

      const network = net[which];
      const run = runs[which];
      const strength = strengths[which];
      const dir = dirs[which];
      const glow = lits[which];
      for (let at = 0; at < L; at++) {
        if (network && network.order[at] >= 0) {
          // A network is lit all at once, and goes out all at once.
          dir[at] = network.fromUp[at];
          strength[at] = network.weight[at];
          run[at] = 1;
        } else if (run[at] > 0) {
          run[at] = 0;
        }
      }

      glow.fill(0);
      for (let at = 0; at < L; at++) {
        const r = run[at];
        if (r <= 0) continue;
        const from = dir[at] ? links[at].up : links[at].down;
        const to = dir[at] ? links[at].down : links[at].up;
        const begun = Math.min(1, r * 5) * strength[at];
        if (begun > glow[from]) glow[from] = begun;
        const landed = smooth((r - 0.8) / 0.2) * strength[at];
        if (landed > glow[to]) glow[to] = landed;
      }
      if (network) glow[network.node] = 1;
    }

    let wasLit = false;
    function draw(dt: number) {
      if (!ctx || !stage || !view) return;
      // On the sheet, white is ink and black is bare paper: black changes nothing under it.
      const ink = (alpha: number) => `rgba(255, 255, 255, ${clamp(alpha, 0, 1).toFixed(3)})`;
      const paper = "#000000";
      beads.length = 0;
      rounds.length = 0;
      plates.length = 0;

      // Which version is showing. One fades and closes as the next opens.
      const v = versionRef.current;
      if (v !== showing) {
        showing = v;
        over = -1;
        if (page) delete page.dataset.over;
      }
      const swap = reduce ? 1 : 1 - Math.exp(-dt * SWAP);
      for (let k = 0; k < V; k++) presence[k] += ((k === v ? 1 : 0) - presence[k]) * swap;

      // Turn. While the pointer is on a point the figure holds still so it can be caught.
      if (!dragging) {
        rotY += velY * dt;
        tilt += velT * dt;
        const settle = 1 - Math.exp(-dt * 1.6);
        const caught = hoverRef.current !== null;
        velY += ((caught ? 0 : baseSpin) - velY) * (caught ? 1 - Math.exp(-dt * 9) : settle);
        velT += (0 - velT) * settle;
      }
      // The layer names are set beside the figure as it stands at rest; once it is tipped far enough that they no longer line up with their layers, they step back.
      const tipped = Math.cos(tilt - TILT) < 0.97;
      if (tipped !== turned) {
        turned = tipped;
        if (tipped) stage.dataset.turned = "true";
        else delete stage.dataset.turned;
      }
      // One step gives way to the next.
      const want = asWas >= 0 ? asWas : chapterRef.current;
      if (want !== shownStep) {
        if (shownStep === STEPS.length - 1 && want === 0 && !reduce && beyond > 0.5 && beforeCtx && canvas && width) {
          // The page as it stands, drawn once more and kept.
          const glory = NIMBUS * R * mix(0.5, 1, smooth(beyond));
          asWas = shownStep;
          draw(0);
          asWas = -1;
          beads.length = 0;
          rounds.length = 0;
          plates.length = 0;
          before.width = canvas.width;
          before.height = canvas.height;
          beforeCtx.setTransform(1, 0, 0, 1, 0, 0);
          beforeCtx.drawImage(canvas, 0, 0);
          wipe = 0;
          wipeX = nx[0];
          wipeY = ny[0];
          wipeFrom = glory;
          wipeWide = haloWide;
          split = 0;
          some = 0;
          all = 0;
          deep = 0;
          beyond = 0;
          leaderInk = 0;
          leadersNow.length = 0;
          stage.dataset.wipe = "true";
        }
        shownStep = want;
      }
      const pace = reduce ? 1 : 1 - Math.exp(-dt * 3.2);
      split += ((want >= 1 ? 1 : 0) - split) * pace;
      some += ((want >= MANY ? 1 : 0) - some) * pace;
      all += ((want >= MANY ? 1 : 0) - all) * pace;
      deep += ((want >= MYTH ? 1 : 0) - deep) * pace;
      // The lines up into the myth are drawn once there is a storey for them to reach.
      beyond += ((want >= MYTH && deep > 0.6 ? 1 : 0) - beyond) * pace;
      const parted = smooth(split);
      // One cube to begin with; it widens into two, side by side, as it splits.
      const halfWide = mix(ZONE / 2, ZONE, parted);
      const corners: [number, number][] = [
        [-halfWide, -BREADTH],
        [halfWide, -BREADTH],
        [halfWide, BREADTH],
        [-halfWide, BREADTH],
      ];
      // Until it splits, the symbol and the thing float side by side in the middle.
      const leftMid = mix(-TOGETHER, -SIDE, parted);
      const rightMid = mix(TOGETHER, SIDE, parted);
      const lift = -FLOAT * (1 - parted);
      const few = smooth(some);
      const out = smooth(all);
      const d = smooth(deep);
      for (let i = 0; i < 3; i++) Z[i] = mix(BOUNDS[0][i], BOUNDS[1][i], d);
      H[2] = H[3] = (Z[0] + Z[1]) / 2 + SINK * parted;
      H[0] = H[1] = (Z[1] + Z[2]) / 2 + SINK;
      // The layers' names go to where the new step will put their layers.
      if (want !== laidFor) {
        laidFor = want;
        measure();
      }
      cosY = Math.cos(rotY);
      sinY = Math.sin(rotY);
      cosT = Math.cos(tilt);
      sinT = Math.sin(tilt);

      /** How near the eye a point is, 0..1, from how far forward of the box's middle it stands. */
      const nearOf = (ahead: number) => clamp(0.5 + ahead / (2 * BREADTH), 0, 1);
      // The two ideals, one over each side: the symbols' and the things'.
      place(-SIDE, H[0], 0);
      nx[0] = ox;
      ny[0] = oy;
      nNear[0] = 1;
      here[0] = deep;
      place(SIDE, H[1], 0);
      for (let n = start[1]; n < start[2]; n++) {
        nx[n] = ox;
        ny[n] = oy;
        nNear[n] = 1;
        here[n] = presence[nodes[n].version] * deep;
        outX[n] = 1;
        outY[n] = 0;
      }
      // The symbols on their ring, in the left side, the ring flat to the
      // eye. Until the third step there is one, in the middle; then the rest
      // come out from it.
      for (let n = start[2]; n < U; n++) {
        const k = nodes[n].version;
        const amount = presence[k];
        const r = RING * mix(0.45, 1, smooth(amount)) * SQUEEZE;
        const c = Math.cos(angle[n]);
        const s = Math.sin(angle[n]);
        // The first few stand close round the middle of their side until the rest come in.
        const wide = early[n] ? mix(0.8 * parted, 1, out) : out;
        symX[n] = leftMid + c * r * wide;
        symY[n] = s * r * wide;
        place(symX[n], H[2] + lift + symY[n], 0);
        nx[n] = ox;
        ny[n] = oy;
        here[n] = amount * (n === heroOf[k] ? 1 : early[n] ? Math.max(smooth((split - 0.55) / 0.4), all) : all);
        // Which way on the page is out from the middle of the ring.
        outX[n] = HAND * c * cosY;
        outY[n] = -UP * (s * cosT + HAND * c * sinY * sinT);
        nNear[n] = nearOf(od);
      }
      // Each thing in the right side, on a ring that is its symbol's place
      // carried across, and flat to the eye as well. First one thing, in the
      // middle; then a few round it; then all of them, out to their own places.
      for (let t = 0; t < T; t++) {
        let wx = 0;
        let wy = 0;
        let gx = 0;
        let gy = 0;
        let seen = 0;
        let total = 0;
        let most = 0;
        for (let k = 0; k < V; k++) {
          const symbol = home[k * T + t];
          if (symbol < 0) continue;
          const open = mix(0.45, 1, smooth(presence[k])) * SQUEEZE;
          const ownX = SIDE + (Math.cos(angle[symbol]) * RING + Math.cos(spoke[k * T + t]) * WHEEL) * open;
          const ownY = (Math.sin(angle[symbol]) * RING + Math.sin(spoke[k * T + t]) * WHEEL) * open;
          const rank = rankOf[k * T + t];
          let px = rightMid;
          let py = 0;
          let shown = out;
          if (rank >= 0 && rank < FEW) {
            if (rank > 0) {
              const turn = ((rank - 1) / (FEW - 1)) * TAU + 0.4;
              px = rightMid + Math.cos(turn) * WHEEL * 2 * SQUEEZE * few;
              py = Math.sin(turn) * WHEEL * 2 * SQUEEZE * few;
            }
            shown = rank === 0 ? 1 : Math.max(few, out);
          }
          wx += mix(px, ownX, out) * presence[k];
          wy += mix(py, ownY, out) * presence[k];
          gx += symX[symbol] * presence[k];
          gy += symY[symbol] * presence[k];
          seen += shown * presence[k];
          total += presence[k];
          if (presence[k] > most) most = presence[k];
        }
        if (total > 0.001) {
          place(gx / total, H[2] + lift + gy / total, 0);
          footX[t] = ox;
          footY[t] = oy;
          place(wx / total, H[3] + lift + wy / total, recess[t] * out);
          seen /= total;
        } else place(SIDE, H[3], 0);
        sx[t] = ox;
        sy[t] = oy;
        near[t] = nearOf(od);
        naming[t] = most * seen;
        nx[U + t] = ox;
        ny[U + t] = oy;
        nNear[U + t] = near[t];
        rad[U + t] = 0;
      }

      // The point under the pointer, wherever on the page the pointer is.
      if (pointerIn && !dragging) {
        const hit = nodeAt(pointerX, pointerY, 13 + 3 * unit);
        if (hit !== over) setOver(hit);
      }

      // Left alone and standing still, it shows its pictures one at a time.
      // Anything asked of it puts that off, and a new step or another ideal
      // begins it again from the top.
      const fresh = want !== tourStep || v !== tourVersion;
      const quiet =
        !reduce &&
        !dragging &&
        wipe < 0 &&
        over < 0 &&
        hoverRef.current === null &&
        pinsRef.current.length === 0 &&
        Math.abs(velY) < 0.02 &&
        Math.abs(velT) < 0.02;
      if (fresh || !quiet) {
        if (touring >= 0) {
          touring = -1;
          setTour(null);
        }
        if (fresh) {
          tourStep = want;
          tourVersion = v;
          tourAt = 0;
        }
        tourClock = TOUR_WAIT;
      } else {
        tourClock -= dt;
        if (tourClock <= 0) {
          if (touring >= 0) {
            touring = -1;
            setTour(null);
            tourClock = TOUR_GAP;
          } else {
            const stops = tourStops();
            if (stops.length) {
              touring = stops[tourAt++ % stops.length];
              setTour(touring);
              tourClock = TOUR_HOLD;
            } else tourClock = 1;
          }
        }
      }

      const lit = activeRef.current;
      const a = lit.a !== null && valid(lit.a, v) ? lit.a : null;
      const b = lit.b !== null && valid(lit.b, v) ? lit.b : null;
      light(0, a, v, dt);
      light(1, b, v, dt);

      // Lines stay close to hairlines whatever the size; dots and rings grow more.
      const line = clamp(0.75 + 0.25 * unit, 1, 1.25);

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);
      ctx.setLineDash([]);
      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      // The rules out to the layers' names, which go when the figure is tipped away from them.
      leaderInk += ((turned || wipe >= 0 ? 0 : 1) - leaderInk) * (1 - Math.exp(-dt * 5));
      if (leaderInk > 0.02 && leaders.length) {
        ctx.lineWidth = 0.85 * line;
        ctx.setLineDash([0.85 * line, 3 * line]);
        if (leadersNow.length !== leaders.length) {
          leadersNow.length = 0;
          leadersNow.push(...leaders);
        }
        for (let i = 0; i < leaders.length; i++) leadersNow[i] += (leaders[i] - leadersNow[i]) * pace;
        for (let i = 0; i < leaders.length; i += 4) {
          const shown = leaderLevel[i / 4] === 0 ? beyond : leaderLevel[i / 4] === 1 ? deep : 1;
          if (shown < 0.02) continue;
          ctx.strokeStyle = ink(0.9 * leaderInk * shown);
          ctx.beginPath();
          ctx.moveTo(leadersNow[i], leadersNow[i + 1]);
          ctx.lineTo(leadersNow[i + 2], leadersNow[i + 3]);
          ctx.stroke();
        }
        ctx.setLineDash([]);
      }

      // The volumes' edges: the roof, the two planes and the floor, each drawn
      // all the way round so that it shows through what stands in front of
      // it; and the sides of the first volume, which has no tone of its own.
      const upward = (cosT >= 0 ? 1 : -1) * UP;
      const sided = smooth((Math.abs(cosT) - 0.12) / 0.3);
      /** Where the far left or the far right of a volume's edge lands, at one height. */
      const tip = (y: number, side: -1 | 1): Point => {
        let best: Point = [side * -Infinity, 0];
        for (const [x, z] of corners) {
          place(x, y, z);
          if (side * ox > side * best[0]) best = [ox, oy];
        }
        return best;
      };
      const tall = Z[1] - Z[2] > 0.01;
      const top = tall ? Z[2] : Z[1];
      /** Whether a wall of the box, by the way it faces, is turned to the eye. */
      const shows = (nx: number, ny: number, nz: number) => ny * sinT + (-HAND * nx * sinY + nz * cosY) * cosT > 0;
      const run = (a: number[], b: number[]) => {
        place(a[0], a[1], a[2]);
        ctx.moveTo(ox, oy);
        place(b[0], b[1], b[2]);
        ctx.lineTo(ox, oy);
      };
      // All of it faintly, so that the far walls show through the near.
      ctx.lineWidth = 0.7 * line;
      ctx.strokeStyle = ink(0.28);
      ctx.beginPath();
      for (let i = 0; i < 3; i++) {
        if (i === 2 && !tall) continue;
        for (let k = 0; k < 4; k++) {
          const [x0, z0] = corners[k];
          const [x1, z1] = corners[(k + 1) % 4];
          run([x0, Z[i], z0], [x1, Z[i], z1]);
        }
      }
      for (const [x, z] of corners) run([x, Z[0], z], [x, top, z]);
      ctx.stroke();
      ctx.strokeStyle = ink(0.28 * parted);
      ctx.beginPath();
      for (let i = 0; i < 3; i++) {
        if (i === 2 && !tall) continue;
        run([0, Z[i], -BREADTH], [0, Z[i], BREADTH]);
      }
      for (const end of [-1, 1]) run([0, Z[0], end * BREADTH], [0, top, end * BREADTH]);
      ctx.stroke();
      // Then the walls turned to the eye, firmly: their edges, and the cross that cuts them into quarters.
      ctx.lineWidth = 1.15 * line;
      ctx.strokeStyle = ink(0.9);
      ctx.beginPath();
      const firm: number[][][] = [];
      for (const end of [-1, 1]) {
        if (shows(0, 0, end)) {
          const z = end * BREADTH;
          firm.push([[-halfWide, Z[0], z], [halfWide, Z[0], z]], [[halfWide, Z[0], z], [halfWide, top, z]], [[halfWide, top, z], [-halfWide, top, z]], [[-halfWide, top, z], [-halfWide, Z[0], z]]);
          if (tall) firm.push([[-halfWide, Z[1], z], [halfWide, Z[1], z]]);
        }
        if (shows(end, 0, 0)) {
          const x = end * halfWide;
          firm.push([[x, Z[0], -BREADTH], [x, Z[0], BREADTH]], [[x, Z[0], BREADTH], [x, top, BREADTH]], [[x, top, BREADTH], [x, top, -BREADTH]], [[x, top, -BREADTH], [x, Z[0], -BREADTH]]);
          if (tall) firm.push([[x, Z[1], -BREADTH], [x, Z[1], BREADTH]]);
        }
      }
      for (const y of [Z[0], top]) {
        if (!shows(0, y === top ? -1 : 1, 0)) continue;
        for (let k = 0; k < 4; k++) {
          const [x0, z0] = corners[k];
          const [x1, z1] = corners[(k + 1) % 4];
          firm.push([[x0, y, z0], [x1, y, z1]]);
        }
      }
      for (const [a, b] of firm) run(a, b);
      ctx.stroke();
      if (parted > 0.02) {
        ctx.strokeStyle = ink(0.9 * parted);
        ctx.beginPath();
        for (const end of [-1, 1]) if (shows(0, 0, end)) run([0, Z[0], end * BREADTH], [0, top, end * BREADTH]);
        for (const y of [Z[0], top]) if (shows(0, y === top ? -1 : 1, 0)) run([0, y, -BREADTH], [0, y, BREADTH]);
        ctx.stroke();
      }
      ctx.lineWidth = 0.7 * line;
      // Each quarter's name, set large in the top left corner of its front wall.
      titles.length = 0;
      if (sided * parted > 0.02) {
        const big = Math.round(clamp(9 + 6 * unit, 15, 21));
        for (const [word, under, over, side] of QUARTERS) {
          const room = Math.abs((Z[under] - Z[over]) * cosT) * R;
          const shown = sided * parted * smooth((room - 40) / 16);
          if (shown < 0.02) continue;
          // Always in the same place in its quarter: the top left of its front
          // wall. Set further on, over the lines, so that nothing runs through it.
          place((side * HAND < 0 ? -HAND * halfWide : 0) + HAND * halfWide * 0.12, Z[over], BREADTH);
          titles.push([QUARTER_NAME[word], ox, oy + 12, shown, big]);
        }
        // The chart's own two axes, outside the box. Over the roof, which side
        // of the mind each column is; up the left edge, what each row is.
        ctx.font = `10px ${family}`;
        if (spaced) ctx.letterSpacing = "1.3px";
        ctx.textBaseline = "alphabetic";
        ctx.textAlign = "center";
        for (const side of [-1, 1]) {
          // Whichever edge of the roof stands higher on the page: its middle, and how far it climbs.
          let x = 0;
          let y = Infinity;
          let climb = 0;
          for (const z of [-BREADTH, BREADTH]) {
            place(0, top, z);
            const ax = ox;
            const ay = oy;
            place(side * halfWide, top, z);
            if ((ay + oy) / 2 < y) {
              x = (ax + ox) / 2;
              y = (ay + oy) / 2;
              climb = Math.abs(oy - ay) / 2;
            }
          }
          ctx.fillStyle = ink(0.92 * sided * parted);
          ctx.fillText(side > 0 ? "CONSCIOUS" : "UNCONSCIOUS", x, y - climb - 9);
        }
        const rows = sided * parted * d;
        if (rows > 0.02) {
          for (const [word, under, over] of ROWS) {
            const [x, y] = tip((Z[under] + Z[over]) / 2, -1);
            ctx.save();
            ctx.translate(x - 10, y);
            ctx.rotate(-Math.PI / 2);
            ctx.fillStyle = ink(0.92 * rows);
            ctx.fillText(word, 0, 0);
            ctx.restore();
          }
        }
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
      }

      // The ring the symbols sit on, dashed.
      ctx.lineWidth = 0.7 * line;
      ctx.setLineDash([2.6 * line, 3.4 * line]);
      for (let k = 0; k < V; k++) {
        if (presence[k] * out < 0.02) continue;
        const r = RING * mix(0.45, 1, smooth(presence[k])) * out * SQUEEZE;
        ctx.strokeStyle = ink(0.38 * presence[k] * out);
        ctx.beginPath();
        for (let i = 0; i <= HOOP; i++) {
          const t = (i / HOOP) * TAU;
          const rr = r * hoop[i % HOOP];
          place(-SIDE + Math.cos(t) * rr, H[2] + Math.sin(t) * rr, 0);
          if (i === 0) ctx.moveTo(ox, oy);
          else ctx.lineTo(ox, oy);
        }
        ctx.stroke();
      }
      // Across from each symbol, the ring its things sit on.
      ctx.lineWidth = 0.6 * line;
      ctx.setLineDash([1.6 * line, 2.8 * line]);
      for (let n = start[2]; n < U; n++) {
        const amount = presence[nodes[n].version] * out;
        if (amount < 0.02) continue;
        const open = mix(0.45, 1, smooth(presence[nodes[n].version])) * out * SQUEEZE;
        const mx = Math.cos(angle[n]) * RING * open;
        const my = Math.sin(angle[n]) * RING * open;
        ctx.strokeStyle = ink((0.26 + 0.2 * nNear[n]) * amount);
        ctx.beginPath();
        for (let i = 0; i <= 48; i++) {
          const t = (i / 48) * TAU;
          place(SIDE + mx + Math.cos(t) * WHEEL * open, H[3] + my + Math.sin(t) * WHEEL * open, 0);
          if (i === 0) ctx.moveTo(ox, oy);
          else ctx.lineTo(ox, oy);
        }
        ctx.stroke();
      }
      ctx.setLineDash([]);

      // Every line there is, so the shape of the whole shows. The ladder
      // itself is inked: top to ideal, ideal to symbol. Symbol to top is
      // lighter, and the lines into the cloud are faintest of all.
      const STANDING = [0.7, 0.42, 0, 0.2];
      const HEFT = [0.9, 1, 1.1];
      for (let kind = 3; kind >= 0; kind--) {
        for (let k = 0; k < V; k++) {
          if (presence[k] < 0.02) continue;
          for (let h = 0; h < 3; h++) {
            const list = standing[(kind * V + k) * 3 + h];
            if (!list.length) continue;
            ctx.lineWidth = (kind === 3 ? 0.5 : kind === 1 ? 0.6 : 0.8) * line * (0.9 + 0.12 * h);
            const shown = kind === 3 ? 1 : kind === 2 ? 0 : beyond;
            if (shown < 0.02) continue;
            ctx.strokeStyle = ink(STANDING[kind] * HEFT[h] * presence[k] * shown);
            ctx.beginPath();
            if (kind === 3) {
              // From each thing straight to the symbol under it, wherever that has got to.
              for (const at of list) {
                const t = links[at].down - U;
                if (naming[t] < 0.3) continue;
                // Until the rest come in, only to a symbol that is there.
                if (out < 0.5 && !(home[k * T + t] >= 0 && early[home[k * T + t]])) continue;
                ctx.moveTo(footX[t], footY[t]);
                ctx.lineTo(nx[U + t], ny[U + t]);
              }
            } else for (const at of list) hand(at, 1, 1);
            ctx.stroke();
          }
        }
      }

      // In the first scene, one symbol and one thing, and one line between them.
      if (parted < 0.98) {
        const k = v;
        if (heroOf[k] >= 0 && firstThing[k] >= 0) {
          const gap = 8 * unit;
          ctx.lineWidth = 0.8 * line;
          ctx.strokeStyle = ink(0.7 * presence[k] * (1 - parted));
          ctx.beginPath();
          ctx.moveTo(nx[heroOf[k]] + gap, ny[heroOf[k]]);
          ctx.lineTo(nx[U + firstThing[k]] - gap, ny[U + firstThing[k]]);
          ctx.stroke();
        }
      }

      // Until the rest come in, the one thing answers to each of the few symbols there are.
      if (parted > 0.02 && out < 0.98) {
        ctx.lineWidth = 0.6 * line;
        for (let k = 0; k < V; k++) {
          const t = firstThing[k];
          if (presence[k] < 0.02 || t < 0) continue;
          ctx.strokeStyle = ink(0.45 * presence[k] * smooth((split - 0.6) / 0.4) * (1 - out));
          ctx.beginPath();
          for (const n of earlyOf[k]) {
            ctx.moveTo(nx[n], ny[n]);
            ctx.lineTo(nx[U + t], ny[U + t]);
          }
          ctx.stroke();
        }
      }

      // And from the things' ideal, a line down to every thing it has.
      if (deep > 0.02) {
        ctx.lineWidth = 0.5 * line;
        for (let k = 0; k < V; k++) {
          if (presence[k] < 0.02) continue;
          const n = start[1] + k;
          ctx.strokeStyle = ink(0.17 * presence[k] * deep);
          ctx.beginPath();
          for (let t = 0; t < T; t++) {
            if ((member[t] & (1 << k)) === 0 || naming[t] < 0.3) continue;
            ctx.moveTo(nx[n], ny[n]);
            ctx.lineTo(nx[U + t], ny[U + t]);
          }
          ctx.stroke();
        }
      }

      // What is lit: the second network under the first, and dashed. With two
      // lit at once there is twice as much to draw, so each is drawn lighter.
      const SHADES = 6;
      const STRONGEST = 0.6;
      const crowd = net[0] && net[1] ? 0.78 : 1;
      for (const which of [1, 0]) {
        const run = runs[which];
        const strength = strengths[which];
        const dir = dirs[which];
        ctx.setLineDash(which === 1 ? [1.5 * line, 3.5 * line] : []);

        ctx.lineWidth = 0.65 * line;
        let any = false;
        for (const at of cloudLinks) {
          // A thing that has not come in yet takes no line.
          if (run[at] <= 0 || naming[links[at].down - U] < 0.3) {
            shade[at] = 255;
            continue;
          }
          const alpha =
            (0.22 + 0.34 * nNear[links[at].down]) *
            thin[which] *
            crowd *
            strength[at] *
            presence[links[at].version] *
            (which === 1 ? 1.15 : 1);
          shade[at] = Math.min(SHADES - 1, Math.floor((alpha / STRONGEST) * SHADES));
          any = true;
        }
        for (let level = 0; any && level < SHADES; level++) {
          let some = false;
          ctx.beginPath();
          for (const at of cloudLinks) {
            if (shade[at] !== level) continue;
            some = true;
            hand(at, dir[at], run[at]);
          }
          if (!some) continue;
          ctx.strokeStyle = ink(((level + 0.5) / SHADES) * STRONGEST);
          ctx.stroke();
        }

        for (const at of upperLinks) {
          if (run[at] <= 0) continue;
          ctx.lineWidth = (links[at].kind === 1 ? 0.9 : 1.3) * line;
          ctx.strokeStyle = ink(
            (links[at].kind === 1 ? 0.62 : 1) * strength[at] * presence[links[at].version] * (links[at].kind === 2 ? deep : beyond)
          );
          ctx.beginPath();
          hand(at, dir[at], run[at]);
          ctx.stroke();
        }
      }
      ctx.setLineDash([]);

      // The quarters' names. The lines stop short of them.
      if (titles.length) {
        ctx.textBaseline = "top";
        ctx.textAlign = "left";
        if (spaced) ctx.letterSpacing = "-0.3px";
        for (const [word, x, y, shown, size] of titles) {
          ctx.font = `700 ${size}px "Helvetica Neue", Helvetica, Arial, sans-serif`;
          const wide = ctx.measureText(word).width;
          ctx.globalCompositeOperation = "destination-out";
          ctx.fillStyle = `rgba(0, 0, 0, ${clamp(shown, 0, 1).toFixed(3)})`;
          ctx.fillRect(x - 4, y - 3, wide + 8, size + 5);
          ctx.globalCompositeOperation = "source-over";
          ctx.fillStyle = ink(shown);
          ctx.fillText(word, x, y);
        }
        if (spaced) ctx.letterSpacing = "0px";
        ctx.textBaseline = "middle";
      }

      // A thing is a small cube, no two quite alike. It lights as a line
      // lands on it: solid for the first network, open for the second, solid
      // with a ring where both reach it.
      for (let n = U; n < N; n++) {
        const come = naming[n - U] < 0.3 ? 0 : 1;
        const ka = lits[0][n] * come;
        const kb = lits[1][n] * come;
        const k = Math.max(ka, kb);
        const lean = (jot(n, 21) - 0.5) * 0.7;
        const girth = 0.86 + 0.3 * jot(n, 22);
        if (k <= 0.01) {
          // Unlit, it is white, wherever it is seen against.
          // The first thing is the shoe itself, drawn as a shoe, until the rest come in.
          const shown = naming[n - U] * (n - U === firstThing[v] ? Math.max(out, 1 - parted) : 1);
          if (shown < 0.02) continue;
          // Larger in the first scene, where it stands beside the symbol as its equal.
          const r = (2.3 + 0.7 * nNear[n]) * unit * girth * mix(2.1, 1, parted);
          ctx.fillStyle = paper;
          ctx.strokeStyle = ink((0.55 + 0.4 * nNear[n]) * shown);
          ctx.lineWidth = 0.7 * line;
          ctx.beginPath();
          cubeRim(ctx, nx[n], ny[n], r, lean);
          ctx.fill();
          cubeFold(ctx, nx[n], ny[n], r, lean);
          ctx.stroke();
          beads.push(nx[n], ny[n], r, shown, lean);
          continue;
        }
        const r = (2.6 + 1.1 * nNear[n]) * (0.5 + 0.5 * k) * unit * girth * (n === a || n === b ? 1.45 : 1);
        rad[n] = r;
        const alpha = (0.55 + 0.45 * nNear[n]) * k;
        if (ka > 0.01) {
          // Solid, with its edges cut out of it.
          ctx.fillStyle = ink(alpha);
          ctx.beginPath();
          cubeRim(ctx, nx[n], ny[n], r, lean);
          ctx.fill();
          ctx.strokeStyle = paper;
          ctx.lineWidth = 0.8 * line;
          ctx.beginPath();
          cubeFold(ctx, nx[n], ny[n], r * 0.92, lean);
          ctx.stroke();
          if (kb > 0.01) {
            ctx.strokeStyle = ink(0.75 * alpha * Math.min(ka, kb));
            ctx.lineWidth = 0.9 * line;
            ctx.beginPath();
            blob(n + 3, nx[n], ny[n], r + 2.3 * unit);
            ctx.stroke();
          }
        } else {
          ctx.fillStyle = paper;
          ctx.strokeStyle = ink(alpha * 0.9);
          ctx.lineWidth = 0.9 * line;
          ctx.beginPath();
          cubeRim(ctx, nx[n], ny[n], r + 0.3, lean);
          ctx.fill();
          cubeFold(ctx, nx[n], ny[n], r + 0.3, lean);
          ctx.stroke();
        }
      }

      // The top three layers, far side first. The top is a point in a circle
      // with rays round it; the ideal is a dot; a symbol is a smaller one.
      // Each has paper under it so that lines do not run through it.

      haloInk = 0;
      // The box's two points, outside it: the source of good over the roof
      // and you under the floor, each held to the four corners of its end.
      {
        const poles: [number, number, string][] = [
          [Z[2] - POLE, Z[2], "SOURCE OF GOOD"],
          [Z[0] + POLE, Z[0], "YOU"],
        ];
        for (const [py, wall, word] of poles) {
          place(0, py, 0);
          const tipX = ox;
          const tipY = oy;
          const high = py < 0;
          ctx.strokeStyle = ink(0.8);
          ctx.lineWidth = 0.8 * line;
          ctx.beginPath();
          for (const [cornerX, cornerZ] of corners) {
            place(cornerX, wall, cornerZ);
            ctx.moveTo(tipX, tipY);
            ctx.lineTo(ox, oy);
          }
          ctx.stroke();
          const r = 4.2 * unit;
          ctx.fillStyle = paper;
          ctx.beginPath();
          ctx.arc(tipX, tipY, r + (high ? 2.5 * unit : 0), 0, TAU);
          ctx.fill();
          if (high) {
            ctx.lineWidth = 0.9 * line;
            ctx.strokeStyle = ink(0.95);
            ctx.beginPath();
            for (let k = 0; k < 24; k++) {
              const turn = (k / 24) * TAU + 0.13;
              const r1 = r + (k % 2 ? 4.5 : 8.5) * unit;
              ctx.moveTo(tipX + Math.cos(turn) * (r + 1.5 * unit), tipY + Math.sin(turn) * (r + 1.5 * unit));
              ctx.lineTo(tipX + Math.cos(turn) * r1, tipY + Math.sin(turn) * r1);
            }
            ctx.stroke();
          }
          ctx.lineWidth = 1.2 * line;
          ctx.strokeStyle = ink(0.95);
          ctx.beginPath();
          ctx.arc(tipX, tipY, r, 0, TAU);
          ctx.stroke();
          if (!high) {
            ctx.fillStyle = ink(0.95);
            ctx.beginPath();
            ctx.arc(tipX, tipY, r * 0.42, 0, TAU);
            ctx.fill();
          }
          const tall = Math.abs(sinT) < 0.5 ? 1 : 0;
          if (tall) {
            ctx.save();
            ctx.font = `10px ${family}`;
            if ("letterSpacing" in ctx) ctx.letterSpacing = "1.3px";
            ctx.textAlign = "center";
            ctx.textBaseline = high ? "alphabetic" : "top";
            ctx.fillStyle = ink(0.92);
            ctx.fillText(word, tipX, high ? tipY - r - 12 * unit : tipY + r + 7 * unit);
            ctx.restore();
          }
        }
      }
      ranked.sort((p, q) => nNear[p] - nNear[q]);
      for (const n of ranked) {
        const amount = here[n];
        if (amount < 0.02) {
          rad[n] = 0;
          continue;
        }
        const tier = nodes[n].tier;
        const ka = lits[0][n];
        const kb = lits[1][n];
        const on = Math.max(ka, kb);
        const x = nx[n];
        const y = ny[n];
        if (tier === 0) {
          // The last point: a small triangle with a point in it and rays all
          // round, in a round of light. The light is drawn flat to the eye
          // however the figure is turned: the one thing here that is.
          const r = 8.5 * unit * (n === a || n === b ? 1.12 : 1);
          const glory = NIMBUS * R * mix(0.5, 1, smooth(amount));
          rad[n] = glory * 1.34;
          ctx.globalAlpha = amount;
          nimbus(ctx, x, y, glory, line, ink);
          // In the middle of the light, on clear paper, the shoe: the same
          // one the first step began with. It is laid on over the ink.
          ctx.fillStyle = paper;
          ctx.beginPath();
          ctx.arc(x, y, glory * 0.43, 0, TAU);
          ctx.fill();
          rounds.push(x, y, glory * 0.43, amount);
          haloX = x;
          haloY = y;
          haloWide = glory * SHOE_GLORY * (r / (8.5 * unit));
          haloInk = amount;
          ctx.globalAlpha = 1;
          continue;
        }
        if (tier === 1) {
          // The idol is a star: five points, each cut in two as an engraver
          // would cut it, one half black and the other left white.
          const r = 20 * unit * (n === a || n === b ? 1.1 : 1) * mix(0.5, 1, amount);
          rad[n] = r;
          const corner = (k: number, more: number): Point => {
            const turn = -Math.PI / 2 + (k * Math.PI) / 5;
            const reach = (k % 2 ? r * 0.4 : r) + more;
            return [x + Math.cos(turn) * reach, y + Math.sin(turn) * reach];
          };
          const only = kb > 0.02 && ka <= 0.02; // lit by the second network alone: an outline
          const dark = mix(0.86, 1, on);
          ctx.globalAlpha = amount;
          ctx.fillStyle = paper;
          ctx.beginPath();
          for (let k = 0; k < 10; k++) {
            const [px, py] = corner(k, 2.4 * unit);
            if (k === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.fill();
          if (!only) {
            ctx.fillStyle = ink(dark);
            ctx.beginPath();
            for (let k = 0; k < 10; k += 2) {
              const [tx, ty] = corner(k, 0);
              const [ix, iy] = corner(k + 1, 0);
              ctx.moveTo(x, y);
              ctx.lineTo(tx, ty);
              ctx.lineTo(ix, iy);
              ctx.closePath();
            }
            ctx.fill();
          }
          ctx.strokeStyle = ink(dark);
          ctx.lineWidth = (only ? 1 : 1.4) * line;
          if (only) ctx.setLineDash([2 * line, 2.6 * line]);
          ctx.beginPath();
          for (let k = 0; k < 10; k++) {
            const [px, py] = corner(k, 0);
            if (k === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          for (let k = 0; k < 10; k += 2) {
            const [px, py] = corner(k, 0);
            ctx.moveTo(x, y);
            ctx.lineTo(px, py);
          }
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.globalAlpha = 1;
          continue;
        }
        // A symbol: a mark of its own, cut heavy, on a round of paper so
        // that lines do not run through it. Lit, the round turns black and
        // the mark is cut out of it.
        const back = 0.7 + 0.3 * nNear[n];
        const r = 5 * (0.9 + 0.2 * nNear[n]) * unit * (n === a || n === b ? 1.2 : 1) * mix(0.5, 1, amount);
        const round = r + 2.6 * unit;
        // One of the shoe's own parts is a picture of itself at first, and only becomes a plain mark when the rest come in.
        const own = early[n] && literal[nodes[n].version] ? earlyOf[nodes[n].version].indexOf(n) : -1;
        const plain = own < 0 ? 1 : Math.max(out, n === heroOf[nodes[n].version] ? 1 - parted : 0);
        const pictured = SHOE_LAYERS.find((layer) => layer[4] === own);
        rad[n] = Math.max(round, own >= 0 && pictured ? pictured[5] * unit * (1 - plain) : 0);
        const lean = (jot(n, 24) - 0.5) * 0.24;
        const lit = smooth(ka);
        ctx.globalAlpha = amount;
        ctx.fillStyle = paper;
        ctx.beginPath();
        ctx.arc(x, y, round, 0, TAU);
        ctx.fill();
        ctx.globalAlpha = 1;
        rounds.push(x, y, round, amount * plain);
        if (lit > 0.02) {
          ctx.fillStyle = ink(lit * back * amount * plain);
          ctx.beginPath();
          ctx.arc(x, y, round, 0, TAU);
          ctx.fill();
        }
        ctx.lineCap = "butt";
        ctx.lineJoin = "miter";
        ctx.lineWidth = 1.5 * line;
        if (kb > 0.02 && ka <= 0.02) ctx.setLineDash([1.6 * line, 1.6 * line]);
        ctx.strokeStyle = ink(mix(0.82, 1, on) * back * amount * plain * (1 - lit));
        ctx.beginPath();
        glyph(ctx, glyphOf[n], x, y, r, lean);
        ctx.stroke();
        if (lit > 0.02) {
          ctx.strokeStyle = paper;
          ctx.globalAlpha = lit * plain;
          ctx.beginPath();
          glyph(ctx, glyphOf[n], x, y, r, lean);
          ctx.stroke();
          ctx.globalAlpha = 1;
        }
        ctx.setLineDash([]);
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        if (ka > 0.02 && kb > 0.02) {
          ctx.strokeStyle = ink(0.7 * Math.min(ka, kb) * back);
          ctx.lineWidth = 0.9 * line;
          ctx.beginPath();
          ctx.arc(x, y, round + 2.3 * unit, 0, TAU);
          ctx.stroke();
        }
      }

      // A point that is held has a square drawn round it, as a thing selected
      // does: four strokes that run a little past the corners. The second of
      // two is dashed.
      const held = pinsRef.current;
      held.forEach((n, i) => {
        if (!valid(n, v)) return;
        const r = Math.max(rad[n], 2 * unit) + 3.4 * unit;
        const x0 = nx[n] - r;
        const y0 = ny[n] - r;
        const x1 = nx[n] + r;
        const y1 = ny[n] + r;
        const past = (k: number) => 0.5 + 1.7 * jot(n * 8 + k, 9);
        const skew = (k: number) => (jot(n * 8 + k, 10) - 0.5) * 1.1;
        ctx.setLineDash(i === 1 ? [2 * line, 2.6 * line] : []);
        ctx.lineWidth = 0.9 * line;
        ctx.strokeStyle = ink(i === 1 ? 0.75 : 0.95);
        ctx.beginPath();
        ctx.moveTo(x0 - past(0), y0 + skew(0));
        ctx.lineTo(x1 + past(1), y0 - skew(0));
        ctx.moveTo(x1 + skew(1), y0 - past(2));
        ctx.lineTo(x1 - skew(1), y1 + past(3));
        ctx.moveTo(x1 + past(4), y1 + skew(2));
        ctx.lineTo(x0 - past(5), y1 - skew(2));
        ctx.moveTo(x0 + skew(3), y1 + past(6));
        ctx.lineTo(x0 - skew(3), y0 - past(7));
        ctx.stroke();
      });
      ctx.setLineDash([]);

      // Pictures. One floats beside the point the pointer is on, and one
      // beside each point held: up and out from the middle if there is room,
      // and otherwise on whichever side there is.
      // Or, with nothing pointed at and nothing held, beside the point the figure is showing by itself.
      const lone = held.length || hoverRef.current !== null ? null : tourRef.current;
      const pointed = hoverRef.current !== null && valid(hoverRef.current, v) ? hoverRef.current : -1;
      wanted.length = 0;
      if (pointed >= 0) wanted.push(pointed);
      if (lone !== null && valid(lone, v)) wanted.push(lone);
      for (const n of held) if (valid(n, v) && !wanted.includes(n)) wanted.push(n);
      const clockNow = performance.now();
      for (let s = 0; s < SLOTS; s++) {
        const el = picRefs.current[s];
        if (el && slotNode[s] >= 0 && !wanted.includes(slotNode[s])) {
          slotNode[s] = -1;
          slotFree[s] = clockNow + (el.dataset.slow ? 750 : 200);
          delete el.dataset.on;
        }
      }
      for (const n of wanted) {
        if (slotNode.includes(n)) continue;
        const picture = pictureFor(IDEALS[v].id, nodes[n].label);
        if (!picture) continue;
        const s = slotNode.findIndex((node, k) => node < 0 && clockNow >= slotFree[k] && picRefs.current[k]);
        if (s < 0) continue;
        const el = picRefs.current[s] as HTMLDivElement;
        const inner = el.firstElementChild as HTMLElement | null;
        const size = n === lone ? REEL : 1;
        el.style.width = `${Math.round(picture.w * size)}px`;
        el.style.height = `${Math.round(picture.h * size)}px`;
        if (inner) inner.style.backgroundImage = `url("${PICTURE_ROOT}${picture.file}")`;
        slotNode[s] = n;
        slotW[s] = Math.round(picture.w * size);
        slotH[s] = Math.round(picture.h * size);
        slotSide[s] = -1;
        // One the figure shows by itself comes and goes slowly.
        if (n === lone) el.dataset.slow = "true";
        else delete el.dataset.slow;
        el.dataset.on = "true";
      }
      picBoxes.length = 0;
      for (let s = 0; s < SLOTS; s++) {
        const n = slotNode[s];
        const el = picRefs.current[s];
        if (n < 0 || !el) continue;
        const w = slotW[s];
        const h = slotH[s];
        const g = Math.max(rad[n], 2 * unit) + 6 + 2 * unit;
        // One the figure shows by itself keeps to the left of its point, above it or below.
        if (el.dataset.slow) {
          // One the figure shows by itself: in a column down the figure's left side, level with its layer.
          const level = n >= U ? H[3] : n >= start[2] ? H[2] : n >= start[1] ? H[1] : H[0];
          const room = tip(Z[1], -1)[0] - 34 - 55 * REEL - w / 2;
          const foot = tip(Z[0], -1);
          const px = Math.max(8, room);
          // With no room beside the figure, as on a phone, the column sits under its left edge instead.
          const py =
            room < 8
              ? Math.min(foot[1] + 0.3 * (cx - foot[0]) + 12, Math.max(8, height - 8 - h))
              : clamp(tip(level, -1)[1] - h / 2, 8, Math.max(8, height - 8 - h));
          slotX[s] = px;
          slotY[s] = py;
          el.style.transform = `translate(${px.toFixed(1)}px, ${py.toFixed(1)}px)`;
          picBoxes.push(px, py, px + w, py + h);
          continue;
        }
        const outward = n >= start[2] && n < U ? outX[n] >= 0 : nx[n] >= cx;
        let px = 0;
        let py = 0;
        let side = -1;
        // The side it is on already is tried first, so it does not hop about;
        // and a side clear of the text is taken before one that is not.
        for (let pass = 0; pass < 2 && side < 0; pass++) {
          for (let k = -1; k < 4 && side < 0; k++) {
            const trial = k < 0 ? slotSide[s] : k;
            if (trial < 0 || (k >= 0 && trial === slotSide[s])) continue;
            const right = (trial & 1) === 0 ? outward : !outward;
            const x = right ? nx[n] + g : nx[n] - g - w;
            const y = trial < 2 ? ny[n] - g - h : ny[n] + g;
            if (x < 6 || x + w > width - 6 || y < 6 || y + h > height - 6) continue;
            if (blocked(picBoxes, x - 4, y - 4, x + w + 4, y + h + 4)) continue;
            if (blocked(blocks, x, y, x + w, y + h)) continue;
            if (pass === 0 && blocked(textBlocks, x, y, x + w, y + h)) continue;
            px = x;
            py = y;
            side = trial;
          }
        }
        if (side < 0) {
          px = clamp(outward ? nx[n] + g : nx[n] - g - w, 6, Math.max(6, width - 6 - w));
          py = clamp(ny[n] - g - h, 6, Math.max(6, height - 6 - h));
          side = 0;
        }
        slotSide[s] = side;
        slotX[s] = px;
        slotY[s] = py;
        el.style.transform = `translate(${px.toFixed(1)}px, ${py.toFixed(1)}px)`;
        picBoxes.push(px, py, px + w, py + h);
      }
      // Each comes up and goes at about the pace its picture does.
      for (let s = 0; s < SLOTS; s++) {
        const slow = picRefs.current[s]?.dataset.slow !== undefined;
        const up = slotNode[s] >= 0;
        const rate = up ? (slow ? 2.6 : 12) : slow ? 4.5 : 20;
        slotInk[s] = reduce ? (up ? 1 : 0) : slotInk[s] + ((up ? 1 : 0) - slotInk[s]) * (1 - Math.exp(-dt * rate));
      }

      // Names. The top, the ideal and the symbols are always named. A thing
      // in the cloud is named only while the pointer is on it or while it is
      // held. In order of claim: whatever the pointer is on, whatever is
      // held, the top, the ideal, then the symbols, lit ones first; and
      // whatever is already showing keeps its place ahead of whatever is not.
      // A name is never set over a layer's name, a picture, another name or
      // another point; and it is kept out from under the text wherever there
      // is another place for it.
      const sizeUp = 9;
      const sizeDown = 10;
      const fontUp = `${sizeUp}px ${family}`;
      const fontDown = `${sizeDown}px ${family}`;
      if (fontUp !== widthsFor) {
        ctx.font = fontUp;
        if (spaced) ctx.letterSpacing = "0.18px";
        for (let n = 0; n < U; n++) widths[n] = ctx.measureText(text[n]).width;
        ctx.font = fontDown;
        if (spaced) ctx.letterSpacing = "0px";
        for (let n = U; n < N; n++) widths[n] = ctx.measureText(text[n]).width;
        widthsFor = fontUp;
      }

      order.length = 0;
      claimed.fill(0);
      const claim = (n: number) => {
        if (claimed[n]) return;
        claimed[n] = 1;
        order.push(n);
      };
      if (pointed >= 0) claim(pointed);
      for (const n of held) if (valid(n, v)) claim(n);
      claim(0);
      claim(start[1] + v);
      for (let pass = 3; pass >= 0; pass--) {
        for (let n = start[2]; n < U; n++) {
          if (nodes[n].version !== v) continue;
          const score = (Math.max(lits[0][n], lits[1][n]) > 0.5 ? 2 : 0) + (labelAlpha[n] > 0.5 ? 1 : 0);
          if (score === pass) claim(n);
        }
      }

      // Where a name goes, measured from its point: the left edge of the
      // name, and its middle line. A thing's name sits beside it, to the left
      // (0) or the right (1). The top and the ideal stand on the axis, and
      // are named to the right (0), to the left (1), above (2) or below (3).
      // A symbol's name sits out from the middle of the ring, sliding round
      // as the ring turns: outside (0), a row further out (1), or inside (2);
      // and if none of those is free, straight above its point (3) or
      // straight below it (4). Two more are kept for getting it out from
      // under the text: level with its point, to the right (5) or the left (6).
      let relX = 0;
      let relY = 0;
      const spot = (n: number, slot: number) => {
        const w = widths[n];
        if (n >= U) {
          const off = Math.max(rad[n], 2 * unit) + 4 + 1.5 * unit;
          relX = slot === 0 ? -off - w : off;
          relY = 0;
          return;
        }
        if (n < start[2]) {
          const d = rad[n] + 5 + 1.5 * unit;
          if (slot < 2) {
            relX = slot === 0 ? d : -d - w;
            relY = n === 0 ? 0 : UP * (rad[n] + 1.5 * unit);
          } else {
            relX = -w / 2;
            relY = (slot === 2 ? -1 : 1) * (d + sizeUp * 0.55);
          }
          return;
        }
        const d = rad[n] + 4.5 + 1.5 * unit + (slot === 1 ? sizeUp * 1.45 : 0);
        if (slot >= 5) {
          relX = slot === 5 ? d : -d - w;
          relY = 0;
          return;
        }
        if (slot >= 3) {
          relX = -w / 2;
          relY = (slot === 3 ? -1 : 1) * (d + sizeUp * 0.55);
          return;
        }
        const way = slot === 2 ? -1 : 1;
        const dx = outX[n] * way;
        const dy = outY[n] * way;
        relX = dx * d - ((1 - dx) / 2) * w;
        relY = dy * (d + sizeUp * 0.55);
      };
      const free = (x0: number, y0: number, x1: number, y1: number, self: number) => {
        if (x0 < 4 || x1 > width - 4 || y0 < 2 || y1 > height - 2) return false;
        if (blocked(blocks, x0, y0, x1, y1)) return false;
        for (let i = 0; i < boxes.length; i += 4) {
          if (x0 < boxes[i + 2] + 5 && x1 > boxes[i] - 5 && y0 < boxes[i + 3] + 1 && y1 > boxes[i + 1] - 1) return false;
        }
        for (let k = 0; k < U; k++) {
          if (k === self || here[k] < 0.5) continue;
          const r = (k === 0 ? 7 * unit : rad[k]) + 2;
          if (x0 < nx[k] + r && x1 > nx[k] - r && y0 < ny[k] + r && y1 > ny[k] - r) return false;
        }
        return true;
      };

      boxes.length = 0;
      for (let i = 0; i < picBoxes.length; i += 4) {
        boxes.push(picBoxes[i] - 2, picBoxes[i + 1] - 2, picBoxes[i + 2] + 2, picBoxes[i + 3] + 2);
      }
      accepted.fill(0);
      const follow = 1 - Math.exp(-dt * 12);
      for (const n of order) {
        const half = (n < U ? sizeUp : sizeDown) * 0.7;
        const up = labelAlpha[n] > 0.05 && labelSlot[n] >= 0;
        if (labelHold[n] > 0) labelHold[n] -= dt;
        let chosen = -1;
        let x0 = 0;
        let y0 = 0;
        const attempt = (slot: number, clear: boolean) => {
          spot(n, slot);
          x0 = nx[n] + relX;
          y0 = ny[n] + relY - half;
          if (clear && blocked(textBlocks, x0, y0, x0 + widths[n], y0 + 2 * half)) return;
          if (free(x0, y0, x0 + widths[n], y0 + 2 * half, n)) chosen = slot;
        };
        if (n >= U) {
          // A name already showing keeps its side; a new one tries the outer
          // side, then the inner, and takes one under the text only if both are.
          const first = up ? labelSlot[n] : nx[n] < cx ? 0 : 1;
          attempt(first, !up);
          if (chosen < 0) attempt(1 - first, true);
          if (chosen < 0 && !up) attempt(first, false);
          if (chosen < 0) attempt(1 - first, false);
        } else {
          // Once it has had to move it stays put for a moment before trying for a better place.
          const keep = up && labelHold[n] > 0 ? labelSlot[n] : -1;
          if (keep >= 0) attempt(keep, false);
          const axis = n < start[2];
          for (let pass = 0; pass < 2 && chosen < 0; pass++) {
            const slots = axis ? 4 : pass === 0 ? 7 : 5;
            for (let k = 0; k < slots && chosen < 0; k++) {
              // A symbol's fourth and fifth are tried on the side away from where its ring puts it first.
              // The two ideals are named over their marks if there is room, and then beside or under them.
              const slot = axis ? [2, 0, 1, 3][k] : k < 3 || k > 4 ? k : (k === 3) === outY[n] > 0.3 ? 3 : 4;
              if (slot !== keep) attempt(slot, pass === 0);
            }
          }
          if (chosen >= 0 && up && chosen !== labelSlot[n]) labelHold[n] = 0.7;
        }
        if (chosen < 0) continue;
        boxes.push(x0, y0, x0 + widths[n], y0 + 2 * half);
        accepted[n] = 1;
        labelSlot[n] = chosen;
        if (!up || reduce) {
          labelX[n] = relX;
          labelY[n] = relY;
        } else {
          labelX[n] += (relX - labelX[n]) * follow;
          labelY[n] += (relY - labelY[n]) * follow;
        }
      }

      ctx.textBaseline = "middle";
      const name = (n: number) => {
        // In the first scene the two marks stand alone, with no names.
        const target = accepted[n] && split > 0.5 ? 1 : 0;
        // Names that a lit network brings or sends away come and go at once.
        labelAlpha[n] = reduce || net[0] !== null || net[1] !== null || wasLit
          ? target
          : labelAlpha[n] + (target - labelAlpha[n]) * (1 - Math.exp(-dt * (target ? 5 : 8)));
        const alpha = labelAlpha[n] * (n < U ? here[n] : 1);
        if (alpha < 0.02) return;
        const x = nx[n] + labelX[n];
        const y = ny[n] + labelY[n] + 0.5;
        if (n >= start[2]) {
          const tall = (n < U ? sizeUp : sizeDown) * 0.7 + 1.5;
          plates.push(x - 3, y - tall, widths[n] + 6, 2 * tall, alpha);
        }
        ctx.lineWidth = n < U ? 4 : 3;
        ctx.strokeStyle = paper;
        ctx.globalAlpha = alpha;
        ctx.strokeText(text[n], x, y);
        ctx.globalAlpha = 1;
        const ka = lits[0][n];
        const kb = lits[1][n];
        let tone: number;
        if (n >= U) tone = 0.96;
        else if (nodes[n].tier === 2) tone = mix(0.62, 1, Math.max(ka, kb * 0.7)) * (0.8 + 0.2 * nNear[n]);
        else tone = mix(0.82, 1, Math.max(ka, kb * 0.7));
        ctx.fillStyle = ink(alpha * tone);
        ctx.fillText(text[n], x, y);
      };
      ctx.font = fontUp;
      if (spaced) ctx.letterSpacing = "0.18px";
      for (let n = 0; n < U; n++) name(n);
      ctx.font = fontDown;
      if (spaced) ctx.letterSpacing = "0px";
      for (let n = U; n < N; n++) name(n);
      wasLit = net[0] !== null || net[1] !== null;

      // Now the page itself: paper, the volumes, and the sheet over them.
      // The grey volume and the black one are solid; whichever is further
      // from the eye goes down first, so the nearer hides what it covers.
      if (!maskCtx || !scratchCtx) return;
      const night = maskCtx;
      const spare = scratchCtx;
      view.setTransform(dpr, 0, 0, dpr, 0, 0);
      view.globalCompositeOperation = "source-over";
      view.fillStyle = paperTone;
      view.fillRect(0, 0, width, height);
      night.setTransform(dpr, 0, 0, dpr, 0, 0);
      night.globalCompositeOperation = "source-over";
      night.fillStyle = "#000";
      night.fillRect(0, 0, width, height);
      const path = (pen: CanvasRenderingContext2D, points: Point[]) => {
        pen.beginPath();
        points.forEach(([x, y], k) => (k ? pen.lineTo(x, y) : pen.moveTo(x, y)));
        pen.closePath();
      };
      // A tone on the page, and whether ink over it is to be white.
      const trace = (points: Point[], tone: string, dark: boolean) => {
        view.fillStyle = tone;
        path(view, points);
        view.fill();
        night.fillStyle = dark ? "#fff" : "#000";
        path(night, points);
        night.fill();
      };
      // The sky. It stays where it is on the page, behind the box: big enough
      // that the box never comes to its edge however it is turned, and no
      // bigger, so that there is cloud in every quarter.
      const cover = (pen: CanvasRenderingContext2D, image: HTMLImageElement) => {
        const h = 3.5 * R;
        const w = (h * image.naturalWidth) / image.naturalHeight;
        // Turned over with the figure, so that each quarter looks out on the part of the sky it was made for: the
        // ideal on the great cloud, and not on the bare sky beside it, which its treatment leaves one flat tone.
        pen.save();
        pen.translate(cx, 0);
        pen.scale(HAND, 1);
        pen.drawImage(image, -w / 2, cy - h / 2, w, h);
        pen.restore();
      };
      const ready = (image: HTMLImageElement) => image.complete && image.naturalWidth > 0;
      // The sky seen wherever a volume is. It hides what stands behind it.
      const haze = (hull: Point[], image: HTMLImageElement, dark: boolean) => {
        trace(hull, dark ? "rgb(9, 9, 11)" : paperTone, dark);
        if (!ready(image)) return;
        view.save();
        path(view, hull);
        view.clip();
        cover(view, image);
        view.restore();
      };
      const half = (y: number, side: number): Point[] => {
        const points: Point[] = [];
        for (const [x, z] of [[0, -BREADTH], [side * halfWide, -BREADTH], [side * halfWide, BREADTH], [0, BREADTH]]) {
          place(x, y, z);
          points.push([ox, oy]);
        }
        return points;
      };
      /** A band round a wall of the box, between two heights. */
      const band = (a: number[], b: number[], y0: number, y1: number): Point[] => {
        const points: Point[] = [];
        for (const [x, y, z] of [[a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]]]) {
          place(x, y, z);
          points.push([ox, oy]);
        }
        return points;
      };
      const seen = (nx: number, ny: number, nz: number) => ny * sinT + (-HAND * nx * sinY + nz * cosY) * cosT > 0;
      // The upper quarters are the same sky again, and opposites. Over the
      // symbols, the ideal: pure, white. Over the things, the idol: black, and
      // starred. Each carries a few thin bars of the other's tone at its
      // foot, round the walls that show, giving out as they rise.
      const bars = (side: number) => {
        const length = Z[1] - Z[2];
        haze(outlineOf([...half(Z[1], side), ...half(Z[2], side)]), skies[side > 0 ? 2 : 3], side > 0);
        const walls: number[][][] = [];
        for (const end of [-1, 1]) if (seen(0, 0, end)) walls.push([[0, end * BREADTH], [side * halfWide, end * BREADTH]]);
        if (seen(side, 0, 0)) walls.push([[side * halfWide, -BREADTH], [side * halfWide, BREADTH]]);
        const count = 3;
        const pitch = (length * 0.11) / count;
        for (let k = 0; k < count; k++) {
          const thick = pitch * mix(0.42, 0.1, k / (count - 1));
          const y0 = Z[1] - pitch * (k + 0.35);
          for (const [a, b] of walls) {
            const bar = band(a, b, y0, y0 - thick);
            if (side > 0) trace(bar, paperTone, false);
            else trace(bar, DARK, true);
          }
        }
      };
      // Four quarters. Whichever is further from the eye goes down first, so the nearer hides what it covers.
      const storeyed = Z[1] - Z[2] > 0.004;
      const sides = -HAND * sinY * cosT > 0 ? [-1, 1] : [1, -1];
      for (const storey of sinT >= 0 ? [1, 0] : [0, 1]) {
        if (storey === 1 && !storeyed) continue;
        for (const side of sides) {
          if (storey === 1) {
            bars(side);
            continue;
          }
          // Until it splits it is all one sky; then the symbols' side turns.
          const hull = outlineOf([...half(Z[0], side), ...half(Z[1], side)]);
          haze(hull, skies[0], false);
          if (side < 0 && parted > 0.01 && ready(skies[1])) {
            view.save();
            path(view, hull);
            view.clip();
            view.globalAlpha = parted;
            cover(view, skies[1]);
            view.restore();
          }
        }
      }
      // Light from above: the roof a little lighter, the end wall a little darker, so that it is a box.
      {
        const roofY = storeyed ? Z[2] : Z[1];
        if (seen(0, -1, 0)) {
          view.fillStyle = "rgba(255, 255, 255, 0.2)";
          path(view, corners.map(([x, z]) => (place(x, roofY, z), [ox, oy] as Point)));
          view.fill();
        }
        for (const end of [-1, 1]) {
          if (!seen(end, 0, 0)) continue;
          view.fillStyle = "rgba(0, 0, 0, 0.2)";
          path(view, band([end * halfWide, -BREADTH], [end * halfWide, BREADTH], Z[0], roofY));
          view.fill();
        }
      }
      // The specks over the page stop at the box.
      if (grain) {
        const roofY = storeyed ? Z[2] : Z[1];
        const hull = outlineOf([
          ...corners.map(([x, z]) => (place(x, Z[0], z), [ox, oy] as Point)),
          ...corners.map(([x, z]) => (place(x, roofY, z), [ox, oy] as Point)),
        ]);
        const spots = hull.map(([x, y]) => `${(x + grainX).toFixed(1)}px ${(y + grainY).toFixed(1)}px`);
        const cutOut = `polygon(evenodd, 0 0, 100% 0, 100% 100%, 0 100%, 0 0, ${spots.join(", ")}, ${spots[0]})`;
        if (cutOut !== grainCut) {
          grainCut = cutOut;
          grain.style.clipPath = cutOut;
        }
      }
      // The things are white, wherever they are seen against. Under the ink,
      // so that their edges are drawn on them.
      for (const pen of [view, night]) {
        const white = pen === view ? "255, 255, 255" : "0, 0, 0";
        for (let i = 0; i < beads.length; i += 5) {
          pen.fillStyle = `rgba(${white}, ${clamp(beads[i + 3], 0, 1).toFixed(3)})`;
          pen.beginPath();
          cubeRim(pen, beads[i], beads[i + 1], beads[i + 2], beads[i + 4]);
          pen.fill();
        }
        // And the symbols stand on clear paper, whatever sky is round them; their names and the things' names likewise.
        for (let i = 0; i < plates.length; i += 5) {
          pen.fillStyle = `rgba(${white}, ${clamp(plates[i + 4], 0, 1).toFixed(3)})`;
          pen.fillRect(plates[i], plates[i + 1], plates[i + 2], plates[i + 3]);
        }
        for (let i = 0; i < rounds.length; i += 4) {
          pen.fillStyle = `rgba(${white}, ${clamp(rounds[i + 3], 0, 1).toFixed(3)})`;
          pen.beginPath();
          pen.arc(rounds[i], rounds[i + 1], rounds[i + 2], 0, TAU);
          pen.fill();
        }
      }
      // The ink: black wherever the page is light, white wherever it is dark.
      spare.setTransform(1, 0, 0, 1, 0, 0);
      spare.globalCompositeOperation = "source-over";
      spare.fillStyle = "#000";
      spare.fillRect(0, 0, scratch.width, scratch.height);
      spare.drawImage(sheet, 0, 0);
      night.setTransform(1, 0, 0, 1, 0, 0);
      night.globalCompositeOperation = "multiply";
      night.drawImage(scratch, 0, 0);
      spare.globalCompositeOperation = "difference";
      spare.fillStyle = "#fff";
      spare.fillRect(0, 0, scratch.width, scratch.height);
      view.setTransform(1, 0, 0, 1, 0, 0);
      view.globalCompositeOperation = "multiply";
      view.drawImage(scratch, 0, 0);
      view.globalCompositeOperation = "screen";
      view.drawImage(mask, 0, 0);
      view.globalCompositeOperation = "source-over";
      view.setTransform(dpr, 0, 0, dpr, 0, 0);

      // The first scene: what the thing and the symbol both are, in the
      // middle, under them: a shoe. As the box splits it comes apart. What is
      // symbol in it goes to the symbols' side, each part shrinking into a small
      // picture of itself, which is one of the first symbols; what is left, the
      // plain shoe, goes to the things' side and is the thing. They stay as pictures until the
      // rest come in, and then give way to plain marks. Over the ink, so that
      // no line runs through them.
      // The shoe in the ideal's light, where the last step leaves it.
      if (solid && haloInk > 0.02 && haloWide > 2) {
        if (out >= 0.995) solid.render(rotY + SHOE_TURN, tilt + SHOE_TIP, 2 * SHOE_REACH * 47 * ((SHOE_SIZE * R) / 100) * dpr);
        view.save();
        view.globalAlpha = haloInk;
        view.drawImage(solid.coloured, haloX - haloWide / 2, haloY - haloWide / 2, haloWide, haloWide);
        view.restore();
      }
      /** While the last step gives way to the first: the shoe, on its way from the light to its cube. Drawn last of all. */
      let flight: (() => void) | null = null;
      if (out < 0.995) {
        place(0, H[3] + 0.16, 0);
        const x0 = ox;
        const y0 = oy;
        const s0 = (SHOE_SIZE * R) / 100;
        for (let layer = 0; layer < SHOE_LAYERS.length; layer++) {
          const [holdX, holdY, late, small, part, round] = SHOE_LAYERS[layer];
          // Where it is going: weighed between the ideals while one gives way to another.
          let tx = 0;
          let ty = 0;
          let total = 0;
          let own = 0;
          for (let k = 0; k < V; k++) {
            const n = part < 0 ? (firstThing[k] < 0 ? -1 : U + firstThing[k]) : (earlyOf[k][part] ?? -1);
            if (n < 0 || presence[k] <= 0) continue;
            tx += nx[n] * presence[k];
            ty += ny[n] * presence[k];
            total += presence[k];
            if (part < 0 || literal[k]) own += presence[k];
          }
          // Each leaves from where it is on the shoe: on the solid one, wherever that part of it has turned to.
          const spot = solid ? SHOE_SPOTS[layer] : undefined;
          const from = solid && spot ? solid.at(rotY + SHOE_TURN, tilt + SHOE_TIP, spot[0], spot[1], spot[2]) : null;
          const fromX = from ? x0 + from[0] * 47 * s0 : x0 + (holdX - 50) * s0;
          const fromY = from ? y0 + from[1] * 47 * s0 : y0 + (holdY - 38) * s0;
          const e = total > 0 ? smooth(clamp((split - late) / (0.94 - late), 0, 1)) : 0;
          const x = total > 0 ? mix(fromX, tx / total, e) : fromX;
          const y = (total > 0 ? mix(fromY, ty / total, e) : fromY) - Math.sin(Math.PI * e) * 0.05 * R;
          // Where the symbols are not parts of a shoe, the part is gone by the time it gets there.
          const stays = total > 0 ? own / total : 0;
          const fade = total > 0 ? mix(1 - smooth((e - 0.68) / 0.32), 1 - out, stays) : 1 - parted;
          if (round > 0 && fade * e * stays > 0.01) {
            view.fillStyle = `rgba(255, 255, 255, ${(fade * smooth((e - 0.6) / 0.4) * stays).toFixed(3)})`;
            view.beginPath();
            view.arc(x, y, round * unit, 0, TAU);
            view.fill();
          }
          // No bigger at the end than its round of paper allows, whatever size the figure is.
          const size = mix(s0 * (spot ? spot[3] : 1), Math.min(s0, 2.1 * unit) * small, e);
          if (!solid) {
            shoeLayer(view, layer, x, y, size, fade, e);
            continue;
          }
          // The solid shoe. It is the thing: in its colours to begin with, and
          // plain once what is symbol in it has left. Its flat shape is one of
          // the symbols; the others come out of it as pictures of themselves.
          if (layer === 0 || layer === 4) {
            // As long as the drawing was, at the size the layer has come down to.
            const wide = 2 * SHOE_REACH * 47 * size;
            if (layer === 0) solid.render(rotY + SHOE_TURN, tilt + SHOE_TIP, 2 * SHOE_REACH * 47 * s0 * dpr);
            const left = (layer === 0 ? smooth(e / 0.55) : 1) * stays;
            view.save();
            if (layer === 0) {
              view.globalAlpha = fade * (1 - left);
              if (wipe >= 0 && wipeWide > 2) {
                // The same shoe that stood in the light, carried to where the first step has it.
                const coloured = solid.coloured;
                const go = smooth(wipe);
                const fx = mix(wipeX, x, go);
                const fy = mix(wipeY, y, go) - Math.sin(Math.PI * go) * 0.04 * R;
                const fw = mix(wipeWide, wide, go);
                flight = () => view.drawImage(coloured, fx - fw / 2, fy - fw / 2, fw, fw);
              } else if (left < 0.99) view.drawImage(solid.coloured, x - wide / 2, y - wide / 2, wide, wide);
              view.globalAlpha = fade * left;
              if (left > 0.01) view.drawImage(solid.plain, x - wide / 2, y - wide / 2, wide, wide);
            } else {
              view.globalAlpha = fade * smooth(e / 0.3);
              view.drawImage(solid.shape, x - wide / 2, y - wide / 2, wide, wide);
            }
            view.restore();
          } else shoeLayer(view, layer, x, y, size, fade * smooth(e / 0.25), layer === 1 ? 1 : e);
        }
      }

      // The last step giving way to the first: a round hole that opens, quickly,
      // from small to the whole page. Outside it, the page as it was; inside
      // it, the first step. Nothing of the light comes with it.
      if (wipe >= 0 && canvas) {
        wipe += dt / WIPE;
        if (wipe >= 1) endWipe();
        else {
          const reach = Math.max(
            Math.hypot(wipeX, wipeY),
            Math.hypot(width - wipeX, wipeY),
            Math.hypot(wipeX, height - wipeY),
            Math.hypot(width - wipeX, height - wipeY)
          );
          const glory = wipeFrom * Math.pow((reach + 8) / (0.44 * wipeFrom), wipe * wipe);
          view.save();
          view.setTransform(1, 0, 0, 1, 0, 0);
          view.beginPath();
          view.rect(0, 0, canvas.width, canvas.height);
          view.moveTo((wipeX + 0.44 * glory) * dpr, wipeY * dpr);
          view.arc(wipeX * dpr, wipeY * dpr, 0.44 * glory * dpr, 0, TAU);
          view.clip("evenodd");
          view.drawImage(before, 0, 0);
          view.restore();
          if (flight) (flight as () => void)();
        }
      }

      // Move the buttons to where the turn has put their points.
      for (let n = 0; n < U; n++) {
        const node = nodeRefs.current[n];
        if (!node) continue;
        node.style.transform = `translate(${nx[n].toFixed(1)}px, ${ny[n].toFixed(1)}px)`;
      }

      // Nothing laid over the canvas shows until it has somewhere to be.
      if (!stage.dataset.ready && width) stage.dataset.ready = "true";
    }

    // Loop, only while on screen.
    let frame = 0;
    let last = 0;
    let visible = true;
    function tick(now: number) {
      const dt = last ? clamp((now - last) / 1000, 0, 0.05) : 0;
      last = now;
      draw(dt);
      frame = visible ? requestAnimationFrame(tick) : 0;
    }
    function begin() {
      if (frame) return;
      last = 0;
      frame = requestAnimationFrame(tick);
    }

    // The window changing, or the text over the figure changing size.
    const resize = new ResizeObserver(() => {
      measure();
      if (!frame) draw(0);
    });
    resize.observe(stage);
    scope.querySelectorAll("[data-sl-clear]").forEach((el) => resize.observe(el));

    const watcher = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
        if (visible) begin();
      },
      { threshold: 0.05 }
    );
    watcher.observe(stage);

    document.fonts?.ready.then(() => {
      widthsFor = "";
      measure();
    });

    const fetching = 0;

    // The pointer. Where it is, is followed everywhere on the page, so a
    // point can be lit through the text that lies over it. On the figure
    // itself a drag turns and tips it, and a press that does not move holds
    // the point under it. With no point under it, it lets go of whatever is
    // held; and with nothing held, it goes on to the next step.
    function locate(event: MouseEvent) {
      if (!stage) return;
      const box = stage.getBoundingClientRect();
      pointerX = ((event.clientX - box.left) * width) / (box.width || 1);
      pointerY = ((event.clientY - box.top) * height) / (box.height || 1);
    }
    /** True for anything that is itself for pressing: the pointer is on that, and not on the figure under it. */
    const busy = (target: EventTarget | null) =>
      target instanceof Element && target.closest("a, button, .sl-bar") !== null;
    /** Follows the pointer on every move, press and release, since a press can arrive with no move before it. */
    function track(event: PointerEvent) {
      locate(event);
      // A finger does not hover; nor does a pointer on a link or a control, or one pressed down on the text.
      pointerIn =
        event.pointerType !== "touch" && !busy(event.target) && !(event.buttons > 0 && event.target !== surface);
      if (!pointerIn && over >= 0 && !dragging) setOver(-1);
    }
    function away() {
      pointerIn = false;
      if (over >= 0 && !dragging) setOver(-1);
    }
    function down(event: PointerEvent) {
      if (!surface || event.button > 0) return;
      locate(event);
      dragging = true;
      moved = false;
      pressX = lastX = event.clientX;
      pressY = lastY = event.clientY;
      lastMove = performance.now();
      velY = 0;
      velT = 0;
      surface.setPointerCapture(event.pointerId);
    }
    function move(event: PointerEvent) {
      locate(event);
      if (!dragging || !surface) return;
      if (!moved) {
        if (Math.hypot(event.clientX - pressX, event.clientY - pressY) < 4) return;
        moved = true;
        surface.dataset.dragging = "true";
        if (over >= 0) setOver(-1);
      }
      const now = performance.now();
      const dx = (event.clientX - lastX) * DRAG;
      const dy = (event.clientY - lastY) * DRAG;
      const seconds = Math.max(8, now - lastMove) / 1000;
      // Turned past edge-on it is seen from behind, and a pull sideways turns it the other way.
      rotY += cosT < 0 ? -dx : dx;
      tilt += UP * dy;
      velY = clamp(0.5 * velY + 0.5 * (dx / seconds), -5, 5);
      velT = clamp(0.5 * velT + 0.5 * ((UP * dy) / seconds), -5, 5);
      lastX = event.clientX;
      lastY = event.clientY;
      lastMove = now;
    }
    function up(event: PointerEvent) {
      if (!surface || !dragging) return;
      dragging = false;
      delete surface.dataset.dragging;
      if (!moved) {
        const hit = nodeAt(pointerX, pointerY, event.pointerType === "touch" ? 24 : 13 + 3 * unit);
        setRest(null);
        if (hit >= 0) setPins((current) => flip(current, hit));
        else if (pinsRef.current.length) setPins([]);
        else setChapter((c) => (c + 1) % STEPS.length);
        return;
      }
      // A drag held still before letting go should not fling.
      if (performance.now() - lastMove > 120) {
        velY = 0;
        velT = 0;
      }
    }
    function cancel() {
      if (!surface) return;
      dragging = false;
      delete surface.dataset.dragging;
    }
    /** A click on the text, where a point lies under it, holds that point; unless the text was being selected. */
    function press(event: Event) {
      const target = event.target;
      if (!(event instanceof MouseEvent) || !(target instanceof Element)) return;
      if (!target.closest(".sl-panel") || busy(target)) return;
      if (window.getSelection()?.isCollapsed === false) return;
      locate(event);
      const touch = "pointerType" in event && (event as PointerEvent).pointerType === "touch";
      const hit = nodeAt(pointerX, pointerY, touch ? 24 : 13 + 3 * unit);
      if (hit < 0) return;
      setRest(null);
      setPins((current) => flip(current, hit));
    }
    const root = document.documentElement;
    window.addEventListener("pointermove", track, { passive: true });
    window.addEventListener("pointerdown", track, { passive: true });
    window.addEventListener("pointerup", track, { passive: true });
    window.addEventListener("blur", away);
    root.addEventListener("pointerleave", away);
    scope.addEventListener("click", press);
    surface.addEventListener("pointerdown", down);
    surface.addEventListener("pointermove", move);
    surface.addEventListener("pointerup", up);
    surface.addEventListener("pointercancel", cancel);

    measure();
    begin();

    return () => {
      gone = true;
      solid?.dispose();
      cancelAnimationFrame(frame);
      window.clearTimeout(fetching);
      resize.disconnect();
      watcher.disconnect();
      window.removeEventListener("pointermove", track);
      window.removeEventListener("pointerdown", track);
      window.removeEventListener("pointerup", track);
      window.removeEventListener("blur", away);
      root.removeEventListener("pointerleave", away);
      scope.removeEventListener("click", press);
      surface.removeEventListener("pointerdown", down);
      surface.removeEventListener("pointermove", move);
      surface.removeEventListener("pointerup", up);
      surface.removeEventListener("pointercancel", cancel);
      if (page) delete page.dataset.over;
      if (grain) grain.style.clipPath = "";
    };
  }, []);

  const { a, b } = active;
  const first = a !== null ? describe(a, version) : null;
  const second = b !== null ? describe(b, version) : null;
  /** The one count that says most: how many things it reaches, or for a thing how many symbols carry it. */
  const chief = (counts: string[]) => counts[counts.length - 1];
  /** How many points each layer has in this version; the cloud has no number. */
  const tally = [1, 1, present.length - 2];

  return (
    <figure className="sl-fig" aria-describedby="fig-1-note">
      <div className="sl-fig-stage" ref={stageRef}>
        <canvas ref={canvasRef} className="sl-fig-canvas" aria-hidden="true" />
        <div className="sl-fig-surface" ref={surfaceRef} />

        {TIERS.map((tier, i) => (
          <p
            key={tier}
            className="sl-fig-tier"
            data-off={i < 2 && chapter < MYTH ? "true" : undefined}
            data-sl-clear="label"
            ref={(node) => {
              tierRefs.current[i] = node;
            }}
          >
            {tier} <span>{i === 3 ? (chapter < MANY ? 1 : "∞") : i === 2 && chapter < MANY ? (chapter < 1 ? 1 : EARLY) : tally[i]}</span>
          </p>
        ))}

        <p className="sl-fig-says" aria-live="polite" data-sl-clear="says" key={chapter}>
          {STEPS[chapter]}
        </p>

        <div className="sl-fig-pics" aria-hidden="true">
          {Array.from({ length: SLOTS }, (_, i) => (
            <div
              key={i}
              className="sl-pic"
              ref={(node) => {
                picRefs.current[i] = node;
              }}
            >
              <span />
            </div>
          ))}
        </div>

        <div className="sl-fig-nodes" role="group" aria-label="The ideal, the idol and its symbols">
          {present.map((node, i) => (
            <button
              key={node}
              type="button"
              ref={(el) => {
                nodeRefs.current[node] = el;
              }}
              className="sl-node"
              data-tier={graph.nodes[node].tier}
              aria-pressed={pins.includes(node)}
              aria-label={spokenAs[i]}
              onFocus={() => setHover(node)}
              onBlur={() => leave(node)}
              onClick={() => toggle(node)}
            />
          ))}
        </div>
      </div>

      <figcaption className="sl-fig-foot" data-sl-clear="foot">
        <div className="sl-fig-versions sl-fig-steps" role="group" aria-label="Which step of the figure is showing">
          <span aria-hidden="true">Step</span>
          <button
            type="button"
            className="sl-step-turn"
            aria-label="Previous step"
            onClick={() => setChapter((c) => (c + STEPS.length - 1) % STEPS.length)}
          >
            ←
          </button>
          {STEPS.map((caption, i) => (
            <button
              key={i}
              type="button"
              className="sl-version"
              aria-pressed={i === chapter}
              aria-label={caption ? `Step ${i + 1}: ${caption}` : `Step ${i + 1}`}
              onClick={() => setChapter(i)}
            >
              {i + 1}
            </button>
          ))}
          <button
            type="button"
            className="sl-step-turn"
            aria-label="Next step"
            onClick={() => setChapter((c) => (c + 1) % STEPS.length)}
          >
            →
          </button>
          <span className="sl-step-says" aria-hidden="true">
            {STEPS[chapter]}
          </span>
        </div>
        <div className="sl-fig-versions" role="group" aria-label="Which ideal the figure shows">
          <span aria-hidden="true">Ideal</span>
          {IDEALS.map((ideal, i) => (
            <button
              key={ideal.id}
              type="button"
              className="sl-version"
              aria-pressed={i === version}
              onClick={() => choose(i)}
            >
              {ideal.label}
            </button>
          ))}
        </div>
        <div className="sl-fig-read" aria-hidden="true">
          {a !== null && first ? (
            <p className="sl-read" data-ink="first">
              {first.label}
              {(second ? [chief(first.counts)] : first.counts).map((count) => (
                <span key={count}>{count}</span>
              ))}
            </p>
          ) : null}
          {a !== null && b !== null && second ? (
            <p className="sl-read" data-ink="second">
              {second.label}
              <span>{chief(second.counts)}</span>
              <span className="sl-read-both">Shared {overlap(a, b, version)}</span>
            </p>
          ) : null}
        </div>
        <p className="sl-fig-hint">
          <span className="sl-hint-mouse">
            Click for the next step. Hover a point to light its network, click it to hold it. Drag to turn.
          </span>
          <span className="sl-hint-touch">Tap for the next step. Tap a point, then another to compare. Drag to turn.</span>
        </p>
      </figcaption>

      <div className="sl-sr">
        <p>
          The figure in words. At the bottom, deepest, one point: {graph.nodes[0].label}. Over it one ideal at a time, of three; over that its symbols; and at the surface, round each symbol, a ring of the things it carries.
          Each ideal is joined to the top, and so is each of its symbols. Each ideal, its symbols, and the things each
          symbol reaches:
        </p>
        {alternative.map((ideal) => (
          <div key={ideal.ideal}>
            <p>{ideal.ideal}</p>
            <ul>
              {ideal.symbols.map((symbol) => (
                <li key={symbol.label}>
                  {symbol.label}: {symbol.things.join(", ")}.
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </figure>
  );
}
