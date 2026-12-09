"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { BASE, FORK, NOTES, ROUND, STATES, UPWARD, type Pose } from "./notes";
import { buildWorld, worldCount } from "./world";

/**
 * The map: four rooms seen square on, between two points that stand outside
 * them. Over the roof, the source of good; under the floor, you. Only the
 * rooms have a form: the two points are a ring and a name.
 *
 * It is drawn as the economics figure is. There is the page, with one sky
 * seen through all four rooms and treated differently in each; and over it a
 * sheet of ink, which comes out black wherever the page is light and white
 * wherever it is dark. What stands in the rooms is flat to the eye, on the
 * plane through the middle of the box.
 *
 * The map never moves by itself. The notes (./notes) are places on it: each
 * has a number on the map and a few steps, and a step only changes what is
 * in, which lines are strong, and how much of the map is looked at. Between
 * one step and the next everything eases.
 */

type Point = [number, number];
type Pen = Pick<CanvasRenderingContext2D, "moveTo" | "lineTo" | "closePath" | "arc">;
/** Everything in a pose that is an amount, and so can be eased. */
type Amount = Exclude<keyof Pose, "rect" | "lit" | "cast">;

const AMOUNTS = (Object.keys(BASE) as (keyof Pose)[]).filter(
  (key): key is Amount => key !== "rect" && key !== "lit" && key !== "cast"
);

const TAU = Math.PI * 2;
/** How far the eye is from the middle of the box, and half the box's depth, in rooms. */
const CAMERA = 6.14;
const DEPTH = 0.5;
const DRAG = 0.0055;
/**
 * How far the middle of each room is from the middle of the box, as the eye
 * has it: the front wall is nearer than the plane things stand on, and so
 * looks larger than a room is.
 */
const AT = 0.545;
/** Semantics, symbols, idol, ideal. */
const CENTRES: Point[] = [
  [AT, -AT],
  [-AT, -AT],
  [AT, AT],
  [-AT, AT],
];
/** Which side each room is on: the conscious is on the right. */
const SIDE = [1, -1, 1, -1];
const ROOMS = ["OBJECTS", "SYMBOLS", "IDOLS", "IDEALS"];
/** The idol and the ideal are each a tetrahedron this large, in rooms; and the cube they are both cut from, gathered, has edges twice this. */
const SOLID = 0.15;
const SEED = 0.125;
/**
 * Sizes, in rooms. The round in each room; how far apart things sit on the
 * small ring at each of its seats, so that a ring is as large as it has
 * things; a thing, a symbol's mark, the star, the ideal's triangle, the point
 * in the middle, either of the two points outside the box, and one of the others.
 */
const HOOP = 0.25;
const PITCH = 0.03;
const THING = 0.019;
const MARK = 0.021;
const STAR = 0.105;
const EYE = 0.044;
const HUB = 0.028;
const NODE = 0.03;
const OTHER = 0.02;
/** How far outside the box its two points stand, over the roof and under the floor; and how many others there are, half to each side of you. */
const OUTSIDE = 0.4;
/** And how far beyond those the last two stand: the source of good over myth, you under story. */
const ABOVE = 0.5;
/** How much higher the source stands once the three are under it. */
const HIGHER = 0.14;
/**
 * The good, the true and the beautiful: a level triangle over the roof, the
 * same on every side, and round the line from the source down. The lines that
 * bind the three are myth. With the source over them they are a tripod. The
 * good is nearest the eye; the true and the beautiful are behind it, on the
 * unconscious side and the conscious.
 */
const TRINITY = 0.38;
const TRIAD: [string, number, number, number][] = [
  ["THE GOOD", 0, 0.04, TRINITY],
  ["THE TRUE", -TRINITY * Math.sin(TAU / 6), 0.04, -TRINITY / 2],
  ["THE BEAUTIFUL", TRINITY * Math.sin(TAU / 6), 0.04, -TRINITY / 2],
];
const BELOW = 0.3;
/** Stuff and symbols before they are many: one cube, one asterisk, this large. */
const ICON = SEED;
/** The light round the source, in rooms. */
const GLORY = 0.26;
const YOU = -1 - OUTSIDE;
/** How far back a tetrahedron is tipped to be one of the two that fit in a cube seen corner on. */
const TIP = Math.asin(1 / 3);
const CROWD = 14;
/** How many symbols one person holds. */
const HOLD = 2;
/** Where the fallen idol lies, measured up from the floor of its room. */
const FALLEN = 0.2;
/** How far a symbol is moved, with what it carries; and how far one thing is moved alone. */
const LIFT: Point = [0.035, 0.09];
const STRAY = 0.12;
/** The further things: a grid of them across the room, shaken a little. */
const GRID = 49;
const FIELD = 0.94;
/** The sky: how tall it stands behind the box, in rooms. Wide enough that the box never comes to its edge. */
const SKY_TALL = 3.977;
const SKY = ["day.jpg", "rainbow.jpg", "night.jpg", "bw.jpg"].map((name) => `/symboliclogic/sky-${name}`);
const DARK = "rgb(9, 9, 9)";
const NIGHT = "rgb(9, 9, 11)";
const BOLD = '"Helvetica Neue", Helvetica, Arial, sans-serif';
/** Room kept clear round the map, in pixels: for the rows' names, the columns', and the two points'. */
const PAD = { left: 34, top: 34, right: 8, bottom: 30 };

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

/** A step toward a number, of no more than `by`. */
function toward(v: number, to: number, by: number) {
  return v < to ? Math.min(to, v + by) : Math.max(to, v - by);
}

/** A number from 0 up to 1 that is always the same for the same two whole numbers. The hand's unevenness comes from this. */
function jot(i: number, salt: number) {
  let h = Math.imul(i + 1, 0x9e3779b1) ^ Math.imul(salt + 1, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}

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

/** A thing is a cube seen corner on. Its six-sided outline. */
function cubeRim(pen: Pen, x: number, y: number, r: number, lean: number) {
  for (let k = 0; k < 6; k++) {
    const t = lean + Math.PI / 2 + (k * Math.PI) / 3;
    if (k === 0) pen.moveTo(x + Math.cos(t) * r, y + Math.sin(t) * r);
    else pen.lineTo(x + Math.cos(t) * r, y + Math.sin(t) * r);
  }
  pen.closePath();
}

/** And the three edges that meet at its nearest corner. */
function cubeFold(pen: Pen, x: number, y: number, r: number, lean: number) {
  for (let k = 0; k < 3; k++) {
    const t = lean - Math.PI / 2 + (k * Math.PI * 2) / 3;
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

export default function MapFigure() {
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const surfaceRef = useRef<HTMLDivElement>(null);
  const saysRef = useRef<HTMLParagraphElement>(null);
  const footRef = useRef<HTMLElement>(null);

  const world = useMemo(() => buildWorld(), []);

  /** How many presses there have been: which says where in the round of states the map stands. */
  const [stop, setStop] = useState(0);
  const stopRef = useRef(stop);
  stopRef.current = stop;
  /** Which way the cube was last split: 0 across, into the lower storey; 1 up, into one column. */
  const [way, setWay] = useState(0);
  const wayRef = useRef(way);
  wayRef.current = way;
  /** The figure's own, for the page to call: redraw for the state that is now set, and turn the box square again. */
  const wake = useRef<() => void>(() => {});
  const square = useRef<() => void>(() => {});

  // ── The figure ────────────────────────────────────────────────────────
  useEffect(() => {
    const stage0 = stageRef.current;
    const canvas0 = canvasRef.current;
    const surface0 = surfaceRef.current;
    const view0 = canvas0?.getContext("2d");
    // The figure is drawn in white on a sheet of its own, and that sheet is
    // laid over the page so that it turns whatever is under it inside out.
    const sheet = document.createElement("canvas");
    const ctx0 = sheet.getContext("2d");
    const mask = document.createElement("canvas");
    const night0 = mask.getContext("2d");
    const scratch = document.createElement("canvas");
    const spare0 = scratch.getContext("2d");
    if (!stage0 || !canvas0 || !surface0 || !view0 || !ctx0 || !night0 || !spare0) return;
    const stage: HTMLDivElement = stage0;
    const canvas: HTMLCanvasElement = canvas0;
    const surface: HTMLDivElement = surface0;
    const view: CanvasRenderingContext2D = view0;
    const ctx: CanvasRenderingContext2D = ctx0;
    const night: CanvasRenderingContext2D = night0;
    const spare: CanvasRenderingContext2D = spare0;
    const page = stage.closest<HTMLElement>(".sl-page");
    const scope: ParentNode = page ?? document;
    const grain = scope.querySelector<HTMLElement>(".sl-grain");
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const spaced = "letterSpacing" in ctx;

    // ── What is on the map, and where each of it stands, in rooms ──
    // There is more than one cast of it. An idol has its own things and its
    // own symbols, and can be changed for another; the ideal is the same for
    // them all.
    const cell = FIELD / GRID;
    function castOf(version: number) {
      const { things, symbols, idol, ideal } = buildWorld(version);
      const S = symbols.length;
      const T = things.length;
      const symbolNames = symbols.map((name) => name.toUpperCase());
      const seatOf = (k: number) => Math.PI / 2 + (k / S) * TAU;
      const symX = new Float32Array(S);
      const symY = new Float32Array(S);
      const symLean = new Float32Array(S);
      // Symbols are not in a ring: they stand at different depths and
      // distances, a net of them, each tied to those it shares things with.
      const symZ = new Float32Array(S);
      // They stand at the corners of a cube, turned a little so that no two are behind one another; past eight, on a ring round it.
      for (let k = 0; k < S; k++) {
        const ax = k & 1 ? 1 : -1;
        const ay = k & 2 ? 1 : -1;
        const az = k & 4 ? 1 : -1;
        const z1 = -0.375 * ax + 0.927 * az;
        const far = k < 8 ? 0.2 : 0.34;
        symX[k] = CENTRES[1][0] + (0.927 * ax + 0.375 * az) * far;
        symY[k] = CENTRES[1][1] + (0.951 * ay - 0.309 * z1) * far;
        symZ[k] = (0.309 * ay + 0.951 * z1) * far;
        symLean[k] = 0;
      }
      // The things a symbol is home to are a ball of them, and the balls run into one another.
      const ballX = new Float32Array(S);
      const ballY = new Float32Array(S);
      const ballZ = new Float32Array(S);
      const ballR = new Float32Array(S);
      for (let k = 0; k < S; k++) {
        const far = HOOP * (0.45 + 0.4 * jot(k, 43 + version));
        ballX[k] = CENTRES[0][0] + Math.cos(seatOf(k)) * far;
        ballY[k] = CENTRES[0][1] + Math.sin(seatOf(k)) * far;
        ballZ[k] = (k % 2 ? -1 : 1) * (0.06 + 0.2 * jot(k, 44 + version));
      }
      const thingZ = new Float32Array(T);
      // Each symbol has a seat on the things' round too, across from its own,
      // and the things it is home to sit in a small ring there.
      const thingX = new Float32Array(T);
      const thingY = new Float32Array(T);
      const thingLean = new Float32Array(T);
      const thingGirth = new Float32Array(T);
      const carries = new Uint8Array(T * S);
      const ringOf: number[][] = symbols.map(() => []);
      /** For each symbol, one thing of its own ring, and which way is out from the round for it. */
      const strayOf = new Int16Array(S).fill(-1);
      things.forEach((thing, i) => {
        const of = Math.max(1, thing.of);
        const wheel = 0.05 * Math.sqrt(of);
        ballR[thing.home] = wheel;
        // Spread evenly over the ball, as seeds are over a head.
        const high = 1 - (2 * (thing.seat + 0.5)) / of;
        const wide = Math.sqrt(Math.max(0, 1 - high * high));
        const round = thing.seat * 2.39996 + thing.home;
        void round, wide;
        thingLean[i] = (jot(i, 21) - 0.5) * 0.7;
        thingGirth[i] = 0.86 + 0.3 * jot(i, 22);
        for (const k of thing.carriers) carries[i * S + k] = 1;
        ringOf[thing.home].push(i);
        if (strayOf[thing.home] < 0) strayOf[thing.home] = i;
      });
      // Things stand in one lattice that fills their room, evenly spaced
      // across, down and back: a block of them, as true from the side or from
      // above as from in front. Each symbol's own things are beside one another.
      {
        const order = things.map((_, i) => i).sort((a, b) => things[a].home - things[b].home || a - b);
        const cols = Math.max(1, Math.ceil(Math.cbrt(T)));
        const rows = cols;
        const deep = Math.max(1, Math.ceil(T / (cols * rows)));
        // The same margin on all six sides of the room.
        const SPAN = 0.72;
        const pitch = SPAN / Math.max(1, cols - 1);
        const back = SPAN / Math.max(1, deep - 1);
        // Whatever places are over are left empty at the start of the furthest layer.
        const over = cols * rows * deep - T;
        order.forEach((i, n) => {
          const at = n + over;
          const layer = Math.floor(at / (cols * rows));
          const c = at % cols;
          const r = Math.floor(at / cols) % rows;
          thingX[i] = 0.5 + (c - (cols - 1) / 2) * pitch;
          thingY[i] = -0.5 + ((rows - 1) / 2 - r) * pitch;
          thingZ[i] = deep > 1 ? (layer - (deep - 1) / 2) * back : 0;
          thingLean[i] = 0;
          thingGirth[i] = 1;
        });
      }
      // The further things: every place there is for one, wherever one of the first is not already; in an order with no pattern to it.
      const places: [number, number, number][] = [];
      for (let j = 0; j < GRID; j++) {
        for (let i = 0; i < GRID; i++) {
          const at = j * GRID + i;
          const x = (1 - FIELD) / 2 + (i + 0.5 + (jot(at, 71) - 0.5) * 0.44) * cell;
          const y = -1 + (1 - FIELD) / 2 + (j + 0.5 + (jot(at, 72) - 0.5) * 0.44) * cell;
          let free = true;
          for (let t = 0; t < T && free; t++) free = Math.hypot(thingX[t] - x, thingY[t] - y) > THING + cell * 0.62;
          if (free) places.push([x, y, jot(at, 73)]);
        }
      }
      places.sort((p, q) => p[2] - q[2]);
      const E = places.length;
      const extraX = new Float32Array(E);
      const extraY = new Float32Array(E);
      const extraLean = new Float32Array(E);
      const extraGirth = new Float32Array(E);
      const extraHome = new Uint8Array(E);
      places.forEach(([x, y], e) => {
        extraX[e] = x;
        extraY[e] = y;
        extraLean[e] = (jot(e, 74) - 0.5) * 0.7;
        extraGirth[e] = 0.86 + 0.3 * jot(e, 75);
        extraHome[e] = Math.floor(jot(e, 76) * S) % S;
      });
      // Each of the people has the symbols in an order of their own, and holds the first few there are.
      const taste: number[][] = Array.from({ length: CROWD + 1 }, (_, p) =>
        symbols.map((_, k) => k).sort((a, b) => jot(p * 31 + a, 91) - jot(p * 31 + b, 91))
      );
      // Two symbols are tied when a thing carries both: the more that do, the firmer.
      const links: [number, number, number][] = [];
      for (let a = 0; a < S; a++) {
        for (let b = a + 1; b < S; b++) {
          let shared = 0;
          for (let i = 0; i < T; i++) if (carries[i * S + a] && carries[i * S + b]) shared++;
          if (shared) links.push([a, b, shared]);
        }
      }
      const most = links.reduce((m, l) => Math.max(m, l[2]), 1);
      for (const l of links) l[2] = 0.35 + 0.65 * (l[2] / most);
      return {
        symZ,
        thingZ,
        ballX,
        ballY,
        ballZ,
        ballR,
        links,
        things,
        idol,
        ideal,
        S,
        T,
        E,
        symbolNames,
        /** Which mark its first symbol is drawn with, so that two casts do not have the same marks in the same seats. */
        firstGlyph: (version * 3) % GLYPHS,
        symX,
        symY,
        symLean,
        thingX,
        thingY,
        thingLean,
        thingGirth,
        carries,
        ringOf,
        strayOf,
        extraX,
        extraY,
        extraLean,
        extraGirth,
        extraHome,
        taste,
        // Where everything was last drawn, in pixels, for the pointer to be found against.
        sx: new Float32Array(S),
        sy: new Float32Array(S),
        symInk: new Float32Array(S),
        symRound: new Float32Array(S),
        tx: new Float32Array(T),
        ty: new Float32Array(T),
        thingInk: new Float32Array(T),
        ex: new Float32Array(E),
        ey: new Float32Array(E),
        exIn: new Uint8Array(E),
        nameWide: new Float32Array(S),
      };
    }
    const casts = Array.from({ length: worldCount() }, (_, version) => castOf(version));
    const ideal = casts[0].ideal;
    /** The cast that is on the map now. Everything below is its own. */
    let castNow = 0;
    let {
      things,
      idol,
      S,
      T,
      E,
      symbolNames,
      firstGlyph,
      symX,
      symY,
      symLean,
      thingX,
      thingY,
      thingLean,
      thingGirth,
      carries,
      ringOf,
      strayOf,
      extraX,
      extraY,
      extraLean,
      extraGirth,
      extraHome,
      taste,
      sx,
      sy,
      symInk,
      symRound,
      tx,
      ty,
      thingInk,
      ex,
      ey,
      exIn,
      nameWide,
    } = casts[0];
    let { symZ, thingZ, ballX, ballY, ballZ, ballR, links } = casts[0];
    /** Round the ring from the top, so that the long names fall above, below and to the right, where there is room. */
    const turnOf = (k: number) => Math.PI / 2 + (k / S) * TAU;
    // You, and the others in a row to either side of you.
    const peopleX = new Float32Array(CROWD + 1);
    for (let p = 1; p <= CROWD; p++) {
      const side = p <= CROWD / 2 ? -1 : 1;
      peopleX[p] = side * (0.3 + ((p - 1) % (CROWD / 2)) * 0.115);
    }
    // A round drawn by hand is not quite round.
    const WOBBLE = 96;
    const hoop = new Float32Array(WOBBLE);
    for (let i = 0; i < WOBBLE; i++) {
      const t = (i / WOBBLE) * TAU;
      hoop[i] = 1 + 0.006 * Math.sin(3 * t + 1.3) + 0.004 * Math.sin(7 * t + 4.1);
    }

    const skies = SKY.map((src) => {
      const image = new Image();
      image.decoding = "async";
      image.onload = () => begin();
      image.src = src;
      return image;
    });

    // ── The page ──
    let width = 0;
    let height = 0;
    let dpr = 1;
    let unit = 1;
    let family = "ui-monospace, Menlo, monospace";
    let paperTone = "#ffffff";
    let grainX = 0;
    let grainY = 0;
    let grainCut = "";
    /** The parts of the window the map may be fitted into. */
    const areas: number[][] = [];

    // The view: how many pixels to a room, and where the middle of the box is on the page; as it is, and as it is meant to be.
    let R = 0;
    let cx = 0;
    let cy = 0;
    let aimR = 0;
    let aimX = 0;
    let aimY = 0;
    // The turn and the tip, which only a drag changes.
    let rotY = 0;
    let tilt = 0;
    let squaring = false;
    /** How fast it is turning and tipping, by itself, once it has been let go. */
    let spin = 0;
    let lean = 0;
    /** Time, which only runs while the energy does. */
    let clock = 0;
    let movedAt = 0;
    /** How narrow the box is: gathered, it is as wide as it is tall and deep. */
    let squeeze = 1;
    let cosY = 1;
    let sinY = 0;
    let cosT = 1;
    let sinT = 0;
    let ox = 0;
    let oy = 0;
    let od = 0;
    /** One point through the turn, the tip and the eye. */
    function place(x: number, y: number, z: number) {
      x *= squeeze;
      const x1 = x * cosY + z * sinY;
      const z1 = -x * sinY + z * cosY;
      const y2 = y * cosT - z1 * sinT;
      const z2 = y * sinT + z1 * cosT;
      const s = CAMERA / (CAMERA - z2);
      ox = cx + x1 * R * s;
      oy = cy - y2 * R * s;
      od = z2;
    }

    // The pose: as it is, and as it is meant to be.
    const cur: Pose = { ...BASE };
    const tgt: Pose = { ...BASE };
    /** The stop the pose was last set for. */
    let shown = -1;
    /** Where the two arrows of the choice are on the page, while they show. */
    let forkAcross: [number, number] | null = null;
    let forkUp: [number, number] | null = null;
    /** Things that have come in by themselves since the note began. */
    let dripped = 0;

    // The pointer: where it is, and what it is on (1 a note's number, 2 a symbol, 3 a thing).
    let px = 0;
    let py = 0;
    let overKind = 0;
    let overIndex = -1;
    let hovered = -1;
    let dragging = false;
    let moved = false;
    let pressX = 0;
    let pressY = 0;
    let lastX = 0;
    let lastY = 0;

    // Where the notes' numbers were last drawn, in pixels, for the pointer to be found against.
    const markX = new Float32Array(NOTES.length);
    const markY = new Float32Array(NOTES.length);
    const markInk = new Float32Array(NOTES.length);
    let markR = 8;
    let thingR = 3;
    // What is white on the page whatever sky is behind it: things, the rounds symbols stand on, and the plates under names.
    const beads: number[] = [];
    const rounds: number[] = [];
    const plates: number[] = [];
    /** The one cube's outline, which is white as the things are. */
    const shapes: Point[][] = [];
    let shapeInk = 0;
    let nameFor = "";
    /** The legend's count of symbols, which is the cast's. */
    const legendCount = scope.querySelector<HTMLElement>("[data-map-count='symbols']");

    /** Change whose map it is. Whoever was on it is gone at once, and the new come in as things and symbols do. */
    function recast(version: number) {
      castNow = version;
      ({
        things,
        idol,
        S,
        T,
        E,
        symbolNames,
        firstGlyph,
        symX,
        symY,
        symLean,
        thingX,
        thingY,
        thingLean,
        thingGirth,
        carries,
        ringOf,
        strayOf,
        extraX,
        extraY,
        extraLean,
        extraGirth,
        extraHome,
        taste,
        sx,
        sy,
        symInk,
        symRound,
        tx,
        ty,
        thingInk,
        ex,
        ey,
        exIn,
        nameWide,
      } = casts[version]);
      ({ symZ, thingZ, ballX, ballY, ballZ, ballR, links } = casts[version]);
      nameFor = "";
      overKind = 0;
      overIndex = -1;
      cur.things = 0;
      cur.symbols = 0;
      cur.idol = 0;
      cur.extra = 0;
      dripped = 0;
      if (legendCount) legendCount.textContent = String(S);
    }

    /** The largest the part of the map that is wanted can be in the room there is, and where that puts the middle of the box. */
    function aim(snap: boolean) {
      const [l, b, r, t] = tgt.rect;
      let best = 0;
      let bx = width / 2;
      let by = height / 2;
      for (const [x0, y0, x1, y1] of areas) {
        const w = x1 - x0 - PAD.left - PAD.right;
        const h = y1 - y0 - PAD.top - PAD.bottom;
        if (w < 60 || h < 60) continue;
        const scale = Math.min(w / (r - l), h / (t - b), 560);
        if (scale <= best) continue;
        best = scale;
        bx = x0 + PAD.left + w / 2 - (scale * (l + r)) / 2;
        by = y0 + PAD.top + h / 2 + (scale * (b + t)) / 2;
      }
      if (!best) best = Math.min(width, height) * 0.16;
      aimR = best;
      aimX = bx;
      aimY = by;
      if (snap || !R) {
        R = aimR;
        cx = aimX;
        cy = aimY;
      }
    }

    function measure() {
      // Layout size, not the on-screen box.
      width = stage.clientWidth;
      height = stage.clientHeight;
      if (!width || !height) return;
      // Two device pixels to one at most, and fewer on a very large window.
      dpr = Math.max(1, Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(9e6 / (width * height))));
      const dotsWide = Math.max(1, Math.round(width * dpr));
      const dotsTall = Math.max(1, Math.round(height * dpr));
      if (canvas.width !== dotsWide || canvas.height !== dotsTall) {
        for (const each of [canvas, sheet, mask, scratch]) {
          each.width = dotsWide;
          each.height = dotsTall;
        }
      }
      const style = getComputedStyle(stage);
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
      const boxOf = (el: Element | null) => {
        if (!el) return null;
        const r = el.getBoundingClientRect();
        if (!r.width || !r.height) return null;
        return [(r.left - frame.left) * kx, (r.top - frame.top) * ky, (r.right - frame.left) * kx, (r.bottom - frame.top) * ky];
      };
      // The map keeps out from under everything that is said. Where there is
      // a line set large, it goes beside that or under it; and on a narrow
      // window, under the text and over the note at the foot.
      const panel = boxOf(scope.querySelector(".sl-panel"));
      const line = boxOf(saysRef.current);
      const foot = boxOf(footRef.current);
      const edge = clamp(Math.min(width, height) * 0.02, 6, 20);
      const gap = clamp(Math.min(width, height) * 0.03, 10, 30);
      const left = panel ? panel[2] + gap : edge;
      areas.length = 0;
      if (line) {
        areas.push([line[2] + gap, edge, width - edge, height - edge]);
        areas.push([left, line[3] + gap * 0.5, width - edge, height - edge]);
      } else {
        areas.push([left, edge, width - edge, height - edge]);
      }
      areas.push([edge, panel ? panel[3] + gap * 0.4 : edge, width - edge, foot ? foot[1] - gap * 0.3 : height - edge]);
      aim(true);
    }

    /** Set the pose for the stop that is showing, and for whatever the pointer is on. */
    function retarget(snap: boolean) {
      const at = stopRef.current;
      const state = at % ROUND.length === FORK && wayRef.current ? UPWARD : ROUND[at % ROUND.length];
      const pose: Pose = { ...BASE, marks: 0, ...STATES[state] };
      Object.assign(tgt, pose);
      shown = at;
      if (snap || motion.matches) for (const key of AMOUNTS) cur[key] = tgt[key];
      aim(motion.matches);
      begin();
    }

    /** What the pointer is on. A number lights its note at once, and takes it away at once. */
    function point(kind: number, index: number) {
      if (kind === overKind && index === overIndex) return;
      overKind = kind;
      overIndex = index;
      const want = kind === 1 ? index : -1;
      if (want !== hovered) {
        hovered = want;

      }
      if (page) {
        if (kind === 1) page.dataset.over = "true";
        else delete page.dataset.over;
      }
      begin();
    }

    /** What is under a place on the page. Only the whole map answers the pointer; a note in hand is to be read. */
    function under(x: number, y: number, touch: boolean): [number, number] {
      const reach = touch ? 22 : markR + 5;
      for (let n = 0; n < NOTES.length; n++) {
        if (markInk[n] > 0.5 && Math.hypot(x - markX[n], y - markY[n]) < reach) return [1, n];
      }
      if (touch) return [0, -1];
      for (let k = 0; k < S; k++) {
        if (symInk[k] > 0.5 && Math.hypot(x - sx[k], y - sy[k]) < symRound[k] + 4) return [2, k];
      }
      let best = -1;
      let near = thingR + 6;
      for (let i = 0; i < T; i++) {
        if (thingInk[i] < 0.5) continue;
        const d = Math.hypot(x - tx[i], y - ty[i]);
        if (d < near) {
          near = d;
          best = i;
        }
      }
      return best >= 0 ? [3, best] : [0, -1];
    }

    /** One line, as a hand would rule it: bowing a little on the way, the same every time. */
    function rule(seed: number, x0: number, y0: number, x1: number, y1: number) {
      const vx = x1 - x0;
      const vy = y1 - y0;
      const len = Math.hypot(vx, vy) || 1;
      const amp = clamp(len * 0.005, 0.15, 0.9) / len;
      const ax = -vy * amp;
      const ay = vx * amp;
      const a = jot(seed, 1) * 2 - 1;
      const b = jot(seed, 2) * 2 - 1;
      ctx.moveTo(x0, y0);
      ctx.bezierCurveTo(x0 + vx / 3 + ax * a, y0 + vy / 3 + ay * a, x0 + (vx * 2) / 3 + ax * b, y0 + (vy * 2) / 3 + ay * b, x1, y1);
    }

    /**
     * The light round the ideal: rays, long and short by turns, between a
     * circle and a dashed one. The dashed one is its round, as the others have.
     */
    function nimbus(x: number, y: number, glory: number, line: number, tone: (alpha: number) => string) {
      ctx.setLineDash([]);
      ctx.lineCap = "butt";
      ctx.lineWidth = 0.55 * line;
      ctx.strokeStyle = tone(0.8);
      ctx.beginPath();
      for (let k = 0; k < 72; k++) {
        const turn = (k / 72) * TAU + 0.05;
        const c = Math.cos(turn);
        const s = Math.sin(turn);
        const r0 = glory * 0.5;
        const r1 = glory * (k % 4 === 0 ? 1.32 : k % 2 === 0 ? 1.1 : 0.9);
        ctx.moveTo(x + c * r0, y + s * r0);
        ctx.lineTo(x + c * r1, y + s * r1);
      }
      ctx.stroke();
      ctx.lineCap = "round";
      ctx.strokeStyle = tone(0.9);
      ctx.lineWidth = 0.7 * line;
      ctx.beginPath();
      ctx.arc(x, y, glory * 0.44, 0, TAU);
      ctx.stroke();
      ctx.setLineDash([1.2 * line, 3 * line]);
      ctx.beginPath();
      ctx.arc(x, y, glory, 0, TAU);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    /** Draw the map. True while anything on it is still on its way somewhere. */
    function draw(dt: number): boolean {
      if (!width || !height) return false;
      const still = motion.matches;
      let moving = false;

      // ── The pose and the view, eased toward where they are meant to be ──
      const ease = still ? 1 : 1 - Math.exp(-dt * 5.2);
      for (const key of AMOUNTS) {
        if (key === "symbols" || key === "things" || key === "extra") continue;
        const off = tgt[key] - cur[key];
        if (Math.abs(off) < 0.002) cur[key] = tgt[key];
        else {
          cur[key] += off * ease;
          moving = true;
        }
      }
      // Things and symbols come in one at a time, at a steady pace: things fast, symbols slowly.
      cur.symbols = toward(cur.symbols, tgt.symbols, still ? 99 : dt * (tgt.symbols > cur.symbols ? 2.2 : 16));
      cur.things = toward(cur.things, tgt.things, still ? 9 : dt * (tgt.things > cur.things ? 0.75 : 3));
      const short = tgt.extra - cur.extra;
      cur.extra = Math.abs(short) < 0.5 ? tgt.extra : cur.extra + short * (still ? 1 : 1 - Math.exp(-dt * 2.6));
      if (cur.symbols !== tgt.symbols || cur.things !== tgt.things || cur.extra !== tgt.extra) moving = true;
      // And while a note says so, more things keep coming by themselves.
      if (tgt.drip > 0.5 && !still) {
        dripped = Math.min(dripped + dt * 1.6, 420);
        moving = true;
      } else if (dripped > 0) {
        dripped = Math.max(0, dripped - dt * (200 + dripped * 6));
        moving = true;
      }
      cur.lit = tgt.lit;

      const glide = still ? 1 : 1 - Math.exp(-dt * 4.6);
      if (Math.abs(aimR - R) + Math.abs(aimX - cx) + Math.abs(aimY - cy) > 0.3) {
        R += (aimR - R) * glide;
        cx += (aimX - cx) * glide;
        cy += (aimY - cy) * glide;
        moving = true;
      } else {
        R = aimR;
        cx = aimX;
        cy = aimY;
      }
      if (squaring) {
        rotY = Math.atan2(Math.sin(rotY), Math.cos(rotY));
        tilt = Math.atan2(Math.sin(tilt), Math.cos(tilt));
        spin = 0;
        lean = 0;
        if (Math.abs(rotY) + Math.abs(tilt) < 0.003) {
          rotY = 0;
          tilt = 0;
          squaring = false;
        } else {
          rotY -= rotY * glide;
          tilt -= tilt * glide;
          moving = true;
        }
      } else if (!dragging && !still) {
        // Let go, it goes on turning whichever way it was sent, a long while. Nothing pulls it upright.
        if (Math.abs(spin) + Math.abs(lean) > 0.015) {
          rotY += spin * dt;
          tilt += lean * dt;
          const slow = Math.exp(-dt * 0.42);
          spin *= slow;
          lean *= slow;
          moving = true;
        } else {
          spin = 0;
          lean = 0;
        }
      }

      cosY = Math.cos(rotY);
      sinY = Math.sin(rotY);
      cosT = Math.cos(tilt);
      sinT = Math.sin(tilt);
      unit = clamp(Math.sqrt(R / 132), 0.9, 1.9);
      // Lines stay close to hairlines whatever the size; marks grow more.
      const line = clamp(0.75 + 0.25 * unit, 1, 1.25);
      const ink = (alpha: number) => `rgba(255, 255, 255, ${clamp(alpha, 0, 1).toFixed(3)})`;
      const paper = "#000000";

      const rise = clamp(cur.rise, 0, 1);
      /** How much of what stands in the upper storey shows. */
      const up = smooth(rise);
      const storeyed = rise > 0.004;
      const roof = storeyed ? rise : 0;
      const gather = smooth(cur.gather);
      const out = 1 - gather;
      /** The two columns, unconscious and conscious, come together as one. */
      const col = smooth(cur.column);
      /** How far out to its own side each thing stands. */
      const spread = 1 - col;
      squeeze = mix(1, 0.5, Math.max(gather, col));
      /** Gathered, everything is at the middle of the cube. */
      const sunk = -0.5 * gather;
      const apart = clamp(cur.apart, 0, 1);
      /** How squarely the front wall is turned to the eye. */
      const facing = cosY * cosT;
      const sided = cosY > 0 && cosT > 0 ? smooth((facing - 0.15) / 0.3) : 0;
      const overview = true;
      const noteNow = -1;
      /** The symbol that is lit, and the thing the pointer is on. */
      const asked = overview && overKind === 2 ? overIndex : cur.lit;
      const lit = asked < S ? asked : -1;
      const pointed = overview && overKind === 3 ? overIndex : -1;
      const lift = smooth(cur.lift);
      const stray = smooth(cur.stray);
      const fall = smooth(cur.fall);

      // ── Where everything stands on the page ──
      // On the way back the two columns come together first: the idol and the
      // ideal as the two tetrahedra of one star, in the upper room, and stuff
      // and symbols as one cube with its diagonals, in the lower. Then the good
      // comes down into the star; and then the star into the cube, which is
      // the one cube that is left.
      /** The good gone down into what is under it. */
      const within = smooth(cur.nest);
      /** A room: its left and right, its floor and ceiling, and half its depth. */
      const roomBox = (q: number) => [Math.min(0, SIDE[q]), Math.max(0, SIDE[q]), q < 2 ? -1 : 0, q < 2 ? 0 : rise, DEPTH];
      /** The one mark in the middle of the single cube, which all of it is gathered into. */
      const marked = cur.hub * gather;
      const idealAt: Point = [CENTRES[3][0] * out * up * spread, AT * rise * out + sunk];
      const signAt: Point = [CENTRES[1][0] * out * spread, CENTRES[1][1] * out + sunk];
      const idolAt: Point = [CENTRES[2][0] * out * up * spread, mix(AT, FALLEN, fall) * rise * out + sunk];
      const stuffAt: Point = [CENTRES[0][0] * out * spread, CENTRES[0][1] * out + sunk];
      /** Stuff and symbols are one mark each until they burst into many. */
      const stuffOpen = clamp(cur.burst, 0, 1);
      const signOpen = stuffOpen;
      const burstStuff = smooth(stuffOpen);
      const burstSign = burstStuff;
      const cubeIn = Math.max(marked, (1 - burstStuff) * out * apart, (1 - burstStuff) * col);
      const signIn = cubeIn;
      for (let k = 0; k < S; k++) {
        symInk[k] = clamp(cur.symbols - k, 0, 1) * out * smooth(signOpen * 1.5);
        let x = symX[k];
        let y = symY[k];
        if (k === lit) {
          x += LIFT[0] * lift;
          y += LIFT[1] * lift;
        }
        place(mix(signAt[0], x * out, burstSign), mix(signAt[1], y * out + sunk, burstSign), symZ[k] * burstSign * out);
        sx[k] = ox;
        sy[k] = oy;
      }
      // Any share of the things at all is at least one of them.
      const count = cur.things > 0.0005 ? Math.max(1, cur.things * T) : 0;
      for (let i = 0; i < T; i++) {
        thingInk[i] = clamp(count - i, 0, 1) * out * smooth(stuffOpen * 1.5);
        let x = thingX[i];
        let y = thingY[i];
        if (lit >= 0 && carries[i * S + lit]) {
          x += LIFT[0] * lift;
          y += LIFT[1] * lift;
          if (i === strayOf[lit]) {
            x += Math.cos(turnOf(lit)) * STRAY * stray;
            y += Math.sin(turnOf(lit)) * STRAY * stray;
          }
        }
        place(mix(stuffAt[0], x * out, burstStuff), mix(stuffAt[1], y * out + sunk, burstStuff), thingZ[i] * burstStuff * out);
        tx[i] = ox;
        ty[i] = oy;
      }
      place(idolAt[0], idolAt[1], 0);
      const starX = ox;
      const starY = oy;
      place(idealAt[0], idealAt[1], 0);
      const idealX = ox;
      const idealY = oy;
      place(0, -0.5, 0);
      const hubX = ox;
      const hubY = oy;
      // Story and you begin at the middle of the cube, and go down out of it.
      const youOut = smooth(cur.you);
      place(0, mix(-0.5, YOU, youOut), 0);
      const storyX = ox;
      const storyY = oy;
      place(0, mix(-0.5, YOU - BELOW, youOut), 0);
      const youX = ox;
      const youY = oy;
      const mythIn = clamp(cur.myth, 0, 1);
      const mythOut = smooth(cur.myth);
      // Myth comes up out of the middle of the roof, once the four rooms stand; and from the one column it goes back into the star.
      const mythAt: Point = [mix(idealAt[0] * col, 0, mythOut), mix(mix(rise, idealAt[1], col), rise + OUTSIDE, mythOut)];
      place(mythAt[0], mythAt[1], 0);
      const mythX = ox;
      const mythY = oy;
      // The three come out of myth, and go back into it.
      const triadIn = clamp(cur.triad, 0, 1) * mythIn;
      const triadOut = smooth(cur.triad) * mythOut;
      const triadAt = TRIAD.map(([, x, y, z]) => {
        place(mythAt[0] + (x * triadOut) / squeeze, mythAt[1] + y * triadOut, z * triadOut);
        return [ox, oy] as Point;
      });
      // The good is the last to come: it rises out of myth, over the top of everything.
      // On the way back it comes down into the star, and is the innermost thing of the one mark.
      const risen = smooth(cur.source);
      const goodAt: Point = [
        mix(0, idealAt[0], within),
        mix(rise + OUTSIDE + (ABOVE + HIGHER * triadOut) * risen, idealAt[1], within),
      ];
      place(goodAt[0], goodAt[1], 0);
      const sourceX = ox;
      const sourceY = oy;
      // Its middle is empty: a hole, with nothing in it. Lines to it stop at the hole's edge.
      const goodR = mix(GLORY * 0.5 * risen, SEED * 0.27, within);
      const toMyth = Math.hypot(mythX - sourceX, mythY - sourceY);
      const lip = Math.min(toMyth, goodR * R * 0.94);
      const rimX = toMyth > 1 ? sourceX + ((mythX - sourceX) / toMyth) * lip : sourceX;
      const rimY = toMyth > 1 ? sourceY + ((mythY - sourceY) / toMyth) * lip : sourceY;
      /** The good as the source over the map: with its name, its line to myth, and its wheels. */
      const sourceIn = risen * (1 - within);
      /** Where on the hole's edge the line down to each of the three begins. */
      const triadRim = triadAt.map(([x, y]) => {
        const d = Math.hypot(x - sourceX, y - sourceY);
        const lip = Math.min(d, goodR * R * 0.94);
        return (d > 1 ? [sourceX + ((x - sourceX) / d) * lip, sourceY + ((y - sourceY) / d) * lip] : [sourceX, sourceY]) as Point;
      });
      // Where the one cube and the one asterisk stand.
      place(stuffAt[0], stuffAt[1], 0);
      const stuffX = ox;
      const stuffY = oy;
      place(signAt[0], signAt[1], 0);
      const signX = ox;
      const signY = oy;
      const idolIn = cur.idol * up * out;
      const idealIn = cur.ideal * up * out;
      thingR = clamp(THING * R, 3, 9);

      // The rooms' names, set large in the top left corner of each front
      // wall. They are placed now, so that nothing is put under them, and set
      // further on, over the lines.
      const big = Math.round(clamp(9 + 6 * unit, 15, 21));
      const titles: [string, number, number, number, number, string][] = [];
      if (sided * apart > 0.02) {
        ctx.font = `700 ${big}px ${BOLD}`;
        if (spaced) ctx.letterSpacing = "-0.3px";
        for (let q = 0; q < 4; q++) {
          if (q >= 2 && !storeyed) continue;
          const room = (q < 2 ? 1 : rise) * Math.abs(cosT) * R;
          const level = sided * apart * spread * smooth((room - 40) / 16);
          if (level < 0.02) continue;
          const [left, , , top, deep] = roomBox(q);
          place(left + 0.06, top, deep);
          titles.push([ROOMS[q], ox, oy + 12, level, ctx.measureText(ROOMS[q]).width, ""]);
        }
        if (spaced) ctx.letterSpacing = "0px";
      }

      // The further things, wherever a name is not.
      const more = Math.min(E, Math.max(0, cur.extra + dripped));
      const moreWhole = Math.floor(more);
      const moreAll = Math.ceil(more);
      const smallR = R * Math.min(THING, 0.42 * cell * Math.sqrt(E / Math.max(more, 1)));
      for (let e = 0; e < moreAll; e++) {
        place(extraX[e] * out, extraY[e] * out + sunk, 0);
        ex[e] = ox;
        ey[e] = oy;
        let free = 1;
        for (const [, x, y, , wide] of titles) {
          if (ox > x - 6 - smallR && ox < x + wide + 22 + smallR && oy > y - 5 - smallR && oy < y + big + 5 + smallR) free = 0;
        }
        exIn[e] = free;
      }

      // ── The sheet of ink ──
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 1;
      ctx.clearRect(0, 0, width, height);
      ctx.setLineDash([]);
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      beads.length = 0;
      rounds.length = 0;
      plates.length = 0;
      shapes.length = 0;

      // The box's edges, each drawn all the way round so that the far walls show through the near.
      const run = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) => {
        place(x0, y0, z0);
        ctx.moveTo(ox, oy);
        place(x1, y1, z1);
        ctx.lineTo(ox, oy);
      };
      /** Whether a wall of the box, by the way it faces, is turned to the eye. */
      const shows = (nx: number, ny: number, nz: number) => ny * sinT + (-nx * sinY + nz * cosY) * cosT > 0.0001;
      const round = (y: number) => {
        run(-1, y, -DEPTH, 1, y, -DEPTH);
        run(1, y, -DEPTH, 1, y, DEPTH);
        run(1, y, DEPTH, -1, y, DEPTH);
        run(-1, y, DEPTH, -1, y, -DEPTH);
      };
      ctx.lineWidth = 0.7 * line;
      ctx.strokeStyle = ink(0.28);
      ctx.beginPath();
      round(-1);
      round(roof);
      for (const x of [-1, 1]) for (const z of [-DEPTH, DEPTH]) run(x, -1, z, x, roof, z);
      ctx.stroke();
      // The floor between the storeys; and the wall between the columns, while there are two.
      const parted = apart * spread;
      if (apart > 0.02 && storeyed) {
        ctx.strokeStyle = ink(0.28 * apart);
        ctx.beginPath();
        round(0);
        ctx.stroke();
      }
      if (parted > 0.02) {
        ctx.strokeStyle = ink(0.28 * parted);
        ctx.beginPath();
        for (const y of storeyed ? [-1, 0, roof] : [-1, 0]) run(0, y, -DEPTH, 0, y, DEPTH);
        for (const z of [-DEPTH, DEPTH]) run(0, -1, z, 0, roof, z);
        ctx.stroke();
      }
      // Then the walls turned to the eye, firmly; and the cross that cuts them into rooms.
      ctx.lineWidth = 1.15 * line;
      ctx.strokeStyle = ink(0.9);
      ctx.beginPath();
      for (const end of [-1, 1]) {
        if (shows(0, 0, end)) {
          const z = end * DEPTH;
          run(-1, -1, z, 1, -1, z);
          run(1, -1, z, 1, roof, z);
          run(1, roof, z, -1, roof, z);
          run(-1, roof, z, -1, -1, z);
        }
        if (shows(end, 0, 0)) {
          run(end, -1, -DEPTH, end, -1, DEPTH);
          run(end, -1, DEPTH, end, roof, DEPTH);
          run(end, roof, DEPTH, end, roof, -DEPTH);
          run(end, roof, -DEPTH, end, -1, -DEPTH);
        }
      }
      if (shows(0, 1, 0)) round(roof);
      if (shows(0, -1, 0)) round(-1);
      ctx.stroke();
      if (apart > 0.02 && storeyed) {
        ctx.strokeStyle = ink(0.9 * apart);
        ctx.beginPath();
        for (const end of [-1, 1]) {
          if (shows(0, 0, end)) run(-1, 0, end * DEPTH, 1, 0, end * DEPTH);
          if (shows(end, 0, 0)) run(end, 0, -DEPTH, end, 0, DEPTH);
        }
        ctx.stroke();
      }
      if (parted > 0.02) {
        ctx.strokeStyle = ink(0.9 * parted);
        ctx.beginPath();
        for (const end of [-1, 1]) if (shows(0, 0, end)) run(0, -1, end * DEPTH, 0, roof, end * DEPTH);
        if (shows(0, 1, 0)) run(0, roof, -DEPTH, 0, roof, DEPTH);
        if (shows(0, -1, 0)) run(0, -1, -DEPTH, 0, -1, DEPTH);
        ctx.stroke();
      }
      // Each side of the box carries its name, large, lying in the side itself:
      // potential on the roof, actual on the floor, unconscious and conscious on the ends.
      if (apart > 0.02) {
        const face = (word: string, o: number[], ux: number[], uy: number[], long: number, level: number) => {
          if (level < 0.02) return;
          // Three corners of the side on the page: where the word starts, where it runs to, and which way is down for it.
          const spot = (p: number[]) => (place(p[0], p[1], p[2]), [ox, oy]);
          let a = o;
          let run = ux;
          let fall = uy;
          const end = (q: number[], d: number[]) => [q[0] + d[0], q[1] + d[1], q[2] + d[2]];
          // Never right to left, and never as in a mirror.
          let [ax0, ay0] = spot(a);
          let [bx0] = spot(end(a, run));
          if (bx0 < ax0 && long === 2 && ux[0] !== 0) {
            a = end(a, run);
            run = run.map((v) => -v);
          }
          [ax0, ay0] = spot(a);
          let [bx, by] = spot(end(a, run));
          let [cx1, cy1] = spot(end(a, fall));
          if ((bx - ax0) * (cy1 - ay0) - (by - ay0) * (cx1 - ax0) < 0) {
            a = end(a, fall);
            fall = fall.map((v) => -v);
            [ax0, ay0] = spot(a);
            [bx, by] = spot(end(a, run));
            [cx1, cy1] = spot(end(a, fall));
          }
          const wide = 100 * long;
          ctx.save();
          ctx.setTransform(
            (dpr * (bx - ax0)) / wide,
            (dpr * (by - ay0)) / wide,
            (dpr * (cx1 - ax0)) / 100,
            (dpr * (cy1 - ay0)) / 100,
            dpr * ax0,
            dpr * ay0
          );
          ctx.font = `700 40px ${BOLD}`;
          if (spaced) ctx.letterSpacing = "-1px";
          const size = Math.min(84, (40 * (wide - 14)) / ctx.measureText(word).width);
          ctx.font = `700 ${size.toFixed(1)}px ${BOLD}`;
          ctx.textAlign = "left";
          ctx.textBaseline = "alphabetic";
          ctx.fillStyle = ink(0.92 * level);
          ctx.fillText(word, 7, 50 + size * 0.36);
          if (spaced) ctx.letterSpacing = "0px";
          ctx.restore();
        };
        const tall = 1 + roof;
        const lettered = apart * spread;
        // Read only from outside: a side seen from within the box is blank.
        const turnedOut = (nx: number, ny: number) => ny * sinT - nx * sinY * cosT;
        const sides: [string, number[], number[], number, number, number, number][] = [
          ["POTENTIAL", [-1, roof, -DEPTH], [2, 0, 0], 2, lettered * up, 0, 1],
          ["ACTUAL", [-1, -1, -DEPTH], [2, 0, 0], 2, lettered, 0, -1],
          ["UNCONSCIOUS", [-1, -1, -DEPTH], [0, tall, 0], tall, lettered, -1, 0],
          ["CONSCIOUS", [1, -1, -DEPTH], [0, tall, 0], tall, lettered, 1, 0],
        ];
        for (const [word, o, along, long, level, nx, ny] of sides) {
          face(word, o, along, [0, 0, 1], long, level * smooth(turnedOut(nx, ny) / 0.12));
        }
      }
      // While the energy runs, the box's four upright edges are narrative: dotted, and going down.
      if (cur.flow > 0.02) {
        ctx.globalCompositeOperation = "destination-out";
        ctx.lineWidth = 3.2 * line;
        ctx.strokeStyle = `rgba(0, 0, 0, ${smooth(cur.flow).toFixed(3)})`;
        ctx.beginPath();
        for (const x of [-1, 1]) for (const z of [-DEPTH, DEPTH]) run(x, -1, z, x, roof, z);
        ctx.stroke();
        ctx.globalCompositeOperation = "source-over";
      }
      ctx.lineWidth = line;
      // The three are bound to one another, a triangle: those three lines are myth.
      if (triadIn > 0.02) {
        ctx.strokeStyle = ink(0.85 * triadIn);
        ctx.beginPath();
        for (let k = 0; k < 3; k++) {
          rule(9030 + k, triadAt[k][0], triadAt[k][1], triadAt[(k + 1) % 3][0], triadAt[(k + 1) % 3][1]);
        }
        ctx.stroke();
      }

      // Gathered, the eight corners of the cube are joined to its middle:
      // four from the roof and four from the floor, two pyramids whose points
      // meet there. Story, drawn down out of it, takes the floor's four with it.
      for (const [px0, py0, y, level] of [
        [mythX, mythY, roof, (1 - up) * Math.max(mythIn, gather)],
        [storyX, storyY, -1, gather],
      ]) {
        if (level < 0.02) continue;
        ctx.strokeStyle = ink(0.85 * level);
        ctx.beginPath();
        for (const x of [-1, 1]) {
          for (const z of [-DEPTH, DEPTH]) {
            place(x, y, z);
            ctx.moveTo(px0, py0);
            ctx.lineTo(ox, oy);
          }
        }
        ctx.stroke();
      }

      // The map's two axes, set flat on the page outside the box, as they are
      // on any two-by-two: over the top, which side of the mind each column
      // is; down the left, what each row is. They stay however the box is
      // turned, and go only where two of them would run into one another.
      const axes = apart;
      const columns: [string, number, number, number][] = [];
      /** The box as it stands on the page. */
      let hullTop = Infinity;
      let hullLeft = Infinity;
      let hullRight = -Infinity;
      for (const x of [-1, 1]) {
        for (const y of [-1, roof]) {
          for (const z of [-DEPTH, DEPTH]) {
            place(x, y, z);
            hullTop = Math.min(hullTop, oy);
            hullLeft = Math.min(hullLeft, ox);
            hullRight = Math.max(hullRight, ox);
          }
        }
      }
      if (axes > 0.02) {
        ctx.font = `700 12px ${family}`;
        if (spaced) ctx.letterSpacing = "1.6px";
        ctx.textBaseline = "alphabetic";
        ctx.textAlign = "center";
        const set = (word: string, wide: number, level: number) => {
          ctx.globalCompositeOperation = "destination-out";
          ctx.fillStyle = `rgba(0, 0, 0, ${clamp(level, 0, 1).toFixed(3)})`;
          ctx.fillRect(-wide / 2 - 5, -12, wide + 10, 17);
          ctx.globalCompositeOperation = "source-over";
          ctx.fillStyle = ink(level);
          ctx.fillText(word, 0, 0);
        };
        const heads = [-1, 1].map((side) => {
          place(side * 0.5, roof, 0);
          const word = side > 0 ? "CONSCIOUS" : "UNCONSCIOUS";
          return [word, ox, ctx.measureText(word).width] as [string, number, number];
        });
        let clearX = smooth((Math.abs(heads[1][1] - heads[0][1]) - (heads[0][2] + heads[1][2]) / 2 - 8) / 18);
        // Turned or tipped far enough, the top of the box comes up to the three and the good: the names give way to them.
        for (const [, x, wide] of heads) {
          const y = hullTop - 16;
          const beside = Math.max(Math.abs(x - sourceX) - wide / 2, 0);
          const under = Math.max(y - 12 - sourceY, sourceY - y - 5, 0);
          const glory = Math.hypot(beside, under) - GLORY * 1.5 * R * risen;
          clearX = Math.min(clearX, mix(1, smooth(glory / 14), sourceIn));
          const xs = triadAt.map((p) => p[0]);
          const ys = triadAt.map((p) => p[1]);
          const byThree = Math.max(
            x - wide / 2 - Math.max(...xs) - 100,
            Math.min(...xs) - 70 - x - wide / 2,
            y - 12 - Math.max(...ys) - 8,
            Math.min(...ys) - 8 - y - 5
          );
          clearX = Math.min(clearX, mix(1, smooth(byThree / 8), triadIn));
        }
        for (const [word, x, wide] of heads) {
          const level = axes * spread * clearX;
          columns.push([word, x, hullTop - 16, level]);
          if (level < 0.02) continue;
          ctx.save();
          ctx.translate(x, hullTop - 16);
          set(word, wide, level);
          ctx.restore();
        }
        const rows = (
          [
            ["ACTUAL", -0.5, 1],
            ["POTENTIAL", rise / 2, smooth((rise * R - 80) / 30)],
          ] as [string, number, number][]
        ).map(([word, y, level]) => {
          place(0, y, 0);
          return [word, oy, ctx.measureText(word).width, level] as [string, number, number, number];
        });
        const clearY =
          rows[1][3] > 0.02 ? smooth((Math.abs(rows[1][1] - rows[0][1]) - (rows[0][2] + rows[1][2]) / 2 - 8) / 18) : 1;
        for (const [word, y, wide, level] of rows) {
          if (level * axes * clearY < 0.02) continue;
          ctx.save();
          ctx.translate(hullLeft - 14, y);
          ctx.rotate(-Math.PI / 2);
          set(word, wide, axes * level * clearY);
          ctx.restore();
        }
        if (spaced) ctx.letterSpacing = "0px";
        ctx.textAlign = "left";
      }

      // The net of symbols.
      if (out > 0.02) {
        ctx.lineWidth = 0.8 * line;
        for (const [a, b, firm] of links) {
          const level = symInk[a] * symInk[b] * firm;
          if (level < 0.02) continue;
          ctx.strokeStyle = ink(0.7 * level);
          ctx.beginPath();
          ctx.moveTo(sx[a], sy[a]);
          ctx.lineTo(sx[b], sy[b]);
          ctx.stroke();
        }
      }

      // ── The lines ──
      // Each thing to the symbol it sits across from.
      ctx.lineWidth = 0.6 * line;
      if (cur.ts > 0.01) {
        for (let k = 0; k < S; k++) {
          if (cur.ts * symInk[k] < 0.01) continue;
          ctx.strokeStyle = ink(cur.ts * symInk[k]);
          ctx.beginPath();
          for (const i of ringOf[k]) if (thingInk[i] > 0.5) rule(i, tx[i], ty[i], sx[k], sy[k]);
          ctx.stroke();
        }
      }
      // The further things, each to a symbol: so many that they are a shade and not lines.
      if (cur.ets > 0.01 && moreWhole > 0) {
        ctx.lineWidth = 0.5 * line;
        for (let k = 0; k < S; k++) {
          if (symInk[k] < 0.02) continue;
          ctx.strokeStyle = ink(0.13 * cur.ets * symInk[k]);
          ctx.beginPath();
          for (let e = 0; e < moreWhole; e++) {
            if (extraHome[e] !== k || !exIn[e]) continue;
            ctx.moveTo(ex[e], ey[e]);
            ctx.lineTo(sx[k], sy[k]);
          }
          ctx.stroke();
        }
        ctx.lineWidth = 0.6 * line;
      }
      // Every thing to the idol.
      if (cur.td * idolIn > 0.01) {
        ctx.strokeStyle = ink(cur.td * idolIn);
        ctx.beginPath();
        for (let i = 0; i < T; i++) if (thingInk[i] > 0.5) rule(i + 1000, tx[i], ty[i], starX, starY);
        ctx.stroke();
      }
      // You to every thing.
      if (cur.yt * cur.you > 0.01) {
        ctx.strokeStyle = ink(0.62 * cur.yt * cur.you);
        ctx.beginPath();
        for (let i = 0; i < T; i++) if (thingInk[i] > 0.5) rule(i + 3000, storyX, storyY, tx[i], ty[i]);
        ctx.stroke();
      }
      // Every symbol to the ideal.
      ctx.lineWidth = 0.8 * line;
      if (cur.si * idealIn > 0.01) {
        for (let k = 0; k < S; k++) {
          if (symInk[k] < 0.02) continue;
          ctx.strokeStyle = ink(cur.si * idealIn * symInk[k]);
          ctx.beginPath();
          rule(k + 5000, sx[k], sy[k], idealX, idealY);
          ctx.stroke();
        }
      }
      // You to every symbol: dashed, since it is not seen.
      if (cur.ys * cur.you > 0.01) {
        ctx.setLineDash([1.6 * line, 2.8 * line]);
        for (let k = 0; k < S; k++) {
          if (symInk[k] < 0.02) continue;
          ctx.strokeStyle = ink(0.9 * cur.ys * cur.you * symInk[k]);
          ctx.beginPath();
          rule(k + 5100, storyX, storyY, sx[k], sy[k]);
          ctx.stroke();
        }
        ctx.setLineDash([]);
      }
      // Everyone to the symbols they hold. Each holds the first few there are of their own order, so a new one takes from the old.
      if (cur.cs > 0.01) {
        const present = Math.min(S, Math.ceil(cur.symbols - 0.02));
        ctx.lineWidth = 0.7 * line;
        for (let p = 0; p <= CROWD; p++) {
          const level = cur.cs * (p ? cur.crowd : cur.you);
          if (level < 0.02) continue;
          place(peopleX[p], YOU, 0);
          const fromX = ox;
          const fromY = oy;
          let held = 0;
          for (const k of taste[p]) {
            if (k >= present) continue;
            if (held++ >= HOLD) break;
            ctx.strokeStyle = ink(0.72 * level * symInk[k]);
            ctx.beginPath();
            rule(p * 40 + k + 6000, fromX, fromY, sx[k], sy[k]);
            ctx.stroke();
          }
        }
      }
      // The idol to the ideal; and to its own mark.
      ctx.lineWidth = line;
      if (cur.ds * idolIn > 0.01 && lit >= 0) {
        ctx.strokeStyle = ink(0.9 * cur.ds * idolIn * symInk[lit]);
        ctx.beginPath();
        rule(9002, starX, starY, sx[lit], sy[lit]);
        ctx.stroke();
      }
      // The middle to the four rooms.
      if (cur.spokes > 0.01) {
        ctx.strokeStyle = ink(0.85 * cur.spokes);
        ctx.beginPath();
        for (let q = 0; q < 4; q++) {
          if (q >= 2 && up < 0.05) continue;
          place(CENTRES[q][0] * out, CENTRES[q][1] * (q < 2 ? 1 : rise) * out, 0);
          rule(9010 + q, hubX, hubY, ox, oy);
        }
        ctx.stroke();
      }
      // A lit symbol to everything that carries it; and the thing the pointer is on to every symbol it carries.
      if (lit >= 0 && symInk[lit] > 0.02) {
        ctx.lineWidth = 0.8 * line;
        ctx.strokeStyle = ink(0.8 * symInk[lit]);
        ctx.beginPath();
        for (let i = 0; i < T; i++) if (carries[i * S + lit] && thingInk[i] > 0.5) rule(i + 2000, sx[lit], sy[lit], tx[i], ty[i]);
        ctx.stroke();
      }
      if (pointed >= 0) {
        ctx.lineWidth = 0.9 * line;
        ctx.strokeStyle = ink(0.85);
        ctx.beginPath();
        for (const k of things[pointed].carriers) if (symInk[k] > 0.5) rule(pointed * 9 + k + 7000, tx[pointed], ty[pointed], sx[k], sy[k]);
        ctx.stroke();
      }

      // ── The good going down. The main ways are dotted and drift slowly; and a
      // few arrows, each in its own time and never together, go the whole way
      // from the source, by one way or another, to you. ──
      const flow = smooth(cur.flow);
      if (flow > 0.02) {
        if (!still) {
          clock += dt;
          moving = true;
        }
        const head = (x: number, y: number, ux: number, uy: number, size: number, level: number) => {
          ctx.fillStyle = ink(level);
          ctx.beginPath();
          ctx.moveTo(x + ux * size, y + uy * size);
          ctx.lineTo(x - ux * size * 0.7 - uy * size * 0.8, y - uy * size * 0.7 + ux * size * 0.8);
          ctx.lineTo(x - ux * size * 0.7 + uy * size * 0.8, y - uy * size * 0.7 - ux * size * 0.8);
          ctx.closePath();
          ctx.fill();
        };
        const dotted = (x0: number, y0: number, x1: number, y1: number, level: number, over: boolean) => {
          if (level < 0.02) return;
          if (over) {
            // The line that was there gives way to it.
            ctx.globalCompositeOperation = "destination-out";
            ctx.lineWidth = 3 * line;
            ctx.strokeStyle = `rgba(0, 0, 0, ${clamp(level, 0, 1).toFixed(3)})`;
            ctx.beginPath();
            ctx.moveTo(x0, y0);
            ctx.lineTo(x1, y1);
            ctx.stroke();
            ctx.globalCompositeOperation = "source-over";
          }
          ctx.setLineDash([1.3 * line, 4.6 * line]);
          ctx.lineDashOffset = -clock * 6;
          ctx.lineWidth = 1.3 * line;
          ctx.strokeStyle = ink(0.85 * level);
          ctx.beginPath();
          ctx.moveTo(x0, y0);
          ctx.lineTo(x1, y1);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.lineDashOffset = 0;
        };
        // All of it goes through the three, and none of it through the rooms.
        for (let k = 0; k < 3; k++) {
          dotted(triadRim[k][0], triadRim[k][1], triadAt[k][0], triadAt[k][1], flow * sourceIn * triadIn, false);
        }
        dotted(storyX, storyY, youX, youY, flow * cur.you, false);

        // Narrative: from the three to the roof's four corners, down the box's four upright edges, and in to
        // story. The good has the two corners nearest the eye; the true and the beautiful one each, behind.
        const told = flow * mythIn * cur.you * out;
        const story: Point = [storyX, storyY];
        const you: Point = [youX, youY];
        const ways: Point[][] = [];
        let nx = -Infinity;
        let ny = 0;
        if (told > 0.02) {
          for (const x of [-1, 1]) {
            for (const z of [-DEPTH, DEPTH]) {
              place(x, roof, z);
              const high: Point = [ox, oy];
              place(x, -1, z);
              const low: Point = [ox, oy];
              const k = z > 0 ? 0 : x < 0 ? 1 : 2;
              dotted(triadAt[k][0], triadAt[k][1], high[0], high[1], told, false);
              dotted(high[0], high[1], low[0], low[1], told, false);
              dotted(low[0], low[1], storyX, storyY, told, false);
              ways.push([triadRim[k], triadAt[k], high, low, story, you]);
              if ((high[0] + low[0]) / 2 > nx) {
                nx = (high[0] + low[0]) / 2;
                ny = (high[1] + low[1]) / 2;
              }
            }
          }
        }
        // Two arrows to a way, each on its own clock.
        ways.push(...ways);
        // An arrow takes a long while to come down, and then the way is empty for a while.
        const size = 4.4 * unit;
        ways.forEach((way, j) => {
          const cycle = 1.5 + 1.2 * jot(j, 91);
          const took = 12 + 6 * jot(j, 93);
          const u = (clock / took + jot(j, 92) * cycle) % cycle;
          if (u >= 1) return;
          const lens: number[] = [];
          let total = 0;
          for (let n = 0; n + 1 < way.length; n++) {
            const d = Math.hypot(way[n + 1][0] - way[n][0], way[n + 1][1] - way[n][1]);
            lens.push(d);
            total += d;
          }
          let far = u * total;
          let n = 0;
          while (n < lens.length - 1 && far > lens[n]) {
            far -= lens[n];
            n++;
          }
          const len = lens[n] || 1;
          const f = clamp(far / len, 0, 1);
          head(
            mix(way[n][0], way[n + 1][0], f),
            mix(way[n][1], way[n + 1][1], f),
            (way[n + 1][0] - way[n][0]) / len,
            (way[n + 1][1] - way[n][1]) / len,
            size,
            flow * clamp(Math.min(u, 1 - u) * 16, 0, 1)
          );
        });
        // The columns' names stay clear of the ways that pass them.
        if (told > 0.02) {
          ctx.font = `700 12px ${family}`;
          if (spaced) ctx.letterSpacing = "1.6px";
          ctx.textBaseline = "alphabetic";
          ctx.textAlign = "center";
          for (const [word, x, y, level] of columns) {
            if (level < 0.02) continue;
            const wide = ctx.measureText(word).width;
            ctx.globalCompositeOperation = "destination-out";
            ctx.fillStyle = `rgba(0, 0, 0, ${clamp(told * level, 0, 1).toFixed(3)})`;
            ctx.fillRect(x - wide / 2 - 5, y - 12, wide + 10, 17);
            ctx.globalCompositeOperation = "source-over";
            ctx.fillStyle = ink(level);
            ctx.fillText(word, x, y);
          }
          ctx.textAlign = "left";
          if (spaced) ctx.letterSpacing = "0px";
        }
        // Narrative's name, up its right side.
        if (told * sided > 0.02) {
          ctx.save();
          ctx.translate(nx + 16, ny);
          ctx.rotate(-Math.PI / 2);
          ctx.font = `700 12px ${family}`;
          if (spaced) ctx.letterSpacing = "1.6px";
          ctx.textAlign = "center";
          ctx.textBaseline = "alphabetic";
          ctx.fillStyle = ink(told * sided);
          ctx.fillText("NARRATIVE", 0, 0);
          if (spaced) ctx.letterSpacing = "0px";
          ctx.restore();
          ctx.textAlign = "left";
        }
      }

      // ── Stuff as one cube, and symbols as one asterisk, the cube's four diagonals.
      // It is what the lower rooms hold before they are many; it is what the one
      // mark in the middle of the single cube is made of, with the two
      // tetrahedra; and it is what the nest takes back. ──
      /** A cube's corner, the cube turned so that one corner is toward the eye and its upright edges stay upright. */
      const turnedBy = (a: number) => (x: number, y: number, z: number) => {
        const x1 = (x - z) * Math.SQRT1_2;
        const z1 = (x + z) * Math.SQRT1_2;
        return [x1 * a, (y * 0.8165 - z1 * 0.57735) * a, (y * 0.57735 + z1 * 0.8165) * a];
      };
      const cornersOf = (at: Point, half: number) => {
        const turned = turnedBy(half);
        const pts: Point[] = [];
        for (let k = 0; k < 8; k++) {
          const [x, y, z] = turned(k & 1 ? 1 : -1, k & 2 ? 1 : -1, k & 4 ? 1 : -1);
          place(at[0] + x / squeeze, at[1] + y, z);
          pts.push([ox, oy]);
        }
        return pts;
      };
      // Round the one mark, other lines stop short; and round the star and the cube, in the one column.
      for (const [at, level] of [
        [[0, sunk], marked],
        [idealAt, col * out * up],
        [stuffAt, col * out],
      ] as [Point, number][]) {
        if (level < 0.02) continue;
        place(at[0], at[1], 0);
        ctx.globalAlpha = level;
        ctx.fillStyle = paper;
        ctx.beginPath();
        ctx.arc(ox, oy, SEED * 1.95 * R, 0, TAU);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
      // While they are one mark each, story is joined to both, and they to each other.
      const iconIn = (1 - smooth(cur.burst)) * out * apart;
      if (iconIn > 0.02) {
        ctx.lineWidth = 0.8 * line;
        ctx.strokeStyle = ink(0.75 * iconIn);
        ctx.beginPath();
        ctx.moveTo(stuffX, stuffY);
        ctx.lineTo(signX, signY);
        ctx.stroke();
        if (cur.you > 0.02) {
          ctx.strokeStyle = ink(0.8 * iconIn * cur.you);
          ctx.beginPath();
          ctx.moveTo(storyX, storyY);
          ctx.lineTo(stuffX, stuffY);
          ctx.stroke();
          // To the symbols it is dashed, while they stand apart from stuff.
          if (spread > 0.02) {
            ctx.strokeStyle = ink(0.8 * iconIn * cur.you * spread);
            ctx.setLineDash([1.6 * line, 2.8 * line]);
            ctx.beginPath();
            ctx.moveTo(storyX, storyY);
            ctx.lineTo(signX, signY);
            ctx.stroke();
            ctx.setLineDash([]);
          }
        }
      }
      ctx.lineJoin = "round";
      if (cubeIn > 0.02) {
        // Stuff: the cube, as its outline from wherever it is seen. As it bursts it swells and goes.
        const rim = outlineOf(cornersOf(stuffAt, ICON * (1 + 1.4 * burstStuff)));
        const trace = () => {
          ctx.beginPath();
          rim.forEach(([x, y], k) => (k ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
          ctx.closePath();
        };
        // Alone in its room it is white, and hides what is behind it. Holding the rest, it is only its edge.
        const whole = out * spread;
        if (whole > 0.02) {
          ctx.globalAlpha = cubeIn * whole;
          ctx.fillStyle = paper;
          trace();
          ctx.fill();
          shapes.push(rim);
          shapeInk = cubeIn * whole;
        }
        ctx.globalAlpha = cubeIn;
        ctx.lineWidth = 1.8 * line;
        ctx.strokeStyle = ink(0.95);
        trace();
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
      if (signIn > 0.02) {
        // Symbols: the lines within it, corner to far corner.
        const arms = cornersOf(signAt, ICON * (1 + 1.4 * burstSign));
        const alone = out * spread;
        if (alone > 0.02) {
          ctx.globalAlpha = signIn * alone;
          ctx.fillStyle = paper;
          ctx.beginPath();
          ctx.arc(signX, signY, ICON * 0.5 * R, 0, TAU);
          ctx.fill();
        }
        ctx.globalAlpha = signIn;
        ctx.lineCap = "butt";
        ctx.lineWidth = 1.6 * line;
        ctx.strokeStyle = ink(0.95);
        ctx.beginPath();
        for (let k = 0; k < 4; k++) {
          ctx.moveTo(arms[k][0], arms[k][1]);
          ctx.lineTo(arms[7 - k][0], arms[7 - k][1]);
        }
        ctx.stroke();
        ctx.lineCap = "round";
        ctx.globalAlpha = 1;
      }

      // ── Things ──
      // A thing is a small white cube, no two quite alike. Lit, it is solid, with its edges cut out of it.
      const pale = 1 - 0.8 * clamp(cur.pale, 0, 1);
      const lone = count > 0 && count <= 1.001;
      const isLit = (i: number) => i === pointed || (lone && i === 0) || (lit >= 0 && carries[i * S + lit] === 1);
      ctx.lineWidth = 1.1 * line;
      ctx.fillStyle = paper;
      ctx.strokeStyle = ink(0.95 * pale);
      ctx.beginPath();
      for (let i = 0; i < T; i++) {
        if (thingInk[i] < 0.999 || isLit(i)) continue;
        cubeRim(ctx, tx[i], ty[i], thingR * thingGirth[i], thingLean[i]);
        beads.push(tx[i], ty[i], thingR * thingGirth[i], 1, thingLean[i]);
      }
      ctx.fill();
      for (let i = 0; i < T; i++) {
        if (thingInk[i] < 0.999 || isLit(i)) continue;
        cubeFold(ctx, tx[i], ty[i], thingR * thingGirth[i], thingLean[i]);
      }
      ctx.stroke();
      // Whichever are on their way in or out, one by one.
      for (let i = 0; i < T; i++) {
        if (thingInk[i] < 0.02 || thingInk[i] >= 0.999 || isLit(i)) continue;
        const r = thingR * thingGirth[i] * mix(0.4, 1, thingInk[i]);
        ctx.globalAlpha = thingInk[i];
        ctx.beginPath();
        cubeRim(ctx, tx[i], ty[i], r, thingLean[i]);
        ctx.fill();
        cubeFold(ctx, tx[i], ty[i], r, thingLean[i]);
        ctx.stroke();
        beads.push(tx[i], ty[i], r, thingInk[i], thingLean[i]);
      }
      ctx.globalAlpha = 1;
      // The further things: smaller as there come to be more of them.
      if (moreAll > 0) {
        ctx.lineWidth = 0.6 * line;
        ctx.strokeStyle = ink(0.56 * out);
        ctx.beginPath();
        for (let e = 0; e < moreWhole; e++) if (exIn[e]) cubeRim(ctx, ex[e], ey[e], smallR * extraGirth[e], extraLean[e]);
        ctx.fill();
        if (smallR > 2) for (let e = 0; e < moreWhole; e++) if (exIn[e]) cubeFold(ctx, ex[e], ey[e], smallR * extraGirth[e], extraLean[e]);
        ctx.stroke();
        if (moreAll > moreWhole && exIn[moreWhole]) {
          ctx.globalAlpha = more - moreWhole;
          ctx.beginPath();
          cubeRim(ctx, ex[moreWhole], ey[moreWhole], smallR * extraGirth[moreWhole], extraLean[moreWhole]);
          ctx.fill();
          cubeFold(ctx, ex[moreWhole], ey[moreWhole], smallR * extraGirth[moreWhole], extraLean[moreWhole]);
          ctx.stroke();
          ctx.globalAlpha = 1;
        }
      }
      // The lit ones, over the rest.
      for (let i = 0; i < T; i++) {
        if (thingInk[i] < 0.02 || !isLit(i)) continue;
        const r = thingR * thingGirth[i] * (i === pointed || lone ? 1.5 : 1.18);
        ctx.fillStyle = ink(0.96 * thingInk[i]);
        ctx.beginPath();
        cubeRim(ctx, tx[i], ty[i], r, thingLean[i]);
        ctx.fill();
        ctx.strokeStyle = paper;
        ctx.lineWidth = 0.8 * line;
        ctx.beginPath();
        cubeFold(ctx, tx[i], ty[i], r * 0.92, thingLean[i]);
        ctx.stroke();
        beads.push(tx[i], ty[i], r, thingInk[i], thingLean[i]);
      }

      // ── The rooms' names. The lines stop short of them. ──
      if (titles.length) {
        ctx.textAlign = "left";
        for (const [word, x, y, level, wide] of titles) {
          ctx.textBaseline = "top";
          ctx.font = `700 ${big}px ${BOLD}`;
          if (spaced) ctx.letterSpacing = "-0.3px";
          ctx.globalCompositeOperation = "destination-out";
          ctx.fillStyle = `rgba(0, 0, 0, ${clamp(level, 0, 1).toFixed(3)})`;
          ctx.fillRect(x - 4, y - 3, wide + 8, big + 5);
          ctx.globalCompositeOperation = "source-over";
          ctx.fillStyle = ink(level);
          ctx.fillText(word, x, y);
          if (spaced) ctx.letterSpacing = "0px";
        }
        ctx.textBaseline = "middle";
      }

      // ── Symbols: each is its name on a plate, and nothing else. Lit, the plate is black. ──
      {
        const size = clamp(R * 0.036, 8.5, 12);
        const font = `700 ${size.toFixed(2)}px ${family}`;
        ctx.font = font;
        if (spaced) ctx.letterSpacing = "0.4px";
        if (font !== nameFor) {
          for (let k = 0; k < S; k++) nameWide[k] = ctx.measureText(symbolNames[k]).width;
          nameFor = font;
        }
        ctx.textBaseline = "middle";
        ctx.textAlign = "center";
        const tall = size * 0.7 + 3;
        ctx.lineJoin = "miter";
        for (let k = 0; k < S; k++) {
          const amount = symInk[k];
          symRound[k] = 0;
          if (amount < 0.02) continue;
          const w = nameWide[k] + 10;
          const x = sx[k] - w / 2;
          const y = sy[k] - tall;
          symRound[k] = Math.max(w * 0.4, tall);
          plates.push(x, y, w, 2 * tall, amount);
          ctx.globalCompositeOperation = "destination-out";
          ctx.fillStyle = `rgba(0, 0, 0, ${clamp(amount, 0, 1).toFixed(3)})`;
          ctx.fillRect(x, y, w, 2 * tall);
          ctx.globalCompositeOperation = "source-over";
          if (k === lit) {
            ctx.fillStyle = ink(amount);
            ctx.fillRect(x, y, w, 2 * tall);
            ctx.fillStyle = paper;
          } else {
            ctx.lineWidth = 0.9 * line;
            ctx.strokeStyle = ink(0.9 * amount);
            ctx.strokeRect(x, y, w, 2 * tall);
            ctx.fillStyle = ink(amount);
          }
          ctx.fillText(symbolNames[k], sx[k], sy[k] + 0.5);
        }
        ctx.lineJoin = "round";
        ctx.textAlign = "left";
        if (spaced) ctx.letterSpacing = "0px";
      }

      // ── The idol and the ideal: a tetrahedron each. The idol's points down
      // and is solid; the ideal's points up and is only its edges. In the one
      // mark, and in the one column, they are the two that fit in one cube seen
      // corner on, and both are only their edges, so that what is inside shows. ──
      const capSize = clamp(R * 0.0335, 8, 11.5);
      const capInk = smooth((R - 120) / 40);
      const FACES = [[0, 1, 2], [0, 2, 3], [0, 3, 1], [1, 2, 3]];
      const EDGES = [[0, 1], [0, 2], [0, 3], [1, 2], [2, 3], [3, 1]];
      const TONES = [1, 0.62, 0.34, 0.8];
      /** One tetrahedron: how solid it is, how heavy its edges, and how much it hides what is behind it. */
      const solid = (cx0: number, cy0: number, cz0: number, corners: number[][], level: number, full: number, weight: number, hides: number) => {
        const at: number[][] = [];
        for (const [x, y, z] of corners) {
          place(cx0 + x / squeeze, cy0 + y, cz0 + z);
          at.push([ox, oy, od]);
        }
        place(cx0, cy0, cz0);
        const mid = od;
        const near = FACES.map((f) => (at[f[0]][2] + at[f[1]][2] + at[f[2]][2]) / 3 > mid);
        ctx.lineJoin = "round";
        if (hides > 0.02) {
          ctx.globalAlpha = level * hides;
          ctx.fillStyle = paper;
          ctx.beginPath();
          outlineOf(at.map((p) => [p[0], p[1]] as Point)).forEach(([x, y], k) => (k ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
          ctx.closePath();
          ctx.fill();
        }
        if (full > 0.02) {
          ctx.globalAlpha = level * full;
          FACES.forEach((f, k) => {
            if (!near[k]) return;
            ctx.fillStyle = ink(TONES[k]);
            ctx.beginPath();
            ctx.moveTo(at[f[0]][0], at[f[0]][1]);
            ctx.lineTo(at[f[1]][0], at[f[1]][1]);
            ctx.lineTo(at[f[2]][0], at[f[2]][1]);
            ctx.closePath();
            ctx.fill();
          });
        }
        if (full < 0.98) {
          // The edges that are behind, faintly.
          ctx.globalAlpha = level * (1 - full);
          ctx.lineWidth = 0.6 * weight * line;
          ctx.strokeStyle = ink(0.5);
          ctx.beginPath();
          for (const [a, b] of EDGES) {
            ctx.moveTo(at[a][0], at[a][1]);
            ctx.lineTo(at[b][0], at[b][1]);
          }
          ctx.stroke();
        }
        ctx.globalAlpha = level;
        ctx.lineWidth = 1.4 * weight * line;
        ctx.strokeStyle = ink(0.95);
        ctx.beginPath();
        FACES.forEach((f, k) => {
          if (!near[k]) return;
          ctx.moveTo(at[f[0]][0], at[f[0]][1]);
          ctx.lineTo(at[f[1]][0], at[f[1]][1]);
          ctx.lineTo(at[f[2]][0], at[f[2]][1]);
          ctx.closePath();
        });
        ctx.stroke();
        ctx.globalAlpha = 1;
      };
      /** The corners of a tetrahedron stood on its base, or on its point; turned about its upright, and tipped back. */
      const upright = (r: number, way: number, turn = 0, tip = 0) => {
        const corners = [[0, r * way, 0]];
        for (let j = 0; j < 3; j++) {
          const t = Math.PI / 2 + turn + (j * TAU) / 3;
          corners.push([Math.cos(t) * r * 0.943, (-r / 3) * way, Math.sin(t) * r * 0.943]);
        }
        const c = Math.cos(tip);
        const s = Math.sin(tip);
        return corners.map(([x, y, z]) => [x, y * c + z * s, -y * s + z * c]);
      };
      // Each is the same thing in its room, in the star and in the mark: it only turns, and is as large as the cube needs.
      const SQ3 = Math.sqrt(3);
      const idolShown = Math.max(idolIn, marked, col * cur.idol);
      const idealShown = Math.max(idealIn, marked, col * cur.ideal);
      const idolTurn = Math.max(gather, col);
      const idealTurn = idolTurn;
      // The idol is the ideal turned inside out: every point of the one has its opposite in the other.
      // Its corners are put in the order that turns its white side to the front.
      const idolCorners = ((c) => [c[0], c[3], c[1], c[2]])(
        upright(mix(SOLID * mix(0.5, 1, idolShown), SEED * SQ3, idolTurn), -1, Math.PI / 3, TIP * idolTurn)
      );
      const idealCorners = upright(mix(SOLID * mix(0.5, 1, idealShown), SEED * SQ3, idealTurn), 1, 0, TIP * idealTurn);
      // And each point is joined to its opposite: four lines, which cross midway between the two.
      const tied = cur.di * idolIn * idealIn;
      if (tied > 0.01) {
        ctx.lineWidth = line;
        ctx.strokeStyle = ink(0.85 * tied);
        ctx.beginPath();
        [0, 3, 1, 2].forEach((other, k) => {
          const [ax, ay, az] = idealCorners[k];
          place(idealAt[0] + ax / squeeze, idealAt[1] + ay, az);
          const fromX = ox;
          const fromY = oy;
          const [bx, by, bz] = idolCorners[other];
          place(idolAt[0] + bx / squeeze, idolAt[1] + by, bz);
          rule(9001 + k, fromX, fromY, ox, oy);
        });
        ctx.stroke();
      }
      if (idolShown > 0.02) {
        solid(
          idolAt[0],
          idolAt[1],
          0,
          idolCorners,
          idolShown,
          1 - idolTurn,
          mix(1, 0.8, idolTurn),
          1 - idolTurn
        );
      }
      if (idealShown > 0.02) {
        solid(
          idealAt[0],
          idealAt[1],
          0,
          idealCorners,
          idealShown,
          0,
          mix(1, 0.8, idealTurn),
          1 - idealTurn
        );
      }
      // Who the idol is, and what the ideal is: over them, while they stand in their own rooms.
      if (capInk > 0.02) {
        ctx.font = `${capSize.toFixed(2)}px ${family}`;
        if (spaced) ctx.letterSpacing = "0.18px";
        ctx.textAlign = "center";
        ctx.textBaseline = "alphabetic";
        const caps: [string, number, number][] = [
          [idol.toUpperCase(), CENTRES[2][0], idolIn * cur.hoops * (1 - smooth(cur.column * 3))],
          [ideal.toUpperCase(), CENTRES[3][0], idealIn * (1 - smooth(cur.column * 3))],
        ];
        for (const [word, x, level] of caps) {
          if (level * capInk < 0.02) continue;
          place(x * out, (AT + HOOP * 1.34) * rise * out, 0);
          const wide = ctx.measureText(word).width;
          ctx.globalCompositeOperation = "destination-out";
          ctx.fillStyle = `rgba(0, 0, 0, ${clamp(level * capInk, 0, 1).toFixed(3)})`;
          ctx.fillRect(ox - wide / 2 - 4, oy - 9 - capSize, wide + 8, capSize + 5);
          ctx.globalCompositeOperation = "source-over";
          ctx.fillStyle = ink(0.9 * level * capInk);
          ctx.fillText(word, ox, oy - 8);
        }
        if (spaced) ctx.letterSpacing = "0px";
        ctx.textAlign = "left";
      }

      // ── The good. Rays in order, with nothing in the middle of them: the
      // middle is a hole, and nothing of the good is drawn in it. Risen, it has wheels
      // of glass round it, each wider than the last, until they are round
      // whoever is looking. In the star, and in the one mark, it is small, and
      // innermost. ──
      // Its lines down to the three, theirs to the roof, and one from story down to you: all dotted while the good runs.
      ctx.lineWidth = line;
      /** The roof's four corners on the page, and which of the three each is under: the good has the two nearest the eye. */
      const roofAt: [number, number, number][] = [];
      for (const x of [-1, 1]) {
        for (const z of [-DEPTH, DEPTH]) {
          place(x, roof, z);
          roofAt.push([ox, oy, z > 0 ? 0 : x < 0 ? 1 : 2]);
        }
      }
      for (const [x0, y0, x1, y1, level] of [
        // Nothing comes from the source but through the three; and from them it goes to the roof's corners, round the outside.
        ...triadAt.map(([x, y], k) => [x, y, triadRim[k][0], triadRim[k][1], sourceIn * triadIn * (1 - flow)]),
        ...roofAt.map(([x, y, k]) => [triadAt[k][0], triadAt[k][1], x, y, triadIn * out * (1 - flow)]),
        [storyX, storyY, youX, youY, cur.you * (1 - flow)],
      ]) {
        if (level < 0.02) continue;
        ctx.strokeStyle = ink(0.85 * level);
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y1);
        ctx.stroke();
      }
      /** A point as the eye has it, before it is put on the page: across, up, and toward the eye. */
      const eye = (x: number, y: number, z: number) => {
        const xs = x * squeeze;
        const x1 = xs * cosY + z * sinY;
        const z1 = -xs * sinY + z * cosY;
        return [x1, y * cosT - z1 * sinT, y * sinT + z1 * cosT];
      };
      const NEAR = CAMERA - 0.4;
      /** A round in space, cut off wherever it comes too near the eye, or goes behind it. */
      const thread = (points: number[][]) => {
        const n = points.length;
        // Whether the pen is still down where the last piece ended.
        let joined = false;
        for (let i = 0; i < n; i++) {
          let a = points[i];
          let b = points[(i + 1) % n];
          if (a[2] > NEAR && b[2] > NEAR) {
            joined = false;
            continue;
          }
          let cut = false;
          if (a[2] > NEAR) {
            const t = (NEAR - b[2]) / (a[2] - b[2]);
            a = [mix(b[0], a[0], t), mix(b[1], a[1], t), NEAR];
            joined = false;
          } else if (b[2] > NEAR) {
            const t = (NEAR - a[2]) / (b[2] - a[2]);
            b = [mix(a[0], b[0], t), mix(a[1], b[1], t), NEAR];
            cut = true;
          }
          if (!joined) {
            const sa = CAMERA / (CAMERA - a[2]);
            ctx.moveTo(cx + a[0] * R * sa, cy - a[1] * R * sa);
          }
          const sb = CAMERA / (CAMERA - b[2]);
          ctx.lineTo(cx + b[0] * R * sb, cy - b[1] * R * sb);
          joined = !cut;
        }
      };
      const POINTS = 16;
      /** How many rays are in the fullest ring of the glory. */
      const RAYS = 144;
      const good = (gx: number, gy: number, r0: number, reach: number, level: number, wheels: number) => {
        place(gx, gy, 0);
        const px0 = ox;
        const py0 = oy;
        // Its middle is an absence: nothing of it is drawn there, and whatever is behind shows through.
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, width, height);
        ctx.arc(px0, py0, r0 * R * 0.94, 0, TAU);
        ctx.clip("evenodd");
        ctx.globalAlpha = level;
        ctx.lineCap = "butt";
        ctx.lineWidth = 0.7 * line;
        ctx.strokeStyle = ink(0.85);
        ctx.beginPath();
        // In order, as a glory is: sixteen points, a greater and a lesser by
        // turns, each a rank of rays stepping down either side of its longest.
        // There are three such rings, each square to the other two: one faces
        // out of the box, one faces along it and one lies flat. So from in
        // front, from the side or from above it is one whole glory with a
        // cross through it, and between, three rings turning in one another.
        for (let ring = 0; ring < 3; ring++) {
          // The one that faces out is the fullest; the other two have a third as many, so that edge on they are a clean cross.
          const count = ring ? RAYS / 3 : RAYS;
          for (let k = 0; k < count; k++) {
            const about = (k / count) * TAU;
            const point = (about / TAU) * POINTS;
            const off = Math.abs(point - Math.round(point)) * 2;
            const height = Math.round(point) % 2 ? 0.62 : 1;
            const r1 = r0 + reach * (0.2 + 1.1 * height * (1 - off));
            const a = Math.sin(about);
            const b = Math.cos(about);
            const dx = ring === 1 ? 0 : a;
            const dy = ring === 2 ? 0 : b;
            const dz = ring === 0 ? 0 : ring === 1 ? a : b;
            place(gx + (dx * r0) / squeeze, gy + dy * r0, dz * r0);
            ctx.moveTo(ox, oy);
            place(gx + (dx * r1) / squeeze, gy + dy * r1, dz * r1);
            ctx.lineTo(ox, oy);
          }
        }
        ctx.stroke();
        ctx.lineCap = "round";
        ctx.globalAlpha = 1;
        if (wheels < 0.02) {
          ctx.restore();
          return;
        }
        if (wheels < 0.02) return;

        // The wheels. They are not seen themselves, only what the nearer of
        // them do to whatever is behind them, and the faintest edge. Each is
        // wider than the one within it and fainter, and the widest are round
        // the eye itself: there is no getting outside them.
        const grown = mix(0.35, 1, smooth(wheels));
        const span = 0.86 * R;
        const bx0 = Math.max(0, Math.floor(px0 - span));
        const by0 = Math.max(0, Math.floor(py0 - span));
        const bw = Math.min(width, Math.ceil(px0 + span)) - bx0;
        const bh = Math.min(height, Math.ceil(py0 + span)) - by0;
        const lens = bw > 2 && bh > 2;
        if (lens) {
          spare.setTransform(1, 0, 0, 1, 0, 0);
          spare.globalCompositeOperation = "copy";
          spare.drawImage(sheet, 0, 0);
          spare.globalCompositeOperation = "source-over";
        }
        const WHEELS = 13;
        const flat = ([x, y, z]: number[]): Point => {
          const sc = CAMERA / (CAMERA - z);
          return [cx + x * R * sc, cy - y * R * sc];
        };
        /** The glass between a wheel's two rims, as much of it as is in front of the eye. */
        const band = (outer: number[][], inner: number[][]) => {
          const n = outer.length;
          const front = (k: number) => outer[k][2] < NEAR && inner[k][2] < NEAR;
          ctx.beginPath();
          let from = -1;
          for (let k = 0; k < n; k++) {
            if (!front(k)) {
              from = k;
              break;
            }
          }
          if (from < 0) {
            // All of it is in front: the one rim, and the other within it.
            for (const rim of [outer, inner]) {
              rim.forEach((point, k) => {
                const [x, y] = flat(point);
                if (k) ctx.lineTo(x, y);
                else ctx.moveTo(x, y);
              });
              ctx.closePath();
            }
            return;
          }
          // Some of it is behind the eye: it is round whoever is looking. Each stretch in front is its own piece.
          let run: number[] = [];
          const shut = () => {
            if (run.length > 1) {
              run.forEach((k, at) => {
                const [x, y] = flat(outer[k]);
                if (at) ctx.lineTo(x, y);
                else ctx.moveTo(x, y);
              });
              for (let at = run.length - 1; at >= 0; at--) {
                const [x, y] = flat(inner[run[at]]);
                ctx.lineTo(x, y);
              }
              ctx.closePath();
            }
            run = [];
          };
          for (let step = 1; step <= n; step++) {
            const k = (from + step) % n;
            if (front(k)) run.push(k);
            else shut();
          }
          shut();
        };
        for (let w = 0; w < WHEELS; w++) {
          // Each is wider than the last by more than a third, and as much thicker; the last two are wider than it is from here to the eye.
          const far = 0.2 * Math.pow(1.38, w) * (1 + 0.1 * (jot(w, 81) - 0.5)) * grown;
          const thick = far * (0.08 + 0.09 * jot(w, 82));
          // The wider, the fainter; but never gone.
          const faint = (0.036 + 0.05 / (1 + far / 1.2)) * wheels;
          const glass = (0.012 + 0.011 / (1 + far / 1.5)) * wheels;
          // Which way the wheel's axle points; and two directions across it.
          const pitchOf = (jot(w, 83) - 0.5) * 2.6;
          const yawOf = jot(w, 84) * TAU;
          const nx = Math.cos(pitchOf) * Math.cos(yawOf);
          const ny = Math.sin(pitchOf);
          const nz = Math.cos(pitchOf) * Math.sin(yawOf);
          const h0 = Math.hypot(nz, nx) || 1;
          const ux = nz / h0;
          const uz = -nx / h0;
          const vx = ny * uz;
          const vy = nz * ux - nx * uz;
          const vz = -ny * ux;
          const SEG = far < 1.2 ? 56 : far < 4 ? 128 : 220;
          const rimOf = (r: number) => {
            const pts: number[][] = [];
            for (let n = 0; n < SEG; n++) {
              const t = (n / SEG) * TAU;
              const c = Math.cos(t) * r;
              const d = Math.sin(t) * r;
              pts.push(eye(gx + (ux * c + vx * d) / squeeze, gy + vy * d, uz * c + vz * d));
            }
            return pts;
          };
          const outer = rimOf(far + thick);
          const inner = rimOf(far);
          if (lens && far < 0.7) {
            ctx.save();
            band(outer, inner);
            ctx.clip("evenodd");
            ctx.clearRect(bx0, by0, bw, bh);
            // What is behind it is seen larger, or smaller, about the middle: so a ray through it is still one line.
            const bend = 1 + (w % 2 ? -1 : 1) * (0.05 + 0.07 * jot(w, 85)) * wheels;
            ctx.translate(px0, py0);
            ctx.scale(bend, bend);
            ctx.translate(-px0, -py0);
            ctx.drawImage(scratch, bx0 * dpr, by0 * dpr, bw * dpr, bh * dpr, bx0, by0, bw, bh);
            ctx.restore();
          }
          ctx.fillStyle = ink(glass);
          band(outer, inner);
          ctx.fill("evenodd");
          ctx.lineWidth = 0.6 * line;
          ctx.strokeStyle = ink(faint);
          ctx.beginPath();
          thread(outer);
          thread(inner);
          ctx.stroke();
        }
        ctx.restore();
      };
      /** As small as it is in the star and in the one mark: it fits inside the ideal. */
      const R0M = SEED * 0.27;
      const REACHM = SEED * 0.36;
      if (marked > 0.02) good(0, sunk, R0M, REACHM, marked, 0);
      if (risen > 0.02) {
        good(goodAt[0], goodAt[1], goodR, mix(GLORY * risen, REACHM, within), Math.min(1, risen * 2.5), sourceIn);
      }
      const dotIn = Math.max(cur.you, marked);

      // ── The points outside the box, and the others like you. Myth and story
      // are a ring and a name; you are a dot. ──
      const node = (x: number, y: number, r: number, level: number) => {
        ctx.globalAlpha = level;
        ctx.fillStyle = paper;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, TAU);
        ctx.fill();
        ctx.strokeStyle = ink(1);
        ctx.lineWidth = 1.3 * line;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, TAU);
        ctx.stroke();
        ctx.globalAlpha = 1;
      };
      const nodeR = clamp(NODE * R, 5, 9);
      if (cur.crowd > 0.02) {
        for (let p = 1; p <= CROWD; p++) {
          place(peopleX[p], YOU, 0);
          node(ox, oy, clamp(OTHER * R, 3.2, 6), cur.crowd);
        }
      }
      ctx.font = `10px ${family}`;
      if (spaced) ctx.letterSpacing = "1.3px";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      if (dotIn > 0.02) {
        // You: a dot.
        const r = nodeR * 0.72;
        ctx.globalAlpha = dotIn;
        ctx.fillStyle = paper;
        ctx.beginPath();
        ctx.arc(youX, youY, r + 2.2 * unit, 0, TAU);
        ctx.fill();
        ctx.fillStyle = ink(1);
        ctx.beginPath();
        ctx.arc(youX, youY, r, 0, TAU);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
      /** Which way is on from one point to the next: a name is set beyond the last, however the map is turned. */
      const onward = (x0: number, y0: number, x1: number, y1: number, down: number) => {
        const d = Math.hypot(x1 - x0, y1 - y0);
        return d > 2 ? [(x1 - x0) / d, (y1 - y0) / d] : [0, down];
      };
      if (cur.you > 0.02) {
        const [ux, uy] = onward(storyX, storyY, youX, youY, 1);
        ctx.fillStyle = ink(0.92 * cur.you);
        ctx.fillText("YOU", youX + ux * (nodeR + 13), youY + uy * (nodeR + 13) + 0.5);
      }
      // Story: between the box and you.
      for (const [word, x, y, level] of [["STORY", storyX, storyY, cur.you]] as [string, number, number, number][]) {
        if (level < 0.02) continue;
        node(x, y, nodeR * 0.62, level);
        ctx.textAlign = "left";
        ctx.fillStyle = ink(0.92 * level);
        ctx.fillText(word, x + nodeR * 0.62 + 8, y + 10);
        ctx.textAlign = "center";
      }
      // The good, the true and the beautiful: each named on the side it stands.
      if (triadIn > 0.02) {
        TRIAD.forEach(([word], k) => {
          const [x, y] = triadAt[k];
          node(x, y, nodeR * 0.62, triadIn);
          const side = x < (triadAt[0][0] + triadAt[1][0] + triadAt[2][0]) / 3 - 6 ? -1 : 1;
          ctx.textAlign = side < 0 ? "right" : "left";
          ctx.fillStyle = ink(0.92 * triadIn);
          ctx.fillText(word, x + side * (nodeR * 0.62 + 8), y + 0.5);
        });
        ctx.textAlign = "center";
        // Myth is the lines between them, and is named in the middle of them.
        ctx.fillStyle = ink(0.92 * triadIn);
        ctx.fillText(
          "MYTH",
          (triadAt[0][0] + triadAt[1][0] + triadAt[2][0]) / 3,
          (triadAt[0][1] + triadAt[1][1] + triadAt[2][1]) / 3 + 0.5
        );
      }
      // The choice, on the cube before it splits: across, or up.
      forkUp = forkAcross = null;
      if (cur.fork > 0.02) {
        place(0, -0.5, 0);
        const midX = ox;
        const midY = oy;
        const reach = 15;
        const arrow = (x: number, y: number, dx: number, dy: number) => {
          ctx.moveTo(x, y);
          ctx.lineTo(x + dx * reach, y + dy * reach);
          for (const side of [-1, 1]) {
            ctx.moveTo(x + dx * reach, y + dy * reach);
            ctx.lineTo(x + dx * (reach - 5) - dy * side * 4, y + dy * (reach - 5) + dx * side * 4);
          }
        };
        ctx.strokeStyle = ink(0.9 * clamp(cur.fork, 0, 1));
        ctx.lineWidth = 1.3 * line;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.beginPath();
        arrow(hullRight + 14, midY, 1, 0);
        arrow(midX, hullTop - 14, 0, -1);
        ctx.stroke();
        ctx.lineCap = "butt";
        if (cur.fork > 0.5) {
          forkAcross = [hullRight + 14 + reach / 2, midY];
          forkUp = [midX, hullTop - 14 - reach / 2];
        }
      }
      if (sourceIn > 0.02) {
        const [ux, uy] = onward(mythX, mythY, sourceX, sourceY, -1);
        const far = GLORY * 1.5 * R * risen + 12;
        ctx.fillStyle = ink(0.92 * sourceIn);
        ctx.fillText("SOURCE OF GOOD", sourceX + ux * far, sourceY + uy * far);
      }
      if (spaced) ctx.letterSpacing = "0px";
      ctx.textAlign = "left";

      // ── The two counts, set large in the middle of their rounds. ──
      if (cur.tally > 0.02) {
        const counts = [Math.round(Math.min(count, T)) + moreWhole, Math.min(S, Math.round(cur.symbols))];
        ctx.textAlign = "center";
        ctx.textBaseline = "alphabetic";
        for (let q = 0; q < 2; q++) {
          place(CENTRES[q][0] * out, CENTRES[q][1] * out + sunk, 0);
          const word = counts[q].toLocaleString("en-US");
          const size = 0.15 * R * Math.min(1, 2.5 / word.length);
          const plate = 0.136 * R;
          ctx.globalCompositeOperation = "destination-out";
          ctx.fillStyle = `rgba(0, 0, 0, ${clamp(cur.tally, 0, 1).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(ox, oy, plate, 0, TAU);
          ctx.fill();
          ctx.globalCompositeOperation = "source-over";
          rounds.push(ox, oy, plate, cur.tally);
          ctx.font = `700 ${size.toFixed(1)}px ${BOLD}`;
          if (spaced) ctx.letterSpacing = `${(-0.03 * size).toFixed(2)}px`;
          ctx.fillStyle = ink(cur.tally);
          ctx.fillText(word, ox, oy + size * 0.36);
        }
        if (spaced) ctx.letterSpacing = "0px";
        ctx.textAlign = "left";
      }

      // ── The notes' numbers. On the whole map all of them; in a note, its own. ──
      markR = clamp(0.026 * R, 6.5, 10);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = `${Math.round(markR * 1.22)}px ${family}`;
      for (let n = 0; n < NOTES.length; n++) {
        const [wx, wy] = NOTES[n].at;
        const high = wy > 0.02;
        const level = (n === noteNow ? 1 : cur.marks) * out * (high ? up : 1);
        place(wx, high ? wy * rise : wy, 0);
        markX[n] = ox;
        markY[n] = oy;
        markInk[n] = level;
        if (level < 0.02) continue;
        const r = markR * (overview && hovered === n ? 1.22 : 1);
        ctx.globalAlpha = level;
        ctx.fillStyle = paper;
        ctx.beginPath();
        ctx.arc(ox, oy, r + 2.2, 0, TAU);
        ctx.fill();
        ctx.fillStyle = ink(1);
        ctx.beginPath();
        ctx.arc(ox, oy, r, 0, TAU);
        ctx.fill();
        ctx.fillStyle = paper;
        ctx.fillText(String(n + 1), ox, oy + 0.5);
        ctx.globalAlpha = 1;
        rounds.push(ox, oy, r + 2.2, level);
      }
      ctx.textAlign = "left";

      // The name of the thing the pointer is on.
      if (pointed >= 0 && thingInk[pointed] > 0.5) {
        const word = things[pointed].name;
        ctx.font = `10px ${family}`;
        const w = ctx.measureText(word).width;
        const off = thingR * 1.6 + 6;
        const x = tx[pointed] + off + w > width - 8 ? tx[pointed] - off - w : tx[pointed] + off;
        const y = ty[pointed] + 0.5;
        plates.push(x - 4, y - 9, w + 8, 18, 1);
        ctx.globalCompositeOperation = "destination-out";
        ctx.fillStyle = "#000";
        ctx.fillRect(x - 4, y - 9, w + 8, 18);
        ctx.globalCompositeOperation = "source-over";
        ctx.textBaseline = "middle";
        ctx.fillStyle = ink(0.96);
        ctx.fillText(word, x, y);
      }

      // ── The page itself: paper, and the sky seen through the four rooms ──
      view.setTransform(dpr, 0, 0, dpr, 0, 0);
      view.globalCompositeOperation = "source-over";
      view.globalAlpha = 1;
      view.fillStyle = paperTone;
      view.fillRect(0, 0, width, height);
      night.setTransform(dpr, 0, 0, dpr, 0, 0);
      night.globalCompositeOperation = "source-over";
      night.globalAlpha = 1;
      night.fillStyle = "#000";
      night.fillRect(0, 0, width, height);
      const path = (pen: CanvasRenderingContext2D, points: Point[]) => {
        pen.beginPath();
        points.forEach(([x, y], k) => (k ? pen.lineTo(x, y) : pen.moveTo(x, y)));
        pen.closePath();
      };
      // A tone on the page, and whether ink over it is to be white.
      const trace = (points: Point[], tone: string, dark: boolean, level = 1) => {
        view.globalAlpha = level;
        view.fillStyle = tone;
        path(view, points);
        view.fill();
        view.globalAlpha = 1;
        night.globalAlpha = level;
        night.fillStyle = dark ? "#fff" : "#000";
        path(night, points);
        night.fill();
        night.globalAlpha = 1;
      };
      // The sky stays where it is on the page, behind the box: every room is a window on the same one.
      const sky = (which: number, hull: Point[], level: number, dx = 0, dy = 0) => {
        const image = skies[which];
        if (level < 0.004 || !image.complete || !image.naturalWidth) return;
        const h = SKY_TALL * R;
        const w = (h * image.naturalWidth) / image.naturalHeight;
        view.save();
        path(view, hull);
        view.clip();
        view.globalAlpha = level;
        view.drawImage(image, cx - w / 2 + dx * R, cy - h / 2 + dy * R, w, h);
        view.restore();
      };
      const wall = (ax: number, az: number, bx: number, bz: number, y0: number, y1: number): Point[] => {
        const points: Point[] = [];
        for (const [x, y, z] of [[ax, y0, az], [bx, y0, bz], [bx, y1, bz], [ax, y1, az]]) {
          place(x, y, z);
          points.push([ox, oy]);
        }
        return points;
      };
      // Four rooms. Whichever is further from the eye goes down first, so the nearer hides what it covers.
      const rooms: { q: number; side: number; depth: number }[] = [];
      for (let q = 0; q < 4; q++) {
        if (q >= 2 && !storeyed) continue;
        const [x0, x1, y0, y1] = roomBox(q);
        place((x0 + x1) / 2, (y0 + y1) / 2, 0);
        rooms.push({ q, side: SIDE[q], depth: od });
      }
      rooms.sort((a, b) => a.depth - b.depth);
      const present: Point[] = [];
      for (const { q, side } of rooms) {
        const [x0, x1, y0, y1, zh] = roomBox(q);
        const corners: Point[] = [];
        for (const x of [x0, x1]) {
          for (const y of [y0, y1]) {
            for (const z of [-zh, zh]) {
              place(x, y, z);
              corners.push([ox, oy]);
              present.push([ox, oy]);
            }
          }
        }
        const hull = outlineOf(corners);
        // Until the box comes apart it is all one sky. Then each room has its
        // own: the things' as it is, the symbols' in colours, the idol's
        // black, and the ideal's pure white. And when the two columns come
        // together, each storey is one room under the conscious side's sky.
        trace(hull, paperTone, false);
        if (q < 2 || apart < 0.996) sky(0, hull, 1);
        if (q === 1) sky(1, hull, apart * spread);
        if (q === 3) {
          trace(hull, paperTone, false, apart);
          sky(3, hull, apart);
        }
        const dusk = q === 2 ? apart : q === 3 ? apart * col : 0;
        if (dusk > 0.004) {
          trace(hull, NIGHT, true, dusk);
          // Moved across, so that this room too looks out on a great cloud and not on the gap beside one.
          sky(2, hull, dusk, -0.62, 0.6);
        }
        // The upper rooms each carry a few thin bars of the other's tone at
        // their foot, round the walls that show, giving out as they rise.
        if (q >= 2 && apart > 0.004) {
          const walls: number[][] = [];
          for (const end of [-1, 1]) if (shows(0, 0, end)) walls.push([0, end * zh, side, end * zh]);
          if (shows(side, 0, 0)) walls.push([side, -zh, side, zh]);
          const pitch = (y1 * 0.11) / 3;
          for (let b = 0; b < 3; b++) {
            const thick = pitch * mix(0.42, 0.1, b / 2);
            const from = pitch * (b + 0.35);
            for (const [ax, az, bx, bz] of walls) {
              const bar = wall(ax, az, bx, bz, from, from + thick);
              if (q === 3) trace(bar, DARK, true, apart * spread);
              if (dusk > 0.004) trace(bar, paperTone, false, dusk);
            }
          }
        }
      }
      // Light from above: the roof a little lighter, the end wall a little darker, so that it is a box.
      if (shows(0, 1, 0)) {
        view.fillStyle = "rgba(255, 255, 255, 0.2)";
        path(view, wall(-1, -DEPTH, 1, -DEPTH, roof, roof).slice(0, 2).concat(wall(1, DEPTH, -1, DEPTH, roof, roof).slice(0, 2)));
        view.fill();
      }
      for (const end of [-1, 1]) {
        if (!shows(end, 0, 0)) continue;
        view.fillStyle = "rgba(0, 0, 0, 0.2)";
        path(view, wall(end, -DEPTH, end, DEPTH, -1, roof));
        view.fill();
      }
      // The specks over the page stop at the box.
      if (grain && present.length) {
        const spots = outlineOf(present).map(([x, y]) => `${(x + grainX).toFixed(1)}px ${(y + grainY).toFixed(1)}px`);
        const cutOut = `polygon(evenodd, 0 0, 100% 0, 100% 100%, 0 100%, 0 0, ${spots.join(", ")}, ${spots[0]})`;
        if (cutOut !== grainCut) {
          grainCut = cutOut;
          grain.style.clipPath = cutOut;
        }
      }
      // The things are white, wherever they are seen against; and the symbols
      // stand on clear paper, their names and the notes' numbers likewise.
      // Under the ink, so that their edges are drawn on them.
      for (const pen of [view, night]) {
        const white = pen === view ? "255, 255, 255" : "0, 0, 0";
        if (moreWhole > 0) {
          pen.fillStyle = `rgba(${white}, ${clamp(out, 0, 1).toFixed(3)})`;
          pen.beginPath();
          for (let e = 0; e < moreWhole; e++) if (exIn[e]) cubeRim(pen, ex[e], ey[e], smallR * extraGirth[e], extraLean[e]);
          pen.fill();
        }
        for (let i = 0; i < beads.length; i += 5) {
          pen.fillStyle = `rgba(${white}, ${clamp(beads[i + 3], 0, 1).toFixed(3)})`;
          pen.beginPath();
          cubeRim(pen, beads[i], beads[i + 1], beads[i + 2], beads[i + 4]);
          pen.fill();
        }
        for (const shape of shapes) {
          pen.fillStyle = `rgba(${white}, ${clamp(shapeInk, 0, 1).toFixed(3)})`;
          pen.beginPath();
          shape.forEach(([x, y], k) => (k ? pen.lineTo(x, y) : pen.moveTo(x, y)));
          pen.closePath();
          pen.fill();
        }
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

      if (!stage.dataset.ready) stage.dataset.ready = "true";
      return moving;
    }

    // Drawn only while something is on its way somewhere; then it rests.
    let frame = 0;
    let last = 0;
    function tick(now: number) {
      const dt = last ? clamp((now - last) / 1000, 0, 0.05) : 0;
      last = now;
      if (draw(dt)) frame = requestAnimationFrame(tick);
      else {
        frame = 0;
        last = 0;
      }
    }
    function begin() {
      if (!frame) frame = requestAnimationFrame(tick);
    }

    // The window changing, or the text over the figure changing size.
    const resize = new ResizeObserver(() => {
      measure();
      draw(0);
      begin();
    });
    resize.observe(stage);
    for (const el of [scope.querySelector(".sl-panel"), saysRef.current, footRef.current]) if (el) resize.observe(el);
    document.fonts?.ready.then(() => {
      nameFor = "";
      measure();
      begin();
    });

    // The pointer. A drag turns and tips the box. A press that does not move
    // goes into the note whose number it is on, and anywhere else goes on to
    // the next step.
    function locate(event: PointerEvent) {
      const box = stage.getBoundingClientRect();
      px = ((event.clientX - box.left) * width) / (box.width || 1);
      py = ((event.clientY - box.top) * height) / (box.height || 1);
    }
    function down(event: PointerEvent) {
      if (event.button > 0) return;
      locate(event);
      dragging = true;
      moved = false;
      pressX = lastX = event.clientX;
      pressY = lastY = event.clientY;
      spin = 0;
      lean = 0;
      movedAt = event.timeStamp;
      surface.setPointerCapture(event.pointerId);
    }
    function move(event: PointerEvent) {
      locate(event);
      if (!dragging) {
        if (event.pointerType !== "touch") point(...under(px, py, false));
        return;
      }
      if (!moved) {
        if (Math.hypot(event.clientX - pressX, event.clientY - pressY) < 4) return;
        moved = true;
        surface.dataset.dragging = "true";
        point(0, -1);
      }
      // Turned past edge-on it is seen from behind, and a pull sideways turns it the other way.
      const turned = (event.clientX - lastX) * DRAG * (cosT < 0 ? -1 : 1);
      const tipped = (event.clientY - lastY) * DRAG * 0.8;
      rotY += turned;
      tilt += tipped;
      // How fast the hand is going, kept for when it lets go.
      const took = Math.max(4, event.timeStamp - movedAt) / 1000;
      spin = clamp(mix(spin, turned / took, 0.5), -16, 16);
      lean = clamp(mix(lean, tipped / took, 0.5), -16, 16);
      movedAt = event.timeStamp;
      lastX = event.clientX;
      lastY = event.clientY;
      squaring = false;
      begin();
    }
    function up(event: PointerEvent) {
      if (!dragging) return;
      dragging = false;
      delete surface.dataset.dragging;
      if (moved) {
        // Held still before it was let go, it stays where it was put.
        if (event.timeStamp - movedAt > 90) spin = lean = 0;
        begin();
        return;
      }
      // On the cube that is about to split, a press on the arrow that points up splits it up; any other, across.
      if ((stopRef.current + 1) % ROUND.length === FORK) {
        const near = event.pointerType === "touch" ? 30 : 22;
        const at = forkUp as [number, number] | null;
        setWay(at && Math.hypot(px - at[0], py - at[1]) < near ? 1 : 0);
      }
      setStop((s) => s + 1);
    }
    function cancel() {
      dragging = false;
      delete surface.dataset.dragging;
    }
    function away() {
      if (!dragging) point(0, -1);
    }
    surface.addEventListener("pointerdown", down);
    surface.addEventListener("pointermove", move);
    surface.addEventListener("pointerup", up);
    surface.addEventListener("pointercancel", cancel);
    surface.addEventListener("pointerleave", away);

    wake.current = () => {
      // Whatever the pointer was on belonged to the stop before.
      overKind = 0;
      overIndex = -1;
      hovered = -1;
      if (page) delete page.dataset.over;
      retarget(false);
    };
    square.current = () => {
      squaring = true;
      begin();
    };

    measure();
    retarget(true);

    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      for (const image of skies) image.onload = null;
      surface.removeEventListener("pointerdown", down);
      surface.removeEventListener("pointermove", move);
      surface.removeEventListener("pointerup", up);
      surface.removeEventListener("pointercancel", cancel);
      surface.removeEventListener("pointerleave", away);
      wake.current = () => {};
      square.current = () => {};
      if (page) delete page.dataset.over;
      if (grain) grain.style.clipPath = "";
      if (legendCount) legendCount.textContent = String(casts[0].S);
    };
  }, []);

  // Whenever the state changes, the figure is told.
  useEffect(() => {
    wake.current();
  }, [stop, way]);

  // The arrow keys open and shut it: right and up go on, left and down go back. Where the cube
  // splits, right splits it across and up splits it up. Esc turns it square on.
  useEffect(() => {
    function key(event: KeyboardEvent) {
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      const target = event.target;
      if (target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))) return;
      const on = (which: number) => {
        if ((stopRef.current + 1) % ROUND.length === FORK) setWay(which);
        setStop((s) => s + 1);
      };
      if (event.key === "ArrowRight") on(0);
      else if (event.key === "ArrowUp") on(1);
      else if (event.key === "ArrowLeft" || event.key === "ArrowDown") setStop((s) => s + ROUND.length - 1);
      else if (event.key === "Escape") square.current();
      else return;
      if (event.key === "ArrowUp" || event.key === "ArrowDown") event.preventDefault();
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);

  return (
    <figure className="sl-fig sl-map">
      <div className="sl-fig-stage" ref={stageRef}>
        <canvas ref={canvasRef} className="sl-fig-canvas" aria-hidden="true" />
        <div className="sl-fig-surface" ref={surfaceRef} />
      </div>
      <div className="sl-sr">
        <p>
The map in words. Four rooms in a square. The right column is the conscious, the left the unconscious; the lower row is
          the actual, the upper the potential. Lower right, Objects: {world.things.length} things. Lower left, Symbols:{" "}
          {world.symbols.join(", ")}. Upper right, the Idol: {world.idol}. Upper left, the Ideal: {world.ideal}, each of its
          four points joined to the opposite point of the idol. Above the box, the good, the true and the beautiful, bound
          in a triangle whose lines are myth; and over them the source of good. Below the box, story, joined to every thing
          and every symbol, and under story, you. A press
          goes on one step. Out: the single cube with one mark in it; story and you drawn down out of it; the cube split one
          of two ways, across into the lower storey with the right arrow, or up into one column with the up arrow; the whole
          map; the good, the true and the beautiful risen over it, bound by myth; the source of good risen over them; the
          good going down from the source through the three and round the outside of the box to story and to you. And back:
          the two columns come together as one; the good comes down into it; that goes down into the one cube that is left,
          with you hanging under it; and then you.
        </p>
      </div>
    </figure>
  );
}
