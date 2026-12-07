"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { BASE, NOTES, OVERVIEW, STOPS, firstStop, type Pose } from "./notes";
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
  [-AT, -AT],
  [AT, -AT],
  [-AT, AT],
  [AT, AT],
];
const ROOMS = ["SEMANTICS", "SYMBOLS", "IDOL", "IDEAL"];
/**
 * Sizes, in rooms. The round in each room; how far apart things sit on the
 * small ring at each of its seats, so that a ring is as large as it has
 * things; a thing, a symbol's mark, the star, the ideal's triangle, the point
 * in the middle, either of the two points outside the box, and one of the others.
 */
const HOOP = 0.25;
const PITCH = 0.03;
const THING = 0.0125;
const MARK = 0.021;
const STAR = 0.105;
const EYE = 0.044;
const HUB = 0.028;
const NODE = 0.03;
const OTHER = 0.02;
/** How far outside the box its two points stand, over the roof and under the floor; and how many others there are, half to each side of you. */
const OUTSIDE = 0.5;
/** The light round the source, in rooms. */
const GLORY = 0.17;
const YOU = -1 - OUTSIDE;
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
const SKY = ["day.jpg", "rainbow.jpg", "night.jpg", "white.png"].map((name) => `/symboliclogic/sky-${name}`);
const DARK = "rgb(9, 9, 9)";
const NIGHT = "rgb(9, 9, 11)";
const BOLD = '"Helvetica Neue", Helvetica, Arial, sans-serif';
/** Room kept clear round the map, in pixels: for the rows' names, the columns', and the two points'. */
const PAD = { left: 30, top: 30, right: 8, bottom: 30 };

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

  /** Where the walk stands: 0 is the whole map, and after it every step of every note in turn. */
  const [stop, setStop] = useState(0);
  const stopRef = useRef(stop);
  stopRef.current = stop;
  /** On the whole map, the note whose number the pointer is on. */
  const [peek, setPeek] = useState(-1);
  /** The figure's own, for the page to call: redraw for the stop that is now set, and turn the box square again. */
  const wake = useRef<() => void>(() => {});
  const square = useRef<() => void>(() => {});

  const { note, step } = STOPS[stop];
  const current = note >= 0 ? NOTES[note] : null;
  const says = current ? current.steps[step].says : peek >= 0 ? NOTES[peek].claim : OVERVIEW;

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
      for (let k = 0; k < S; k++) {
        symX[k] = CENTRES[1][0] + Math.cos(seatOf(k)) * HOOP;
        symY[k] = CENTRES[1][1] + Math.sin(seatOf(k)) * HOOP;
        symLean[k] = (jot(k, 24 + version) - 0.5) * 0.24;
      }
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
        const seat = seatOf(thing.home);
        const round = seat + (thing.seat / Math.max(1, thing.of)) * TAU;
        const wheel = (PITCH * thing.of) / TAU;
        thingX[i] = CENTRES[0][0] + Math.cos(seat) * HOOP + Math.cos(round) * wheel;
        thingY[i] = CENTRES[0][1] + Math.sin(seat) * HOOP + Math.sin(round) * wheel;
        thingLean[i] = (jot(i, 21) - 0.5) * 0.7;
        thingGirth[i] = 0.86 + 0.3 * jot(i, 22);
        for (const k of thing.carriers) carries[i * S + k] = 1;
        ringOf[thing.home].push(i);
        if (strayOf[thing.home] < 0) strayOf[thing.home] = i;
      });
      // The further things: every place there is for one, wherever one of the first is not already; in an order with no pattern to it.
      const places: [number, number, number][] = [];
      for (let j = 0; j < GRID; j++) {
        for (let i = 0; i < GRID; i++) {
          const at = j * GRID + i;
          const x = -1 + (1 - FIELD) / 2 + (i + 0.5 + (jot(at, 71) - 0.5) * 0.44) * cell;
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
      return {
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
    let cosY = 1;
    let sinY = 0;
    let cosT = 1;
    let sinT = 0;
    let ox = 0;
    let oy = 0;
    let od = 0;
    /** One point through the turn, the tip and the eye. */
    function place(x: number, y: number, z: number) {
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
      const { note: n, step: s } = STOPS[at];
      const pose: Pose =
        n < 0
          ? hovered >= 0
            ? { ...BASE, ...NOTES[hovered].peek }
            : BASE
          : { ...BASE, marks: 0, ...NOTES[n].base, ...NOTES[n].steps[s].set };
      Object.assign(tgt, pose);
      cur.cast = tgt.cast;
      if (tgt.cast !== castNow) recast(tgt.cast);
      if (at !== shown) {
        const from = n >= 0 ? NOTES[n].steps[s].from : undefined;
        if (from) {
          Object.assign(cur, from);
          dripped = 0;
        }
        shown = at;
      }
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
        setPeek(want);
        retarget(true);
      }
      if (page) {
        if (kind === 1) page.dataset.over = "true";
        else delete page.dataset.over;
      }
      begin();
    }

    /** What is under a place on the page. Only the whole map answers the pointer; a note in hand is to be read. */
    function under(x: number, y: number, touch: boolean): [number, number] {
      if (STOPS[stopRef.current].note >= 0) return [0, -1];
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
        if (Math.abs(rotY) + Math.abs(tilt) < 0.003) {
          rotY = 0;
          tilt = 0;
          squaring = false;
        } else {
          rotY -= rotY * glide;
          tilt -= tilt * glide;
          moving = true;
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
      const apart = clamp(cur.apart, 0, 1);
      /** How squarely the front wall is turned to the eye. */
      const facing = cosY * cosT;
      const sided = smooth((facing - 0.15) / 0.3);
      const overview = STOPS[shown < 0 ? 0 : shown].note < 0;
      const noteNow = STOPS[shown < 0 ? 0 : shown].note;
      /** The symbol that is lit, and the thing the pointer is on. */
      const asked = overview && overKind === 2 ? overIndex : cur.lit;
      const lit = asked < S ? asked : -1;
      const pointed = overview && overKind === 3 ? overIndex : -1;
      const lift = smooth(cur.lift);
      const stray = smooth(cur.stray);
      const fall = smooth(cur.fall);

      // ── Where everything stands on the page ──
      for (let k = 0; k < S; k++) {
        symInk[k] = clamp(cur.symbols - k, 0, 1) * out;
        let x = symX[k];
        let y = symY[k];
        if (k === lit) {
          x += LIFT[0] * lift;
          y += LIFT[1] * lift;
        }
        place(x * out, y * out, 0);
        sx[k] = ox;
        sy[k] = oy;
      }
      // Any share of the things at all is at least one of them.
      const count = cur.things > 0.0005 ? Math.max(1, cur.things * T) : 0;
      for (let i = 0; i < T; i++) {
        thingInk[i] = clamp(count - i, 0, 1) * out;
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
        place(x * out, y * out, 0);
        tx[i] = ox;
        ty[i] = oy;
      }
      place(-AT * out, mix(AT, FALLEN, fall) * rise * out, 0);
      const starX = ox;
      const starY = oy;
      place(AT * out, AT * rise * out, 0);
      const idealX = ox;
      const idealY = oy;
      place(0, 0, 0);
      const hubX = ox;
      const hubY = oy;
      place(0, YOU, 0);
      const youX = ox;
      const youY = oy;
      place(0, rise + OUTSIDE, 0);
      const sourceX = ox;
      const sourceY = oy;
      const sourceIn = cur.source * up;
      const idolIn = cur.idol * up * out;
      const idealIn = cur.ideal * up * out;
      thingR = clamp(THING * R, 2.2, 6);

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
          const level = sided * apart * smooth((room - 40) / 16);
          if (level < 0.02) continue;
          place((q % 2 ? 0 : -1) + 0.06, q < 2 ? 0 : rise, DEPTH);
          const tally = q === 0 ? "∞" : q === 1 ? String(S) : "1";
          titles.push([ROOMS[q], ox, oy + 12, level, ctx.measureText(ROOMS[q]).width, tally]);
        }
        if (spaced) ctx.letterSpacing = "0px";
      }

      // The further things, wherever a name is not.
      const more = Math.min(E, Math.max(0, cur.extra + dripped));
      const moreWhole = Math.floor(more);
      const moreAll = Math.ceil(more);
      const smallR = R * Math.min(THING, 0.42 * cell * Math.sqrt(E / Math.max(more, 1)));
      for (let e = 0; e < moreAll; e++) {
        place(extraX[e] * out, extraY[e] * out, 0);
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
      if (apart > 0.02) {
        ctx.strokeStyle = ink(0.28 * apart);
        ctx.beginPath();
        if (storeyed) round(0);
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
      if (apart > 0.02) {
        ctx.strokeStyle = ink(0.9 * apart);
        ctx.beginPath();
        for (const end of [-1, 1]) {
          if (shows(0, 0, end)) {
            run(0, -1, end * DEPTH, 0, roof, end * DEPTH);
            if (storeyed) run(-1, 0, end * DEPTH, 1, 0, end * DEPTH);
          }
          if (shows(end, 0, 0) && storeyed) run(end, 0, -DEPTH, end, 0, DEPTH);
        }
        if (shows(0, 1, 0)) run(0, roof, -DEPTH, 0, roof, DEPTH);
        if (shows(0, -1, 0)) run(0, -1, -DEPTH, 0, -1, DEPTH);
        ctx.stroke();
      }
      // The source is joined to what stands in the upper rooms, the idol and
      // the ideal; as you are to what stands in the lower, by the lines below.
      ctx.lineWidth = line;
      for (const [x, y, level] of [[starX, starY, idolIn], [idealX, idealY, idealIn]]) {
        if (sourceIn * level < 0.02) continue;
        ctx.strokeStyle = ink(0.85 * sourceIn * level);
        ctx.beginPath();
        rule(9020 + (x > sourceX ? 1 : 0), sourceX, sourceY, x, y);
        ctx.stroke();
      }

      // The map's two axes, outside the box. Over the roof, which side of the
      // mind each column is; up the left edge, what each row is.
      const axes = sided * apart;
      if (axes > 0.02) {
        ctx.font = `10px ${family}`;
        if (spaced) ctx.letterSpacing = "1.3px";
        ctx.textBaseline = "alphabetic";
        ctx.textAlign = "center";
        ctx.fillStyle = ink(0.92 * axes);
        for (const side of [-1, 1]) {
          // Whichever edge of the roof stands higher on the page: its middle, and how far it climbs.
          let x = 0;
          let y = Infinity;
          let climb = 0;
          for (const z of [-DEPTH, DEPTH]) {
            place(0, roof, z);
            const ax = ox;
            const ay = oy;
            place(side, roof, z);
            if ((ay + oy) / 2 < y) {
              x = (ax + ox) / 2;
              y = (ay + oy) / 2;
              climb = Math.abs(oy - ay) / 2;
            }
          }
          ctx.fillText(side < 0 ? "CONSCIOUS" : "UNCONSCIOUS", x, y - climb - 9);
        }
        const rows: [string, number, number][] = [
          ["ACTUAL", -0.5, 1],
          ["POTENTIAL", rise / 2, smooth((rise * R - 80) / 30)],
        ];
        for (const [word, y, level] of rows) {
          if (level * axes < 0.02) continue;
          let x = Infinity;
          let at = 0;
          for (const side of [-1, 1]) {
            for (const z of [-DEPTH, DEPTH]) {
              place(side, y, z);
              if (ox < x) {
                x = ox;
                at = oy;
              }
            }
          }
          ctx.save();
          ctx.translate(x - 10, at);
          ctx.rotate(-Math.PI / 2);
          ctx.fillStyle = ink(0.92 * axes * level);
          ctx.fillText(word, 0, 0);
          ctx.restore();
        }
        if (spaced) ctx.letterSpacing = "0px";
        ctx.textAlign = "left";
      }

      // The round in each room, dashed. The ideal's is the edge of its light, drawn with it.
      const hoopInk = cur.hoops * out;
      if (hoopInk > 0.02) {
        ctx.lineWidth = 0.7 * line;
        ctx.setLineDash([2.6 * line, 3.4 * line]);
        for (let q = 0; q < 4; q++) {
          const level = hoopInk * (q === 2 ? up * cur.idol : q === 3 ? up * cur.ideal : 1);
          if (level < 0.02) continue;
          const size = q < 2 ? 1 : up;
          const qx = CENTRES[q][0];
          const qy = q < 2 ? CENTRES[q][1] : CENTRES[q][1] * rise;
          ctx.strokeStyle = ink(0.4 * level);
          ctx.beginPath();
          for (let i = 0; i <= WOBBLE; i++) {
            const t = (i / WOBBLE) * TAU;
            const rr = HOOP * hoop[i % WOBBLE] * size;
            place((qx + Math.cos(t) * rr) * out, (qy + Math.sin(t) * rr) * out, 0);
            if (i === 0) ctx.moveTo(ox, oy);
            else ctx.lineTo(ox, oy);
          }
          ctx.stroke();
        }
        ctx.setLineDash([]);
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
        for (let i = 0; i < T; i++) if (thingInk[i] > 0.5) rule(i + 3000, youX, youY, tx[i], ty[i]);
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
          rule(k + 5100, youX, youY, sx[k], sy[k]);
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
      if (cur.di * idolIn * idealIn > 0.01) {
        ctx.strokeStyle = ink(cur.di * idolIn * idealIn);
        ctx.beginPath();
        rule(9001, starX, starY, idealX, idealY);
        ctx.stroke();
      }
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

      // ── Things ──
      // A thing is a small white cube, no two quite alike. Lit, it is solid, with its edges cut out of it.
      const pale = 1 - 0.8 * clamp(cur.pale, 0, 1);
      const lone = count > 0 && count <= 1.001;
      const isLit = (i: number) => i === pointed || (lone && i === 0) || (lit >= 0 && carries[i * S + lit] === 1);
      ctx.lineWidth = 0.7 * line;
      ctx.fillStyle = paper;
      ctx.strokeStyle = ink(0.62 * pale);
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
        for (const [word, x, y, level, wide, tally] of titles) {
          ctx.textBaseline = "top";
          ctx.font = `700 ${big}px ${BOLD}`;
          if (spaced) ctx.letterSpacing = "-0.3px";
          ctx.globalCompositeOperation = "destination-out";
          ctx.fillStyle = `rgba(0, 0, 0, ${clamp(level, 0, 1).toFixed(3)})`;
          ctx.fillRect(x - 4, y - 3, wide + 8 + (tally.length > 1 ? 20 : 15), big + 5);
          ctx.globalCompositeOperation = "source-over";
          ctx.fillStyle = ink(level);
          ctx.fillText(word, x, y);
          // And after it, small, how many of them there are.
          ctx.font = `10px ${family}`;
          if (spaced) ctx.letterSpacing = "0px";
          // The ideal's room is all specks, which a small figure is lost among: its count stands on clear paper.
          if (word === ROOMS[3]) plates.push(x + wide + 2.5, y + big * 0.22 - 3.5, 13, 16, level);
          ctx.fillStyle = ink(0.7 * level);
          ctx.fillText(tally, x + wide + 6, y + big * 0.22);
        }
        ctx.textBaseline = "middle";
      }

      // ── Symbols ──
      // A mark of its own, cut heavy, on a round of paper so that lines do
      // not run through it. Lit, or grown heavy, the round turns black and the
      // mark is cut out of it.
      const heavy = smooth(cur.weigh);
      const markSize = clamp(MARK * R, 4, 10);
      for (let k = 0; k < S; k++) {
        const amount = symInk[k];
        symRound[k] = 0;
        if (amount < 0.02) continue;
        const on = k === lit ? 1 : 0;
        const solid = Math.max(on, heavy);
        const r = markSize * (1 + 0.3 * heavy) * (on ? 1.16 : 1) * mix(0.5, 1, amount);
        const disc = r * 1.52;
        symRound[k] = disc;
        const x = sx[k];
        const y = sy[k];
        ctx.globalAlpha = amount;
        ctx.fillStyle = paper;
        ctx.beginPath();
        ctx.arc(x, y, disc, 0, TAU);
        ctx.fill();
        ctx.globalAlpha = 1;
        rounds.push(x, y, disc, amount);
        if (solid > 0.02) {
          ctx.fillStyle = ink(solid * amount);
          ctx.beginPath();
          ctx.arc(x, y, disc, 0, TAU);
          ctx.fill();
        }
        ctx.lineCap = "butt";
        ctx.lineJoin = "miter";
        ctx.lineWidth = 1.5 * line;
        ctx.strokeStyle = ink(0.92 * amount * (1 - solid));
        ctx.beginPath();
        glyph(ctx, k + firstGlyph, x, y, r, symLean[k]);
        ctx.stroke();
        if (solid > 0.02) {
          ctx.strokeStyle = paper;
          ctx.globalAlpha = solid * amount;
          ctx.beginPath();
          glyph(ctx, k + firstGlyph, x, y, r, symLean[k]);
          ctx.stroke();
          ctx.globalAlpha = 1;
        }
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
      }
      // Their names, out from the middle of the round. On a small map only the lit one is named.
      {
        const size = clamp(R * 0.0335, 8, 11.5);
        const font = `${size.toFixed(2)}px ${family}`;
        ctx.font = font;
        if (spaced) ctx.letterSpacing = "0.18px";
        if (font !== nameFor) {
          for (let k = 0; k < S; k++) nameWide[k] = ctx.measureText(symbolNames[k]).width;
          nameFor = font;
        }
        ctx.textBaseline = "middle";
        ctx.textAlign = "left";
        const named = cur.names * smooth((R - 150) / 50);
        place(CENTRES[1][0] * out, CENTRES[1][1] * out, 0);
        const midX = ox;
        const midY = oy;
        for (let k = 0; k < S; k++) {
          const level = symInk[k] * Math.max(named, k === lit ? 1 : 0);
          if (level < 0.02) continue;
          let dx = Math.cos(turnOf(k));
          let dy = -Math.sin(turnOf(k));
          if (Math.abs(sinY) + Math.abs(sinT) > 0.001) {
            const far = Math.hypot(sx[k] - midX, sy[k] - midY) || 1;
            dx = (sx[k] - midX) / far;
            dy = (sy[k] - midY) / far;
          }
          const w = nameWide[k];
          const d = symRound[k] + 4.5 + 1.5 * unit;
          const x = sx[k] + dx * d - ((1 - dx) / 2) * w;
          const y = sy[k] + dy * (d + size * 0.55) + 0.5;
          const tall = size * 0.7 + 1.5;
          plates.push(x - 3, y - tall, w + 6, 2 * tall, level);
          ctx.globalCompositeOperation = "destination-out";
          ctx.fillStyle = `rgba(0, 0, 0, ${clamp(level, 0, 1).toFixed(3)})`;
          ctx.fillRect(x - 3, y - tall, w + 6, 2 * tall);
          ctx.globalCompositeOperation = "source-over";
          ctx.fillStyle = ink(level * (k === lit ? 1 : 0.84));
          ctx.fillText(symbolNames[k], x, y);
        }
        if (spaced) ctx.letterSpacing = "0px";
      }

      // ── The idol: a star, each of its five points cut in two as an engraver
      // would cut it, one half black and the other left white. Fallen, it
      // lies on the floor of its room, and is only an outline. ──
      const capSize = clamp(R * 0.0335, 8, 11.5);
      const capInk = smooth((R - 120) / 40);
      if (idolIn > 0.02) {
        const r = clamp(STAR * R, 12, 46) * mix(0.5, 1, idolIn);
        const corner = (k: number, further: number): Point => {
          const turn = -Math.PI / 2 + (k * Math.PI) / 5 + fall * 1.25;
          const reach = (k % 2 ? r * 0.4 : r) + further;
          return [starX + Math.cos(turn) * reach, starY + Math.sin(turn) * reach];
        };
        ctx.globalAlpha = idolIn;
        ctx.fillStyle = paper;
        ctx.beginPath();
        for (let k = 0; k < 10; k++) {
          const [qx, qy] = corner(k, 2.4 * unit);
          if (k === 0) ctx.moveTo(qx, qy);
          else ctx.lineTo(qx, qy);
        }
        ctx.closePath();
        ctx.fill();
        if (fall < 0.98) {
          ctx.fillStyle = ink(1 - fall);
          ctx.beginPath();
          for (let k = 0; k < 10; k += 2) {
            const [ax, ay] = corner(k, 0);
            const [bx, by] = corner(k + 1, 0);
            ctx.moveTo(starX, starY);
            ctx.lineTo(ax, ay);
            ctx.lineTo(bx, by);
            ctx.closePath();
          }
          ctx.fill();
        }
        ctx.strokeStyle = ink(mix(1, 0.85, fall));
        ctx.lineWidth = mix(1.4, 1, fall) * line;
        if (fall > 0.5) ctx.setLineDash([2 * line, 2.6 * line]);
        ctx.beginPath();
        for (let k = 0; k < 10; k++) {
          const [qx, qy] = corner(k, 0);
          if (k === 0) ctx.moveTo(qx, qy);
          else ctx.lineTo(qx, qy);
        }
        ctx.closePath();
        for (let k = 0; k < 10; k += 2) {
          const [qx, qy] = corner(k, 0);
          ctx.moveTo(starX, starY);
          ctx.lineTo(qx, qy);
        }
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.globalAlpha = 1;
      }

      // ── The ideal: a triangle with a point in it, as large as the idol's
      // star and no more. Its light is the source's, not its own. ──
      const eye = (x: number, y: number, r: number) => {
        ctx.fillStyle = paper;
        ctx.strokeStyle = ink(0.95);
        ctx.lineJoin = "miter";
        ctx.lineWidth = 1.4 * line;
        ctx.beginPath();
        ctx.moveTo(x, y - r);
        ctx.lineTo(x + r * 0.866, y + r * 0.5);
        ctx.lineTo(x - r * 0.866, y + r * 0.5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.lineJoin = "round";
        ctx.fillStyle = ink(0.95);
        ctx.beginPath();
        ctx.arc(x, y + r * 0.03, r * 0.2, 0, TAU);
        ctx.fill();
      };
      if (idealIn > 0.02) {
        ctx.globalAlpha = idealIn;
        eye(idealX, idealY, clamp(STAR * 0.9 * R, 11, 40) * mix(0.5, 1, idealIn));
        ctx.globalAlpha = 1;
      }
      // Who the idol is, and what the ideal is: over their rounds.
      if (capInk > 0.02) {
        ctx.font = `${capSize.toFixed(2)}px ${family}`;
        if (spaced) ctx.letterSpacing = "0.18px";
        ctx.textAlign = "center";
        ctx.textBaseline = "alphabetic";
        const caps: [string, number, number][] = [
          [idol.toUpperCase(), -AT, idolIn * cur.hoops],
          [ideal.toUpperCase(), AT, idealIn],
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

      // ── The point in the middle, where the four rooms meet. Before they
      // come apart it is all there is: one thing, which is also a symbol. ──
      if (cur.hub > 0.02) {
        const small = clamp(HUB * R, 5, 13);
        const r = mix(small, 0.17 * R, gather);
        ctx.globalAlpha = cur.hub;
        ctx.fillStyle = paper;
        ctx.beginPath();
        ctx.arc(hubX, hubY, r + 1.4 * unit, 0, TAU);
        ctx.fill();
        rounds.push(hubX, hubY, r + 1.4 * unit, cur.hub);
        ctx.strokeStyle = ink(0.95);
        ctx.lineWidth = mix(1.2, 1.5, gather) * line;
        ctx.beginPath();
        ctx.arc(hubX, hubY, r, 0, TAU);
        ctx.stroke();
        if (gather < 0.98) {
          ctx.fillStyle = ink(0.95 * out);
          ctx.beginPath();
          ctx.arc(hubX, hubY, small * 0.3, 0, TAU);
          ctx.fill();
        }
        if (gather > 0.02) {
          ctx.globalAlpha = cur.hub * gather;
          ctx.lineJoin = "miter";
          ctx.lineWidth = 1.4 * line;
          ctx.beginPath();
          cubeRim(ctx, hubX, hubY, r * 0.64, 0);
          cubeFold(ctx, hubX, hubY, r * 0.64, 0);
          ctx.stroke();
          ctx.lineJoin = "round";
        }
        ctx.globalAlpha = 1;
      }

      // ── The two points outside the box, and the others like you. A ring
      // and a name, as the axes are named: nothing outside the rooms has a form. ──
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
      if (cur.you > 0.02) {
        node(youX, youY, nodeR, cur.you);
        ctx.textBaseline = "top";
        ctx.fillStyle = ink(0.92 * cur.you);
        ctx.fillText("YOU", youX, youY + nodeR + 8);
      }
      if (sourceIn > 0.02) {
        // The source: the same point, in a round of light.
        const glory = GLORY * R;
        const r = clamp(EYE * R, 6, 19);
        ctx.globalAlpha = sourceIn;
        ctx.fillStyle = paper;
        ctx.beginPath();
        ctx.arc(sourceX, sourceY, glory * 0.44, 0, TAU);
        ctx.fill();
        nimbus(sourceX, sourceY, glory, line, ink);
        eye(sourceX, sourceY, r * 0.8);
        ctx.globalAlpha = 1;
        ctx.font = `10px ${family}`;
        ctx.textBaseline = "alphabetic";
        ctx.fillStyle = ink(0.92 * sourceIn);
        ctx.fillText("SOURCE OF GOOD", sourceX, sourceY - glory * 1.32 - 9);
      }
      if (spaced) ctx.letterSpacing = "0px";
      ctx.textAlign = "left";

      // ── The two counts, set large in the middle of their rounds. ──
      if (cur.tally > 0.02) {
        const counts = [Math.round(Math.min(count, T)) + moreWhole, Math.min(S, Math.round(cur.symbols))];
        ctx.textAlign = "center";
        ctx.textBaseline = "alphabetic";
        for (let q = 0; q < 2; q++) {
          place(CENTRES[q][0] * out, CENTRES[q][1] * out, 0);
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
      const sky = (which: number, hull: Point[], level: number) => {
        const image = skies[which];
        if (level < 0.004 || !image.complete || !image.naturalWidth) return;
        const h = SKY_TALL * R;
        const w = (h * image.naturalWidth) / image.naturalHeight;
        view.save();
        path(view, hull);
        view.clip();
        view.globalAlpha = level;
        // Turned over, so that each room looks out on the part of the sky it was made for: the ideal on the great cloud.
        view.translate(cx, 0);
        view.scale(-1, 1);
        view.drawImage(image, -w / 2, cy - h / 2, w, h);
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
        const side = q % 2 ? 1 : -1;
        place(side * 0.5, q < 2 ? -0.5 : rise / 2, 0);
        rooms.push({ q, side, depth: od });
      }
      rooms.sort((a, b) => a.depth - b.depth);
      for (const { q, side } of rooms) {
        const y0 = q < 2 ? -1 : 0;
        const y1 = q < 2 ? 0 : rise;
        const corners: Point[] = [];
        for (const x of [side < 0 ? -1 : 0, side < 0 ? 0 : 1]) {
          for (const y of [y0, y1]) {
            for (const z of [-DEPTH, DEPTH]) {
              place(x, y, z);
              corners.push([ox, oy]);
            }
          }
        }
        const hull = outlineOf(corners);
        // Until the box comes apart it is all one sky. Then each room has its
        // own: the things' as it is, the symbols' in colours, the idol's
        // black, and the ideal's pure white.
        trace(hull, paperTone, false);
        if (q === 0 || apart < 0.996) sky(0, hull, 1);
        if (q === 1) sky(1, hull, apart);
        if (q === 2) {
          trace(hull, NIGHT, true, apart);
          sky(2, hull, apart);
        }
        if (q === 3) {
          trace(hull, paperTone, false, apart);
          sky(3, hull, apart);
        }
        // The upper rooms each carry a few thin bars of the other's tone at
        // their foot, round the walls that show, giving out as they rise.
        if (q >= 2 && apart > 0.004) {
          const walls: number[][] = [];
          for (const end of [-1, 1]) if (shows(0, 0, end)) walls.push([0, end * DEPTH, side, end * DEPTH]);
          if (shows(side, 0, 0)) walls.push([side, -DEPTH, side, DEPTH]);
          const pitch = (rise * 0.11) / 3;
          for (let b = 0; b < 3; b++) {
            const thick = pitch * mix(0.42, 0.1, b / 2);
            const from = pitch * (b + 0.35);
            for (const [ax, az, bx, bz] of walls) {
              const bar = wall(ax, az, bx, bz, from, from + thick);
              if (q === 2) trace(bar, paperTone, false, apart);
              else trace(bar, DARK, true, apart);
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
      if (grain) {
        const corners: Point[] = [];
        for (const x of [-1, 1]) {
          for (const y of [-1, roof]) {
            for (const z of [-DEPTH, DEPTH]) {
              place(x, y, z);
              corners.push([ox, oy]);
            }
          }
        }
        const spots = outlineOf(corners).map(([x, y]) => `${(x + grainX).toFixed(1)}px ${(y + grainY).toFixed(1)}px`);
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
      rotY += (event.clientX - lastX) * DRAG * (cosT < 0 ? -1 : 1);
      tilt = clamp(tilt + (event.clientY - lastY) * DRAG, -1.4, 1.4);
      lastX = event.clientX;
      lastY = event.clientY;
      squaring = false;
      begin();
    }
    function up(event: PointerEvent) {
      if (!dragging) return;
      dragging = false;
      delete surface.dataset.dragging;
      if (moved) return;
      const [kind, index] = under(px, py, event.pointerType === "touch");
      if (kind === 1) setStop(firstStop(index));
      else setStop((s) => (s + 1) % STOPS.length);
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
      if (hovered >= 0) {
        hovered = -1;
        setPeek(-1);
      }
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

  // ── The walk ──────────────────────────────────────────────────────────

  // A note can be asked for by its name after the #, or from the list in the corner.
  useEffect(() => {
    const byHash = () => {
      const n = NOTES.findIndex((item) => `#${item.id}` === window.location.hash);
      if (n >= 0) setStop((s) => (STOPS[s].note === n ? s : firstStop(n)));
    };
    const byLink = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>("a[data-note]") : null;
      const n = link ? NOTES.findIndex((item) => item.id === link.dataset.note) : -1;
      if (n < 0) return;
      event.preventDefault();
      setStop(firstStop(n));
    };
    byHash();
    window.addEventListener("hashchange", byHash);
    document.addEventListener("click", byLink);
    return () => {
      window.removeEventListener("hashchange", byHash);
      document.removeEventListener("click", byLink);
    };
  }, []);

  // Whenever the stop changes: the figure, the list in the corner, and the address.
  const settled = useRef(false);
  useEffect(() => {
    wake.current();
    const id = note >= 0 ? NOTES[note].id : "";
    document.querySelectorAll<HTMLAnchorElement>("a[data-note]").forEach((link) => {
      if (link.dataset.note === id) link.setAttribute("aria-current", "true");
      else link.removeAttribute("aria-current");
    });
    // Not on the way in, when the address may be asking for a note that has yet to be opened.
    if (!settled.current) {
      settled.current = true;
      return;
    }
    const hash = window.location.hash;
    if (id) {
      if (hash !== `#${id}`) window.history.replaceState(null, "", `#${id}`);
    } else if (NOTES.some((item) => `#${item.id}` === hash)) {
      window.history.replaceState(null, "", window.location.pathname + window.location.search);
    }
  }, [stop, note]);

  // The arrow keys step back and forth, a number opens its note, and Esc goes back to the whole map, square on.
  useEffect(() => {
    function key(event: KeyboardEvent) {
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      const target = event.target;
      if (target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))) return;
      if (event.key === "ArrowRight") setStop((s) => (s + 1) % STOPS.length);
      else if (event.key === "ArrowLeft") setStop((s) => Math.max(0, s - 1));
      else if (event.key === "Escape") {
        setStop(0);
        square.current();
      } else if (/^[1-9]$/.test(event.key) && Number(event.key) <= NOTES.length) setStop(firstStop(Number(event.key) - 1));
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);

  return (
    <figure className="sl-fig sl-map" aria-describedby="fig-2-note">
      <div className="sl-fig-stage" ref={stageRef}>
        <canvas ref={canvasRef} className="sl-fig-canvas" aria-hidden="true" />
        <div className="sl-fig-surface" ref={surfaceRef} />

        {/* What the stop says. The box stays; only the line in it changes, and a new step's line comes up slowly. */}
        <p className="sl-fig-says" aria-live="polite" data-sl-clear="says" ref={saysRef}>
          <span className="sl-map-line" key={current ? stop : "map"}>
            {says}
          </span>
        </p>
      </div>

      <figcaption className="sl-fig-foot" data-sl-clear="foot" ref={footRef}>
        <p className="sl-map-says" aria-hidden="true">
          {says}
        </p>
        <div className="sl-fig-versions sl-map-notes" role="group" aria-label="Which note is showing">
          <span aria-hidden="true">Note</span>
          <button type="button" className="sl-version" aria-pressed={note < 0} onClick={() => setStop(0)}>
            Map
          </button>
          {NOTES.map((item, i) => (
            <button
              key={item.id}
              type="button"
              className="sl-version"
              aria-pressed={i === note}
              aria-label={`Note ${i + 1}: ${item.title}`}
              title={item.title}
              onClick={() => setStop(firstStop(i))}
            >
              {i + 1}
            </button>
          ))}
        </div>
        <div
          className="sl-fig-versions sl-fig-steps sl-map-steps"
          role="group"
          aria-label="Which step of the note is showing"
          data-off={current ? undefined : "true"}
        >
          <span aria-hidden="true">Step</span>
          <button
            type="button"
            className="sl-step-turn"
            aria-label="Previous step"
            tabIndex={current ? 0 : -1}
            onClick={() => setStop((s) => Math.max(0, s - 1))}
          >
            ←
          </button>
          {(current ?? NOTES[0]).steps.map((item, i) => (
            <button
              key={i}
              type="button"
              className="sl-version"
              aria-pressed={i === step && current !== null}
              aria-label={`Step ${i + 1}: ${item.says}`}
              tabIndex={current ? 0 : -1}
              onClick={() => setStop(firstStop(note) + i)}
            >
              {i + 1}
            </button>
          ))}
          <button
            type="button"
            className="sl-step-turn"
            aria-label="Next step"
            tabIndex={current ? 0 : -1}
            onClick={() => setStop((s) => (s + 1) % STOPS.length)}
          >
            →
          </button>
          <span className="sl-map-title">{current?.title}</span>
        </div>
        <p className="sl-fig-hint">
          <span className="sl-hint-mouse">Click a number to walk it. Click anywhere for the next step. Drag to turn.</span>
          <span className="sl-hint-touch">Tap a number to walk it. Tap for the next step. Drag to turn.</span>
        </p>
      </figcaption>

      <div className="sl-sr">
        <p>
          The map in words. Four rooms in a square. The left column is the conscious, the right the unconscious; the lower row is
          the actual, the upper the potential. Lower left, Semantics: {world.things.length} things, among them{" "}
          {world.things
            .slice(0, 6)
            .map((thing) => thing.name)
            .join(", ")}
          . Lower right, Symbols: {world.symbols.join(", ")}. Upper left, the Idol: {world.idol}. Upper right, the Ideal:{" "}
          {world.ideal}. Every thing is joined to the symbols it carries and to the idol; every symbol to the ideal; the idol to
          the ideal. Outside the box there are two points, each only a ring and a name. Above it, the source of good, joined to
          the two upper rooms. Below it, you, joined to the two lower rooms.
        </p>
        <ol>
          {NOTES.map((item) => (
            <li key={item.id}>
              {item.title}. {item.steps.map((each) => each.says).join(" ")}
            </li>
          ))}
        </ol>
      </div>
    </figure>
  );
}
