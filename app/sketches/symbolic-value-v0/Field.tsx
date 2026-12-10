"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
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
import { PICTURES, PICTURE_ROOT, pictureFor } from "./pictures";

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
 * with a ring. Left alone the figure plays through a few on its own. It turns
 * slowly and can be dragged.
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

/** How long each step is held when it is playing on its own. */
const STEP_MS = 4400;

/** What each step of the argument says. The last has no words yet. */
const STEPS = ["One symbol for every thing", "Fewer symbols than things", ""];
/** How wide the drum of the first step is, where every thing stands over a symbol of its own. */
const DRUM = 0.74;

/** Idle turn, radians a second. */
const SPIN = 0.05;
/** How far the figure is tipped toward the viewer, so the ring and the cloud read as round. */
const TILT = 0.22;
const CAMERA = 5.4;
const DRAG = 0.0055;
const TAU = Math.PI * 2;

/**
 * Heights of the four layers at each step, in units of the figure's radius:
 * the deepest point, the ideal, the ring of symbols, and the things. The
 * first step is drawn tall; as more comes in underneath, the layers close up.
 * Until the ideal and the deepest point come in they wait at the symbols'
 * height, and come down from there.
 */
const LEVELS = [
  [-0.6, -0.6, -0.6, 0.3],
  [-0.3, -0.3, -0.3, 0.31],
  [-0.8, -0.53, -0.02, 0.3],
];
/**
 * The figure stands in three volumes, one on another: what is conscious,
 * which holds the things; what is subconscious, which holds the symbols; and
 * what is unconscious, which holds the ideal and the deepest point. Where
 * each begins and ends at each step: the roof, the plane between the first
 * two, the plane between the last two, and the floor. The last has no depth
 * until the third step.
 */
const BOUNDS = [
  [0.46, -0.15, -0.78, -0.78],
  [0.46, 0.03, -0.5, -0.5],
  [0.46, 0.14, -0.17, -0.93],
];
/** How wide the volumes are. */
const ZONE = 0.96;
/** White, grey, black: the first is the paper itself. For the other two, the side and the face that is turned to the eye. */
const ZONE_SIDE = ["rgb(196, 196, 196)", "rgb(9, 9, 9)"];
const ZONE_FACE = ["rgb(216, 216, 216)", "rgb(24, 24, 24)"];
const ZONE_WORD = ["CONSCIOUS", "SUBCONSCIOUS", "UNCONSCIOUS"];
/** On a narrow window those words stand beside the volumes instead of on them: the room kept for them, in pixels. */
const ZONE_ROOM = 80;
/** How wide the ring of symbols is. The top and the ideal are single points, one over the other. */
const RING = 0.62;
/** How wide the ring of things over each symbol is. */
const WHEEL = 0.25;
/** How far across the cloud is taken to be when telling its near side from its far side. */
const CLOUD_SPAN = RING + WHEEL;

/** Of the largest size that fits, how much is used. The rest is air round it. */
const FILL = 0.8;

/**
 * How a network lights, in seconds: how long one line takes to run, how long
 * after one layer the next begins, how far apart the lines of one layer are
 * spread (between the top layers, and into the cloud), and how long a line
 * takes to draw back.
 */
const RUN = 0.42;
const LAYER = 0.34;
const STAGGER = 0.1;
const STAGGER_CLOUD = 0.4;
const DRAW_BACK = 0.3;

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

/**
 * The outline of the figure as it stands at rest, seen from the front: the
 * volumes it stands in, from the highest roof to the lowest floor of any
 * step, so that it keeps its place from one step to the next. In units of
 * the figure's radius, measured from its own centre, down the screen positive.
 */
function restOutline(): Point[] {
  const cosT = Math.cos(TILT);
  const sinT = Math.sin(TILT);
  const at = (x: number, y: number, z: number): Point => {
    const y2 = y * cosT - z * sinT;
    const z2 = y * sinT + z * cosT;
    const s = CAMERA / (CAMERA - z2);
    return [x * s, -y2 * s];
  };
  const roof = Math.max(...BOUNDS.map((bounds) => bounds[0]));
  const floor = Math.min(...BOUNDS.map((bounds) => bounds[3]));
  const points: Point[] = [];
  for (let k = 0; k < 72; k++) {
    const t = (k / 72) * TAU;
    points.push(at(Math.cos(t) * ZONE, roof, Math.sin(t) * ZONE));
    points.push(at(Math.cos(t) * ZONE, floor, Math.sin(t) * ZONE));
  }
  // And seen dead level, so that tipping it does not push the bottom off the page.
  points.push([-ZONE, -roof], [ZONE, -roof], [-ZONE, -floor], [ZONE, -floor]);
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
  const depthRef = useRef<HTMLParagraphElement | null>(null);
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
      if (event.key === "ArrowRight") setChapter((c) => Math.min(STEPS.length - 1, c + 1));
      else if (event.key === "ArrowLeft") setChapter((c) => Math.max(0, c - 1));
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
    setStep(0);
  }

  useEffect(() => {
    const stage = stageRef.current;
    const canvas = canvasRef.current;
    const surface = surfaceRef.current;
    // The figure is drawn in white on a sheet of its own, and that sheet is
    // laid over the planes so that it turns whatever is under it inside out:
    // black on the paper, dark on the grey plane, white on the black one.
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
    // Where the symbol under each thing lands: its own in the first step, its ring's from the second on.
    const footX = new Float32Array(T);
    const footY = new Float32Array(T);
    /** How far the symbols have gathered (the second step), and how far the ideal and the deepest point have come in (the third). */
    /** The heights as they stand just now, between one step and the next. */
    const H = Float32Array.from(LEVELS[chapterRef.current]);
    const Z = Float32Array.from(BOUNDS[chapterRef.current]);
    /** The step the layers' names were last laid out for. */
    let laidFor = chapterRef.current;
    /** A narrow window: no column of layer names, and the volumes' words beside them. */
    let narrow = false;
    let gathered = chapterRef.current >= 1 ? 1 : 0;
    let deep = chapterRef.current >= 2 ? 1 : 0;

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
    let leaderInk = 1;

    let rotY = 0.5;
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
      const x1 = x * cosY + z * sinY;
      const z1 = -x * sinY + z * cosY;
      const y2 = y * cosT - z1 * sinT;
      const z2 = y * sinT + z1 * cosT;
      const s = CAMERA / (CAMERA - z2);
      ox = cx + x1 * R * s;
      oy = cy - y2 * R * s;
      od = z2;
    }

    /** The same, for the figure standing at rest and facing front. */
    const restCos = Math.cos(TILT);
    const restSin = Math.sin(TILT);
    function atRest(x: number, y: number, z: number): Point {
      const y2 = y * restCos - z * restSin;
      const z2 = y * restSin + z * restCos;
      const s = CAMERA / (CAMERA - z2);
      return [cx + x * R * s, cy - y2 * R * s];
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
      canvas.width = Math.max(1, Math.round(width * dpr));
      canvas.height = Math.max(1, Math.round(height * dpr));
      sheet.width = canvas.width;
      sheet.height = canvas.height;

      const style = getComputedStyle(stage);
      inkRgb = style.getPropertyValue("--sl-ink-rgb").trim() || inkRgb;
      paperTone = style.getPropertyValue("--sl-paper").trim() || paperTone;
      const mono = style.getPropertyValue("--sl-mono").trim();
      family = mono ? `${mono}, ui-monospace, Menlo, monospace` : family;

      const frame = stage.getBoundingClientRect();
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
      for (const label of [...tierRefs.current, depthRef.current]) if (label) labelWide = Math.max(labelWide, label.offsetWidth);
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
            top: clamp(height * 0.04, 16, 44),
            bottom: clamp(height * 0.06, 36, 64),
            side: 18,
            right: wide ? 14 + labelWide + lead : 10 + ZONE_ROOM,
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

      // The four layers are named in a column close beside the figure, each
      // level with its layer and joined to it by a fine dotted rule.
      const levels: [number, number, number][] = [
        [0, LEVELS[laidFor][0], 0],
        [0, LEVELS[laidFor][1], 0],
        [0, LEVELS[laidFor][2], 0],
        [0, LEVELS[laidFor][3], 0],
      ];
      let reach = 0;
      for (const [u] of outline) if (u > reach) reach = u;
      const column = Math.min(cx + reach * R + lead, width - 14 - labelWide);
      let floor = 4;
      const depthLabel = depthRef.current;
      leaders.length = 0;
      leaderLevel.length = 0;
      for (let i = levels.length - 1; i >= 0; i--) {
        const [x, y, z] = levels[i];
        const label = tierRefs.current[i];
        if (!label) continue;
        // A narrow window has no room for the column; the volumes' own words do the naming there.
        label.style.visibility = wide ? "" : "hidden";
        if (depthLabel) depthLabel.style.visibility = wide ? "" : "hidden";
        const row = atRest(x, y, z)[1];
        const top = clamp(Math.max(floor, row - label.offsetHeight / 2), 4, height - label.offsetHeight - 4);
        label.style.top = `${Math.round(top)}px`;
        label.style.left = `${Math.round(column)}px`;
        floor = top + label.offsetHeight + 2;
        const box = boxOf(label);
        if (box && wide) blocks.push(box.x0 - 6, box.y0 - 4, box.x1 + 6, box.y1 + 4);
        // The rule runs from the figure's edge on that row to the name.
        const span = spanAt(outline, (row - cy) / R);
        const from = (span ? cx + span[1] * R : cx) + 12 + 6 * unit;
        const to = column - 7;
        const mid = top + label.offsetHeight / 2;
        if (wide && to - from > 10) {
          leaders.push(from, row, to, mid);
          leaderLevel.push(i);
          blocks.push(from, Math.min(row, mid) - 5, to, Math.max(row, mid) + 5);
        }
        // Over the first of them, what the column measures.
        if (i === levels.length - 1 && depthLabel) {
          depthLabel.style.top = `${Math.round(Math.max(4, top - depthLabel.offsetHeight - 10))}px`;
          depthLabel.style.left = `${Math.round(column)}px`;
          const head = boxOf(depthLabel);
          if (head && wide) blocks.push(head.x0 - 6, head.y0 - 4, head.x1 + 6, head.y1 + 4);
        }
      }
    }

    /** The thing of the version that is showing nearest a place on screen, within so many pixels; -1 if none. */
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
      const ease = 1 - Math.exp(-dt * 6);
      for (let at = 0; at < L; at++) {
        if (network && network.order[at] >= 0) {
          if (run[at] <= 0.001) {
            dir[at] = network.fromUp[at];
            strength[at] = network.weight[at];
          } else {
            if (run[at] >= 0.999) dir[at] = network.fromUp[at];
            strength[at] += (network.weight[at] - strength[at]) * ease;
          }
          const spread = links[at].kind === 3 ? STAGGER_CLOUD : STAGGER;
          const goal = reduce ? 1 : smooth((clock[which] - network.order[at] * LAYER - delay[at] * spread) / RUN);
          if (goal > run[at]) run[at] = goal;
        } else if (run[at] > 0) {
          run[at] = reduce ? 0 : Math.max(0, run[at] - dt / DRAW_BACK);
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

    function draw(dt: number) {
      if (!ctx || !stage || !view) return;
      // On the sheet, white is ink and black is bare paper: black changes nothing under it.
      const ink = (alpha: number) => `rgba(255, 255, 255, ${clamp(alpha, 0, 1).toFixed(3)})`;
      const paper = "#000000";
      beads.length = 0;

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
      const want = chapterRef.current;
      const pace = reduce ? 1 : 1 - Math.exp(-dt * 3.2);
      gathered += ((want >= 1 ? 1 : 0) - gathered) * pace;
      deep += ((want >= 2 ? 1 : 0) - deep) * pace;
      const e = smooth(gathered);
      const d = smooth(deep);
      for (let i = 0; i < 4; i++) {
        H[i] = mix(mix(LEVELS[0][i], LEVELS[1][i], e), LEVELS[2][i], d);
        Z[i] = mix(mix(BOUNDS[0][i], BOUNDS[1][i], e), BOUNDS[2][i], d);
      }
      // The layers' names go to where the new step will put their layers.
      if (want !== laidFor) {
        laidFor = want;
        measure();
      }
      cosY = Math.cos(rotY);
      sinY = Math.sin(rotY);
      cosT = Math.cos(tilt);
      sinT = Math.sin(tilt);

      // Project the cloud.
      const span = Math.max(0.25, CLOUD_SPAN * Math.abs(cosT));
      const far = H[3] * sinT - span;
      const depth = 2 * span;
      // Which way up it is just now: nearer is lower on the screen only while it is seen from above.
      const fromAbove = sinT >= 0 ? 1 : -1;
      const facing = cosT >= 0 ? 1 : -1;
      // The top and the ideals stand on the axis, one over the other.
      place(0, H[0], 0);
      nx[0] = ox;
      ny[0] = oy;
      nNear[0] = 1;
      here[0] = deep;
      place(0, H[1], 0);
      for (let n = start[1]; n < start[2]; n++) {
        nx[n] = ox;
        ny[n] = oy;
        nNear[n] = 1;
        here[n] = presence[nodes[n].version] * deep;
        outX[n] = 1;
        outY[n] = 0;
      }
      // The symbols on their ring, which opens out as its version arrives:
      // each one's place, and which way is out from the middle as it stands now.
      for (let n = start[2]; n < U; n++) {
        const amount = presence[nodes[n].version];
        const r = RING * mix(0.45, 1, smooth(amount));
        const c = Math.cos(angle[n]);
        const s = Math.sin(angle[n]);
        place(c * r, H[2], s * r);
        nx[n] = ox;
        ny[n] = oy;
        here[n] = amount * gathered;
        outX[n] = c * cosY + s * sinY;
        const toward = -c * sinY + s * cosY;
        outY[n] = toward * fromAbove;
        nNear[n] = (toward * facing + 1) / 2;
      }
      // Each thing on its symbol's ring. While one version gives way to
      // another, a thing both carry crosses from its old ring to its new one.
      for (let t = 0; t < T; t++) {
        let wx = 0;
        let wz = 0;
        let total = 0;
        let most = 0;
        let fx = 0;
        let fz = 0;
        let gx = 0;
        let gz = 0;
        let hx = 0;
        let hz = 0;
        let found = false;
        for (let k = 0; k < V; k++) {
          const symbol = home[k * T + t];
          if (symbol < 0) continue;
          const open = mix(0.45, 1, smooth(presence[k]));
          const dx = Math.cos(drum[k * T + t]) * DRUM * open;
          const dz = Math.sin(drum[k * T + t]) * DRUM * open;
          const qx = Math.cos(angle[symbol]) * RING * open;
          const qz = Math.sin(angle[symbol]) * RING * open;
          const px = mix(dx, qx + Math.cos(spoke[k * T + t]) * WHEEL * open, e);
          const pz = mix(dz, qz + Math.sin(spoke[k * T + t]) * WHEEL * open, e);
          if (!found) {
            fx = px;
            fz = pz;
            hx = mix(dx, qx, e);
            hz = mix(dz, qz, e);
            found = true;
          }
          wx += px * presence[k];
          wz += pz * presence[k];
          gx += mix(dx, qx, e) * presence[k];
          gz += mix(dz, qz, e) * presence[k];
          total += presence[k];
          if (presence[k] > most) most = presence[k];
        }
        if (total > 0.001) place(gx / total, H[2], gz / total);
        else place(hx, H[2], hz);
        footX[t] = ox;
        footY[t] = oy;
        if (total > 0.001) place(wx / total, H[3], wz / total);
        else place(fx, H[3], fz);
        sx[t] = ox;
        sy[t] = oy;
        near[t] = clamp((od - far) / depth, 0, 1);
        naming[t] = most;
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
      leaderInk += ((turned ? 0 : 1) - leaderInk) * (1 - Math.exp(-dt * 5));
      if (leaderInk > 0.02 && leaders.length) {
        ctx.lineWidth = 0.6 * line;
        ctx.setLineDash([0.6 * line, 3 * line]);
        if (leadersNow.length !== leaders.length) {
          leadersNow.length = 0;
          leadersNow.push(...leaders);
        }
        for (let i = 0; i < leaders.length; i++) leadersNow[i] += (leaders[i] - leadersNow[i]) * pace;
        for (let i = 0; i < leaders.length; i += 4) {
          const shown = leaderLevel[i / 4] < 2 ? deep : 1;
          if (shown < 0.02) continue;
          ctx.strokeStyle = ink(0.55 * leaderInk * shown);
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
      const upward = cosT >= 0 ? 1 : -1;
      const sided = smooth((Math.abs(cosT) - 0.12) / 0.3);
      /** Where the far left or the far right of a volume's edge lands, at one height. */
      const tip = (y: number, side: -1 | 1): Point => {
        const scale = CAMERA / (CAMERA - y * sinT);
        return [cx + side * ZONE * R * scale, cy - y * cosT * R * scale];
      };
      const thick = Z[2] - Z[3] > 0.01;
      ctx.lineWidth = 0.7 * line;
      for (let i = 0; i < 4; i++) {
        if (i === 3 && !thick) continue;
        ctx.strokeStyle = ink(i === 0 ? 0.3 : 0.4);
        ctx.beginPath();
        for (let k = 0; k <= HOOP; k++) {
          const t = (k / HOOP) * TAU;
          place(Math.cos(t) * ZONE, Z[i], Math.sin(t) * ZONE);
          if (k === 0) ctx.moveTo(ox, oy);
          else ctx.lineTo(ox, oy);
        }
        ctx.stroke();
      }
      ctx.strokeStyle = ink(0.3);
      ctx.beginPath();
      for (const side of [-1, 1] as const) {
        const [x0, y0] = tip(Z[0], side);
        const [x1, y1] = tip(Z[1], side);
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y1);
      }
      ctx.stroke();
      // Each volume's word, at its top left, on the first of its own
      // surfaces the eye can see. Seen from above that is the top of the
      // first two; the third has the second standing on it, so its word
      // goes on its wall, tucked under the curve of the edge above. Seen
      // from straight above or below the volumes lie over one another, and
      // the words go.
      if (sided > 0.02) {
        ctx.font = `9px ${family}`;
        if (spaced) ctx.letterSpacing = "0.18px";
        ctx.textBaseline = "middle";
        for (let i = 0; i < 3; i++) {
          const room = Math.abs((Z[i] - Z[i + 1]) * cosT) * R;
          if (narrow) {
            // Too small to carry its words: each stands to the right of its volume, half way down it.
            const shown = sided * smooth((room - 9) / 6);
            if (shown < 0.02) continue;
            const [x0, y0] = tip(Z[i], 1);
            const [x1, y1] = tip(Z[i + 1], 1);
            ctx.fillStyle = ink(0.85 * shown);
            ctx.fillText(ZONE_WORD[i], Math.max(x0, x1) + 8, (y0 + y1) / 2);
            continue;
          }
          let tuck = 0;
          if (i === 2 && sinT > 0 && Z[1] - Z[2] > 0.004) {
            const across = ZONE * R;
            const along = clamp(1 - (16 + ctx.measureText(ZONE_WORD[i]).width) / across, -1, 1);
            tuck = across * Math.sqrt(1 - along * along) * sinT;
          }
          const shown = sided * smooth((room - tuck - 16) / 12);
          if (shown < 0.02) continue;
          const [x, y] = tip(Z[i], -1);
          ctx.fillStyle = ink(0.85 * shown);
          ctx.fillText(ZONE_WORD[i], x + 10, y + (12 + tuck) * upward);
        }
      }

      // The ring the symbols sit on, dashed.
      ctx.lineWidth = 0.7 * line;
      ctx.setLineDash([2.6 * line, 3.4 * line]);
      for (let k = 0; k < V; k++) {
        if (presence[k] < 0.02) continue;
        const r = mix(DRUM, RING, e) * mix(0.45, 1, smooth(presence[k]));
        ctx.strokeStyle = ink(0.38 * presence[k]);
        ctx.beginPath();
        for (let i = 0; i <= HOOP; i++) {
          const t = (i / HOOP) * TAU;
          const rr = r * hoop[i % HOOP];
          place(Math.cos(t) * rr, H[2], Math.sin(t) * rr);
          if (i === 0) ctx.moveTo(ox, oy);
          else ctx.lineTo(ox, oy);
        }
        ctx.stroke();
      }
      // In the first step the things stand on one ring of the same size, straight over it.
      if (e < 0.98) {
        for (let k = 0; k < V; k++) {
          if (presence[k] < 0.02) continue;
          const r = DRUM * mix(0.45, 1, smooth(presence[k]));
          ctx.strokeStyle = ink(0.38 * presence[k] * (1 - e));
          ctx.beginPath();
          for (let i = 0; i <= HOOP; i++) {
            const t = (i / HOOP) * TAU;
            place(Math.cos(t) * r, H[3], Math.sin(t) * r);
            if (i === 0) ctx.moveTo(ox, oy);
            else ctx.lineTo(ox, oy);
          }
          ctx.stroke();
        }
      }
      // Over each symbol, the ring its things sit on: a smaller copy of the ring it sits on itself.
      ctx.lineWidth = 0.6 * line;
      ctx.setLineDash([1.6 * line, 2.8 * line]);
      for (let n = start[2]; n < U; n++) {
        const amount = presence[nodes[n].version] * e;
        if (amount < 0.02) continue;
        const open = mix(0.45, 1, smooth(presence[nodes[n].version]));
        const mx = Math.cos(angle[n]) * RING * open;
        const mz = Math.sin(angle[n]) * RING * open;
        ctx.strokeStyle = ink((0.26 + 0.2 * nNear[n]) * amount);
        ctx.beginPath();
        for (let i = 0; i <= 48; i++) {
          const t = (i / 48) * TAU;
          place(mx + Math.cos(t) * WHEEL * open, H[3], mz + Math.sin(t) * WHEEL * open);
          if (i === 0) ctx.moveTo(ox, oy);
          else ctx.lineTo(ox, oy);
        }
        ctx.stroke();
      }
      ctx.setLineDash([]);

      // Every line there is, so the shape of the whole shows. The ladder
      // itself is inked: top to ideal, ideal to symbol. Symbol to top is
      // lighter, and the lines into the cloud are faintest of all.
      const STANDING = [0.7, 0.1, 0.5, 0.2];
      const HEFT = [0.9, 1, 1.1];
      for (let kind = 3; kind >= 0; kind--) {
        for (let k = 0; k < V; k++) {
          if (presence[k] < 0.02) continue;
          for (let h = 0; h < 3; h++) {
            const list = standing[(kind * V + k) * 3 + h];
            if (!list.length) continue;
            ctx.lineWidth = (kind === 3 ? 0.5 : kind === 1 ? 0.6 : 0.8) * line * (0.9 + 0.12 * h);
            const shown = kind === 3 ? 1 : deep;
            if (shown < 0.02) continue;
            ctx.strokeStyle = ink(STANDING[kind] * HEFT[h] * presence[k] * shown);
            ctx.beginPath();
            if (kind === 3) {
              // From each thing straight to the symbol under it, wherever that has got to.
              for (const at of list) {
                const t = links[at].down - U;
                ctx.moveTo(footX[t], footY[t]);
                ctx.lineTo(nx[U + t], ny[U + t]);
              }
            } else for (const at of list) hand(at, 1, 1);
            ctx.stroke();
          }
        }
      }

      // Where a line passes through a plane, a point: so each plane carries
      // its own section of the figure.
      // How far along a line the plane it passes through lies, between one height and another.
      const crossing = (plane: number, from: number, to: number) =>
        Math.abs(to - from) < 0.001 ? 0.5 : clamp((plane - from) / (to - from), 0, 1);
      const through = crossing(Z[1], H[2], H[3]);
      for (let k = 0; k < V; k++) {
        if (presence[k] < 0.02) continue;
        ctx.fillStyle = ink(0.8 * presence[k]);
        ctx.beginPath();
        for (let h = 0; h < 3; h++) {
          for (const at of standing[(3 * V + k) * 3 + h]) {
            const t = links[at].down - U;
            const x = mix(footX[t], nx[U + t], through);
            const y = mix(footY[t], ny[U + t], through);
            ctx.moveTo(x + 0.9 * unit, y);
            ctx.arc(x, y, 0.9 * unit, 0, TAU);
          }
        }
        ctx.fill();
        if (deep < 0.02) continue;
        ctx.fillStyle = ink(0.9 * presence[k] * deep);
        ctx.beginPath();
        for (const kind of [1, 2]) {
          // The ideal's lines and the deepest point's both pass through the second plane on their way up.
          const along = crossing(Z[2], kind === 2 ? H[1] : H[0], H[2]);
          for (let h = 0; h < 3; h++) {
            for (const at of standing[(kind * V + k) * 3 + h]) {
              const x = mix(nx[links[at].up], nx[links[at].down], along);
              const y = mix(ny[links[at].up], ny[links[at].down], along);
              ctx.moveTo(x + 1.1 * unit, y);
              ctx.arc(x, y, 1.1 * unit, 0, TAU);
            }
          }
        }
        ctx.fill();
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
          if (run[at] <= 0) {
            shade[at] = 255;
            continue;
          }
          const alpha =
            (0.22 + 0.34 * nNear[links[at].down]) *
            thin[which] *
            crowd *
            strength[at] *
            presence[links[at].version] *
            e *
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
          ctx.strokeStyle = ink((links[at].kind === 1 ? 0.62 : 1) * strength[at] * presence[links[at].version] * deep);
          ctx.beginPath();
          hand(at, dir[at], run[at]);
          ctx.stroke();
        }
      }
      ctx.setLineDash([]);

      // A thing lights as a line lands on it: solid for the first network,
      // open for the second, solid with a ring where both reach it.
      for (let n = U; n < N; n++) {
        const ka = lits[0][n];
        const kb = lits[1][n];
        const k = Math.max(ka, kb);
        if (k <= 0.01) {
          // Unlit, a thing is a small open circle on its ring.
          const shown = naming[n - U];
          if (shown < 0.02) continue;
          ctx.fillStyle = paper;
          ctx.strokeStyle = ink((0.4 + 0.4 * nNear[n]) * shown);
          ctx.lineWidth = 0.7 * line;
          ctx.beginPath();
          ctx.arc(nx[n], ny[n], (1.5 + 0.5 * nNear[n]) * unit, 0, TAU);
          ctx.fill();
          ctx.stroke();
          beads.push(nx[n], ny[n], (1.5 + 0.5 * nNear[n]) * unit, shown);
          continue;
        }
        const r = (1.8 + 0.9 * nNear[n]) * (0.4 + 0.6 * k) * unit * (n === a || n === b ? 1.5 : 1);
        rad[n] = r;
        const alpha = (0.55 + 0.45 * nNear[n]) * k;
        if (ka > 0.01) {
          ctx.fillStyle = ink(alpha);
          ctx.beginPath();
          blob(n, nx[n], ny[n], r);
          ctx.fill();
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
          blob(n, nx[n], ny[n], r + 0.3);
          ctx.fill();
          ctx.stroke();
        }
      }

      // The top three layers, far side first. The top is a point in a circle
      // with rays round it; the ideal is a dot; a symbol is a smaller one.
      // Each has paper under it so that lines do not run through it.
      // In the first step each thing's own symbol: a circle with a point in it, as the symbols proper are.
      if (e < 0.97) {
        for (let t = 0; t < T; t++) {
          const shown = naming[t] * (1 - e);
          if (shown < 0.02) continue;
          const r = (2 + 0.6 * nNear[U + t]) * unit;
          ctx.fillStyle = paper;
          ctx.strokeStyle = ink((0.5 + 0.4 * nNear[U + t]) * shown);
          ctx.lineWidth = 0.8 * line;
          ctx.beginPath();
          ctx.arc(footX[t], footY[t], r, 0, TAU);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = ink((0.6 + 0.4 * nNear[U + t]) * shown);
          ctx.beginPath();
          ctx.arc(footX[t], footY[t], 0.4 * r, 0, TAU);
          ctx.fill();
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
          // The deepest point: a small triangle with a point in it, and rays all round.
          const r = 8.5 * unit * (n === a || n === b ? 1.12 : 1);
          rad[n] = r + 12 * unit;
          ctx.lineWidth = 0.9 * line;
          ctx.strokeStyle = ink(mix(0.85, 1, on));
          ctx.beginPath();
          for (let k = 0; k < RAYS; k++) {
            const turn = (k / RAYS) * TAU + 0.13;
            const c = Math.cos(turn);
            const s = Math.sin(turn);
            const r0 = r + 2.6 * unit;
            const r1 = r + (k % 2 ? 6.5 : 11) * unit;
            ctx.moveTo(x + c * r0, y + s * r0);
            ctx.lineTo(x + c * r1, y + s * r1);
          }
          ctx.stroke();
          ctx.fillStyle = paper;
          ctx.lineWidth = 1.3 * line;
          ctx.beginPath();
          ctx.moveTo(x, y - r);
          ctx.lineTo(x + r * 0.866, y + r * 0.5);
          ctx.lineTo(x - r * 0.866, y + r * 0.5);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = ink(mix(0.9, 1, on));
          ctx.beginPath();
          ctx.arc(x, y + 0.2 * unit, 1.7 * unit, 0, TAU);
          ctx.fill();
          continue;
        }
        if (tier === 1) {
          // The ideal, cut as an engraver would cut a pyramid seen from
          // underneath: its point down, one face left white, one hatched, one black.
          const r = 17 * unit * (n === a || n === b ? 1.1 : 1) * mix(0.5, 1, amount);
          rad[n] = r;
          const lx = x - r * 0.866;
          const rx = x + r * 0.866;
          const ty = y - r * 0.5;
          const by = y + r;
          const only = kb > 0.02 && ka <= 0.02; // lit by the second network alone: an outline
          ctx.globalAlpha = amount;
          ctx.fillStyle = paper;
          ctx.beginPath();
          ctx.moveTo(lx - 2 * unit, ty - 1.5 * unit);
          ctx.lineTo(rx + 2 * unit, ty - 1.5 * unit);
          ctx.lineTo(x, by + 2.5 * unit);
          ctx.closePath();
          ctx.fill();
          const dark = mix(0.86, 1, on);
          if (!only) {
            // The black face.
            ctx.fillStyle = ink(dark);
            ctx.beginPath();
            ctx.moveTo(x, y);
            ctx.lineTo(rx, ty);
            ctx.lineTo(x, by);
            ctx.closePath();
            ctx.fill();
            // The hatched face: level strokes, closer together as it lights.
            const gap = mix(2.5, 1.8, on) * unit;
            ctx.strokeStyle = ink(dark);
            ctx.lineWidth = 0.8 * line;
            ctx.beginPath();
            for (let yy = ty + gap; yy < by - 0.5; yy += gap) {
              const edge = lx + ((x - lx) * (yy - ty)) / (by - ty);
              const fold = yy <= y ? lx + ((x - lx) * (yy - ty)) / (y - ty) : x;
              if (fold - edge < 0.8) continue;
              ctx.moveTo(edge, yy);
              ctx.lineTo(fold, yy);
            }
            ctx.stroke();
          }
          ctx.strokeStyle = ink(dark);
          ctx.lineWidth = (only ? 1 : 1.5) * line;
          if (only) ctx.setLineDash([2 * line, 2.6 * line]);
          ctx.beginPath();
          ctx.moveTo(lx, ty);
          ctx.lineTo(rx, ty);
          ctx.lineTo(x, by);
          ctx.closePath();
          ctx.moveTo(lx, ty);
          ctx.lineTo(x, y);
          ctx.lineTo(rx, ty);
          ctx.moveTo(x, y);
          ctx.lineTo(x, by);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.globalAlpha = 1;
          continue;
        }
        // A symbol: a circle with a point in it, which fills as it lights.
        const back = 0.7 + 0.3 * nNear[n];
        const r = 3.6 * (0.9 + 0.2 * nNear[n]) * unit * (n === a || n === b ? 1.25 : 1) * mix(0.5, 1, amount);
        rad[n] = r;
        ctx.fillStyle = paper;
        ctx.strokeStyle = ink(mix(0.75, 1, on) * back * amount);
        ctx.lineWidth = 1 * line;
        if (kb > 0.02 && ka <= 0.02) ctx.setLineDash([1.6 * line, 2 * line]);
        ctx.beginPath();
        ctx.arc(x, y, r, 0, TAU);
        ctx.globalAlpha = amount;
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = ink(mix(0.8, 1, on) * back * amount);
        ctx.beginPath();
        ctx.arc(x, y, mix(0.36 * r, r, smooth(ka)), 0, TAU);
        ctx.fill();
        if (ka > 0.02 && kb > 0.02) {
          ctx.strokeStyle = ink(0.7 * Math.min(ka, kb) * back);
          ctx.lineWidth = 0.9 * line;
          ctx.beginPath();
          ctx.arc(x, y, r + 2.3 * unit, 0, TAU);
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
      const pointed = hoverRef.current !== null && valid(hoverRef.current, v) ? hoverRef.current : -1;
      wanted.length = 0;
      if (pointed >= 0) wanted.push(pointed);
      for (const n of held) if (valid(n, v) && !wanted.includes(n)) wanted.push(n);
      const clockNow = performance.now();
      for (let s = 0; s < SLOTS; s++) {
        const el = picRefs.current[s];
        if (el && slotNode[s] >= 0 && !wanted.includes(slotNode[s])) {
          slotNode[s] = -1;
          slotFree[s] = clockNow + 200;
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
        el.style.width = `${picture.w}px`;
        el.style.height = `${picture.h}px`;
        if (inner) inner.style.backgroundImage = `url("${PICTURE_ROOT}${picture.file}")`;
        slotNode[s] = n;
        slotW[s] = picture.w;
        slotH[s] = picture.h;
        slotSide[s] = -1;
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
        el.style.transform = `translate(${px.toFixed(1)}px, ${py.toFixed(1)}px)`;
        picBoxes.push(px, py, px + w, py + h);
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
            relY = n === 0 ? 0 : rad[n] + 1.5 * unit;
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
              const slot = axis || k < 3 || k > 4 ? k : (k === 3) === outY[n] > 0.3 ? 3 : 4;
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
        const target = accepted[n] ? 1 : 0;
        labelAlpha[n] = reduce
          ? target
          : labelAlpha[n] + (target - labelAlpha[n]) * (1 - Math.exp(-dt * (target ? 5 : 8)));
        const alpha = labelAlpha[n] * (n < U ? here[n] : 1);
        if (alpha < 0.02) return;
        const x = nx[n] + labelX[n];
        const y = ny[n] + labelY[n] + 0.5;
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

      // Now the page itself: paper, the volumes, and the sheet over them.
      // The grey volume and the black one are solid; whichever is further
      // from the eye goes down first, so the nearer hides what it covers.
      view.setTransform(dpr, 0, 0, dpr, 0, 0);
      view.globalCompositeOperation = "source-over";
      view.fillStyle = paperTone;
      view.fillRect(0, 0, width, height);
      const rim = (y: number): Point[] => {
        const points: Point[] = [];
        for (let k = 0; k < HOOP; k++) {
          const t = (k / HOOP) * TAU;
          place(Math.cos(t) * ZONE, y, Math.sin(t) * ZONE);
          points.push([ox, oy]);
        }
        return points;
      };
      const trace = (points: Point[]) => {
        view.beginPath();
        points.forEach(([x, y], k) => (k ? view.lineTo(x, y) : view.moveTo(x, y)));
        view.closePath();
        view.fill();
      };
      for (const i of sinT >= 0 ? [1, 0] : [0, 1]) {
        if (Z[i + 1] - Z[i + 2] < 0.004) continue;
        const over = rim(Z[i + 1]);
        const under = rim(Z[i + 2]);
        view.fillStyle = ZONE_SIDE[i];
        trace(outlineOf([...over, ...under]));
        view.fillStyle = ZONE_FACE[i];
        trace(sinT >= 0 ? over : under);
      }
      view.setTransform(1, 0, 0, 1, 0, 0);
      view.globalCompositeOperation = "difference";
      view.drawImage(sheet, 0, 0);
      view.globalCompositeOperation = "source-over";
      view.setTransform(dpr, 0, 0, dpr, 0, 0);
      // What is conscious is white: the things, wherever they are seen against.
      for (let i = 0; i < beads.length; i += 4) {
        view.fillStyle = `rgba(255, 255, 255, ${clamp(beads[i + 3], 0, 1).toFixed(3)})`;
        view.beginPath();
        view.arc(beads[i], beads[i + 1], Math.max(0.5, beads[i + 2] - 0.3 * line), 0, TAU);
        view.fill();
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

    // The pictures are small; fetch them all once things have settled, a few
    // at a time, so one is there the moment it is asked for.
    const files = Object.values(PICTURES).map((picture) => picture.file);
    let fetched = 0;
    let fetching = window.setTimeout(function more() {
      for (let k = 0; k < 10 && fetched < files.length; k++) new Image().src = `${PICTURE_ROOT}${files[fetched++]}`;
      if (fetched < files.length) fetching = window.setTimeout(more, 250);
    }, 1500);

    // The pointer. Where it is, is followed everywhere on the page, so a
    // point can be lit through the text that lies over it. On the figure
    // itself a drag turns and tips it, and a press that does not move holds
    // whatever is under it or lets go of everything.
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
      tilt += dy;
      velY = clamp(0.5 * velY + 0.5 * (dx / seconds), -5, 5);
      velT = clamp(0.5 * velT + 0.5 * (dy / seconds), -5, 5);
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
        else setPins((current) => (current.length ? [] : current));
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
            data-off={i < 2 && chapter < 2 ? "true" : undefined}
            data-sl-clear="label"
            ref={(node) => {
              tierRefs.current[i] = node;
            }}
          >
            {tier} <span>{i === 3 || (i === 2 && chapter === 0) ? "∞" : tally[i]}</span>
          </p>
        ))}

        <p className="sl-fig-tier sl-fig-depth" ref={depthRef} aria-hidden="true">
          Depth <span>↓</span>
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

        <div className="sl-fig-nodes" role="group" aria-label="The deepest ideal, the ideal and its symbols">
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
            disabled={chapter === 0}
            onClick={() => setChapter((c) => Math.max(0, c - 1))}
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
            disabled={chapter === STEPS.length - 1}
            onClick={() => setChapter((c) => Math.min(STEPS.length - 1, c + 1))}
          >
            →
          </button>
          <span className="sl-step-says" aria-live="polite">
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
            Hover any dot to light its network. Click to hold it, then hover another to compare. Drag to turn.
          </span>
          <span className="sl-hint-touch">Tap any dot, then another to compare. Drag to turn.</span>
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
