"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import {
  Buffers,
  fill,
  halves,
  insideOutlines,
  measure,
  probes,
  silhouette,
  slabs,
  symbols,
  type SymbolDef,
  type SymbolLayer,
} from "./geometry";
import { Physics, type Body } from "./physics";
import { TIME, makeEnvironment, makeSkins } from "./skins";
import "./symbolbuilder.css";

/**
 * A dot is taken from the dock and pulled apart into two. The square that has
 * the line between them as its diagonal is where a symbol is drawn: which
 * symbol, the dot does not say until it is pulled. A third dot then comes to
 * the square's upper corner and pulls the symbol out into a block, toward the
 * viewer or away. Some symbols do not come out straight: they have a form of
 * their own, and at certain depths it is finished, and the pull settles there.
 *
 * The room between the dots is shaded and ruled, a box of it once there is
 * depth, so that what is being pulled is the room and the symbol is what is in
 * it.
 *
 * A block can be turned in the hand, and stays how it was left. Its dots still
 * work from any angle. Shift and a drag moves a figure, Option and a drag pulls
 * a copy off it. A drag that starts on the empty page draws a band, and what it
 * crosses is picked: picked figures move together, and can be merged into one.
 *
 * Once there is a symbol there are more things to give it. Effects changes
 * what it is made of. Weight lets go of a block: it falls to the bottom of the
 * window and knocks against whatever is in its way, and from then on it is
 * only thrown about, not shaped, until the weight is taken off again. Animate
 * wakes a figure up, and what it does then depends on what it is: one sketch
 * is a saw that spins and cuts what it meets, one a vine that flowers across
 * the page, some are ships.
 *
 * The handling of the dots is the Basis trust study's, with a symbol where its
 * ruled square was.
 */

/** A dot's radius, and the side of one cell of the grid everything settles to, in pixels. */
const R = 12;
const CELL = 14;
/** How far back a symbol has tipped by the time it is as deep as it is wide. */
const TIP = 0.72;
/** Fewer cells a side than this and two dots fall back into one. */
const LEAST = 3;
/** The third comes once the square is at least this many cells a side. */
const ROOM = 3.5;
/** A dot can be caught this far outside its edge. */
const REACH = 9;
/** Settling closes this share of what is left every SETTLE milliseconds. */
const SETTLE = 90;
/** The furthest a block can be pulled either way, in cells. */
const TALLEST = 40;
/** A drag this many pixels long turns a block one radian. */
const TURN = 150;
/** Let go while moving, it keeps turning, and loses this share of its speed every GLIDE milliseconds. */
const GLIDE = 500;
/** A press that moves less than this is a click, not a drag. */
const CLICK = 4;
/** The pointer counts as on a block this far outside it. */
const NEAR = 34;
/** The dots wait this long after the pointer has gone, then take FADE to go. They come back in SHOW. */
const LINGER = 120;
const FADE = 160;
const SHOW = 110;
/** Too nearly edge-on to say where in a plane, or along a line, the pointer is. */
const EDGE_ON = 0.25;
/** Left alone, a flat symbol turns to the nearest of these, in radians: upright is one of them. */
const NOTCH = Math.PI / 12;
/** A depth that would rest this near to where a form is finished rests there instead. */
const MAGNET = CELL;
/** How many dots wait in the dock, and how long an empty place takes to fill. */
const PLACES = 9;
const REFILL = 650;
/** How many steps back can be taken. */
const MEMORY = 80;
/** The room between the dots is ruled every this many cells. */
const RULE = 2;
/** The space kept between one of a form and the next, as a share of how deep one is: to begin with, and at most. */
const SPACE = 0.5;
const SPACE_MOST = 2;
/** How long the run of the knob that sets it is, how far in from the corner it starts, and how big the knob is, in pixels. */
const RUN = 72;
const RUN_IN = 18;
const KNOB = 5.5;
/** What a saw takes out of what it cuts, in pixels, and how long a thing is safe after it has been cut. */
const KERF = 5;
const SPARED = 550;
/** A saw's turning, in radians a second. */
const SAW = 9;
/** No more figures than this come of things that make more of themselves. */
const CROWD = 90;
/** How fast a vine grows, in pixels a millisecond, how far it goes between flowers, and how many it has. */
const CREEP = 0.075;
const BETWEEN = 96;
const FLOWERS = 22;

const INK = "#0b0b0b";
const GROUND = "#dbd9d3";
const MAGENTA = "#ff1fc4";

/** What each sketch does when it is woken. One that is not here only breathes. */
type Nature = "saw" | "vine" | "ship" | "awake";
const NATURES: Record<string, Nature> = { sun: "saw", clover: "vine", blades: "ship", flag: "ship", fold: "ship" };
const NATURE_NAMES: Record<Nature, string> = { saw: "Saw", vine: "Vine", ship: "Ship", awake: "Awake" };
/** Which way a ship's nose points, in its sketch. */
const NOSES: Record<string, [number, number]> = { blades: [1, 0], flag: [-1, 1], fold: [0, -1] };

const KEYS = [
  ["Drag", "Turn"],
  ["Shift + drag", "Move"],
  ["Option + drag", "Duplicate"],
  ["Click", "Select"],
  ["Drag the page", "Select several"],
  ["⌘ + click", "Select more"],
  ["M", "Merge"],
  ["⌘ Z", "Undo"],
  ["Double-click", "Set back"],
  ["Delete", "Remove"],
];

const STAGES = [
  "Take a dot from the dock, or pull this one apart.",
  "Keep pulling.",
  "A symbol. Either dot sizes and turns it. Pull the third toward you or away.",
  "A block. Drag it to turn it, then give it effects, or weight.",
  "A block. Still yours to change, from any side.",
  "It has weight now. Throw it. Take the weight off to shape it again.",
  "Several picked. Drag one to move them all, or merge them into one figure.",
  "Picked. The knob on its edge sets how far apart the ones in its row are.",
  "It is awake. Catch it if you can. Animate again puts it back to sleep.",
];

/** The room between the dots: its sides, shaded, and ruled a cell apart from the dot that is holding still. */
const CAGE_VERTEX = `
uniform vec2 uZ;
varying vec3 vAt;
varying vec3 vFace;
void main() {
	vAt = vec3( position.xy, mix( uZ.x, uZ.y, position.z + 0.5 ) );
	vFace = normal;
	gl_Position = projectionMatrix * modelViewMatrix * vec4( vAt, 1.0 );
}`;
const CAGE_FRAGMENT = `
uniform vec2 uFrom;
uniform float uPer;
uniform float uAlpha;
uniform float uTint;
uniform float uRule;
uniform vec3 uInk;
varying vec3 vAt;
varying vec3 vFace;
void main() {
	vec3 q = ( vAt - vec3( uFrom, 0.0 ) ) * uPer;
	vec3 w = max( fwidth( q ), vec3( 0.00001 ) );
	vec3 d = abs( fract( q - 0.5 ) - 0.5 ) / w;
	vec3 on = ( 1.0 - smoothstep( 0.4, 1.2, d ) ) * ( 1.0 - smoothstep( 0.22, 0.6, w ) );
	vec3 across = 1.0 - abs( vFace );
	float line = max( on.x * across.x, max( on.y * across.y, on.z * across.z ) );
	gl_FragColor = vec4( uInk, uAlpha * ( uTint + uRule * line ) );
}`;

type Point = { x: number; y: number };
type Vec = [number, number, number];
type Dot = "a" | "b" | "c";
type Hold = "a" | "b" | "c" | "turn" | "move" | "grab" | "gap";
type Act = "effects" | "weight" | "animate" | "merge" | "undo" | "reset" | "every";

/**
 * One sketch in a figure. A figure fresh from the dock has one, filling its
 * square; a merged one has every part of everything that went into it.
 */
type Part = {
  sym: SymbolDef;
  /** Where its own square is in the figure's: which way its right, its up and its depth go, and where its middle is, in sides of the figure's square. */
  m: number[];
  /** How deep it is, as a share of the figure's depth. */
  deep: number;
  /** How many layers of other parts it lies on. */
  lift: number;
  skin: number;
  /** The space between one of its form and the next, as a share of how deep one is. */
  gap: number;
};

/** A vine's stem, where it has got to, and the stalks its flowers are on. */
type Vine = { path: Point[]; stalks: [Point, Point][]; tip: Point; heading: number; /** Where in its winding it began. */ curl: number; since: number; made: number; side: number };

/** What something that steers itself has in mind: where its nose was when its body was made, where it is making for and until when, and where it has been. */
type Mind = { nose: number; aim: number; until: number; way: number; stuck: number; trail: Point[] };

type Drawn = {
  part: Part;
  layer: SymbolLayer;
  mesh: THREE.Mesh;
  buffers: Buffers;
  /** The arrays the mesh was last made on: when the buffers outgrow them, it is made again. */
  position: Float32Array | null;
  index: Uint32Array | null;
  depth: number;
  skin: number;
  gap: number;
};

type Cage = { group: THREE.Group; back: THREE.ShaderMaterial; front: THREE.ShaderMaterial };

/**
 * One figure, measured from the middle of the window with y going up. The two
 * dots are on its X, half of `apart` either side of `mid`; the square's other
 * corners are on its Y; its depth is along its Z. Until it has been turned by
 * hand those three are worked out from `dir` and the depth, which tips the
 * symbol back as it deepens. Once it has, they are simply kept.
 */
type Figure = {
  parts: Part[];
  mid: Vec;
  dir: Point;
  /** Which side of the line between the two the third stands on: the upper one. */
  side: number;
  apart: number;
  height: number;
  single: boolean;
  /** Whichever of the two is holding still. */
  anchor: "a" | "b";
  turned: boolean;
  homing: boolean;
  X: Vec;
  Y: Vec;
  Z: Vec;
  third: number;
  dots: number;
  away: number;
  spin: { x: number; y: number; rate: number };
  /** Where it is making its own way to, after a click in the dock. */
  goal: Point | null;
  weight: boolean;
  /** Picked: the tools act on it, and it moves with whatever else is. */
  picked: boolean;
  /** How lit its room is for being picked, and how much of it shows for the pointer being on it. */
  glow: number;
  room: number;
  /** Woken: it does whatever is in its nature. */
  alive: boolean;
  /** One that came of another: its dots keep out of sight until the pointer is on it. */
  quiet: boolean;
  mind: Mind | null;
  vine: Vine | null;
  /** A flower still opening: how far apart its dots will be, and how deep it will be. */
  bloom: { apart: number; height: number } | null;
  /** When it was last cut, and the speed it was sent off with. */
  cutAt: number;
  kick: Point | null;
  /** Come to rest, with nothing still easing. */
  eased: boolean;
  /** What its form is, if it is just as deep as makes it one. */
  done: string | null;
  body: Body | null;
  bodyKey: string;
  /** How it stood when its body was made: the body only ever turns it about the line of sight from there. */
  stood: { X: Vec; Y: Vec; Z: Vec; z: number } | null;
  pulse: number;
  a: Vec;
  b: Vec;
  c: Vec;
  box: [number, number, number, number];
  /** What the sketch calls right and up, and how far along its depth its room runs, in sides of its square. */
  right: Vec;
  up: Vec;
  low: number;
  high: number;
  group: THREE.Group;
  cage: Cage;
  drawn: Drawn[];
};

/** Everything about a figure that is worth keeping, to put it back as it was. */
type Kept = {
  parts: Part[];
  mid: Vec;
  dir: Point;
  side: number;
  apart: number;
  height: number;
  single: boolean;
  anchor: "a" | "b";
  turned: boolean;
  X: Vec;
  Y: Vec;
  Z: Vec;
  third: number;
  weight: boolean;
  picked: boolean;
  alive: boolean;
  quiet: boolean;
  vine: Vine | null;
};

const vec = (v: Vec): Vec => [v[0], v[1], v[2]];

/** v turned about a unit axis, by an angle. */
function about(v: Vec, k: Vec, angle: number): Vec {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const dot = (k[0] * v[0] + k[1] * v[1] + k[2] * v[2]) * (1 - cos);
  return [
    v[0] * cos + (k[1] * v[2] - k[2] * v[1]) * sin + k[0] * dot,
    v[1] * cos + (k[2] * v[0] - k[0] * v[2]) * sin + k[1] * dot,
    v[2] * cos + (k[0] * v[1] - k[1] * v[0]) * sin + k[2] * dot,
  ];
}

/** A part that fills its figure's square. */
const WHOLE = [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0];

/** Where a point of a part is in its figure's square. */
const within = (m: number[], x: number, y: number, z: number): Vec => [
  m[0] * x + m[3] * y + m[6] * z + m[9],
  m[1] * x + m[4] * y + m[7] * z + m[10],
  m[2] * x + m[5] * y + m[8] * z + m[11],
];

/** How big a part's square is, in sides of its figure's. */
const scaleOf = (m: number[]) => Math.hypot(m[0], m[1], m[2]);

/** One placing after another: a part's in its figure, and then that figure's in a larger one. */
function compose(outer: number[], inner: number[]): number[] {
  const out: number[] = [];
  for (let i = 0; i < 12; i += 3) {
    const x = inner[i];
    const y = inner[i + 1];
    const z = inner[i + 2];
    out.push(
      outer[0] * x + outer[3] * y + outer[6] * z + (i === 9 ? outer[9] : 0),
      outer[1] * x + outer[4] * y + outer[7] * z + (i === 9 ? outer[10] : 0),
      outer[2] * x + outer[5] * y + outer[8] * z + (i === 9 ? outer[11] : 0),
    );
  }
  return out;
}

const spanOf = (s: Figure) => s.apart / Math.SQRT2;
const floorsOf = (s: Figure) => Math.round(s.height / CELL);
/** How far back the symbol is tipped when the block is this deep. */
const tipFor = (s: Figure, height: number) => {
  const span = spanOf(s);
  return span > 0 ? TIP * Math.min(1, Math.abs(height) / span) : 0;
};

/** How deep one of a figure's parts is, in sides of the part's own square. */
const depthOf = (s: Figure, part: Part) => {
  const span = spanOf(s) * scaleOf(part.m);
  return span > 0 ? (part.deep * s.height) / span : 0;
};

/** Where its three directions point when it has not been turned by hand. */
function rest(s: Figure): [Vec, Vec, Vec] {
  const ux = -s.dir.y * s.side;
  const uy = s.dir.x * s.side;
  const tip = tipFor(s, s.height);
  const cos = Math.cos(tip);
  const sin = Math.sin(tip);
  return [
    [s.dir.x, s.dir.y, 0],
    [ux * cos, uy * cos, -sin],
    [ux * sin, uy * sin, cos],
  ];
}

function settle(s: Figure) {
  if (s.turned) return;
  [s.X, s.Y, s.Z] = rest(s);
}

/** Turn the whole figure about the middle of the block, so it turns in place. */
function turn(s: Figure, axis: Vec, angle: number) {
  const before = s.Z;
  s.X = about(s.X, axis, angle);
  s.Y = about(s.Y, axis, angle);
  s.Z = about(s.Z, axis, angle);
  const half = s.height / 2;
  s.mid = [
    s.mid[0] + half * (before[0] - s.Z[0]),
    s.mid[1] + half * (before[1] - s.Z[1]),
    s.mid[2] + half * (before[2] - s.Z[2]),
  ];
}

const see = (s: Figure, x: number, y: number, z: number): Vec => [
  s.mid[0] + x * s.X[0] + y * s.Y[0] + z * s.Z[0],
  s.mid[1] + x * s.X[1] + y * s.Y[1] + z * s.Z[1],
  s.mid[2] + x * s.X[2] + y * s.Y[2] + z * s.Z[2],
];

/** What the sketch calls right and up, from the line between the two dots and the way the depth goes: the dots are its top left and bottom right. */
function uprightOf(X: Vec, Z: Vec): [Vec, Vec] {
  const p: Vec = [Z[1] * X[2] - Z[2] * X[1], Z[2] * X[0] - Z[0] * X[2], Z[0] * X[1] - Z[1] * X[0]];
  const k = Math.SQRT1_2;
  return [
    [(X[0] + p[0]) * k, (X[1] + p[1]) * k, (X[2] + p[2]) * k],
    [(p[0] - X[0]) * k, (p[1] - X[1]) * k, (p[2] - X[2]) * k],
  ];
}

/**
 * The room a figure's parts take along its depth, in sides of its square, and
 * how far its lowest corner is below the middle of its square, in pixels.
 */
function extent(s: Figure, right: Vec, up: Vec) {
  const span = spanOf(s);
  let low = 0;
  let high = 0;
  let lowest = Infinity;
  for (const part of s.parts) {
    const depth = depthOf(s, part);
    for (let i = 0; i < 8; i += 1) {
      const p = within(part.m, i & 1 ? 0.5 : -0.5, i & 2 ? 0.5 : -0.5, i & 4 ? depth : 0);
      low = Math.min(low, p[2]);
      high = Math.max(high, p[2]);
      lowest = Math.min(lowest, (right[2] * p[0] + up[2] * p[1] + s.Z[2] * p[2]) * span);
    }
  }
  return { low, high, lowest: Number.isFinite(lowest) ? lowest : 0 };
}

/** How deep one of a part's form is, in pixels of its figure's depth: nought if it has none. */
function unitOf(s: Figure, part: Part) {
  if (!part.sym.form || part.deep === 0 || !part.sym.finishes.length) return 0;
  return Math.abs((part.sym.finishes[0].step * scaleOf(part.m) * spanOf(s)) / part.deep);
}

/** The depth nearest to `height` at which one of a figure's parts is finished, with however many of its form that takes, and what it is called then. */
function finish(s: Figure, height: number): { at: number; name: string } | null {
  let best: { at: number; name: string } | null = null;
  for (const part of s.parts) {
    const unit = unitOf(s, part);
    if (unit < CELL * 0.75) continue;
    /* So many of them, and the spaces between. */
    const count = Math.max(1, Math.round((Math.abs(height) / unit + part.gap) / (1 + part.gap)));
    const at = (height < 0 ? -1 : 1) * unit * (count * (1 + part.gap) - part.gap);
    if (Math.abs(at) > TALLEST * CELL) continue;
    if (!best || Math.abs(at - height) < Math.abs(best.at - height)) {
      best = { at, name: count > 1 ? `${part.sym.form} \u00d7 ${count}` : (part.sym.form as string) };
    }
  }
  return best;
}

/** Where in its row a figure's depth has got to: so many whole ones and their spaces, then so much of one, then so much of the space after it. */
type Phase = { unit: number; way: number; whole: number; part: number; between: number };
function phaseOf(s: Figure): Phase | null {
  const lead = s.parts.find((part) => unitOf(s, part) > 0);
  if (!lead) return null;
  const unit = unitOf(s, lead);
  const reach = Math.abs(s.height) / unit;
  const pitch = 1 + lead.gap;
  const way = s.height < 0 ? -1 : 1;
  const whole = Math.floor(reach / pitch + 1e-6);
  const over = Math.max(0, reach - whole * pitch);
  /* Just past a whole one and its space is the same as all of the one before, and all of the space after it. */
  if (whole > 0 && over < 1e-6) return { unit, way, whole: whole - 1, part: 1, between: lead.gap > 0 ? 1 : 0 };
  return { unit, way, whole, part: Math.min(over, 1), between: lead.gap > 0 && over > 1 ? Math.min(1, (over - 1) / lead.gap) : 0 };
}

/** What a figure does when it is woken: whatever the first of its parts with a nature does. */
function natureOf(s: Figure): Nature {
  for (const part of s.parts) {
    const nature = NATURES[part.sym.id.split("/")[0]];
    if (nature) return nature;
  }
  return "awake";
}

const wrap = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));

/** Where a depth comes to rest: on a whole cell, or where its form is finished if that is near. */
function rested(s: Figure) {
  const whole = Math.round(s.height / CELL) * CELL;
  if (Math.abs(s.height) <= CELL / 2) return whole;
  const done = finish(s, s.height);
  return done && Math.abs(done.at - whole) <= MAGNET ? done.at : whole;
}

/** Whether two parts of one flat figure lie on one another. */
function overlap(p: Part, q: Part) {
  const share = (a: Part, b: Part) => {
    const det = b.m[0] * b.m[4] - b.m[3] * b.m[1];
    if (Math.abs(det) < 1e-9) return 0;
    let all = 0;
    let hit = 0;
    for (const layer of a.sym.layers) {
      for (const point of probes(layer.outlines)) {
        const x = a.m[0] * point.x + a.m[3] * point.y + a.m[9] - b.m[9];
        const y = a.m[1] * point.x + a.m[4] * point.y + a.m[10] - b.m[10];
        const local = { x: (x * b.m[4] - y * b.m[3]) / det, y: (y * b.m[0] - x * b.m[1]) / det };
        all += 1;
        if (b.sym.layers.some((under) => insideOutlines(local, under.outlines))) hit += 1;
      }
    }
    return all ? hit / all : 0;
  };
  return share(p, q) > 0.08 || share(q, p) > 0.08;
}

const tiersOf = (part: Part) => part.sym.layers.reduce((most, layer) => Math.max(most, layer.tier), 0);

const clone = (part: Part): Part => ({ ...part, m: [...part.m] });
const cloneVine = (vine: Vine | null): Vine | null =>
  vine && {
    ...vine,
    path: vine.path.map((p) => ({ ...p })),
    stalks: vine.stalks.map(([a, b]) => [{ ...a }, { ...b }]),
    tip: { ...vine.tip },
  };

function shuffled<T>(list: T[]): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export default function SymbolBuilder() {
  const rootRef = useRef<HTMLElement>(null);
  const actRef = useRef<(what: Act, all: boolean) => void>(() => {});

  useEffect(() => {
    const root = rootRef.current;
    const canvas = root?.querySelector<HTMLCanvasElement>(".sb-scene");
    const over = root?.querySelector<HTMLCanvasElement>(".sb-dots");
    const dock = root?.querySelector<HTMLElement>(".sb-dock");
    const places = root ? Array.from(root.querySelectorAll<HTMLButtonElement>(".sb-place")) : [];
    const skinName = root?.querySelector<HTMLElement>("[data-says='skin']");
    const weightName = root?.querySelector<HTMLElement>("[data-says='weight']");
    const mergeName = root?.querySelector<HTMLElement>("[data-says='merge']");
    const formName = root?.querySelector<HTMLElement>("[data-says='form']");
    const below = root?.querySelector<HTMLCanvasElement>(".sb-under");
    const btx = below?.getContext("2d");
    const hints = places.map((place) => place.querySelector<SVGPathElement>("path"));
    const animateName = root?.querySelector<HTMLElement>("[data-says='animate']");
    const animateButton = root?.querySelector<HTMLButtonElement>("[data-tool='animate']");
    const weightButton = root?.querySelector<HTMLButtonElement>("[data-tool='weight']");
    const mergeButton = root?.querySelector<HTMLButtonElement>("[data-tool='merge']");
    const undoButton = root?.querySelector<HTMLButtonElement>("[data-tool='undo']");
    const axes = root ? Array.from(root.querySelectorAll<HTMLElement>("[data-axis]")) : [];
    const ctx = over?.getContext("2d");
    if (!root || !canvas || !over || !dock || !ctx || !skinName || !weightName || !mergeName || !formName) return;
    if (!weightButton || !mergeButton || !undoButton || !below || !btx || !animateName || !animateButton) return;
    /* Set here and not in the markup: a button React was told is disabled never hears its clicks, whatever becomes of it since. */
    mergeButton.disabled = true;
    undoButton.disabled = true;

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    const shapes = symbols();
    const skins = makeSkins();

    /* The scene: looked at square on, a pixel to the unit. The page is at nought and everything lies on it, so a shadow starts where its block does. */
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    renderer.setClearColor(0x000000, 0);
    renderer.toneMapping = THREE.NeutralToneMapping;
    renderer.toneMappingExposure = 1;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    const scene = new THREE.Scene();
    scene.environment = makeEnvironment(renderer);
    scene.environmentIntensity = 0.95;
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 9000);
    camera.position.set(0, 0, 4500);
    const key = new THREE.DirectionalLight(0xffffff, 0.78);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.radius = 7;
    key.shadow.blurSamples = 16;
    key.shadow.bias = -0.0004;
    key.shadow.normalBias = 1.5;
    scene.add(key, key.target);
    /* Blocks without colour of their own are lit by this and the key alone, so the lamps' colours stay off them. */
    scene.add(new THREE.HemisphereLight(0xffffff, 0x8f8c86, 0.5));
    const page = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShadowMaterial({ opacity: 0.26 }));
    page.receiveShadow = true;
    scene.add(page);
    const ray = new THREE.Raycaster();
    const boxShape = new THREE.BoxGeometry(1, 1, 1);

    /* Every figure. The last is in front, and is the one the page reports on and the tools act on if nothing is picked. */
    let figures: Figure[] = [];
    let held: { kind: Hold; shape: Figure; fromDock: boolean; group: Figure[]; plain: boolean } | null = null;
    /* The band being drawn across the page, to pick what it crosses. */
    let band: { from: Point; to: Point; add: boolean } | null = null;
    let grip: Point = { x: 0, y: 0 };
    let lastAt: Point = { x: 0, y: 0 };
    let lastMove = 0;
    let dragged = 0;
    /* Where the pointer is, if it is over the page at all. */
    let pointer: Point | null = null;
    let touched = false;
    /* Whether a block has ever been made: the tools are there from then on. */
    let made = false;
    let width = 0;
    let tall = 0;
    let dockEdge = 0;
    let shown = "";
    let last = performance.now();
    let clock = last;
    let raf = 0;
    let gone = false;
    let physics: Physics | null = null;
    const timers = new Set<number>();
    /* How things stood before each change, and before each one that was taken back. */
    let past: Kept[][] = [];
    let future: Kept[][] = [];
    let pending: Kept[] | null = null;
    /* The knob in the hand: where its run was when it was taken, and where in its row the figure had got to. */
    let slide: { from: Point; dir: Point; length: number; grip: number; phase: Phase | null } | null = null;
    /* Whose body is whose. */
    const owners = new Map<number, Figure>();

    /* What each dot in the dock will turn out to be: dealt from a shuffled hand, so every shape comes up before any comes twice. */
    let hand: SymbolDef[] = [];
    const deal = (): SymbolDef => {
      if (!hand.length) hand = shuffled(shapes);
      return hand.pop() as SymbolDef;
    };
    const waiting: (SymbolDef | null)[] = places.map(() => deal());
    const fresh = (sym: SymbolDef, skin = 0): Part[] => [{ sym, m: [...WHOLE], deep: 1, lift: 0, skin, gap: SPACE }];
    /* With the pointer on it, a dot in the dock lets on what it is: the sketch, small and all one ink. */
    const hint = (place: number) => {
      const sym = waiting[place];
      hints[place]?.setAttribute("d", sym ? silhouette(sym) : "");
    };
    places.forEach((_, place) => hint(place));

    const cageLook = (side: THREE.Side, tint: number, rule: number) =>
      new THREE.ShaderMaterial({
        uniforms: {
          uZ: { value: new THREE.Vector2() },
          uFrom: { value: new THREE.Vector2() },
          uPer: { value: 1 },
          uAlpha: { value: 0 },
          uTint: { value: tint },
          uRule: { value: rule },
          uInk: { value: new THREE.Vector3(0.043, 0.043, 0.043) },
        },
        vertexShader: CAGE_VERTEX,
        fragmentShader: CAGE_FRAGMENT,
        transparent: true,
        depthWrite: false,
        toneMapped: false,
        side,
      });

    const figure = (parts: Part[], x: number, y: number): Figure => {
      const group = new THREE.Group();
      group.matrixAutoUpdate = false;
      group.visible = false;
      const drawn: Drawn[] = [];
      for (const part of parts) {
        const holder = new THREE.Group();
        holder.matrixAutoUpdate = false;
        const m = part.m;
        holder.matrix.set(m[0], m[3], m[6], m[9], m[1], m[4], m[7], m[10], m[2], m[5], m[8], m[11], 0, 0, 0, 1);
        group.add(holder);
        for (const layer of part.sym.layers) {
          const mesh = new THREE.Mesh(new THREE.BufferGeometry(), skins[part.skin].material(layer.slot, layer.color));
          mesh.castShadow = true;
          mesh.frustumCulled = false;
          holder.add(mesh);
          drawn.push({ part, layer, mesh, buffers: new Buffers(), position: null, index: null, depth: NaN, skin: part.skin, gap: part.gap });
        }
      }
      /* The room between its dots: the sides that face away are drawn behind what is in it, and the ones that face the viewer over it. */
      const cage: Cage = {
        group: new THREE.Group(),
        back: cageLook(THREE.BackSide, 0.06, 0.15),
        front: cageLook(THREE.FrontSide, 0.03, 0.07),
      };
      cage.group.matrixAutoUpdate = false;
      cage.group.visible = false;
      [cage.back, cage.front].forEach((look, at) => {
        const side = new THREE.Mesh(boxShape, look);
        side.frustumCulled = false;
        side.renderOrder = at + 1;
        cage.group.add(side);
      });
      scene.add(group, cage.group);
      const s: Figure = {
        parts,
        mid: [x, y, 0],
        /* Pulled straight down and to the right, the symbol is the right way up. */
        dir: { x: Math.SQRT1_2, y: -Math.SQRT1_2 },
        side: 1,
        apart: 0,
        height: 0,
        single: true,
        anchor: "a",
        turned: false,
        homing: false,
        X: [1, 0, 0],
        Y: [0, 1, 0],
        Z: [0, 0, 1],
        third: 0,
        dots: 1,
        away: 0,
        spin: { x: 0, y: 0, rate: 0 },
        goal: null,
        weight: false,
        picked: false,
        glow: 0,
        room: 0,
        alive: false,
        quiet: false,
        mind: null,
        vine: null,
        bloom: null,
        cutAt: 0,
        kick: null,
        eased: false,
        done: null,
        body: null,
        bodyKey: "",
        stood: null,
        pulse: 0,
        a: [x, y, 0],
        b: [x, y, 0],
        c: [x, y, 0],
        box: [x - R, y - R, x + R, y + R],
        right: [1, 0, 0],
        up: [0, 1, 0],
        low: 0,
        high: 0,
        group,
        cage,
        drawn,
      };
      settle(s);
      return s;
    };

    const keep = (s: Figure): Kept => ({
      parts: s.parts.map(clone),
      mid: vec(s.mid),
      dir: { ...s.dir },
      side: s.side,
      /* A flower still opening is kept as it will be when it has. */
      apart: s.bloom ? s.bloom.apart : s.apart,
      height: s.bloom ? s.bloom.height : s.height,
      single: s.single,
      anchor: s.anchor,
      turned: s.turned,
      X: vec(s.X),
      Y: vec(s.Y),
      Z: vec(s.Z),
      third: s.third,
      weight: s.weight,
      picked: s.picked,
      alive: s.alive,
      quiet: s.quiet,
      vine: cloneVine(s.vine),
    });

    const revive = (kept: Kept): Figure => {
      const s = figure(kept.parts.map(clone), kept.mid[0], kept.mid[1]);
      Object.assign(s, {
        ...kept,
        parts: s.parts,
        mid: vec(kept.mid),
        dir: { ...kept.dir },
        X: vec(kept.X),
        Y: vec(kept.Y),
        Z: vec(kept.Z),
        vine: cloneVine(kept.vine),
      });
      return s;
    };

    const copyOf = (s: Figure): Figure => {
      const copy = revive(keep(s));
      Object.assign(copy, { dots: s.dots, a: vec(s.a), b: vec(s.b), c: vec(s.c), box: [...s.box], vine: null, quiet: false });
      return copy;
    };

    /** Take a figure's body away. What was resting on it is woken, to fall. */
    const unbody = (s: Figure) => {
      if (!s.body) return;
      owners.delete(s.body.handle);
      physics?.remove(s.body);
      physics?.wake();
      s.body = null;
      s.bodyKey = "";
      s.mind = null;
    };

    const discard = (s: Figure) => {
      unbody(s);
      scene.remove(s.group, s.cage.group);
      s.drawn.forEach((d) => d.mesh.geometry.dispose());
      s.cage.back.dispose();
      s.cage.front.dispose();
      figures = figures.filter((other) => other !== s);
    };

    /* Undoing. Before anything is changed, how things stand is noted; taking a step back puts that back and notes what it replaced. */
    const snapshot = () => figures.map(keep);
    const note = (was: Kept[]) => {
      past.push(was);
      if (past.length > MEMORY) past.shift();
      future = [];
    };
    const mark = () => note(snapshot());
    /** A drag is only worth noting once it has gone somewhere. */
    const commit = () => {
      if (!pending) return;
      note(pending);
      pending = null;
    };
    const restore = (kept: Kept[]) => {
      [...figures].forEach(discard);
      figures = kept.map(revive);
      held = null;
      band = null;
      pending = null;
      delete canvas.dataset.held;
    };
    const undo = () => {
      const was = past.pop();
      if (!was) return;
      future.push(snapshot());
      restore(was);
    };
    const redo = () => {
      const next = future.pop();
      if (!next) return;
      past.push(snapshot());
      restore(next);
    };

    const size = () => {
      const box = canvas.getBoundingClientRect();
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      width = box.width;
      tall = box.height;
      renderer.setPixelRatio(ratio);
      renderer.setSize(width, tall, false);
      camera.left = -width / 2;
      camera.right = width / 2;
      camera.top = tall / 2;
      camera.bottom = -tall / 2;
      camera.updateProjectionMatrix();
      over.width = Math.round(width * ratio);
      over.height = Math.round(tall * ratio);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      below.width = over.width;
      below.height = over.height;
      btx.setTransform(ratio, 0, 0, ratio, 0, 0);
      /* The light comes from up and to the left, in front, and its shadows cover everything that can be seen. */
      const reach = Math.max(width, tall);
      key.position.set(-0.42 * 2600, 0.62 * 2600, 2600);
      key.target.position.set(0, 0, 0);
      const cam = key.shadow.camera;
      cam.left = -reach * 0.75;
      cam.right = reach * 0.75;
      cam.top = reach * 0.75;
      cam.bottom = -reach * 0.75;
      cam.near = 100;
      cam.far = 6000;
      cam.updateProjectionMatrix();
      page.scale.set(width * 3, tall * 3, 1);
      dockEdge = dock.getBoundingClientRect().right - box.left - width / 2;
      physics?.bounds(dockEdge + 10, width / 2, -tall / 2, tall / 2);
    };

    const at = (event: PointerEvent | MouseEvent): Point => {
      const box = canvas.getBoundingClientRect();
      return { x: event.clientX - box.left - width / 2, y: tall / 2 - (event.clientY - box.top) };
    };

    const front = (s: Figure) => {
      figures = figures.filter((other) => other !== s);
      figures.push(s);
    };

    const mineOf = (s: Figure): Hold | null => (held && held.group.includes(s) ? held.kind : null);
    const pickedOnes = () => figures.filter((s) => s.picked);
    const unpick = () => figures.forEach((s) => (s.picked = false));

    /** Whether a figure goes about by itself. One that does has a body, as one with weight has, and is wherever its body is. */
    const roams = (s: Figure) => s.alive && !s.single && physics !== null && (natureOf(s) === "saw" || natureOf(s) === "ship");
    const bound = (s: Figure) => s.weight || roams(s);

    /** Whether a figure's depth is a row of something, and the space it keeps between one and the next. */
    const repeats = (s: Figure) =>
      !s.single &&
      s.parts.some((part) => {
        const unit = unitOf(s, part);
        return unit > 0 && Math.abs(s.height) > unit * 1.02;
      });
    const gapOf = (s: Figure) => s.parts.find((part) => part.sym.form !== null)?.gap ?? 0;

    /**
     * Where the knob that sets that space runs: along an edge of the figure's
     * room that goes the way its depth does, the one clear of every dot if it
     * can be seen, and failing any of those along the bottom of the nearer side.
     */
    const track = (s: Figure): { from: Point; dir: Point; length: number } | null => {
      if (!repeats(s)) return null;
      const span = spanOf(s);
      const at = (x: number, y: number, z: number): Point => ({
        x: s.mid[0] + (s.right[0] * x + s.up[0] * y + s.Z[0] * z) * span,
        y: s.mid[1] + (s.right[1] * x + s.up[1] * y + s.Z[1] * z) * span,
      });
      const run = (a: Point, b: Point) => {
        const reach = Math.hypot(b.x - a.x, b.y - a.y);
        if (reach < RUN_IN * 2 + 24) return null;
        const dir = { x: (b.x - a.x) / reach, y: (b.y - a.y) / reach };
        return { from: { x: a.x + dir.x * RUN_IN, y: a.y + dir.y * RUN_IN }, dir, length: Math.min(RUN, reach - RUN_IN * 2) };
      };
      const [start, end] = s.height >= 0 ? [s.low, s.high] : [s.high, s.low];
      const k = 0.5 * s.side;
      for (const [x, y] of [
        [-k, -k],
        [-0.5, 0.5],
        [0.5, -0.5],
        [k, k],
      ]) {
        const seen = (x > 0 ? s.right[2] : -s.right[2]) > 0.0001 || (y > 0 ? s.up[2] : -s.up[2]) > 0.0001;
        const found = seen ? run(at(x, y, start), at(x, y, end)) : null;
        if (found) return found;
      }
      const z = s.Z[2] >= 0 ? s.high : s.low;
      return run(at(-k, -k, z), at(k, -k, z));
    };

    /** Set the space between the ones in a figure's row, and make it as deep as keeps the same ones in it. */
    const space = (s: Figure, gap: number, phase: Phase | null) => {
      s.parts.forEach((part) => (part.gap = gap));
      if (!phase) return;
      const most = TALLEST * CELL;
      const reach = phase.whole * (1 + gap) + phase.part + phase.between * gap;
      s.height = Math.max(-most, Math.min(most, phase.way * phase.unit * reach));
      settle(s);
    };

    /** Whether the band crosses a figure. */
    const crossed = (s: Figure) => {
      if (!band) return false;
      const left = Math.min(band.from.x, band.to.x);
      const right = Math.max(band.from.x, band.to.x);
      const bottom = Math.min(band.from.y, band.to.y);
      const top = Math.max(band.from.y, band.to.y);
      const inset = s.single ? 0 : R;
      return s.box[0] + inset <= right && s.box[2] - inset >= left && s.box[1] + inset <= top && s.box[3] - inset >= bottom;
    };

    /** Whether the pointer is on the body of a figure, as it is drawn. */
    const onBody = (s: Figure, p: Point) => {
      if (s.single || !s.group.visible) return false;
      if (p.x < s.box[0] || p.x > s.box[2] || p.y < s.box[1] || p.y > s.box[3]) return false;
      ray.setFromCamera(new THREE.Vector2(p.x / (width / 2), p.y / (tall / 2)), camera);
      return ray.intersectObject(s.group, true).length > 0;
    };

    /** What is under the pointer: a dot first, then the body of a figure, from the front back. */
    const under = (p: Point): { shape: Figure; part: Dot | "body" | "gap" } | null => {
      const near = (q: Vec) => Math.hypot(p.x - q[0], p.y - q[1]) <= R + REACH;
      for (let i = figures.length - 1; i >= 0; i -= 1) {
        const s = figures[i];
        if (s.picked) {
          const run = track(s);
          const reach = run ? (gapOf(s) / SPACE_MOST) * run.length : 0;
          if (run && Math.hypot(p.x - run.from.x - run.dir.x * reach, p.y - run.from.y - run.dir.y * reach) <= KNOB + 7) {
            return { shape: s, part: "gap" };
          }
        }
        if (!bound(s)) {
          if (!s.single && s.third > 0.5 && near(s.c)) return { shape: s, part: "c" };
          if (!s.single && near(s.b)) return { shape: s, part: "b" };
          if (near(s.a)) return { shape: s, part: "a" };
        }
        if (onBody(s, p)) return { shape: s, part: "body" };
      }
      return null;
    };

    const capture = (event: PointerEvent) => {
      try {
        canvas.setPointerCapture(event.pointerId);
      } catch {
        /* A pointer that has already gone cannot be kept: the drag just ends where the canvas does. */
      }
    };

    const hold = (event: PointerEvent, kind: Hold, shape: Figure, p: Point, fromDock = false, group: Figure[] = [shape]) => {
      held = { kind, shape, fromDock, group, plain: !event.altKey && !event.shiftKey };
      for (const s of group) {
        front(s);
        s.goal = null;
        /* Once it has been handled it is like any other. */
        s.quiet = false;
      }
      front(shape);
      dragged = 0;
      lastAt = p;
      lastMove = event.timeStamp;
      capture(event);
      canvas.dataset.held = "";
    };

    const down = (event: PointerEvent) => {
      if (held || band || event.button !== 0) return;
      const p = at(event);
      pointer = p;
      const hit = under(p);
      touched = true;
      pending = snapshot();
      const more = event.metaKey || event.ctrlKey;
      if (!hit) {
        /* On the empty page, a drag draws a band. */
        band = { from: p, to: p, add: more || event.shiftKey };
        dragged = 0;
        lastAt = p;
        capture(event);
        return;
      }
      const s = hit.shape;
      if (more) {
        /* One more picked, or one fewer. */
        s.picked = !s.picked;
        front(s);
        return;
      }
      if (hit.part === "gap") {
        const run = track(s);
        if (!run) return;
        const reach = (gapOf(s) / SPACE_MOST) * run.length;
        slide = { ...run, grip: (p.x - run.from.x) * run.dir.x + (p.y - run.from.y) * run.dir.y - reach, phase: phaseOf(s) };
        hold(event, "gap", s, p);
        return;
      }
      /* Anything done to a figure that is not picked is done to it alone. */
      if (!s.picked) unpick();
      const group = s.picked ? pickedOnes() : [s];
      /* With Option, a copy comes away in the hand. With Shift, the figure itself does. Either way, whatever else is picked comes too. */
      if (event.altKey || event.shiftKey) {
        let moving = group;
        if (event.altKey) {
          moving = group.map(copyOf);
          group.forEach((other) => (other.picked = false));
          figures.push(...moving);
          commit();
        }
        for (const other of moving) {
          other.spin.rate = 0;
          other.homing = false;
        }
        hold(event, "move", moving[group.indexOf(s)], p, false, moving);
        return;
      }
      /* Several picked, and one of them taken by its body: they all move. */
      if (hit.part === "body" && group.length > 1) {
        for (const other of group) {
          other.spin.rate = 0;
          other.homing = false;
        }
        hold(event, "move", s, p, false, group);
        return;
      }
      if (bound(s)) {
        /* A block with weight, or one that goes about by itself, is picked up by wherever it was taken hold of. */
        if (!s.body) return;
        const where = s.body.translation();
        const angle = -s.body.rotation();
        const dx = p.x - where.x;
        const dy = p.y - where.y;
        grip = { x: dx * Math.cos(angle) - dy * Math.sin(angle), y: dx * Math.sin(angle) + dy * Math.cos(angle) };
        hold(event, "grab", s, p);
        return;
      }
      if (hit.part !== "body") {
        if (s.single) {
          /* The one dot comes apart: one of the two stays, the other comes away in the hand. */
          s.single = false;
          s.anchor = "a";
          s.apart = 0;
          grip = { x: p.x - s.mid[0], y: p.y - s.mid[1] };
          hold(event, "b", s, p);
          return;
        }
        const dot = s[hit.part];
        grip = { x: p.x - dot[0], y: p.y - dot[1] };
        if (hit.part !== "c") s.anchor = hit.part === "a" ? "b" : "a";
        hold(event, hit.part, s, p);
        return;
      }
      /* A flat symbol has no side to turn to: a drag moves it. A block is turned. */
      if (!s.turned && floorsOf(s) === 0) {
        hold(event, "move", s, p);
        return;
      }
      s.homing = false;
      s.spin.rate = 0;
      hold(event, "turn", s, p);
    };

    /** Move one of the two dots to where the pointer is, the other holding still. */
    const pull = (s: Figure, part: "a" | "b", to: Point) => {
      const way = part === "b" ? 1 : -1;
      const still = see(s, (-way * s.apart) / 2, 0, 0);
      const rx = to.x - still[0];
      const ry = to.y - still[1];
      if (!s.turned) {
        /* Flat to the screen, the line between them simply follows the pointer. */
        s.apart = Math.hypot(rx, ry);
        if (s.apart > 0.5) s.dir = { x: (way * rx) / s.apart, y: (way * ry) / s.apart };
        settle(s);
      } else {
        const det = s.X[0] * s.Y[1] - s.X[1] * s.Y[0];
        if (Math.abs(det) > EDGE_ON) {
          /* Turned, the dot goes to where the pointer falls on the plane of the symbol. */
          const u = (rx * s.Y[1] - ry * s.Y[0]) / det;
          const v = (s.X[0] * ry - s.X[1] * rx) / det;
          s.apart = Math.hypot(u, v);
          if (s.apart > 0.5) {
            const swing = Math.atan2(way * v, way * u);
            const cos = Math.cos(swing);
            const sin = Math.sin(swing);
            const { X, Y } = s;
            s.X = [X[0] * cos + Y[0] * sin, X[1] * cos + Y[1] * sin, X[2] * cos + Y[2] * sin];
            s.Y = [Y[0] * cos - X[0] * sin, Y[1] * cos - X[1] * sin, Y[2] * cos - X[2] * sin];
          }
        } else {
          /* With the symbol nearly edge-on there is no saying where on it: only nearer or further. */
          const length = s.X[0] * s.X[0] + s.X[1] * s.X[1];
          if (length > EDGE_ON * EDGE_ON) s.apart = Math.max(0, (way * (rx * s.X[0] + ry * s.X[1])) / length);
        }
      }
      const half = (way * s.apart) / 2;
      s.mid = [still[0] + s.X[0] * half, still[1] + s.X[1] * half, still[2] + s.X[2] * half];
    };

    /** Set the depth so the third dot is as near the pointer as its line lets it be. */
    const raise = (s: Figure, to: Point) => {
      const most = TALLEST * CELL;
      const half = s.apart / 2;
      if (s.turned) {
        const length = s.Z[0] * s.Z[0] + s.Z[1] * s.Z[1];
        if (length < EDGE_ON * EDGE_ON) return;
        const base = see(s, 0, half, 0);
        const height = ((to.x - base[0]) * s.Z[0] + (to.y - base[1]) * s.Z[1]) / length;
        s.height = Math.max(-most, Math.min(most, height));
        return;
      }
      /* Not yet turned, the symbol tips as it goes, so the depth is found rather than read off. */
      const along = (to.x - s.mid[0]) * -s.dir.y * s.side + (to.y - s.mid[1]) * s.dir.x * s.side;
      const reach = (height: number) => {
        const tip = tipFor(s, height);
        return half * Math.cos(tip) + height * Math.sin(tip);
      };
      let low = -most;
      let high = most;
      for (let i = 0; i < 36; i += 1) {
        const middle = (low + high) / 2;
        if (reach(middle) < along) low = middle;
        else high = middle;
      }
      s.height = (low + high) / 2;
      settle(s);
    };

    const move = (event: PointerEvent) => {
      const p = at(event);
      pointer = p;
      const dx = p.x - lastAt.x;
      const dy = p.y - lastAt.y;
      const length = Math.hypot(dx, dy);
      if (band) {
        band.to = p;
        dragged += length;
        lastAt = p;
        return;
      }
      if (!held) {
        const hit = under(p);
        canvas.style.cursor = !hit ? "" : hit.part === "gap" ? "pointer" : event.altKey ? "copy" : event.shiftKey ? "move" : "grab";
        return;
      }
      const s = held.shape;
      dragged += length;
      if (dragged > CLICK) commit();
      if (held.kind === "move") {
        for (const other of held.group) other.mid = [other.mid[0] + dx, other.mid[1] + dy, other.mid[2]];
      } else if (held.kind === "turn") {
        if (length > 0 && dragged > CLICK) {
          /* From here on it is as it was left: the symbol no longer tips itself to suit the depth. */
          s.turned = true;
          const angle = length / TURN;
          turn(s, [-dy / length, dx / length, 0], angle);
          s.spin = { x: dx / length, y: dy / length, rate: angle / Math.max(1, event.timeStamp - lastMove) };
        }
      } else if (held.kind === "gap") {
        if (slide) {
          const reach = ((p.x - slide.from.x) * slide.dir.x + (p.y - slide.from.y) * slide.dir.y - slide.grip) / slide.length;
          space(s, Math.max(0, Math.min(1, reach)) * SPACE_MOST, slide.phase);
        }
      } else if (held.kind === "c") {
        raise(s, { x: p.x - grip.x, y: p.y - grip.y });
      } else if (held.kind === "a" || held.kind === "b") {
        const to = { x: p.x - grip.x, y: p.y - grip.y };
        if (!s.turned) {
          to.x = Math.max(R - width / 2, Math.min(width / 2 - R, to.x));
          to.y = Math.max(R - tall / 2, Math.min(tall / 2 - R, to.y));
        }
        pull(s, held.kind, to);
      }
      lastAt = p;
      if (length > 0) lastMove = event.timeStamp;
    };

    /** Somewhere clear of the other figures, for a dot that was only clicked. */
    const clearing = (s: Figure): Point => {
      let best: Point = { x: 0, y: 0 };
      let room = -1;
      for (let i = 0; i < 28; i += 1) {
        const spot = { x: (Math.random() - 0.5) * width * 0.5, y: (Math.random() - 0.35) * tall * 0.45 };
        let nearest = Infinity;
        for (const other of figures) {
          if (other === s) continue;
          nearest = Math.min(nearest, Math.hypot(spot.x - other.mid[0], spot.y - other.mid[1]) - spanOf(other));
        }
        if (nearest > room) {
          room = nearest;
          best = spot;
        }
      }
      return best;
    };

    const release = (event: PointerEvent) => {
      if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
      pending = null;
      /* A finger lifted has left. */
      if (event.pointerType === "touch") pointer = null;
    };

    const lift = (event: PointerEvent) => {
      if (band) {
        /* What the band crossed is picked. A click on the empty page lets everything go. */
        if (dragged > CLICK) {
          for (const s of figures) s.picked = crossed(s) || (band.add && s.picked);
        } else if (!band.add) {
          unpick();
        }
        band = null;
        release(event);
        return;
      }
      if (!held) {
        pending = null;
        return;
      }
      const s = held.shape;
      /* A drag let go while still moving glides on. */
      if (held.kind === "turn" && (dragged <= CLICK || event.timeStamp - lastMove > 80 || reduce.matches)) s.spin.rate = 0;
      if (held.fromDock) {
        /* A dot only clicked goes out onto the page by itself. One let go before it has left the dock goes back in. */
        if (dragged <= CLICK) s.goal = clearing(s);
        else if (s.mid[0] < dockEdge + R) discard(s);
      }
      /* A figure that was only clicked is picked, and nothing else is. */
      if (!held.fromDock && held.plain && held.kind !== "gap" && dragged <= CLICK && figures.includes(s)) {
        unpick();
        s.picked = true;
      }
      held = null;
      slide = null;
      delete canvas.dataset.held;
      release(event);
    };

    const leave = () => {
      if (!held && !band) pointer = null;
    };

    /** Set a turned figure back to how it stood before it was turned. */
    const home = (s: Figure) => {
      if (!s.turned || bound(s)) return;
      s.homing = true;
      s.spin.rate = 0;
    };

    const twice = (event: MouseEvent) => {
      const hit = under(at(event));
      if (!hit || !hit.shape.turned || bound(hit.shape)) return;
      mark();
      home(hit.shape);
    };

    /**
     * Make one figure of the picked ones. If none of them has been turned they
     * are laid flat in one square, each as deep as it was beside the deepest,
     * and what lies on another stands proud of it. Otherwise they are kept
     * exactly as they stand, and the new figure is a turned one.
     */
    const merge = () => {
      const members = figures.filter((s) => s.picked && !s.single && spanOf(s) > 0.5);
      if (members.length < 2 || held || band) return;
      mark();
      const flat = members.every((s) => !s.turned && !bound(s));
      const frames = members.map((s) => {
        const span = spanOf(s);
        if (flat) {
          const out: Vec = [0, 0, 1];
          const [right, up] = uprightOf([s.dir.x, s.dir.y, 0], out);
          return { s, span, right, up, out, at: [s.mid[0], s.mid[1], 0] as Vec, depth: 0 };
        }
        const [right, up] = uprightOf(s.X, s.Z);
        return { s, span, right, up, out: s.Z, at: [s.mid[0], s.mid[1], 1.5 - extent(s, right, up).lowest] as Vec, depth: s.height };
      });
      /* The square that holds them all, a whole number of cells a side. */
      let left = Infinity;
      let right = -Infinity;
      let bottom = Infinity;
      let top = -Infinity;
      for (const f of frames) {
        for (let i = 0; i < 8; i += 1) {
          const x = (i & 1 ? 0.5 : -0.5) * f.span;
          const y = (i & 2 ? 0.5 : -0.5) * f.span;
          const z = i & 4 ? f.depth : 0;
          const px = f.at[0] + f.right[0] * x + f.up[0] * y + f.out[0] * z;
          const py = f.at[1] + f.right[1] * x + f.up[1] * y + f.out[1] * z;
          left = Math.min(left, px);
          right = Math.max(right, px);
          bottom = Math.min(bottom, py);
          top = Math.max(top, py);
        }
      }
      const side = Math.max(LEAST, Math.ceil(Math.max(right - left, top - bottom) / CELL - 0.001)) * CELL;
      const cx = (left + right) / 2;
      const cy = (bottom + top) / 2;
      const tallest = members.reduce((most, s) => (Math.abs(s.height) > Math.abs(most) ? s.height : most), 0);
      const flatOne = (s: Figure) => Math.abs(s.height) < 0.5;
      const parts: Part[] = [];
      for (const f of frames) {
        const k = f.span / side;
        const placing = [
          f.right[0] * k,
          f.right[1] * k,
          f.right[2] * k,
          f.up[0] * k,
          f.up[1] * k,
          f.up[2] * k,
          f.out[0] * k,
          f.out[1] * k,
          f.out[2] * k,
          (f.at[0] - cx) / side,
          (f.at[1] - cy) / side,
          f.at[2] / side,
        ];
        /* A drawing merged into a block goes right through it, like a layer of its own sketch would. */
        const share = Math.abs(tallest) < 0.5 ? 1 : flatOne(f.s) ? (flat ? 1 : 0) : f.s.height / tallest;
        const mine = f.s.parts.map((part): Part => ({ ...part, m: compose(placing, part.m), deep: part.deep * share }));
        if (flat) {
          let bump = 0;
          for (const part of mine) {
            for (const below of parts) {
              if (!overlap(part, below)) continue;
              bump = Math.max(bump, below.lift + tiersOf(below) + 1 - part.lift);
              /* What lies on something deeper goes as deep, or it would be lost inside it. */
              if (Math.abs(part.deep) < Math.abs(below.deep)) part.deep = below.deep;
            }
          }
          mine.forEach((part) => (part.lift += bump));
        }
        parts.push(...mine);
      }
      const whole = figure(parts, cx, cy);
      Object.assign(whole, {
        single: false,
        apart: side * Math.SQRT2,
        height: tallest,
        third: 1,
        picked: true,
        pulse: 1,
        weight: members.some((s) => s.weight),
        alive: members.some((s) => s.alive),
      });
      if (!flat) {
        Object.assign(whole, {
          turned: true,
          X: [Math.SQRT1_2, -Math.SQRT1_2, 0],
          Y: [Math.SQRT1_2, Math.SQRT1_2, 0],
          Z: [0, 0, 1],
        });
      }
      settle(whole);
      members.forEach(discard);
      figures.push(whole);
    };

    const pressed = (event: KeyboardEvent) => {
      if (held || band) return;
      const command = event.metaKey || event.ctrlKey;
      const letter = event.key.toLowerCase();
      if (command && letter === "z") {
        event.preventDefault();
        if (event.shiftKey) redo();
        else undo();
        return;
      }
      if (command && letter === "y") {
        event.preventDefault();
        redo();
        return;
      }
      if (command && letter === "a") {
        event.preventDefault();
        figures.forEach((s) => (s.picked = !s.single));
        return;
      }
      if ((command && letter === "g") || (!command && !event.altKey && letter === "m")) {
        if (command) event.preventDefault();
        merge();
        return;
      }
      if (command) return;
      if (event.key === "Escape") {
        /* First whatever is picked is let go; with nothing picked, everything turned is set back. */
        if (pickedOnes().length) unpick();
        else if (figures.some((s) => s.turned && !bound(s))) {
          mark();
          figures.forEach(home);
        }
      }
      if ((event.key === "Backspace" || event.key === "Delete") && figures.length) {
        const chosen = pickedOnes();
        const going = chosen.length ? chosen : [figures[figures.length - 1]];
        if (going.length === 1 && going[0].single && figures.length === 1) return;
        mark();
        going.forEach(discard);
      }
    };

    /** A dot is taken out of the dock: it is made under the pointer and comes along in the hand until it is let go. */
    const refill = (place: number) => {
      const timer = window.setTimeout(() => {
        timers.delete(timer);
        waiting[place] = deal();
        hint(place);
        delete places[place].dataset.empty;
      }, REFILL);
      timers.add(timer);
    };
    const take = (place: number, event: PointerEvent) => {
      const sym = waiting[place];
      if (held || band || !sym) return;
      event.preventDefault();
      mark();
      unpick();
      const p = at(event);
      const s = figure(fresh(sym), p.x, p.y);
      figures.push(s);
      waiting[place] = null;
      places[place].dataset.empty = "";
      refill(place);
      touched = true;
      pointer = p;
      hold(event, "move", s, p, true);
    };
    /** From the keyboard there is no dragging: the dot goes out by itself. */
    const send = (place: number) => {
      const sym = waiting[place];
      if (!sym) return;
      mark();
      const box = places[place].getBoundingClientRect();
      const frame = canvas.getBoundingClientRect();
      const s = figure(fresh(sym), box.left + box.width / 2 - frame.left - width / 2, tall / 2 - (box.top + box.height / 2 - frame.top));
      figures.push(s);
      s.goal = clearing(s);
      waiting[place] = null;
      places[place].dataset.empty = "";
      refill(place);
      touched = true;
    };
    const takers = places.map((button, place) => {
      const onDown = (event: PointerEvent) => take(place, event);
      const onClick = (event: MouseEvent) => {
        if (event.detail === 0) send(place);
      };
      button.addEventListener("pointerdown", onDown);
      button.addEventListener("click", onClick);
      return () => {
        button.removeEventListener("pointerdown", onDown);
        button.removeEventListener("click", onClick);
      };
    });

    /**
     * A figure's outline as it is seen, in convex pieces about the middle of the
     * block. A part with a form of its own is cut across its depth, so that a
     * sphere is something like round to whatever lands on it.
     */
    const outline = (s: Figure): Float32Array[] => {
      const [right, up] = uprightOf(s.X, s.Z);
      const span = spanOf(s);
      const hx = (s.Z[0] * s.height) / 2;
      const hy = (s.Z[1] * s.height) / 2;
      const hulls: Float32Array[] = [];
      for (const part of s.parts) {
        const depth = depthOf(s, part);
        const way = depth < 0 ? -1 : 1;
        for (const layer of part.sym.layers) {
          if (!layer.pieces.length) continue;
          const cuts = slabs(layer, depth, part.gap);
          for (const piece of layer.pieces) {
            for (let k = 0; k < cuts.length - 1; k += 1) {
              if (cuts[k + 1].apart || (cuts[k].s < 0.001 && cuts[k + 1].s < 0.001)) continue;
              const hull = new Float32Array(piece.points.length * 4);
              let i = 0;
              for (const cut of [cuts[k], cuts[k + 1]]) {
                const cos = Math.cos(cut.turn) * cut.s;
                const sin = Math.sin(cut.turn) * cut.s;
                for (const q of piece.points) {
                  const x = q.x - piece.centre.x;
                  const y = q.y - piece.centre.y;
                  const p = within(part.m, piece.centre.x + x * cos - y * sin, piece.centre.y + x * sin + y * cos, way * cut.z);
                  hull[i] = (right[0] * p[0] + up[0] * p[1] + s.Z[0] * p[2]) * span - hx;
                  hull[i + 1] = (right[1] * p[0] + up[1] * p[1] + s.Z[1] * p[2]) * span - hy;
                  i += 2;
                }
              }
              hulls.push(hull);
            }
          }
        }
      }
      return hulls;
    };

    /** Which way a ship's nose is pointing on the page, as it stands. */
    const noseOf = (s: Figure) => {
      const [right, up] = uprightOf(s.X, s.Z);
      for (const part of s.parts) {
        const nose = NOSES[part.sym.id.split("/")[0]];
        if (!nose) continue;
        const m = part.m;
        const x = m[0] * nose[0] + m[3] * nose[1];
        const y = m[1] * nose[0] + m[4] * nose[1];
        const z = m[2] * nose[0] + m[5] * nose[1];
        const px = right[0] * x + up[0] * y + s.Z[0] * z;
        const py = right[1] * x + up[1] * y + s.Z[1] * z;
        if (Math.hypot(px, py) > 0.001) return Math.atan2(py, px);
      }
      return Math.PI / 2;
    };

    const embody = (s: Figure, fixed: boolean) => {
      if (!physics) return;
      const middle = see(s, 0, 0, s.height / 2);
      /* Without weight, one that moves itself floats. */
      const body = physics.body(fixed, middle[0], middle[1], outline(s), !fixed && !s.weight);
      s.body = body;
      owners.set(body.handle, s);
      s.stood = { X: vec(s.X), Y: vec(s.Y), Z: vec(s.Z), z: middle[2] };
      if (!fixed && roams(s)) {
        const nose = noseOf(s);
        s.mind = { nose, aim: nose, until: 0, way: Math.random() < 0.5 ? -1 : 1, stuck: 0, trail: [] };
      }
      if (!fixed && s.kick) body.setLinvel(s.kick, true);
      s.kick = null;
    };

    /** One step of whatever a figure that moves itself has in mind. */
    const drive = (s: Figure, now: number, inHand: boolean) => {
      const body = s.body;
      const mind = s.mind;
      if (!body || !mind || !physics) return;
      const at = body.translation();
      const speed = body.linvel();
      /* Near an edge of the page it makes for the middle. */
      const edge = 120;
      const fx = at.x < dockEdge + edge ? 1 : at.x > width / 2 - edge ? -1 : 0;
      const fy = at.y < -tall / 2 + edge ? 1 : at.y > tall / 2 - edge ? -1 : 0;
      if (natureOf(s) === "saw") {
        body.setAngvel(mind.way * SAW, true);
        if (inHand) return;
        if (s.weight) {
          /* On the ground it runs along like a wheel, and turns back when it is getting nowhere. */
          mind.stuck = Math.hypot(speed.x, speed.y) < 14 ? mind.stuck + 1 : 0;
          if (mind.stuck > 45) {
            mind.way = -mind.way;
            mind.stuck = 0;
          }
          return;
        }
        if (now > mind.until) {
          mind.aim = Math.random() * Math.PI * 2;
          mind.until = now + 1200 + Math.random() * 2400;
        }
        if (fx || fy) mind.aim = Math.atan2(fy || Math.sin(mind.aim), fx || Math.cos(mind.aim));
        physics.push(body, Math.cos(mind.aim) * 300 - speed.x * 1.1, Math.sin(mind.aim) * 300 - speed.y * 1.1);
        return;
      }
      if (inHand) return;
      /* A ship turns its nose to where it means to go, and burns. */
      if (now > mind.until) {
        mind.aim = wrap(mind.aim + (Math.random() - 0.5) * 2.6);
        mind.until = now + 500 + Math.random() * 1400;
      }
      if (fx || fy) mind.aim = Math.atan2(fy || Math.sin(mind.aim) * 0.4, fx || Math.cos(mind.aim) * 0.4);
      const heading = mind.nose + body.rotation();
      /* Up against something and getting nowhere, it turns about. */
      mind.stuck = Math.hypot(speed.x, speed.y) < 24 ? mind.stuck + 1 : 0;
      if (mind.stuck > 26) {
        mind.aim = wrap(heading + Math.PI + (Math.random() - 0.5) * 1.2);
        mind.until = now + 900;
        mind.stuck = 0;
      }
      const off = wrap(mind.aim - heading);
      body.setAngvel(Math.max(-6, Math.min(6, off * 7)), true);
      const burn = Math.cos(off) > 0.3 ? 760 : 180;
      physics.push(body, Math.cos(heading) * burn - speed.x * 1.6, Math.sin(heading) * burn - speed.y * 1.6);
    };

    /** How much of its figure's square a set of parts covers, and the box of it there. */
    const reachOf = (parts: Part[]) => {
      let cover = 0;
      let left = Infinity;
      let right = -Infinity;
      let bottom = Infinity;
      let top = -Infinity;
      for (const part of parts) {
        const m = measure(part.sym);
        if (!(m.cover > 0)) continue;
        const k = scaleOf(part.m);
        cover += m.cover * k * k;
        for (const [x, y] of [
          [m.left, m.bottom],
          [m.right, m.bottom],
          [m.left, m.top],
          [m.right, m.top],
        ]) {
          const p = within(part.m, x, y, 0);
          left = Math.min(left, p[0]);
          right = Math.max(right, p[0]);
          bottom = Math.min(bottom, p[1]);
          top = Math.max(top, p[1]);
        }
      }
      return { cover, left, right, bottom, top };
    };

    /**
     * A saw goes through a figure. The cut is a line on the page, through the
     * saw's middle and the way the saw is going if that takes it through the
     * figure, and otherwise straight at the figure's middle. It is made in the
     * figure's own sketch, so each piece is still a sketch pulled out to a
     * depth, and each gets a square of its own to be in.
     */
    const cutBy = (target: Figure, saw: Figure, now: number) => {
      target.cutAt = now;
      if (!saw.body || !target.body) return;
      const { right, up } = target;
      const det = right[0] * up[1] - right[1] * up[0];
      /* Seen edge-on there is no saying where on the sketch the line falls. */
      if (Math.abs(det) < 0.2) return;
      const span = spanOf(target);
      const from = saw.body.translation();
      const to = target.body.translation();
      let dx = to.x - from.x;
      let dy = to.y - from.y;
      const apart = Math.hypot(dx, dy);
      if (apart < 1) return;
      dx /= apart;
      dy /= apart;
      const mine = saw.body.linvel();
      const theirs = target.body.linvel();
      const vx = mine.x - theirs.x;
      const vy = mine.y - theirs.y;
      const speed = Math.hypot(vx, vy);
      if (speed > 40 && Math.abs((to.x - from.x) * vy - (to.y - from.y) * vx) / speed < span * 0.28) {
        dx = vx / speed;
        dy = vy / speed;
      }
      /* The line, in the figure's square. */
      const half = target.height / 2;
      const qx = from.x - target.mid[0] - target.Z[0] * half;
      const qy = from.y - target.mid[1] - target.Z[1] * half;
      const a = { x: (qx * up[1] - qy * up[0]) / det / span, y: (right[0] * qy - right[1] * qx) / det / span };
      const d = { x: (dx * up[1] - dy * up[0]) / det, y: (right[0] * dy - right[1] * dx) / det };
      const length = Math.hypot(d.x, d.y);
      if (length < 1e-6) return;
      const n = { x: -d.y / length, y: d.x / length };
      const sides: Part[][] = [[], []];
      for (const part of target.parts) {
        const m = part.m;
        const turn = m[0] * m[4] - m[3] * m[1];
        if (Math.abs(turn) < 1e-9) {
          sides[0].push(clone(part));
          continue;
        }
        /* And in the part's own. */
        const lx = a.x - m[9];
        const ly = a.y - m[10];
        const la = { x: (lx * m[4] - ly * m[3]) / turn, y: (ly * m[0] - lx * m[1]) / turn };
        const nx = m[0] * n.x + m[1] * n.y;
        const ny = m[3] * n.x + m[4] * n.y;
        const nl = Math.hypot(nx, ny);
        if (nl < 1e-9) {
          sides[0].push(clone(part));
          continue;
        }
        const [one, other] = halves(part.sym, la, { x: nx / nl, y: ny / nl }, KERF / (span * scaleOf(m)));
        if (one) sides[0].push({ ...clone(part), sym: one });
        if (other) sides[1].push({ ...clone(part), sym: other });
      }
      /* Nothing is cut that would leave a sliver. */
      const whole = reachOf(target.parts).cover;
      const made = sides.map(reachOf);
      const least = Math.max(0.08 * whole, 170 / (span * span));
      if (made.some((piece) => !(piece.cover >= least))) return;
      /* Which way the two go apart, on the page. */
      const sx = right[0] * n.x + up[0] * n.y;
      const sy = right[1] * n.x + up[1] * n.y;
      const sl = Math.hypot(sx, sy) || 1;
      const flies = target.weight || (target.alive && natureOf(target) !== "vine" && natureOf(target) !== "awake");
      const pieces = sides.map((parts, i) => {
        const box = made[i];
        const way = i === 0 ? 1 : -1;
        const cx = (box.left + box.right) / 2;
        const cy = (box.bottom + box.top) / 2;
        const cells = Math.max(LEAST, Math.ceil((Math.max(box.right - box.left, box.top - box.bottom) * span) / CELL - 0.01));
        const side = cells * CELL;
        const k = span / side;
        const placing = [k, 0, 0, 0, k, 0, 0, 0, k, -cx * k, -cy * k, 0];
        const fitted = parts.map((part): Part => ({ ...part, m: compose(placing, part.m) }));
        const mid: Vec = [
          target.mid[0] + (right[0] * cx + up[0] * cy) * span,
          target.mid[1] + (right[1] * cx + up[1] * cy) * span,
          target.mid[2] + (right[2] * cx + up[2] * cy) * span,
        ];
        const piece = figure(fitted, mid[0], mid[1]);
        Object.assign(piece, {
          mid,
          dir: { ...target.dir },
          side: target.side,
          anchor: target.anchor,
          single: false,
          apart: side * Math.SQRT2,
          height: target.height,
          third: 1,
          turned: true,
          X: vec(target.X),
          Y: vec(target.Y),
          Z: vec(target.Z),
          weight: target.weight,
          alive: target.alive && natureOf(target) !== "vine",
          quiet: true,
          dots: 0,
          cutAt: now,
          pulse: 0.5,
        });
        if (flies) piece.kick = { x: theirs.x + (way * sx * 150) / sl, y: theirs.y + (way * sy * 150) / sl };
        else {
          const push = 3 + span * 0.035;
          piece.goal = { x: mid[0] + (way * sx * push) / sl, y: mid[1] + (way * sy * push) / sl };
        }
        return piece;
      });
      const place = figures.indexOf(target);
      discard(target);
      figures.splice(Math.max(0, place), 0, ...pieces);
    };

    /** Whatever a saw is up against, it cuts. */
    const saws = (now: number) => {
      if (!physics) return;
      for (const saw of [...figures]) {
        if (!saw.body || !roams(saw) || natureOf(saw) !== "saw") continue;
        const met: Figure[] = [];
        physics.touching(saw.body, (other) => {
          const whose = owners.get(other.handle);
          if (whose && whose !== saw && !met.includes(whose)) met.push(whose);
        });
        for (const target of met) {
          if (!figures.includes(target) || figures.length >= CROWD) continue;
          if (now - target.cutAt < SPARED || mineOf(target) !== null) continue;
          /* One saw does not cut another. */
          if (target.alive && natureOf(target) === "saw") continue;
          cutBy(target, saw, now);
        }
      }
    };

    /** Give every figure the body it should have, move time on, and put the ones whose bodies move where their bodies went. */
    const fall = (dt: number, now: number) => {
      if (!physics) return;
      const sawing = figures.some((s) => roams(s) && natureOf(s) === "saw");
      for (const s of figures) {
        const block = !s.single && floorsOf(s) !== 0;
        const mine = mineOf(s);
        if (s.weight && !block) s.weight = false;
        if (bound(s)) {
          if (mine === "move" || mine === "gap") unbody(s);
          else if (!s.body) embody(s, false);
          continue;
        }
        /* Without weight it stays where it is put, and is something for the others to land on. With a saw about, so is a drawing. */
        const stands = block || (sawing && !s.single && !s.bloom);
        if (!stands || (mine !== null && mine !== "move") || !s.eased) {
          unbody(s);
          continue;
        }
        const pose = [s.apart, s.height, gapOf(s), ...s.X, ...s.Y].map((v) => v.toFixed(3)).join("|");
        if (s.body && s.bodyKey !== pose) unbody(s);
        if (!s.body) {
          embody(s, true);
          s.bodyKey = pose;
        } else {
          const middle = see(s, 0, 0, s.height / 2);
          s.body.setNextKinematicTranslation({ x: middle[0], y: middle[1] });
        }
      }
      const grabbed = held?.kind === "grab" ? held.shape : null;
      physics.step(dt / 1000, () => {
        if (grabbed?.body && pointer) physics?.drag(grabbed.body, grip, pointer);
        for (const s of figures) if (s.mind) drive(s, now, s === grabbed);
      });
      for (const s of figures) {
        if (!bound(s) || !s.body || !s.stood) continue;
        const where = s.body.translation();
        const angle = s.body.rotation();
        const axis: Vec = [0, 0, 1];
        s.X = about(s.stood.X, axis, angle);
        s.Y = about(s.stood.Y, axis, angle);
        s.Z = about(s.stood.Z, axis, angle);
        const half = s.height / 2;
        s.mid = [where.x - s.Z[0] * half, where.y - s.Z[1] * half, s.stood.z - s.Z[2] * half];
        s.turned = true;
        /* A ship leaves a line where it has been. */
        if (s.mind && natureOf(s) === "ship") {
          s.mind.trail.push({ x: where.x, y: where.y });
          if (s.mind.trail.length > 34) s.mind.trail.shift();
        }
      }
      saws(now);
    };

    /**
     * A vine. Its stem creeps out across the page from the flower it began
     * with, curling as it goes and keeping clear of the edges, and every so far
     * along it another of the flower opens on a stalk, to one side and then
     * the other.
     */
    const grow = (s: Figure, dt: number) => {
      if (!s.vine) {
        const from = { x: s.mid[0], y: s.mid[1] };
        s.vine = {
          path: [from],
          stalks: [],
          tip: { ...from },
          heading: Math.random() * Math.PI * 2,
          curl: Math.random() * Math.PI * 2,
          since: BETWEEN * 0.3,
          made: 0,
          side: Math.random() < 0.5 ? -1 : 1,
        };
      }
      const vine = s.vine;
      if (vine.made >= FLOWERS || figures.length >= CROWD) return;
      const reach = CREEP * dt;
      /* It winds: one way and then the other, as far along again. */
      const gone = vine.made * BETWEEN + vine.since;
      const left = dockEdge + 70;
      const right = width / 2 - 70;
      const bottom = -tall / 2 + 60;
      const top = tall / 2 - 60;
      const { tip } = vine;
      let bend = 0.013 * Math.sin(gone / 62 + vine.curl) * reach;
      if (tip.x < left || tip.x > right || tip.y < bottom || tip.y > top) {
        const back = wrap(Math.atan2((bottom + top) / 2 - tip.y, (left + right) / 2 - tip.x) - vine.heading);
        bend = Math.max(-0.035 * reach, Math.min(0.035 * reach, back));
      }
      vine.heading = wrap(vine.heading + bend);
      tip.x += Math.cos(vine.heading) * reach;
      tip.y += Math.sin(vine.heading) * reach;
      const lately = vine.path[vine.path.length - 1];
      if (Math.hypot(tip.x - lately.x, tip.y - lately.y) >= 4) vine.path.push({ ...tip });
      vine.since += reach;
      if (vine.since < BETWEEN) return;
      vine.since = 0;
      vine.made += 1;
      vine.side = -vine.side;
      /* Another of it, smaller, and turned some notch round. */
      const cells = Math.max(LEAST, Math.round((spanOf(s) / CELL) * (0.4 + Math.random() * 0.45)));
      const span = cells * CELL;
      const out = vine.heading + (vine.side * Math.PI) / 2;
      const off = span * 0.5 + 12;
      const at = { x: tip.x + Math.cos(out) * off, y: tip.y + Math.sin(out) * off };
      vine.stalks.push([{ ...tip }, at]);
      const flower = figure(s.parts.map(clone), at.x, at.y);
      const notch = Math.round(((Math.random() - 0.5) * Math.PI * 2) / NOTCH) * NOTCH;
      Object.assign(flower, {
        single: false,
        apart: CELL * 0.5 * Math.SQRT2,
        third: 1,
        side: s.side,
        quiet: true,
        dots: 0,
        bloom: { apart: span * Math.SQRT2, height: Math.round((s.height * span) / spanOf(s) / CELL) * CELL },
      });
      if (s.turned) {
        Object.assign(flower, { turned: true, X: about(s.X, s.Z, notch), Y: about(s.Y, s.Z, notch), Z: vec(s.Z) });
      } else {
        flower.dir = { x: Math.cos(notch - Math.PI / 4), y: Math.sin(notch - Math.PI / 4) };
      }
      settle(flower);
      /* Behind everything, so that the figure in front is still the one in front. */
      figures.unshift(flower);
    };

    /** Everything about one figure that moves on its own, for one frame. */
    const step = (s: Figure, dt: number, k: number) => {
      const mine = mineOf(s);
      s.pulse *= Math.exp(-dt / 140);

      if (!bound(s)) {
        settle(s);

        if (s.goal && mine === null) {
          s.mid = [s.mid[0] + (s.goal.x - s.mid[0]) * k * 0.6, s.mid[1] + (s.goal.y - s.mid[1]) * k * 0.6, s.mid[2]];
          if (Math.hypot(s.goal.x - s.mid[0], s.goal.y - s.mid[1]) < 0.5) s.goal = null;
        }

        /* Left alone, whoever moved last is drawn to the nearest whole cell, or all the way back in, and a flat symbol to the nearest notch round. */
        if (s.bloom) {
          /* A flower opens, out to its size and its depth. */
          const open = reduce.matches ? 1 : k * 0.3;
          s.apart += (s.bloom.apart - s.apart) * open;
          s.height += (s.bloom.height - s.height) * open;
          s.third = 1;
          if (Math.abs(s.bloom.apart - s.apart) < 0.05 && Math.abs(s.bloom.height - s.height) < 0.05) {
            s.apart = s.bloom.apart;
            s.height = s.bloom.height;
            s.bloom = null;
          }
          settle(s);
        } else if (!s.single && mine !== "a" && mine !== "b") {
          const cells = Math.round(spanOf(s) / CELL);
          const goal = cells < LEAST ? 0 : cells * CELL * Math.SQRT2;
          const next = Math.abs(goal - s.apart) < 0.05 ? goal : s.apart + (goal - s.apart) * k;
          const way = s.anchor === "a" ? 1 : -1;
          const fixed = see(s, (-way * s.apart) / 2, 0, 0);
          s.apart = next;
          if (!s.turned && goal > 0) {
            const angle = Math.atan2(s.dir.y, s.dir.x);
            const notch = Math.round(angle / NOTCH) * NOTCH;
            const to = Math.abs(notch - angle) < 0.0005 ? notch : angle + (notch - angle) * k;
            s.dir = { x: Math.cos(to), y: Math.sin(to) };
            settle(s);
          }
          const half = (way * next) / 2;
          s.mid = [fixed[0] + s.X[0] * half, fixed[1] + s.X[1] * half, fixed[2] + s.X[2] * half];
          if (goal === 0 && next < 0.5) {
            Object.assign(s, { single: true, apart: 0, height: 0, third: 0, turned: false, homing: false, mid: fixed });
            s.spin.rate = 0;
          }
        }

        const wanted = !s.single && spanOf(s) / CELL >= ROOM;
        if (!s.bloom) {
          s.third += ((wanted ? 1 : 0) - s.third) * k;
          if (mine === "c" && !wanted) held = null;
          /* While its depth or the spacing of its row is in the hand, the depth is whatever the hand makes it. */
          if ((mine !== "c" && mine !== "gap") || !wanted) {
            const goal = wanted ? rested(s) : 0;
            s.height = Math.abs(goal - s.height) < 0.05 ? goal : s.height + (goal - s.height) * k;
          }
        }

        /* The third keeps to the upper corner while the symbol is flat and has not been turned. */
        if (!s.turned && Math.abs(s.height) < 0.5 && mine !== "c" && s.dir.x * s.side < -0.2) s.side = -s.side;

        if (mine !== "turn" && s.spin.rate > 0) {
          turn(s, [-s.spin.y, s.spin.x, 0], s.spin.rate * dt);
          s.spin.rate *= Math.exp(-dt / GLIDE);
          if (s.spin.rate < 0.00004) s.spin.rate = 0;
        }
        if (s.homing) {
          /* The one turn that would put it back, and a share of it. */
          const [X, Y, Z] = rest(s);
          const m = (i: number, j: number) => X[i] * s.X[j] + Y[i] * s.Y[j] + Z[i] * s.Z[j];
          const angle = Math.acos(Math.max(-1, Math.min(1, (m(0, 0) + m(1, 1) + m(2, 2) - 1) / 2)));
          if (angle < 0.004) {
            s.homing = false;
            s.turned = false;
          } else {
            const axis: Vec = [m(2, 1) - m(1, 2), m(0, 2) - m(2, 0), m(1, 0) - m(0, 1)];
            const length = Math.hypot(...axis);
            turn(s, length < 0.00001 ? [0, 1, 0] : [axis[0] / length, axis[1] / length, axis[2] / length], angle * k);
          }
        }
        settle(s);
      }

      if (s.alive && !s.single && mine === null && natureOf(s) === "vine") grow(s, dt);

      /* Whether it has come to rest, and whether where it rests is where its form is finished. */
      const cells = Math.round(spanOf(s) / CELL);
      s.eased =
        !s.single &&
        !s.bloom &&
        Math.abs(s.apart - cells * CELL * Math.SQRT2) < 0.01 &&
        Math.abs(s.height - rested(s)) < 0.01 &&
        !s.homing &&
        s.spin.rate === 0 &&
        !s.goal;
      const form = s.single || Math.abs(s.height) <= CELL / 2 ? null : finish(s, s.height);
      const done = form && Math.abs(form.at - s.height) < 0.75 ? form.name : null;
      if (done && !s.done && mine === null) s.pulse = 1;
      s.done = done;

      const half = s.apart / 2;
      s.a = see(s, -half, 0, 0);
      s.b = see(s, half, 0, 0);
      s.c = see(s, 0, half, s.height);

      /* The room it takes on the screen, dots and all. */
      const corners = [s.a, s.b, s.c, see(s, 0, -half, 0), see(s, 0, half, 0), see(s, -half, 0, s.height)];
      corners.push(see(s, half, 0, s.height), see(s, 0, -half, s.height));
      s.box = [
        Math.min(...corners.map((p) => p[0])) - R,
        Math.min(...corners.map((p) => p[1])) - R,
        Math.max(...corners.map((p) => p[0])) + R,
        Math.max(...corners.map((p) => p[1])) + R,
      ];

      /* A block's dots are only there while the pointer is on it or by it, and never while its body is what moves it. Before there is a block, they always are, unless it came of another. */
      const around = (margin: number) =>
        pointer !== null &&
        !band &&
        pointer.x >= s.box[0] - margin &&
        pointer.x <= s.box[2] + margin &&
        pointer.y >= s.box[1] - margin &&
        pointer.y <= s.box[3] + margin;
      const rate = (over: number) => (reduce.matches ? 1 : 1 - Math.exp(-dt / over));
      if (!bound(s) && ((floorsOf(s) === 0 && !(s.quiet && !s.single)) || mine !== null || around(NEAR))) {
        s.away = 0;
        s.dots += (1 - s.dots) * rate(SHOW);
      } else {
        s.away += dt;
        if (s.away > LINGER || bound(s)) s.dots += (0 - s.dots) * rate(FADE);
      }
      /* Its room is not there at all until the pointer is on it, or it is in the hand. */
      const shown = !s.single && (mine !== null || around(0));
      s.room += ((shown ? 1 : 0) - s.room) * rate(shown ? SHOW : FADE);
      /* And stays lit for as long as it is picked, or the band is on it. */
      const lit = s.picked || (band !== null && dragged > CLICK && crossed(s));
      s.glow += ((lit ? 1 : 0) - s.glow) * rate(SHOW);
    };

    /** Fill one layer of one part in again, at a new depth. */
    const redraw = (d: Drawn, depth: number) => {
      fill(d.layer, depth, d.part.lift, d.buffers, d.part.gap);
      const b = d.buffers;
      let geometry = d.mesh.geometry;
      if (b.position !== d.position || b.index !== d.index) {
        geometry.dispose();
        geometry = new THREE.BufferGeometry();
        for (const name of ["position", "normal", "pillow"] as const) {
          const attribute = new THREE.BufferAttribute(b[name], 3);
          attribute.setUsage(THREE.DynamicDrawUsage);
          geometry.setAttribute(name, attribute);
        }
        const index = new THREE.BufferAttribute(b.index, 1);
        index.setUsage(THREE.DynamicDrawUsage);
        geometry.setIndex(index);
        d.mesh.geometry = geometry;
        d.position = b.position;
        d.index = b.index;
      } else {
        geometry.attributes.position.needsUpdate = true;
        geometry.attributes.normal.needsUpdate = true;
        geometry.attributes.pillow.needsUpdate = true;
        if (geometry.index) geometry.index.needsUpdate = true;
      }
      geometry.setDrawRange(0, b.count);
      /* Only for finding what the pointer is on: generous, since a form can swell past its sketch. */
      if (!geometry.boundingSphere) geometry.boundingSphere = new THREE.Sphere();
      geometry.boundingSphere.center.set(0, 0, depth / 2);
      geometry.boundingSphere.radius = Math.hypot(1, Math.abs(depth) / 2 + 0.2);
      /* A drawing has no shadow. */
      d.mesh.castShadow = depth !== 0;
    };

    /** Put a figure's meshes where the figure is. */
    const pose = (s: Figure) => {
      const span = spanOf(s);
      const [right, up] = uprightOf(s.X, s.Z);
      s.right = right;
      s.up = up;
      const visible = !s.single && span > 0.5;
      s.group.visible = visible;
      if (!visible) {
        s.cage.group.visible = false;
        return;
      }
      for (const d of s.drawn) {
        const depth = depthOf(s, d.part);
        if (depth !== d.depth || d.part.gap !== d.gap) {
          d.depth = depth;
          d.gap = d.part.gap;
          redraw(d, depth);
        }
        if (d.part.skin !== d.skin) {
          d.skin = d.part.skin;
          d.mesh.material = skins[d.skin].material(d.layer.slot, d.layer.color);
        }
      }
      const room = extent(s, right, up);
      s.low = room.low;
      s.high = room.high;
      /* However it is turned, its lowest corner is on the page: how far off the page it is changes nothing but its shadow. */
      const z = 1.5 - room.lowest;
      const place = (group: THREE.Group, k: number) => {
        group.matrix.set(
          right[0] * k, up[0] * k, s.Z[0] * k, s.mid[0],
          right[1] * k, up[1] * k, s.Z[1] * k, s.mid[1],
          right[2] * k, up[2] * k, s.Z[2] * k, z,
          0, 0, 0, 1,
        );
        group.matrixWorldNeedsUpdate = true;
      };
      /* One that is awake and has nowhere to go breathes. */
      const breath = s.alive && !roams(s) && !reduce.matches ? 0.028 * Math.sin(clock / 430 + s.mid[0] * 0.02) : 0;
      place(s.group, span * (1 + 0.06 * s.pulse + breath));

      const alpha = Math.max(Math.min(1, s.room), s.glow);
      s.cage.group.visible = alpha > 0.01;
      if (alpha <= 0.01) return;
      place(s.cage.group, span);
      /* Just clear of the symbol at both ends, so a flat one lies on its shading. The near side only comes in as there gets to be depth. */
      const pad = 0.75 / span;
      const thick = Math.min(1, ((room.high - room.low) * span) / 10);
      for (const look of [s.cage.back, s.cage.front]) {
        look.uniforms.uZ.value.set(room.low - pad, room.high + pad);
        look.uniforms.uFrom.value.set(s.anchor === "a" ? -0.5 : 0.5, s.anchor === "a" ? 0.5 : -0.5);
        look.uniforms.uPer.value = span / (CELL * RULE);
        look.uniforms.uAlpha.value = look === s.cage.front ? alpha * thick : alpha;
        /* Picked, its ruling is magenta, and there is more of it. */
        look.uniforms.uInk.value.set(0.043 + (1 - 0.043) * s.glow, 0.043 + (0.122 - 0.043) * s.glow, 0.043 + (0.769 - 0.043) * s.glow);
        look.uniforms.uRule.value = (look === s.cage.front ? 0.07 : 0.15) * (1 + 1.7 * s.glow);
      }
    };

    const dot = (p: Vec, radius: number) => {
      ctx.beginPath();
      ctx.arc(width / 2 + p[0], tall / 2 - p[1], radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    };

    /** The edges of a figure's room, as a marquee: the ones behind it fainter. */
    const edges = (s: Figure, alpha: number, offset: number, picked: boolean) => {
      const span = spanOf(s);
      const corner = (i: number): Point => {
        const x = i & 1 ? 0.5 : -0.5;
        const y = i & 2 ? 0.5 : -0.5;
        const z = i & 4 ? s.high : s.low;
        return {
          x: width / 2 + s.mid[0] + (s.right[0] * x + s.up[0] * y + s.Z[0] * z) * span,
          y: tall / 2 - (s.mid[1] + (s.right[1] * x + s.up[1] * y + s.Z[1] * z) * span),
        };
      };
      const flat = (s.high - s.low) * span < 0.5;
      /* Which of its six sides face the viewer. */
      const toward = [s.right[2], s.up[2], s.Z[2]];
      const faces = (axis: number, far: boolean) => (far ? toward[axis] : -toward[axis]) > 0.0001;
      ctx.setLineDash([5, 4]);
      ctx.lineDashOffset = offset;
      ctx.lineWidth = 1;
      ctx.strokeStyle = picked ? MAGENTA : INK;
      for (let i = 0; i < 8; i += 1) {
        for (let axis = 0; axis < 3; axis += 1) {
          const bit = 1 << axis;
          if (i & bit) continue;
          if (flat && (axis === 2 || i & 4)) continue;
          const seen = flat || [0, 1, 2].some((other) => other !== axis && faces(other, (i & (1 << other)) !== 0));
          const p = corner(i);
          const q = corner(i | bit);
          ctx.globalAlpha = alpha * (picked ? (seen ? 0.85 : 0.32) : seen ? 0.5 : 0.16);
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(q.x, q.y);
          ctx.stroke();
        }
      }
      ctx.setLineDash([]);
    };

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(64, now - last);
      last = now;
      const k = reduce.matches ? 1 : 1 - Math.exp(-dt / SETTLE);
      TIME.value = now / 1000;
      /* The room swings slowly from side to side, so a block that is standing still still glints. */
      if (!reduce.matches) scene.environmentRotation.y = Math.sin(now / 5200) * 0.55;

      clock = now;
      for (const s of [...figures]) step(s, dt, k);
      fall(dt, now);
      for (const s of figures) pose(s);
      renderer.render(scene, camera);

      /* Under everything: the stems of what has grown, and where the ships have been. */
      btx.clearRect(0, 0, width, tall);
      btx.lineCap = "round";
      btx.lineJoin = "round";
      btx.strokeStyle = INK;
      btx.fillStyle = INK;
      for (const s of figures) {
        const vine = s.vine;
        if (vine) {
          btx.globalAlpha = 0.9;
          btx.lineWidth = 2;
          btx.beginPath();
          btx.moveTo(width / 2 + s.mid[0], tall / 2 - s.mid[1]);
          for (const p of vine.path) btx.lineTo(width / 2 + p.x, tall / 2 - p.y);
          btx.lineTo(width / 2 + vine.tip.x, tall / 2 - vine.tip.y);
          btx.stroke();
          btx.lineWidth = 1.5;
          btx.beginPath();
          for (const [from, to] of vine.stalks) {
            btx.moveTo(width / 2 + from.x, tall / 2 - from.y);
            btx.lineTo(width / 2 + to.x, tall / 2 - to.y);
          }
          btx.stroke();
          if (s.alive && vine.made < FLOWERS) {
            btx.beginPath();
            btx.arc(width / 2 + vine.tip.x, tall / 2 - vine.tip.y, 3, 0, Math.PI * 2);
            btx.fill();
          }
        }
        const trail = s.mind?.trail;
        if (trail && trail.length > 1) {
          for (let i = 1; i < trail.length; i += 1) {
            const along = i / trail.length;
            btx.globalAlpha = 0.45 * along * along;
            btx.lineWidth = 1 + 2.5 * along;
            btx.beginPath();
            btx.moveTo(width / 2 + trail[i - 1].x, tall / 2 - trail[i - 1].y);
            btx.lineTo(width / 2 + trail[i].x, tall / 2 - trail[i].y);
            btx.stroke();
          }
        }
      }
      btx.globalAlpha = 1;

      ctx.clearRect(0, 0, width, tall);
      /* What is picked or in the hand has its edges on the march. */
      const march = reduce.matches ? 0 : -((now / 42) % 9);
      for (const s of figures) {
        const alpha = Math.max(0, Math.min(1, s.dots));
        const lit = s.picked || mineOf(s) !== null || s.glow > 0.5;
        if (!s.single && s.apart > 1) {
          const room = Math.max(Math.min(1, s.room), s.glow);
          if (room > 0.01) edges(s, room, lit ? march : 0, s.glow > 0.5);
        } else if (s.glow > 0.01) {
          /* A picked dot has a ring. */
          ctx.globalAlpha = s.glow * 0.85;
          ctx.strokeStyle = MAGENTA;
          ctx.lineWidth = 1;
          ctx.setLineDash([4, 3]);
          ctx.lineDashOffset = march;
          ctx.beginPath();
          ctx.arc(width / 2 + s.a[0], tall / 2 - s.a[1], R + 6, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
        }
        if (alpha < 0.01) continue;
        ctx.globalAlpha = alpha;
        ctx.lineWidth = 1.5;
        ctx.fillStyle = INK;
        ctx.strokeStyle = GROUND;
        /* Until anything has been touched, the one dot breathes, to say it can be. */
        dot(s.a, touched ? R : R * (1 + 0.08 * Math.sin(now / 520)));
        if (!s.single) dot(s.b, R);
        if (s.third > 0.01) dot(s.c, R * s.third);
      }
      /* The knob that spaces a picked figure's row out, on an edge of its room. */
      for (const s of figures) {
        if (s.glow < 0.01 || s.single) continue;
        const run = held?.kind === "gap" && held.shape === s && slide ? slide : track(s);
        if (!run) continue;
        const x = width / 2 + run.from.x;
        const y = tall / 2 - run.from.y;
        const ux = run.dir.x;
        const uy = -run.dir.y;
        const reach = (gapOf(s) / SPACE_MOST) * run.length;
        ctx.globalAlpha = s.glow;
        ctx.strokeStyle = MAGENTA;
        ctx.lineWidth = 2;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + ux * run.length, y + uy * run.length);
        for (const end of [0, run.length]) {
          ctx.moveTo(x + ux * end - uy * 4, y + uy * end + ux * 4);
          ctx.lineTo(x + ux * end + uy * 4, y + uy * end - ux * 4);
        }
        ctx.stroke();
        ctx.lineCap = "butt";
        ctx.fillStyle = MAGENTA;
        ctx.strokeStyle = GROUND;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(x + ux * reach, y + uy * reach, KNOB, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      if (band && dragged > CLICK) {
        const x = width / 2 + Math.min(band.from.x, band.to.x);
        const y = tall / 2 - Math.max(band.from.y, band.to.y);
        const w = Math.abs(band.to.x - band.from.x);
        const h = Math.abs(band.to.y - band.from.y);
        ctx.globalAlpha = 0.07;
        ctx.fillStyle = MAGENTA;
        ctx.fillRect(x, y, w, h);
        ctx.globalAlpha = 0.85;
        ctx.strokeStyle = MAGENTA;
        ctx.lineWidth = 1;
        ctx.setLineDash([5, 4]);
        ctx.lineDashOffset = march;
        ctx.strokeRect(Math.round(x) + 0.5, Math.round(y) + 0.5, Math.round(w), Math.round(h));
        ctx.setLineDash([]);
      }
      ctx.globalAlpha = 1;

      /* The page reports on the figure in front. */
      const s = figures[figures.length - 1];
      const cells = s ? Math.round(spanOf(s) / CELL) : 0;
      const floors = s ? floorsOf(s) : 0;
      const chosen = pickedOnes();
      const mergeable = chosen.filter((f) => !f.single).length;
      const one = !s || s.single ? 1 : cells < LEAST ? 2 : s.alive ? 9 : floors === 0 ? 3 : s.weight ? 6 : s.turned ? 5 : 4;
      const only = chosen.length === 1 ? chosen[0] : null;
      const stage = chosen.length > 1 ? 7 : only && !only.single && only.alive ? 9 : only && repeats(only) ? 8 : one;
      /* The tools come in with the first symbol. */
      if (mergeable > 1 || figures.some((f) => !f.single && !f.bloom && spanOf(f) / CELL >= LEAST)) made = true;
      /* What Animate would act on, and what that is being. */
      const subject = chosen.filter((f) => !f.single).pop() ?? s;
      const nature = subject && !subject.single && subject.alive ? NATURE_NAMES[natureOf(subject)] : "";
      /* Animate is only for what has something of its own to do (13 December 2026, below): the picked ones, or else the one in front. */
      const lively = animated(chosen, s).length > 0;
      const two = (value: number) => (value < 0 ? "-" : "") + String(Math.abs(value)).padStart(2, "0");
      const across = one >= 3 ? two(cells) : "--";
      const deep = one >= 3 ? two(floors) : "--";
      const skin = s && !s.single ? skins[s.parts[0].skin].name : skins[0].name;
      const form = s?.done ?? "";
      const next = [stage, across, deep, made, skin, s?.weight, form, mergeable, past.length > 0, nature, lively].join("|");
      if (next !== shown) {
        shown = next;
        root.dataset.stage = String(stage);
        if (made) root.dataset.made = "";
        else delete root.dataset.made;
        if (axes.length >= 3) {
          axes[0].textContent = across;
          axes[1].textContent = across;
          axes[2].textContent = deep;
        }
        skinName.textContent = skin;
        weightName.textContent = s?.weight ? "On" : "Off";
        weightButton.setAttribute("aria-pressed", s?.weight ? "true" : "false");
        animateName.textContent = nature || "Off";
        animateButton.setAttribute("aria-pressed", nature ? "true" : "false");
        animateButton.disabled = !lively;
        formName.textContent = form;
        mergeName.textContent = mergeable > 1 ? String(mergeable) : "Select 2";
        mergeButton.disabled = mergeable < 2;
        undoButton.disabled = past.length === 0;
      }
    };

    /*
     * What Animate acts on. Added afterwards, at his asking (13 December 2026: "if the symbol only does the heartbeat
     * animation, the ANIMATE button should not be selectable. I only want to see the ANIMATE button work on the ones
     * with custom actions"): a figure whose nature is its own (a saw, a vine, a ship), among the picked ones, or else
     * the one in front. One that would only breathe is left asleep, and with nothing else to act on the button is off.
     * One already awake (from before this) can still be put back to sleep.
     */
    const animated = (chosen: Figure[], frontmost: Figure | undefined) => {
      const can = (f: Figure) => !f.single && !f.bloom && spanOf(f) / CELL >= LEAST && (f.alive || natureOf(f) !== "awake");
      const mine = chosen.filter(can);
      return mine.length ? mine : frontmost && can(frontmost) ? [frontmost] : [];
    };

    /*
     * Every sketch at once, set out as blocks in a grid, as the pictures of this draft show them (13 December 2026:
     * "add a very small 'show all' to the bottom of the right side buttons that opens all the icons in a grid like we
     * show in our thumbnails"). It is the layout this file already kept for looking the shapes over (lay, below),
     * made to stand clear of the dots, the words along the top and the tools, in the effect the figure in front has.
     * Undo puts back what was there.
     */
    const setOut = () => {
      const frame = canvas.getBoundingClientRect();
      const edge = (which: string) => root.querySelector<HTMLElement>(which)?.getBoundingClientRect();
      const tools = edge(".sb-tools");
      const top = edge(".sb-top");
      const left = dockEdge + 56;
      const right = (tools ? tools.left - frame.left : width) - width / 2 - 40;
      const high = tall / 2 - (top ? top.bottom - frame.top : 0) - 28;
      const low = -tall / 2 + 36;
      const w = Math.max(160, right - left);
      const h = Math.max(160, high - low);
      const count = shapes.length;
      const columns = Math.max(1, Math.min(count, Math.round(Math.sqrt((count * w) / h))));
      const rows = Math.ceil(count / columns);
      const pitch = Math.min(w / columns, h / rows);
      /* Each fills a little over half its square, turned as it is: the room between is what makes it a grid. */
      const cells = Math.max(LEAST, Math.min(9, Math.floor((pitch * 0.6) / CELL)));
      const lead = figures[figures.length - 1];
      const skin = lead && !lead.single ? lead.parts[0].skin : 0;
      mark();
      [...figures].forEach(discard);
      shapes.forEach((sym, i) => {
        const x = (left + right) / 2 + ((i % columns) - (columns - 1) / 2) * (w / columns);
        const y = (high + low) / 2 - (Math.floor(i / columns) - (rows - 1) / 2) * (h / rows);
        const made = figure(fresh(sym, skin), x, y);
        Object.assign(made, { single: false, apart: cells * CELL * Math.SQRT2, third: 1, height: 3 * CELL });
        figures.push(made);
      });
      touched = true;
    };

    /** The buttons. Effects, Animate and Weight act on whatever is picked, or on the figure in front, or with Shift on every one there is. */
    actRef.current = (what, all) => {
      if (held || band) return;
      if (what === "undo") {
        undo();
        return;
      }
      if (what === "merge") {
        merge();
        return;
      }
      if (what === "every") {
        setOut();
        return;
      }
      if (what === "reset") {
        mark();
        [...figures].forEach(discard);
        figures = [figure(fresh(deal()), 0, 0)];
        touched = false;
        made = false;
        return;
      }
      const chosen = pickedOnes();
      const blocks = figures.filter((s) => !s.single && floorsOf(s) !== 0);
      const frontmost = figures[figures.length - 1];
      if (what === "effects") {
        const drawn = figures.filter((s) => !s.single);
        const mine = chosen.filter((s) => !s.single);
        const target = mine[mine.length - 1] ?? (frontmost && !frontmost.single ? frontmost : blocks[blocks.length - 1]);
        if (!target) return;
        mark();
        const next = (target.parts[0].skin + 1) % skins.length;
        for (const s of all ? drawn : mine.length ? mine : [target]) {
          s.parts.forEach((part) => (part.skin = next));
          s.pulse = 1;
        }
        return;
      }
      if (what === "animate") {
        /* Each does what is in its nature: a saw spins and cuts, a ship flies, a flower sends out a vine. One that would only breathe is not woken (animated, above). */
        const mine = animated(chosen, frontmost);
        const target = mine[mine.length - 1];
        if (!target) return;
        const drawn = figures.filter((s) => !s.single && !s.bloom && spanOf(s) / CELL >= LEAST && (s.alive || natureOf(s) !== "awake"));
        mark();
        const on = !target.alive;
        for (const s of all ? drawn : mine) {
          if (s.alive === on) continue;
          unbody(s);
          s.alive = on;
          s.homing = false;
          s.spin.rate = 0;
          s.goal = null;
          s.pulse = 1;
          /* A vine that has grown all it will starts another. */
          if (on && s.vine && s.vine.made >= FLOWERS) s.vine = null;
          /* One that is off about the page is let go of, so its room does not go round with it: it has to be caught to be picked again. */
          if (on && roams(s)) s.picked = false;
        }
        front(target);
        return;
      }
      const mine = chosen.filter((s) => blocks.includes(s));
      const target = mine[mine.length - 1] ?? (frontmost && blocks.includes(frontmost) ? frontmost : blocks[blocks.length - 1]);
      if (!target || !physics) return;
      mark();
      const on = !target.weight;
      for (const s of all ? blocks : mine.length ? mine : [target]) {
        if (s.weight === on) continue;
        unbody(s);
        s.weight = on;
        s.homing = false;
        s.spin.rate = 0;
        s.turned = true;
        s.pulse = 1;
      }
      front(target);
    };

    figures = [figure(fresh(deal()), 0, 0)];

    /* For looking the shapes over while working on them: every one laid out as a block, in one skin, as deep as asked or as its form wants. */
    if (process.env.NODE_ENV !== "production") {
      (window as unknown as { __symbolbuilder?: unknown }).__symbolbuilder = {
        lay: (skin = 0, deep: number | "finish" = 3, cells = 8, only?: string[]) => {
          [...figures].forEach(discard);
          const chosen = only ? shapes.filter((sym) => only.includes(sym.id)) : shapes;
          const columns = Math.ceil(Math.sqrt((chosen.length * width) / tall));
          const rows = Math.ceil(chosen.length / columns);
          chosen.forEach((sym, i) => {
            const x = ((i % columns) + 0.5) / columns - 0.5;
            const y = 0.5 - (Math.floor(i / columns) + 0.5) / rows;
            const s = figure(fresh(sym, skin < 0 ? i % skins.length : skin), x * width * 0.78, y * tall * 0.8);
            Object.assign(s, { single: false, apart: cells * CELL * Math.SQRT2, third: 1 });
            s.height = deep === "finish" ? (finish(s, CELL * 3)?.at ?? CELL * 3) : deep * CELL;
            figures.push(s);
          });
          touched = true;
        },
        names: () => shapes.map((sym) => `${sym.id}: ${sym.layers.length} layers, ${sym.form ?? "prism"}, ${JSON.stringify(sym.finishes)}`),
        state: () =>
          figures.map((s) => ({
            parts: s.parts.map((part) => part.sym.id),
            cells: Math.round(spanOf(s) / CELL),
            height: Math.round(s.height * 100) / 100,
            single: s.single,
            turned: s.turned,
            weight: s.weight,
            picked: s.picked,
            alive: s.alive,
            nature: natureOf(s),
            quiet: s.quiet,
            gap: gapOf(s),
            room: Math.round(s.room * 100) / 100,
            flowers: s.vine?.made ?? null,
            done: s.done,
            mid: [Math.round(s.mid[0]), Math.round(s.mid[1])],
            dots: { a: s.a.slice(0, 2), b: s.b.slice(0, 2), c: s.c.slice(0, 2) },
          })),
        history: () => [past.length, future.length],
        moving: () =>
          figures
            .filter((s) => s.body && s.mind)
            .map((s) => {
              const v = (s.body as Body).linvel();
              return { id: s.parts[0].sym.id, speed: Math.round(Math.hypot(v.x, v.y)), mass: Math.round((s.body as Body).mass()), aim: s.mind?.aim, nose: s.mind?.nose, turn: (s.body as Body).rotation() };
            }),
      };
    }

    Physics.load().then(
      (loaded) => {
        if (gone) {
          loaded.dispose();
          return;
        }
        physics = loaded;
        size();
      },
      () => {
        /* Without it there is no weight; everything else still works. */
      },
    );

    const watcher = new ResizeObserver(size);
    watcher.observe(canvas);
    size();
    /*
     * Opened at #all, every sketch is set out from the first (13 December 2026: his two notes on this draft and the one before it
     * "are pointing to the same demo": both open on the same lone dot). It is what a note's link asks for, so that this draft is
     * its own from the moment it is seen. Undo puts the dot back.
     */
    if (window.location.hash === "#all") setOut();
    canvas.addEventListener("pointerdown", down);
    canvas.addEventListener("pointermove", move);
    canvas.addEventListener("pointerup", lift);
    canvas.addEventListener("pointercancel", lift);
    canvas.addEventListener("pointerleave", leave);
    canvas.addEventListener("dblclick", twice);
    window.addEventListener("keydown", pressed);
    raf = requestAnimationFrame(frame);

    return () => {
      gone = true;
      cancelAnimationFrame(raf);
      watcher.disconnect();
      timers.forEach((timer) => window.clearTimeout(timer));
      takers.forEach((off) => off());
      canvas.removeEventListener("pointerdown", down);
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerup", lift);
      canvas.removeEventListener("pointercancel", lift);
      canvas.removeEventListener("pointerleave", leave);
      canvas.removeEventListener("dblclick", twice);
      window.removeEventListener("keydown", pressed);
      [...figures].forEach(discard);
      past = [];
      future = [];
      boxShape.dispose();
      physics?.dispose();
      physics = null;
      scene.environment?.dispose();
      renderer.dispose();
    };
  }, []);

  return (
    <main className="sb" data-stage="1" ref={rootRef}>
      <canvas className="sb-under" aria-hidden="true" />
      <canvas
        className="sb-scene"
        role="img"
        aria-label="A dot that pulls apart into a symbol, which a third dot pulls out into a block."
      />
      <canvas className="sb-dots" aria-hidden="true" />

      <header className="sb-top">
        <div className="sb-lead">
          <h1 className="sb-name">
            <span className="sb-mark" aria-hidden="true" />
            Symbol builder
          </h1>
          <div className="sb-stages" aria-live="polite">
            {STAGES.map((line, index) => (
              <p key={index} className="sb-stage" data-for={index + 1}>
                {line}
              </p>
            ))}
          </div>
        </div>

        <aside className="sb-edge">
          <dl className="sb-axes" aria-label="Size of the figure, in cells">
            {["X", "Y", "Z"].map((axis) => (
              <div key={axis}>
                <dt>{axis}</dt>
                <dd data-axis={axis}>--</dd>
              </div>
            ))}
          </dl>
          {/* What the figure in front has become, when it is just as deep as makes it something. */}
          <p className="sb-form" data-says="form" aria-live="polite" />
          <dl className="sb-keys" aria-label="Controls">
            {KEYS.map(([keys, does]) => (
              <div key={does}>
                <dt>{keys}</dt>
                <dd>{does}</dd>
              </div>
            ))}
          </dl>
          <div className="sb-steps">
            <button className="sb-reset" type="button" data-tool="undo" onClick={() => actRef.current("undo", false)}>
              Undo
            </button>
            <button className="sb-reset" type="button" onClick={() => actRef.current("reset", false)}>
              Start over
            </button>
          </div>
        </aside>
      </header>

      {/* Down the left edge: dots. Each lets on what it is only while the pointer is on it. */}
      <div className="sb-dock" role="group" aria-label="Dock">
        {Array.from({ length: PLACES }, (_, index) => (
          <button key={index} className="sb-place" type="button" aria-label="Take a dot">
            <span className="sb-pip" />
            <svg className="sb-hint" viewBox="-0.5 -0.5 1 1" aria-hidden="true">
              <path />
            </svg>
          </button>
        ))}
      </div>

      {/* Once there is a symbol: what it is made of, whether it is awake, whether it falls, and whether it is one thing or several. */}
      <div className="sb-tools" role="group" aria-label="Block">
        <button className="sb-tool" type="button" data-tool="effects" onClick={(event) => actRef.current("effects", event.shiftKey)}>
          <span>Effects</span>
          <span className="sb-says" data-says="skin">
            Ink
          </span>
        </button>
        <button
          className="sb-tool"
          type="button"
          data-tool="animate"
          aria-pressed="false"
          onClick={(event) => actRef.current("animate", event.shiftKey)}
        >
          <span>Animate</span>
          <span className="sb-says" data-says="animate">
            Off
          </span>
        </button>
        <button
          className="sb-tool"
          type="button"
          data-tool="weight"
          aria-pressed="false"
          onClick={(event) => actRef.current("weight", event.shiftKey)}
        >
          <span>Weight</span>
          <span className="sb-says" data-says="weight">
            Off
          </span>
        </button>
        <button className="sb-tool" type="button" data-tool="merge" onClick={() => actRef.current("merge", false)}>
          <span>Merge</span>
          <span className="sb-says" data-says="merge">
            Select 2
          </span>
        </button>
        <p className="sb-note">Shift + click for every one</p>
        <button className="sb-every" type="button" onClick={() => actRef.current("every", false)}>
          Show all
        </button>
      </div>
    </main>
  );
}
