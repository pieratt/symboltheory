import * as THREE from "three";
import { SVGLoader } from "three/addons/loaders/SVGLoader.js";
import { APPLE, BLOOM, CLOUD, CLOUDS_BEHIND, MAN, MAN_PARTS, PALE, SKETCHES, WINGS, disc, heap, type Sketch } from "./shapes";

/**
 * A sketch, made ready to be a block. Its outlines are read out of the path
 * data, set in a square one unit a side with its middle at nought and its top
 * up, and every layer of it can be filled in at any depth: flat, it is the
 * sketch as drawn.
 *
 * Most layers are pulled out straight, into a prism of their own outline that
 * runs the whole way through, so the sketch reads the same from behind. A layer
 * that lies on another is a little deeper than the one under it, at both ends,
 * so no two faces ever share a plane and the upper one stands proud like an inlay.
 *
 * Some layers have a form of their own instead. Pulled out, the outline changes
 * as it goes: a dart comes to a point, a disc swells to a ball, a cross to an
 * orb of needles, a scribble to a wire in the air, a sprig to a bloom about its
 * stem, and an arch goes down into the page by steps. At a certain depth a form
 * is finished, and the pull settles there. Pulled on past it, there is a space
 * and then the form begins again, so that a deep block is a row of them, as far
 * apart as it is told to keep them.
 */

export type P2 = { x: number; y: number };
export type Outline = { outer: P2[]; holes: P2[][] };

/** One place along a form, as a share of its depth: how big the outline is there and how far round. */
export type Stop = { at: number; s: number; turn: number };

export type Form =
  /** Straight out. */
  | { kind: "prism" }
  /** Flat faces laid out from the plane of the sketch, and shown as far as the pull has got. Each one after the first is `turnEach` further round. One that is `single` is never a row: pulled on past its depth, the one of it is as much taller. */
  | { kind: "reveal"; period: number; stops: Stop[]; turnEach: number; single?: boolean }
  /** A row of beads, always a whole number of them: each swells from a point to the outline and back. */
  | { kind: "bead"; period: number }
  /** The same, but the outline is drawn in from both sides rather than made smaller: a ring's torus. */
  | { kind: "tube"; period: number; inset: number }
  /**
   * One torus for each of another layer's forms. It rides out on the pull, growing as that layer does, as far as the
   * form's middle, and stays there: a hoop round the widest part of whatever the other layer becomes.
   */
  | { kind: "hoop"; period: number; inset: number; stops: Stop[] }
  /**
   * A wire along a line, `half` thick either side of it. The line climbs from the plane of the sketch to the depth as
   * it goes. One that is `live` is going somewhere: its line is added to and taken from as it goes, it is a wire even
   * when it is flat, `rise` says how far off the plane each point of it is, and `far` how far from the middle it has got.
   * Where something has taken a piece out of it, `breaks` says so: after such a point there is none of it until the next.
   */
  | { kind: "line"; path: P2[]; half: number; live?: boolean; rise?: number[]; far?: number; breaks?: boolean[] }
  /**
   * Needles every way out of one middle, as far as `reach` and `half` thick: an orb of them when it is `period` deep,
   * and a row of orbs after. One with a `halo` is not the needles but the ring round them, so far out and so thick.
   */
  | { kind: "spikes"; period: number; centre: P2; reach: number; half: number; halo?: { r: number; half: number } }
  /**
   * A vine pulled out like a hose: its foot stays on the plane of the sketch and its tip comes away to the depth, and
   * it is as many more pairs of leaves as it is longer. `axis` is where its stem is, `foot` where that begins, `tall`
   * how far up it goes as drawn, and `period` how wide it is.
   */
  | { kind: "vine"; period: number; axis: number; foot: number; tall: number }
  /**
   * Down into the page through `mouth`, by steps that go away toward `focus`. One layer is the stair and its walls; one
   * with `lines` is a line along the edge of every step. Whoever draws it says how many steps there are to a side of
   * depth (`per`), and how far along every step is to the place of the next (`flow`), which is what sets a stair running.
   */
  | { kind: "pit"; mouth: P2[]; lines: boolean; focus: P2; per?: number; flow?: number }
  /** Every outline turned about its own upright middle: round from every side when it is `period` deep, and a row of them after. One with `sheet` is not turned: it is its drawing, so thick at most, in the middle of each of the row. */
  | { kind: "lathe"; period: number; sheet?: number }
  /** Its outline, straight through, but no thicker than `thick`, and in the middle of the depth: a stone that something else goes through. */
  | { kind: "slab"; thick: number }
  /**
   * A stair through `centre`: up and to the right, and down and to the left. Its steps are `step` along and up and
   * `thick` through, and it is as wide as the depth. Whoever draws it says how many steps each way there are to a side
   * of depth (`per`), and how far along every step is to the place of the next (`flow`): counted up, the stair runs,
   * out from the middle both ways.
   */
  | { kind: "stair"; mouth: P2[]; base: number; top: number; per?: number; flow?: number }
  /** A wing: a thin sheet that lifts about the line down `hinge`, right up when it is `period` deep. `beat` is how much of that lift it has just now, for one that is flying. */
  | { kind: "wings"; period: number; hinge: number; beat?: number }
  /**
   * Clouds, each a heap of balls. The first has one for each of `balls` (x, y, radius), the biggest of them `period`
   * across. Deeper than that, there are more behind it, one after another with room between, and each of those is one
   * of `others`: no two alike. `time` makes the balls swell and sink, each in its own time.
   */
  | { kind: "puffs"; period: number; balls: number[][]; others: number[][][]; time?: number }
  /**
   * A sun: a ball that goes out from `from`, which is a corner of the mountain, and round to one side of it, by the
   * time the depth is `tall`. Flat it is the quarter of a disc it was drawn as, and it opens to a whole one as it
   * leaves the page. `turn` is how much further round the mountain it has got since, and `at` where the middle of it
   * was put the last time it was drawn, and how big it was.
   */
  | { kind: "sun"; from: P2; r: number; tall: number; turn?: number; at?: number[] }
  /**
   * Balls, packed: one over each of `spots`, then one in the hollow between them over `middle`, then the first lot
   * again, as far from each to the next as `pitch`, which is as near as the one will lie on the others. No two that
   * are next to each other are the same sweet: `tint` is which the first of them is.
   */
  | { kind: "pack"; period: number; spots: P2[]; middle: P2; r: number; pitch: number; tint?: number };

/** A cut through a form at one depth: where it is, and which way the surface is heading there. */
export type Station = {
  z: number;
  s: number;
  turn: number;
  inset: number;
  ds: number;
  dz: number;
  di: number;
  /** Nothing joins it to the cut before: it is the start of a piece of its own. */
  apart?: boolean;
};

type Ring = {
  points: P2[];
  /** Which way out of the outline a corner faces, as the edge before it has it and as the edge after. */
  arriving: P2[];
  leaving: P2[];
  /** What to take from a corner, per unit, to draw the outline in by that much. */
  miter: P2[];
};

type LoftOutline = {
  rings: Ring[];
  /** What it grows and turns about. */
  centre: P2;
  /** Its end face as triangles, anticlockwise, counting through its rings in turn. */
  caps: number[];
};

export type LayerTemplate = {
  count: number;
  /** Where each corner is in the plane of the sketch. */
  xy: Float32Array;
  /** Which end of the block it belongs to: -1 the far one, 1 the near one. */
  end: Int8Array;
  /** 1 if it sits a bevel in from that end (walls, and a bevel's outer edge), 0 if it is on the end itself. */
  inset: Uint8Array;
  /** 0 an end face, 1 a bevel, 2 a wall. */
  kind: Uint8Array;
  /** Which way out of the outline it faces, in the plane. */
  n2: Float32Array;
  /** A bevel corner: how far its normal is lifted out of the plane, in radians. */
  lift: Float32Array;
  /** How a flat face's normal leans out toward its edges, to give it more than one thing to reflect. */
  pillow: Float32Array;
  index: Uint32Array;
};

/** A convex piece of an outline, and what it grows and turns about if its layer has a form. */
export type Piece = { points: P2[]; centre: P2 };

export type SymbolLayer = {
  color: string;
  /** Which of the sketch's colours this is, counted from the first one drawn. */
  slot: number;
  /** How many layers it lies on. */
  tier: number;
  outlines: Outline[];
  template: LayerTemplate;
  form: Form;
  loft: LoftOutline[];
  /** The outline again as convex pieces, roughly, for things to knock against. None if it lies wholly on another layer. */
  pieces: Piece[];
  /** How much of the pull it takes, if not all of it: a wall that stands lower than the one inside it. */
  reach?: number;
  /** What whoever made it knows it by, if it is something they go on changing. */
  tag?: string;
  /** If it is a straight length of wall that is on its way: the lines of its grid it went between when it was last drawn. */
  bar?: number[];
  /** It comes up out of the page whichever way the pull goes: the stair of an arch, whose way down goes the other way. */
  up?: boolean;
  /** It stays a thin sheet where the rest of its symbol is turned into something round: an apple's leaf. */
  flat?: boolean;
  /** It is only there when the symbol is flat, or only when it has depth: a mountain's rays, and its sides. */
  only?: "flat" | "deep";
};

export type SymbolDef = {
  id: string;
  name: string;
  source: string;
  layers: SymbolLayer[];
  /** What its form is called when it is finished, if it has one. */
  form: string | null;
  /** How deep one of each of its forms is, as a share of the square: it is finished at that depth, and again each time another is done. */
  finishes: { step: number }[];
  /** It goes down into the page, and takes no room above it. */
  sunk?: boolean;
  /** How many units of its own grid it is across, if it is built on one. */
  grid?: number;
  /** For walls that are still being built: the plan they were raised from, as it stood then. */
  plan?: unknown;
};

/** A bevel's width and depth, as a share of the square. */
export const BEVEL = 0.016;
/** What a layer stands proud of the one under it: always this, and this much more once the block has some depth. */
const TIER_GAP = 0.0022;
const TIER_STEP = 0.028;
/** A corner sharper than this is a corner; anything gentler is a curve and is shaded as one. */
const CREASE = Math.cos((32 * Math.PI) / 180);
/** A bevel's normal at the wall and at the face, in radians out of the plane: not a true chamfer, so it reads as rounded. */
const LIFT_WALL = (16 * Math.PI) / 180;
const LIFT_FACE = (68 * Math.PI) / 180;
/** How much more a wall's normal leans toward its ends than a face's does toward its edges. */
const WALL_LEAN = 1.5;
/** Points a curve is first cut into, and how far a point may be from the line before it is kept. */
const CURVE = 24;
const FINE = 0.0014;
const COARSE = 0.011;

/** The corners and triangles of one layer of one part, with room to grow. */
export class Buffers {
  position = new Float32Array(3 * 512);
  normal = new Float32Array(3 * 512);
  pillow = new Float32Array(3 * 512);
  /** For a corner of a ball: where on the ball it is, as a point on a ball of one unit, and which sweet the ball is, counted from one. Nothing, for a corner of anything else. */
  mark = new Float32Array(4 * 512);
  index = new Uint32Array(2048);
  /** How many corners and how many indices are in use. */
  verts = 0;
  count = 0;

  reset() {
    this.verts = 0;
    this.count = 0;
  }

  room(verts: number, indices: number) {
    if ((this.verts + verts) * 3 > this.position.length) {
      let size = this.position.length;
      while ((this.verts + verts) * 3 > size) size *= 2;
      for (const name of ["position", "normal", "pillow"] as const) {
        const next = new Float32Array(size);
        next.set(this[name].subarray(0, this.verts * 3));
        this[name] = next;
      }
      const marks = new Float32Array((size / 3) * 4);
      marks.set(this.mark.subarray(0, this.verts * 4));
      this.mark = marks;
    }
    if (this.count + indices > this.index.length) {
      let size = this.index.length;
      while (this.count + indices > size) size *= 2;
      const next = new Uint32Array(size);
      next.set(this.index.subarray(0, this.count));
      this.index = next;
    }
  }

  corner(x: number, y: number, z: number, nx: number, ny: number, nz: number): number {
    const i = this.verts * 3;
    this.position[i] = x;
    this.position[i + 1] = y;
    this.position[i + 2] = z;
    this.normal[i] = nx;
    this.normal[i + 1] = ny;
    this.normal[i + 2] = nz;
    this.pillow[i] = 0;
    this.pillow[i + 1] = 0;
    this.pillow[i + 2] = 0;
    this.mark.fill(0, this.verts * 4, this.verts * 4 + 4);
    this.verts += 1;
    return this.verts - 1;
  }

  triangle(a: number, b: number, c: number) {
    this.index[this.count] = a;
    this.index[this.count + 1] = b;
    this.index[this.count + 2] = c;
    this.count += 3;
  }
}

const cross = (a: P2, b: P2, c: P2) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);

function area(ring: P2[]) {
  let sum = 0;
  for (let i = 0; i < ring.length; i += 1) {
    const p = ring[i];
    const q = ring[(i + 1) % ring.length];
    sum += p.x * q.y - q.x * p.y;
  }
  return sum / 2;
}

/** The middle of what a ring encloses. */
function centroid(ring: P2[]): P2 {
  let x = 0;
  let y = 0;
  let sum = 0;
  for (let i = 0; i < ring.length; i += 1) {
    const p = ring[i];
    const q = ring[(i + 1) % ring.length];
    const w = p.x * q.y - q.x * p.y;
    x += (p.x + q.x) * w;
    y += (p.y + q.y) * w;
    sum += w;
  }
  return Math.abs(sum) > 1e-9 ? { x: x / (3 * sum), y: y / (3 * sum) } : { ...ring[0] };
}

function segmentDistance(p: P2, a: P2, b: P2) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const length = dx * dx + dy * dy;
  const t = length > 0 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / length)) : 0;
  return Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t);
}

/** How far a point inside a ring is from the nearest of its edges: for a regular shape, the circle that fits in it. */
function clearance(p: P2, ring: P2[]) {
  let least = Infinity;
  for (let i = 0; i < ring.length; i += 1) least = Math.min(least, segmentDistance(p, ring[i], ring[(i + 1) % ring.length]));
  return least;
}

/** The ring with every point dropped that is nearer than `slack` to the line through its neighbours. */
function simplify(ring: P2[], slack: number): P2[] {
  const n = ring.length;
  if (n <= 4) return ring;
  let far = 0;
  let best = -1;
  for (let i = 1; i < n; i += 1) {
    const d = Math.hypot(ring[i].x - ring[0].x, ring[i].y - ring[0].y);
    if (d > best) {
      best = d;
      far = i;
    }
  }
  const keep = new Uint8Array(n);
  keep[0] = 1;
  keep[far] = 1;
  const walk = (from: number, to: number) => {
    if (to - from < 2) return;
    const a = ring[from % n];
    const b = ring[to % n];
    let worst = -1;
    let at = -1;
    for (let i = from + 1; i < to; i += 1) {
      const d = segmentDistance(ring[i % n], a, b);
      if (d > worst) {
        worst = d;
        at = i;
      }
    }
    if (worst > slack) {
      keep[at % n] = 1;
      walk(from, at);
      walk(at, to);
    }
  };
  walk(0, far);
  walk(far, n);
  const out = ring.filter((_, i) => keep[i]);
  return out.length >= 3 ? out : ring;
}

function tidy(ring: P2[]): P2[] {
  const out: P2[] = [];
  for (const p of ring) {
    const last = out[out.length - 1];
    if (!last || Math.hypot(p.x - last.x, p.y - last.y) > 1e-5) out.push(p);
  }
  while (out.length > 1 && Math.hypot(out[0].x - out[out.length - 1].x, out[0].y - out[out.length - 1].y) <= 1e-5) out.pop();
  return out;
}

function inside(p: P2, ring: P2[]) {
  let hit = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
    const a = ring[i];
    const b = ring[j];
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) hit = !hit;
  }
  return hit;
}

export const insideOutlines = (p: P2, outlines: Outline[]) =>
  outlines.some((o) => inside(p, o.outer) && !o.holes.some((hole) => inside(p, hole)));

/** A layer's own corners, each drawn in a touch toward the middle of its outline so that a shared edge is not a tie. */
export function probes(outlines: Outline[]): P2[] {
  const out: P2[] = [];
  for (const o of outlines) {
    let cx = 0;
    let cy = 0;
    for (const p of o.outer) {
      cx += p.x;
      cy += p.y;
    }
    cx /= o.outer.length;
    cy /= o.outer.length;
    for (const p of o.outer) out.push({ x: p.x + (cx - p.x) * 0.03, y: p.y + (cy - p.y) * 0.03 });
  }
  return out;
}

const share = (points: P2[], outlines: Outline[]) =>
  points.length ? points.filter((p) => insideOutlines(p, outlines)).length / points.length : 0;

/** Every outline of every layer, as drawn: y down, in the sketch's own units. */
function read(sketch: Sketch): Outline[][] {
  const loader = new SVGLoader();
  return sketch.layers.map((layer) => {
    const rule = layer.rule ? ` fill-rule="${layer.rule}"` : "";
    const data = loader.parse(
      `<svg xmlns="http://www.w3.org/2000/svg"><path d="${layer.d}" fill="${layer.fill}"${rule}/></svg>`,
    );
    const outlines: Outline[] = [];
    for (const path of data.paths) {
      for (const shape of SVGLoader.createShapes(path)) {
        const points = shape.extractPoints(CURVE);
        outlines.push({
          outer: points.shape.map((p) => ({ x: p.x, y: p.y })),
          holes: points.holes.map((hole) => hole.map((p) => ({ x: p.x, y: p.y }))),
        });
      }
    }
    return outlines;
  });
}

/** The outline as a few convex pieces: cut into triangles, then joined back up wherever the join stays convex. */
function convexPieces(ring: P2[]): P2[][] {
  if (ring.length < 3) return [];
  const triangles = THREE.ShapeUtils.triangulateShape(
    ring.map((p) => new THREE.Vector2(p.x, p.y)),
    [],
  );
  let polys: number[][] = [];
  for (const [a, b, c] of triangles) {
    const turn = cross(ring[a], ring[b], ring[c]);
    if (Math.abs(turn) < 1e-7) continue;
    polys.push(turn > 0 ? [a, b, c] : [a, c, b]);
  }
  const convex = (poly: number[]) => {
    for (let i = 0; i < poly.length; i += 1) {
      const a = ring[poly[i]];
      const b = ring[poly[(i + 1) % poly.length]];
      const c = ring[poly[(i + 2) % poly.length]];
      if (cross(a, b, c) < -1e-7) return false;
    }
    return true;
  };
  const join = (A: number[], B: number[]): number[] | null => {
    for (let i = 0; i < A.length; i += 1) {
      const a = A[i];
      const b = A[(i + 1) % A.length];
      for (let j = 0; j < B.length; j += 1) {
        if (B[j] !== b || B[(j + 1) % B.length] !== a) continue;
        const out: number[] = [];
        for (let k = 0; k < A.length; k += 1) out.push(A[(i + 1 + k) % A.length]);
        for (let k = 2; k < B.length; k += 1) out.push(B[(j + k) % B.length]);
        return out;
      }
    }
    return null;
  };
  let joined = true;
  while (joined) {
    joined = false;
    search: for (let i = 0; i < polys.length; i += 1) {
      for (let j = i + 1; j < polys.length; j += 1) {
        const both = join(polys[i], polys[j]);
        if (both && convex(both)) {
          polys[i] = both;
          polys = polys.filter((_, at) => at !== j);
          joined = true;
          break search;
        }
      }
    }
  }
  return polys.map((poly) => poly.map((i) => ring[i]));
}

/** A ring with what is needed to shade it and to draw it in. Material is on the left of the way round, so out of it is to the right. */
function ringOf(points: P2[]): Ring {
  const n = points.length;
  const edge = points.map((p, i) => {
    const q = points[(i + 1) % n];
    const dx = q.x - p.x;
    const dy = q.y - p.y;
    const length = Math.hypot(dx, dy) || 1;
    return { x: dy / length, y: -dx / length };
  });
  const arriving: P2[] = [];
  const leaving: P2[] = [];
  const miter: P2[] = [];
  for (let i = 0; i < n; i += 1) {
    const a = edge[(i - 1 + n) % n];
    const b = edge[i];
    let mx = a.x + b.x;
    let my = a.y + b.y;
    const length = Math.hypot(mx, my);
    if (length < 1e-6) {
      mx = b.x;
      my = b.y;
    } else {
      mx /= length;
      my /= length;
    }
    const smooth = a.x * b.x + a.y * b.y > CREASE;
    arriving.push(smooth ? { x: mx, y: my } : a);
    leaving.push(smooth ? { x: mx, y: my } : b);
    const reach = 1 / Math.max(0.35, mx * b.x + my * b.y);
    miter.push({ x: mx * reach, y: my * reach });
  }
  return { points, arriving, leaving, miter };
}

/** An outline's end face as triangles, anticlockwise, counting through the outside and then each hole. */
function capsOf(rings: P2[][]): number[] {
  const all = rings.flat();
  const triangles = THREE.ShapeUtils.triangulateShape(
    rings[0].map((p) => new THREE.Vector2(p.x, p.y)),
    rings.slice(1).map((ring) => ring.map((p) => new THREE.Vector2(p.x, p.y))),
  );
  const out: number[] = [];
  for (const [a, b, c] of triangles) {
    if (cross(all[a], all[b], all[c]) > 0) out.push(a, b, c);
    else out.push(a, c, b);
  }
  return out;
}

function buildTemplate(outlines: Outline[], bevel = BEVEL): LayerTemplate {
  const xy: number[] = [];
  const end: number[] = [];
  const inset: number[] = [];
  const kind: number[] = [];
  const n2: number[] = [];
  const lift: number[] = [];
  const pillow: number[] = [];
  const index: number[] = [];

  const add = (p: P2, e: number, ins: number, k: number, n: P2 | null, l: number) => {
    const i = end.length;
    xy.push(p.x, p.y);
    end.push(e);
    inset.push(ins);
    kind.push(k);
    n2.push(n ? n.x : 0, n ? n.y : 0);
    lift.push(l);
    /* An end face leans out toward its edges, and a wall toward its two ends. */
    if (k === 0) pillow.push(p.x * 2, p.y * 2, 0);
    else if (k === 2) pillow.push(0, 0, e * WALL_LEAN);
    else pillow.push(0, 0, 0);
    return i;
  };

  for (const outline of outlines) {
    const drawnIn: P2[][] = [];
    for (const points of [outline.outer, ...outline.holes]) {
      const ring = ringOf(points);
      const n = points.length;
      const within = points.map((p, i) => ({ x: p.x - ring.miter[i].x * bevel, y: p.y - ring.miter[i].y * bevel }));
      drawnIn.push(within);
      for (let i = 0; i < n; i += 1) {
        const j = (i + 1) % n;
        const p0 = points[i];
        const p1 = points[j];
        const n0 = ring.leaving[i];
        const n1 = ring.arriving[j];
        const a = add(p0, -1, 1, 2, n0, 0);
        const b = add(p1, -1, 1, 2, n1, 0);
        const c = add(p1, 1, 1, 2, n1, 0);
        const d = add(p0, 1, 1, 2, n0, 0);
        index.push(a, b, c, a, c, d);
        const e = add(p0, 1, 1, 1, n0, LIFT_WALL);
        const f = add(p1, 1, 1, 1, n1, LIFT_WALL);
        const g = add(within[j], 1, 0, 1, n1, LIFT_FACE);
        const h = add(within[i], 1, 0, 1, n0, LIFT_FACE);
        index.push(e, f, g, e, g, h);
        const e2 = add(p0, -1, 1, 1, n0, LIFT_WALL);
        const f2 = add(p1, -1, 1, 1, n1, LIFT_WALL);
        const g2 = add(within[j], -1, 0, 1, n1, LIFT_FACE);
        const h2 = add(within[i], -1, 0, 1, n0, LIFT_FACE);
        index.push(e2, g2, f2, e2, h2, g2);
      }
    }
    const all = drawnIn.flat();
    const caps = capsOf(drawnIn);
    const near = all.map((p) => add(p, 1, 0, 0, null, 0));
    const far = all.map((p) => add(p, -1, 0, 0, null, 0));
    for (let t = 0; t < caps.length; t += 3) {
      index.push(near[caps[t]], near[caps[t + 1]], near[caps[t + 2]], far[caps[t]], far[caps[t + 2]], far[caps[t + 1]]);
    }
  }

  return {
    count: end.length,
    xy: new Float32Array(xy),
    end: new Int8Array(end),
    inset: new Uint8Array(inset),
    kind: new Uint8Array(kind),
    n2: new Float32Array(n2),
    lift: new Float32Array(lift),
    pillow: new Float32Array(pillow),
    index: new Uint32Array(index),
  };
}

/** A layer pulled straight out: from nought to `depth`, which is a share of the square's side and either sign. */
function fillPrism(t: LayerTemplate, depth: number, tier: number, out: Buffers) {
  out.room(t.count, t.index.length);
  const low = Math.min(0, depth);
  const high = Math.max(0, depth);
  const deep = high - low;
  /* A thin block has a thin bevel, and none at all when it is flat. */
  const full = Math.min(1, deep / (3 * BEVEL));
  const proud = tier * (TIER_GAP + TIER_STEP * Math.min(1, deep / 0.1));
  const bevel = BEVEL * full;
  const { position, normal } = out;
  for (let i = 0; i < t.count; i += 1) {
    const near = t.end[i] > 0;
    const way = near ? 1 : -1;
    position[i * 3] = t.xy[i * 2];
    position[i * 3 + 1] = t.xy[i * 2 + 1];
    position[i * 3 + 2] = near ? high + proud - t.inset[i] * bevel : low - proud + t.inset[i] * bevel;
    const k = t.kind[i];
    if (k === 0) {
      normal[i * 3] = 0;
      normal[i * 3 + 1] = 0;
      normal[i * 3 + 2] = way;
    } else if (k === 2) {
      normal[i * 3] = t.n2[i * 2];
      normal[i * 3 + 1] = t.n2[i * 2 + 1];
      normal[i * 3 + 2] = 0;
    } else {
      const flat = Math.cos(t.lift[i]) * full;
      const up = Math.sin(t.lift[i]) + (1 - full);
      const length = Math.hypot(flat, up) || 1;
      normal[i * 3] = (t.n2[i * 2] * flat) / length;
      normal[i * 3 + 1] = (t.n2[i * 2 + 1] * flat) / length;
      normal[i * 3 + 2] = (way * up) / length;
    }
  }
  out.pillow.set(t.pillow);
  out.mark.fill(0, 0, t.count * 4);
  out.index.set(t.index);
  out.verts = t.count;
  out.count = t.index.length;
}

const PLAIN: Form = { kind: "prism" };
/** How much of its depth a wire, an orb or a bloom keeps once it has been bitten. */
const FELLED = 0.14;

/**
 * The cuts through a form that is `depth` deep, from the plane of the sketch
 * outwards. `gap` is the space kept between one of it and the next, as a share
 * of how deep one is. `fine` is for drawing; without it there are only as many
 * cuts as are needed to say roughly what room the form takes.
 */
export function stations(form: Form, depth: number, fine: boolean, gap = 0): Station[] {
  const flat = (z: number): Station => ({ z, s: 1, turn: 0, inset: 0, ds: 0, dz: 1, di: 0 });
  /* What is not made by cutting across is, for the room it takes, its outline straight through. */
  if (!(form.kind === "reveal" || form.kind === "bead" || form.kind === "tube" || form.kind === "hoop") || depth <= 0) {
    return [flat(0), flat(Math.max(0, depth))];
  }
  const space = form.period * Math.max(0, gap);
  const pitch = form.period + space;

  if (form.kind === "reveal") {
    const { stops, turnEach } = form;
    const out: Station[] = [];
    const count = form.single ? 1 : Math.min(48, Math.ceil(depth / pitch - 1e-9));
    /* One that is never a row is as tall as it is pulled, once it is whole. */
    const unit = form.single ? Math.max(form.period, depth) : form.period;
    for (let k = 0; k < count; k += 1) {
      const from = k * pitch;
      /* How far through this one the pull has got. */
      const part = Math.min(1, (depth - from) / unit);
      let first = true;
      let reached = -1;
      for (const stop of stops) {
        if (stop.at > part + 1e-9) break;
        out.push({ ...flat(from + stop.at * unit), s: stop.s, turn: k * turnEach + stop.turn, apart: first });
        first = false;
        reached = stop.at;
      }
      if (part - reached > 1e-7) {
        /* Cut off partway between two stops. */
        let a = stops[0];
        let b = stops[stops.length - 1];
        for (let i = 0; i < stops.length - 1; i += 1) {
          if (part >= stops[i].at - 1e-9 && part <= stops[i + 1].at + 1e-9) {
            a = stops[i];
            b = stops[i + 1];
            break;
          }
        }
        const t = b.at > a.at ? Math.max(0, Math.min(1, (part - a.at) / (b.at - a.at))) : 0;
        out.push({ ...flat(from + part * unit), s: a.s + (b.s - a.s) * t, turn: k * turnEach + a.turn + (b.turn - a.turn) * t, apart: first });
      }
    }
    return out;
  }

  if (form.kind === "hoop") {
    const { inset, stops } = form;
    /* How big the other layer is, this far through its form. */
    const sizeAt = (part: number) => {
      for (let i = 0; i < stops.length - 1; i += 1) {
        const a = stops[i];
        const b = stops[i + 1];
        if (part <= b.at + 1e-9) return b.at > a.at ? a.s + (b.s - a.s) * Math.max(0, Math.min(1, (part - a.at) / (b.at - a.at))) : b.s;
      }
      return stops[stops.length - 1].s;
    };
    const unit = form.period;
    const most = unit / 2 + inset * sizeAt(0.5);
    const cuts = fine ? 10 : 3;
    const out: Station[] = [];
    const hoops = Math.min(48, Math.ceil(depth / pitch - 1e-9));
    for (let k = 0; k < hoops; k += 1) {
      const top = Math.min(depth - k * pitch, most);
      const s = sizeAt(Math.min(top, unit / 2) / unit);
      /* As thick as the ring is wide, once there is room for that. */
      const thick = Math.min(2 * inset * s, top);
      const middle = k * pitch + top - thick / 2;
      for (let j = 0; j <= cuts; j += 1) {
        const angle = (Math.PI * j) / cuts;
        const sin = Math.sin(angle);
        const cos = Math.cos(angle);
        out.push({ z: middle - (thick / 2) * cos, s, turn: 0, inset: inset * (1 - sin), ds: 0, dz: (thick / 2) * sin, di: -inset * cos, apart: j === 0 });
      }
    }
    return out;
  }

  /* Beads: as many whole ones as best fit, with their spaces, all stretched or squashed alike to make the depth come out even. */
  const unit = form.period;
  const beads = Math.max(1, Math.min(40, Math.round((depth + space) / pitch)));
  const fit = depth / (beads * unit + (beads - 1) * space);
  const each = unit * fit;
  const cuts = fine ? Math.max(6, Math.min(14, Math.floor(112 / beads))) : beads > 6 ? 2 : 4;
  const out: Station[] = [];
  for (let k = 0; k < beads; k += 1) {
    for (let j = 0; j <= cuts; j += 1) {
      const angle = (Math.PI * j) / cuts;
      const sin = Math.sin(angle);
      const cos = Math.cos(angle);
      const z = k * pitch * fit + ((1 - cos) / 2) * each;
      if (form.kind === "bead") {
        out.push({ z, s: j === 0 || j === cuts ? 0 : sin, turn: 0, inset: 0, ds: cos, dz: (each / 2) * sin, di: 0, apart: j === 0 });
      } else {
        out.push({ z, s: 1, turn: 0, inset: form.inset * (1 - sin), ds: 0, dz: (each / 2) * sin, di: -form.inset * cos, apart: j === 0 });
      }
    }
  }
  return out;
}

/** A layer with a form of its own, as deep as `depth`. */
function fillLoft(layer: SymbolLayer, depth: number, tier: number, out: Buffers, space: number) {
  const { form } = layer;
  const way = depth >= 0 ? 1 : -1;
  const deep = Math.abs(depth);
  const cuts = stations(form, deep, true, space);
  /* Only ever so slightly longer than it should be, at both ends, so that it shares no plane with what it lies on. */
  const gap = tier * TIER_GAP;
  const zOf = (z: number) => way * ((z * (deep + 2 * gap)) / deep - gap);
  const faceted = form.kind === "reveal";
  const tube = form.kind === "tube" || form.kind === "hoop";
  /* A faceted layer that lies on another is a touch bigger all the way out, so where their sides would share a plane it is the one that shows. */
  const swell = faceted ? 1 + tier * 0.006 : 1;

  const flat = (ax: number, ay: number, az: number, bx: number, by: number, bz: number, cx: number, cy: number, cz: number) => {
    if (way < 0) {
      [bx, cx] = [cx, bx];
      [by, cy] = [cy, by];
      [bz, cz] = [cz, bz];
    }
    const ux = bx - ax;
    const uy = by - ay;
    const uz = bz - az;
    const vx = cx - ax;
    const vy = cy - ay;
    const vz = cz - az;
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    const length = Math.hypot(nx, ny, nz);
    if (length < 1e-12) return;
    out.room(3, 3);
    const a = out.corner(ax, ay, az, nx / length, ny / length, nz / length);
    const b = out.corner(bx, by, bz, nx / length, ny / length, nz / length);
    const c = out.corner(cx, cy, cz, nx / length, ny / length, nz / length);
    out.triangle(a, b, c);
  };

  for (const outline of layer.loft) {
    const c = outline.centre;
    /* Where every corner of every ring is at every cut. */
    const at = outline.rings.map((ring) =>
      cuts.map((cut) => {
        const xy = new Float32Array(ring.points.length * 2);
        const cos = Math.cos(cut.turn);
        const sin = Math.sin(cut.turn);
        for (let i = 0; i < ring.points.length; i += 1) {
          const x = ring.points[i].x - ring.miter[i].x * cut.inset - c.x;
          const y = ring.points[i].y - ring.miter[i].y * cut.inset - c.y;
          xy[i * 2] = c.x + cut.s * swell * (x * cos - y * sin);
          xy[i * 2 + 1] = c.y + cut.s * swell * (x * sin + y * cos);
        }
        return xy;
      }),
    );

    outline.rings.forEach((ring, r) => {
      const n = ring.points.length;
      for (let k = 0; k < cuts.length - 1; k += 1) {
        const A = cuts[k];
        const B = cuts[k + 1];
        if (B.apart || B.z - A.z < 1e-7 || (A.s < 1e-6 && B.s < 1e-6)) continue;
        const lo = at[r][k];
        const hi = at[r][k + 1];
        const z0 = zOf(A.z);
        const z1 = zOf(B.z);
        for (let i = 0; i < n; i += 1) {
          const j = (i + 1) % n;
          if (faceted) {
            /* Two flat triangles, cut so that a half-step turn between one ring and the next makes the band of an antiprism. */
            flat(lo[i * 2], lo[i * 2 + 1], z0, lo[j * 2], lo[j * 2 + 1], z0, hi[i * 2], hi[i * 2 + 1], z1);
            flat(hi[i * 2], hi[i * 2 + 1], z1, lo[j * 2], lo[j * 2 + 1], z0, hi[j * 2], hi[j * 2 + 1], z1);
            continue;
          }
          /* Round: each corner is shaded by the way the surface is heading where it is. */
          out.room(4, 6);
          const corner = (cut: Station, xy: Float32Array, at2: number, n0: P2, z: number) => {
            const p = ring.points[at2];
            const lean = tube ? cut.di : -cut.ds * (n0.x * (p.x - c.x) + n0.y * (p.y - c.y));
            let nx = n0.x * cut.dz;
            let ny = n0.y * cut.dz;
            let nz = lean;
            const length = Math.hypot(nx, ny, nz);
            if (length < 1e-9) {
              nx = 0;
              ny = 0;
              nz = cut.z < deep / 2 ? -1 : 1;
            } else {
              nx /= length;
              ny /= length;
              nz /= length;
            }
            return out.corner(xy[at2 * 2], xy[at2 * 2 + 1], z, nx, ny, way * nz);
          };
          const a = corner(A, lo, i, ring.leaving[i], z0);
          const b = corner(A, lo, j, ring.arriving[j], z0);
          const d = corner(B, hi, i, ring.leaving[i], z1);
          const e = corner(B, hi, j, ring.arriving[j], z1);
          if (way > 0) {
            out.triangle(a, b, e);
            out.triangle(a, e, d);
          } else {
            out.triangle(a, e, b);
            out.triangle(a, d, e);
          }
        }
      }
    });

    if (!faceted) continue;
    /* The two ends of each one, wherever it has been cut off. */
    for (let k = 0; k < cuts.length; k += 1) {
      if (cuts[k].s < 1e-6) continue;
      const starts = k === 0 || cuts[k].apart === true;
      const ends = k === cuts.length - 1 || cuts[k + 1].apart === true;
      for (const facing of [starts ? -1 : 0, ends ? 1 : 0]) {
        if (!facing) continue;
        const z = zOf(cuts[k].z);
        const base = out.verts;
        let total = 0;
        for (const ring of outline.rings) total += ring.points.length;
        out.room(total, outline.caps.length);
        outline.rings.forEach((ring, r) => {
          const xy = at[r][k];
          for (let i = 0; i < ring.points.length; i += 1) out.corner(xy[i * 2], xy[i * 2 + 1], z, 0, 0, facing * way);
        });
        for (let t = 0; t < outline.caps.length; t += 3) {
          const a = base + outline.caps[t];
          const b = base + outline.caps[t + 1];
          const e = base + outline.caps[t + 2];
          if (facing * way > 0) out.triangle(a, b, e);
          else out.triangle(a, e, b);
        }
      }
    }
  }
}

/** A flat triangle, facing whichever way `ox, oy, oz` points out of what it is a side of. */
function facet(out: Buffers, a: number[], b: number[], c: number[], ox: number, oy: number, oz: number) {
  const ux = b[0] - a[0];
  const uy = b[1] - a[1];
  const uz = b[2] - a[2];
  const vx = c[0] - a[0];
  const vy = c[1] - a[1];
  const vz = c[2] - a[2];
  let nx = uy * vz - uz * vy;
  let ny = uz * vx - ux * vz;
  let nz = ux * vy - uy * vx;
  const length = Math.hypot(nx, ny, nz);
  if (length < 1e-14) return;
  nx /= length;
  ny /= length;
  nz /= length;
  const back = nx * ox + ny * oy + nz * oz < 0;
  if (back) {
    nx = -nx;
    ny = -ny;
    nz = -nz;
  }
  out.room(3, 3);
  const i = out.corner(a[0], a[1], a[2], nx, ny, nz);
  const j = out.corner(b[0], b[1], b[2], nx, ny, nz);
  const k = out.corner(c[0], c[1], c[2], nx, ny, nz);
  if (back) out.triangle(i, k, j);
  else out.triangle(i, j, k);
}

/** As many whole ones as best fit a depth, with their spaces, all stretched or squashed alike to make it come out even. */
function row(unit: number, depth: number, gap: number, most: number) {
  const space = unit * Math.max(0, gap);
  const pitch = unit + space;
  const count = Math.max(1, Math.min(most, Math.round((depth + space) / pitch)));
  const fit = depth / (count * unit + (count - 1) * space);
  return { count, each: unit * fit, pitch: pitch * fit };
}

/** How many sides a wire has, going round it. */
const AROUND = 8;

/**
 * A scribble pulled out: a round wire along its line, which begins on the
 * plane of the sketch and has climbed to the depth by its other end. Barely
 * pulled, it is the same line lying flat.
 */
function fillLine(form: Extract<Form, { kind: "line" }>, depth: number, out: Buffers) {
  const way = depth >= 0 ? 1 : -1;
  const deep = Math.abs(depth);
  const r = form.half;
  /* One that is going somewhere is never quite flat, or there would be nothing of it to see from the side. */
  const flat = form.live ? Math.max(Math.min(r, deep / 2), r * 0.2) : Math.min(r, deep / 2);
  const n = form.path.length;
  if (n < 2) return;
  const climb = Math.max(0, deep - 2 * flat);
  const { rise, breaks } = form;
  /* Whether the line goes on from one point to the next, and how many lengths it is in. */
  const joined = (i: number) => i >= 0 && i < n - 1 && !(breaks && breaks[i]);
  let lengths = 1;
  for (let i = 0; i < n - 1; i += 1) if (!joined(i)) lengths += 1;
  const at = form.path.map((p, i) => [p.x, p.y, flat + (rise ? (rise[i] ?? 0) : climb * (i / (n - 1)))]);
  /* Which way it is going at each point, and two directions square to that, carried along it so the wire never twists. */
  const tangent = at.map((_, i) => {
    const a = at[joined(i - 1) ? i - 1 : i];
    const b = at[joined(i) ? i + 1 : i];
    const length = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    return length > 0 ? [(b[0] - a[0]) / length, (b[1] - a[1]) / length, (b[2] - a[2]) / length] : [1, 0, 0];
  });
  let side = [tangent[0][1], -tangent[0][0], 0];
  const squash = flat / r;
  out.room(n * AROUND + 2 * lengths, (n - 1) * AROUND * 6 + lengths * AROUND * 6);
  const first = out.verts;
  for (let i = 0; i < n; i += 1) {
    const t = tangent[i];
    const along = side[0] * t[0] + side[1] * t[1] + side[2] * t[2];
    side = [side[0] - along * t[0], side[1] - along * t[1], side[2] - along * t[2]];
    const length = Math.hypot(side[0], side[1], side[2]) || 1;
    side = [side[0] / length, side[1] / length, side[2] / length];
    const other = [t[1] * side[2] - t[2] * side[1], t[2] * side[0] - t[0] * side[2], t[0] * side[1] - t[1] * side[0]];
    for (let j = 0; j < AROUND; j += 1) {
      const angle = (j / AROUND) * Math.PI * 2;
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      const ox = cos * side[0] + sin * other[0];
      const oy = cos * side[1] + sin * other[1];
      const oz = cos * side[2] + sin * other[2];
      /* Flattened, it faces more nearly straight out of the page. */
      const nz = oz / Math.max(squash, 0.05);
      const size = Math.hypot(ox, oy, nz) || 1;
      out.corner(at[i][0] + ox * r, at[i][1] + oy * r, way * (at[i][2] + oz * r * squash), ox / size, oy / size, (way * nz) / size);
    }
  }
  for (let i = 0; i < n - 1; i += 1) {
    if (!joined(i)) continue;
    for (let j = 0; j < AROUND; j += 1) {
      const a = first + i * AROUND + j;
      const b = first + i * AROUND + ((j + 1) % AROUND);
      const c = a + AROUND;
      const d = b + AROUND;
      if (way > 0) {
        out.triangle(a, b, c);
        out.triangle(b, d, c);
      } else {
        out.triangle(a, c, b);
        out.triangle(b, c, d);
      }
    }
  }
  /* Each end comes to a blunt point: the two it has, and both sides of anywhere a piece has been taken out of it. */
  const ends: [number, number][] = [];
  for (let i = 0; i < n; i += 1) {
    if (!joined(i - 1)) ends.push([i, -1]);
    if (!joined(i)) ends.push([i, 1]);
  }
  for (const [end, out1] of ends) {
    const t = tangent[end];
    const tip = out.corner(at[end][0] + t[0] * r * out1, at[end][1] + t[1] * r * out1, way * (at[end][2] + t[2] * r * out1 * squash), t[0] * out1, t[1] * out1, way * t[2] * out1);
    for (let j = 0; j < AROUND; j += 1) {
      const a = first + end * AROUND + j;
      const b = first + end * AROUND + ((j + 1) % AROUND);
      if (out1 * way > 0) out.triangle(a, b, tip);
      else out.triangle(a, tip, b);
    }
  }
}

/**
 * Which ways an orb's needles go, how long each is beside the longest, and whether it is one of those that are not in
 * the drawing. The six of the drawing; the same six leaning out of the page either way, twice, shorter the further
 * they lean; between them, shorter ones that are only there once it has some depth; and one straight out each side.
 */
const NEEDLES: number[][] = (() => {
  const all: number[][] = [];
  const add = (a: number, lean: number, long: number, late: number) => all.push([Math.cos(a) * Math.cos(lean), Math.sin(a) * Math.cos(lean), Math.sin(lean), a, long, late]);
  for (let i = 0; i < 6; i += 1) {
    const a = Math.PI / 2 + (i * Math.PI) / 3;
    add(a, 0, 1, 0);
    for (const way of [1, -1]) {
      add(a, way * 0.62, 0.88, 0);
      add(a, way * 1.16, 0.74, 0);
      add(a + Math.PI / 6, way * 0.86, 0.6, 1);
    }
    add(a + Math.PI / 6, 0, 0.5, 1);
  }
  all.push([0, 0, 1, Math.PI / 2, 1, 0], [0, 0, -1, Math.PI / 2, 1, 0]);
  return all;
})();
/** How far along a needle it is at its thickest, and how deep an orb is, for its size, by the time its needles are sharp. Then how many pieces a ring round it is in, going round it and going round its own thickness. */
const HILT = 0.14;
const SHARP = 0.4;
const HALO_ROUND = 40;
const HALO_THICK = 5;

/**
 * An asterisk pulled out: needles every way out of its middle. Flat, the ones
 * that lean out of the page lie under the ones that do not, so it is the
 * drawing; as it deepens they stand up out of it, all of them sharpen, and
 * shorter ones come out between them. The layer that is its ring is a ring
 * still, round the middle of every orb, and a second ring comes up out of it
 * to stand across the first.
 */
function fillSpikes(form: Extract<Form, { kind: "spikes" }>, depth: number, out: Buffers, gap: number) {
  const way = depth >= 0 ? 1 : -1;
  const { count, each, pitch } = row(form.period, Math.abs(depth), gap, 12);
  const squash = each / form.period;
  const come = Math.min(1, squash / SHARP);
  const blunt = form.half * (1 - come);
  const c = form.centre;
  if (form.halo) {
    const { r, half } = form.halo;
    /* As thick out of the page as it is wide, once there is the depth for it. */
    const high = Math.max(0.0015, Math.min(half, (half * squash) / SHARP));
    for (let k = 0; k < count; k += 1) {
      const middle = k * pitch + each / 2;
      /* Where on a ring: so far round it, and so far round its own thickness. `flat` is the one that lies in the page, and the other stands across it, up the ray that goes straight up. */
      const on = (flat: boolean, big: number, i: number, j: number): number[] => {
        const round = (i / HALO_ROUND) * Math.PI * 2;
        const about = (j / HALO_THICK) * Math.PI * 2;
        if (flat) {
          const far = big + half * Math.cos(about);
          return [c.x + Math.cos(round) * far, c.y + Math.sin(round) * far, way * (middle + high * Math.sin(about))];
        }
        const far = big + half * 0.8 * Math.cos(about);
        return [c.x + half * 0.8 * Math.sin(about), c.y + Math.cos(round) * far, way * (middle + Math.sin(round) * far * squash)];
      };
      for (const flat of [true, false]) {
        const big = flat ? r : r * 1.18 * come;
        if (big < half) continue;
        for (let i = 0; i < HALO_ROUND; i += 1) {
          for (let j = 0; j < HALO_THICK; j += 1) {
            const a = on(flat, big, i, j);
            const b = on(flat, big, i + 1, j);
            const d = on(flat, big, i + 1, j + 1);
            const e = on(flat, big, i, j + 1);
            /* Away from the middle of its thickness. */
            const round = ((i + 0.5) / HALO_ROUND) * Math.PI * 2;
            const mx = flat ? c.x + Math.cos(round) * big : c.x;
            const my = flat ? c.y + Math.sin(round) * big : c.y + Math.cos(round) * big;
            const mz = flat ? way * middle : way * (middle + Math.sin(round) * big * squash);
            const ox = (a[0] + d[0]) / 2 - mx;
            const oy = (a[1] + d[1]) / 2 - my;
            const oz = (a[2] + d[2]) / 2 - mz;
            facet(out, a, b, d, ox, oy, oz);
            facet(out, a, d, e, ox, oy, oz);
          }
        }
      }
    }
    return;
  }
  for (let k = 0; k < count; k += 1) {
    const middle = k * pitch + each / 2;
    for (const [ux, uy, uz, a, long, late] of NEEDLES) {
      /* One that is not in the drawing is as long as there is depth for. */
      const reach = form.reach * long * (late ? come : 1);
      if (reach < form.half) continue;
      const thick = form.half * (late ? 0.62 : 1);
      /* Across it, in the page and out of it. */
      const e1 = [-Math.sin(a), Math.cos(a), 0];
      const e2 = uz === 1 || uz === -1 ? [1, 0, 0] : [uy * e1[2] - uz * e1[1], uz * e1[0] - ux * e1[2], ux * e1[1] - uy * e1[0]];
      const flatAxis = uz === 1 || uz === -1 ? [0, 1, 0] : e1;
      const point = (far: number, s1: number, s2: number) => {
        const x = ux * far * reach + flatAxis[0] * s1 + e2[0] * s2;
        const y = uy * far * reach + flatAxis[1] * s1 + e2[1] * s2;
        const z = uz * far * reach + flatAxis[2] * s1 + e2[2] * s2;
        return [c.x + x, c.y + y, way * (middle + z * squash)];
      };
      const heart = point(0, 0, 0);
      const tip = point(1, 0, 0);
      const mid = [(heart[0] + tip[0]) / 2, (heart[1] + tip[1]) / 2, (heart[2] + tip[2]) / 2];
      const ring = (far: number, half: number) => [point(far, half, 0), point(far, 0, half), point(far, -half, 0), point(far, 0, -half)];
      const hilt = ring(HILT, thick);
      const end = blunt > 1e-5 && !late ? ring(1, blunt) : null;
      for (let i = 0; i < 4; i += 1) {
        const j = (i + 1) % 4;
        const ox = (hilt[i][0] + hilt[j][0]) / 2 - mid[0];
        const oy = (hilt[i][1] + hilt[j][1]) / 2 - mid[1];
        const oz = (hilt[i][2] + hilt[j][2]) / 2 - mid[2];
        /* Away from the line down its middle, as near as makes no difference. */
        const dx = tip[0] - heart[0];
        const dy = tip[1] - heart[1];
        const dz = tip[2] - heart[2];
        const dd = dx * dx + dy * dy + dz * dz || 1;
        const along = (ox * dx + oy * dy + oz * dz) / dd;
        const px = ox - along * dx;
        const py = oy - along * dy;
        const pz = oz - along * dz;
        facet(out, heart, hilt[i], hilt[j], px - dx * 0.2, py - dy * 0.2, pz - dz * 0.2);
        if (end) {
          facet(out, hilt[i], hilt[j], end[j], px, py, pz);
          facet(out, hilt[i], end[j], end[i], px, py, pz);
        } else {
          facet(out, hilt[i], hilt[j], tip, px, py, pz);
        }
      }
      if (end) {
        facet(out, end[0], end[1], end[2], tip[0] - heart[0], tip[1] - heart[1], tip[2] - heart[2]);
        facet(out, end[0], end[2], end[3], tip[0] - heart[0], tip[1] - heart[1], tip[2] - heart[2]);
      }
    }
  }
}

/** How thick one pair of a vine's leaves is, and how many pairs there are ever drawn on one stem. Then how far a pulled stem leans off its straight line at the most, in radians, and how many pairs there are to one turn of its wandering. */
const SHEET = 0.03;
const PAIRS_MOST = 28;
const VINE_LEAN = 0.26;
const VINE_TURN = 9;
const SCRATCH = new Buffers();

/**
 * A sprig pulled out, like a hose: it is one vine, and longer. Its foot stays
 * where it is on the plane of the sketch, and its tip comes away to the depth,
 * so its stem leans out and is as much longer as that makes it. All of it is
 * the one pair of leaves, each on the stem where the last began, as the two
 * in the sketch are: the pair at the tip stays at the tip, and the rest come
 * out at the foot behind it, small at first. Flat, it is the drawing. As it
 * comes away every other pair turns about the stem, so that it is a vine from
 * every side, and the stem wanders a little off its straight line.
 */
function fillVine(form: Extract<Form, { kind: "vine" }>, depth: number, out: Buffers) {
  const pair = leaf();
  const unit = pair.unit.layers[0];
  if (!unit || unit.form.kind !== "vine") return;
  const way = depth >= 0 ? 1 : -1;
  const deep = Math.abs(depth);
  /* The pair as it is in this drawing: as big, and as far from one to the next. */
  const k = form.period / unit.form.period;
  const high = unit.form.tall * k;
  const pitch = Math.max(1e-4, pair.pitch * k);
  /* The stem, from its foot to the top of its last pair. */
  const length = Math.hypot(form.tall, deep);
  const uy = form.tall / length;
  const uz = deep / length;
  const open = Math.asin(Math.min(1, deep / form.period)) / (Math.PI / 2);
  const thick = Math.min(SHEET, deep / 2) / k;
  /*
   * No stem that has been pulled out is straight. It wanders, to one side and the other and in and out of its
   * own plane, by so much at so far back from its head: so a turn of it stays where it is on the stem as more
   * comes out behind it. Flat, it is the drawing, and has no wander at all; its foot never leaves its foot, and
   * its head is where it was pulled to.
   */
  const turn = (Math.PI * 2) / (pitch * VINE_TURN);
  const wander = (s: number, which: 0 | 1) => {
    const back = length - s;
    const held = open * (s / (s + pitch * 1.5));
    return which === 0
      ? ((held * VINE_LEAN) / turn) * (Math.sin(turn * back) + 0.5 * Math.sin(0.37 * turn * back))
      : ((held * VINE_LEAN * 0.6) / turn) * Math.sin(0.61 * turn * back);
  };
  SCRATCH.reset();
  fillPrism(unit.template, thick, 0, SCRATCH);
  const from = SCRATCH;
  for (let j = 0; j < PAIRS_MOST; j += 1) {
    /* How far up the stem this one begins. One that would begin below the foot is still coming out of it. */
    const s = length - high - j * pitch;
    const grown = s >= 0 ? 1 : (s + pitch) / pitch;
    if (grown <= 0.02) break;
    const along = Math.max(0, s);
    const angle = j % 2 ? (open * Math.PI) / 2 : 0;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const size = k * grown;
    /* Where the stem is here, off its straight line, and which way it is going at the middle of this pair. */
    const offX = wander(along, 0);
    const offN = wander(along, 1);
    const mid = along + (high * grown) / 2;
    const e = pitch * 0.05;
    const dX = (wander(mid + e, 0) - wander(Math.max(0, mid - e), 0)) / (mid + e - Math.max(0, mid - e));
    const dN = (wander(mid + e, 1) - wander(Math.max(0, mid - e), 1)) / (mid + e - Math.max(0, mid - e));
    /* Along the stem: the straight way, leaning as far as it wanders. Then across it and out of its face, square to that. */
    let tx = dX;
    let ty = uy - uz * dN;
    let tz = uz + uy * dN;
    const tl = Math.hypot(tx, ty, tz) || 1;
    tx /= tl;
    ty /= tl;
    tz /= tl;
    let bx = 1 - tx * tx;
    let by = -tx * ty;
    let bz = -tx * tz;
    const bl = Math.hypot(bx, by, bz) || 1;
    bx /= bl;
    by /= bl;
    bz /= bl;
    const mx = by * tz - bz * ty;
    const my = bz * tx - bx * tz;
    const mz = bx * ty - by * tx;
    /* Its own three directions: across it, up its stem, and out of its face. */
    const ax = cos * bx + sin * mx;
    const ay = cos * by + sin * my;
    const az = cos * bz + sin * mz;
    const nx = -sin * bx + cos * mx;
    const ny = -sin * by + cos * my;
    const nz = -sin * bz + cos * mz;
    const px = form.axis + offX;
    const py = form.foot + uy * along - uz * offN;
    const pz = uz * along + uy * offN;
    out.room(from.verts, from.count);
    const base = out.verts;
    for (let i = 0; i < from.verts; i += 1) {
      const a = (from.position[i * 3] - unit.form.axis) * size;
      const b = (from.position[i * 3 + 1] - unit.form.foot) * size;
      /* Each a hair behind the one before it, so that two lying on one another are not in the same place. */
      const c = (from.position[i * 3 + 2] - thick / 2) * size - j * 0.0007;
      const fx = from.normal[i * 3];
      const fy = from.normal[i * 3 + 1];
      const fz = from.normal[i * 3 + 2];
      const at = out.corner(
        px + tx * b + ax * a + nx * c,
        py + ty * b + ay * a + ny * c,
        way * (pz + tz * b + az * a + nz * c),
        ax * fx + tx * fy + nx * fz,
        ay * fx + ty * fy + ny * fz,
        way * (az * fx + tz * fy + nz * fz),
      );
      out.pillow[at * 3] = from.pillow[i * 3];
      out.pillow[at * 3 + 1] = from.pillow[i * 3 + 1];
      out.pillow[at * 3 + 2] = from.pillow[i * 3 + 2];
    }
    for (let t = 0; t < from.count; t += 3) {
      if (way > 0) out.triangle(base + from.index[t], base + from.index[t + 1], base + from.index[t + 2]);
      else out.triangle(base + from.index[t], base + from.index[t + 2], base + from.index[t + 1]);
    }
  }
}

/** How big each step of a stair is beside the one above it, how far down the last of them could ever be, in sides, how wide the line along a step's edge is beside the step, and how many steps are ever drawn. */
const STEP_IN = 0.8;
const RELIEF = 0.75;
const NOSING = 0.045;
const STEPS_MOST = 30;

/**
 * An arch pulled out: it goes down, not up. What is filled in is a stair as
 * it is seen from its head: step after step going down and away through the
 * arch, each the arch again and smaller, about the one point they all make
 * for, with a wall down to it from the one above, and a floor at the end.
 * The deeper it is pulled the more steps there are, and they are added at
 * the far end: the near ones stay where they are. `flow` moves every step on
 * toward the place of the next, so counting it up sets the stair running.
 */
function fillPit(form: Extract<Form, { kind: "pit" }>, depth: number, out: Buffers) {
  const deep = Math.abs(depth);
  const { mouth, focus } = form;
  const steps = Math.min(STEPS_MOST, Math.max(0.02, deep * (form.per ?? 7.7)));
  const flow = form.flow ?? 0;
  /* How far along each edge is: the mouth first, the floor last. */
  const levels = [0];
  for (let e = flow > 1e-4 ? flow : 1; e < steps - 1e-4; e += 1) levels.push(e);
  levels.push(steps);
  const size = (e: number) => Math.pow(STEP_IN, e);
  const down = (e: number) => -RELIEF * (1 - size(e));
  const at = (p: P2, e: number, wider = 1): number[] => {
    const k = size(e) * wider;
    return [focus.x + (p.x - focus.x) * k, focus.y + (p.y - focus.y) * k, down(e)];
  };
  const n = mouth.length;
  if (form.lines) {
    /* A line along every edge but the mouth's, on the step it is the edge of, and no wider than half of that. */
    for (let k = 1; k < levels.length; k += 1) {
      const e = levels[k];
      const wider = Math.min(1 + NOSING, 1 + (size(levels[k - 1]) / size(e) - 1) * 0.5);
      for (let i = 0; i < n; i += 1) {
        const a0 = at(mouth[i], e);
        const b0 = at(mouth[(i + 1) % n], e);
        const a1 = at(mouth[i], e, wider);
        const b1 = at(mouth[(i + 1) % n], e, wider);
        for (const corner of [a0, b0, a1, b1]) corner[2] += 0.004;
        facet(out, a0, b0, b1, 0, 0, 1);
        facet(out, a0, b1, a1, 0, 0, 1);
      }
    }
    return;
  }
  let foot = Infinity;
  for (const p of mouth) foot = Math.min(foot, p.y);
  /* Light falls on the corners put in since `from` as if they faced this way, whichever way they do face. */
  const lit = (from: number, nx: number, ny: number, nz: number) => {
    for (let v = from; v < out.verts; v += 1) {
      out.normal[v * 3] = nx;
      out.normal[v * 3 + 1] = ny;
      out.normal[v * 3 + 2] = nz;
    }
  };
  for (let k = 0; k + 1 < levels.length; k += 1) {
    const z = down(levels[k + 1]);
    for (let i = 0; i < n; i += 1) {
      const a = mouth[i];
      const b = mouth[(i + 1) % n];
      const ix = -(b.y - a.y);
      const iy = b.x - a.x;
      const long = Math.hypot(ix, iy) || 1;
      /* The wall down from this edge, facing in. */
      const a0 = at(a, levels[k]);
      const b0 = at(b, levels[k]);
      const a1 = [a0[0], a0[1], z];
      const b1 = [b0[0], b0[1], z];
      facet(out, a0, b0, b1, ix, iy, 0);
      facet(out, a0, b1, a1, ix, iy, 0);
      /* And what is at the foot of it, out to the next edge. Along the bottom of the arch that is the step. Up its sides and round its top it is the wall and the roof of the way down, and is lit as those would be. */
      const a2 = at(a, levels[k + 1]);
      const b2 = at(b, levels[k + 1]);
      const step = Math.abs(a.y - foot) < 1e-4 && Math.abs(b.y - foot) < 1e-4;
      const from = out.verts;
      facet(out, a1, b1, b2, 0, 0, 1);
      facet(out, a1, b2, a2, 0, 0, 1);
      if (!step) lit(from, (ix / long) * 0.96, (iy / long) * 0.96, 0.28);
    }
  }
  const last = levels[levels.length - 1];
  const first = at(mouth[0], last);
  for (let i = 1; i + 1 < n; i += 1) facet(out, first, at(mouth[i], last), at(mouth[i + 1], last), 0, 0, 1);
}

/** A triangle of something round: each corner faces its own way, and the three go round whichever way makes that the outside. */
function round3(out: Buffers, a: number[], na: number[], b: number[], nb: number[], c: number[], nc: number[]) {
  const ux = b[0] - a[0];
  const uy = b[1] - a[1];
  const uz = b[2] - a[2];
  const vx = c[0] - a[0];
  const vy = c[1] - a[1];
  const vz = c[2] - a[2];
  const gx = uy * vz - uz * vy;
  const gy = uz * vx - ux * vz;
  const gz = ux * vy - uy * vx;
  if (gx * gx + gy * gy + gz * gz < 1e-22) return;
  out.room(3, 3);
  const i = out.corner(a[0], a[1], a[2], na[0], na[1], na[2]);
  const j = out.corner(b[0], b[1], b[2], nb[0], nb[1], nb[2]);
  const k = out.corner(c[0], c[1], c[2], nc[0], nc[1], nc[2]);
  if (gx * (na[0] + nb[0] + nc[0]) + gy * (na[1] + nb[1] + nc[1]) + gz * (na[2] + nb[2] + nc[2]) < 0) out.triangle(i, k, j);
  else out.triangle(i, j, k);
}

/** How many pieces something turned is in, going round it. */
const TURNS = 28;

type Profile = { axis: number; side: P2[]; arriving: P2[]; leaving: P2[] };
const profiles = new WeakMap<Outline, Profile>();

/**
 * An outline's right-hand side, from where it crosses its own upright middle
 * at its foot to where it crosses it again at its head, as so far out from
 * that middle and so far up: what is turned to make a body of it. With it,
 * which way out of the body each point of it faces, as the piece before has
 * it and as the piece after.
 */
function profileOf(o: Outline): Profile {
  const had = profiles.get(o);
  if (had) return had;
  const ring = o.outer;
  const n = ring.length;
  let left = Infinity;
  let right = -Infinity;
  for (const p of ring) {
    left = Math.min(left, p.x);
    right = Math.max(right, p.x);
  }
  const axis = (left + right) / 2;
  const tiny = 1e-9;
  /* It goes round anticlockwise, so it comes over to the right at its foot. */
  let start = -1;
  for (let i = 0; i < n; i += 1) {
    if (ring[i].x < axis - tiny && ring[(i + 1) % n].x >= axis - tiny) {
      start = i;
      break;
    }
  }
  const side: P2[] = [];
  if (start >= 0) {
    const cut = (a: P2, b: P2): P2 => ({ x: 0, y: a.y + ((b.y - a.y) * (axis - a.x)) / (b.x - a.x) });
    const add = (p: P2) => {
      const last = side[side.length - 1];
      if (!last || Math.hypot(p.x - last.x, p.y - last.y) > 1e-7) side.push(p);
    };
    add(cut(ring[start], ring[(start + 1) % n]));
    let i = (start + 1) % n;
    for (let guard = 0; guard < n; guard += 1) {
      const p = ring[i];
      const q = ring[(i + 1) % n];
      add({ x: Math.max(0, p.x - axis), y: p.y });
      if (q.x < axis - tiny) {
        add(cut(p, q));
        break;
      }
      i = (i + 1) % n;
    }
  }
  const facing = side.slice(0, -1).map((p, i) => {
    const q = side[i + 1];
    const length = Math.hypot(q.x - p.x, q.y - p.y) || 1;
    return { x: (q.y - p.y) / length, y: -(q.x - p.x) / length };
  });
  const arriving: P2[] = [];
  const leaving: P2[] = [];
  for (let i = 0; i < side.length; i += 1) {
    const a = facing[Math.max(0, i - 1)] ?? { x: 1, y: 0 };
    const b = facing[Math.min(facing.length - 1, i)] ?? a;
    if (a.x * b.x + a.y * b.y > CREASE) {
      const length = Math.hypot(a.x + b.x, a.y + b.y) || 1;
      const both = { x: (a.x + b.x) / length, y: (a.y + b.y) / length };
      arriving.push(both);
      leaving.push(both);
    } else {
      arriving.push(a);
      leaving.push(b);
    }
  }
  const made = { axis, side, arriving, leaving };
  profiles.set(o, made);
  return made;
}

/**
 * Outlines turned about their own upright middles: an apple from the shape
 * of an apple, a head and shoulders from a disc and an arch. Flat, each is
 * its drawing. Pulled, it is as thick as the pull, and round from every side
 * once it is as deep as it is wide; pulled on, there is a row of them.
 */
function fillLathe(layer: SymbolLayer, form: Extract<Form, { kind: "lathe" }>, depth: number, out: Buffers, gap: number) {
  const way = depth >= 0 ? 1 : -1;
  const { count, each, pitch } = row(form.period, Math.abs(depth), gap, 12);
  const squash = Math.max(1e-4, each / form.period);
  for (const o of layer.outlines) {
    if (form.sheet !== undefined) {
      /* A leaf: as it is drawn, once for each of the row. */
      const ring = o.outer;
      const thin = Math.min(each, form.sheet) / 2;
      for (let k = 0; k < count; k += 1) {
        const middle = k * pitch + each / 2;
        const near = way * (middle + thin);
        const far = way * (middle - thin);
        for (let i = 1; i + 1 < ring.length; i += 1) {
          facet(out, [ring[0].x, ring[0].y, near], [ring[i].x, ring[i].y, near], [ring[i + 1].x, ring[i + 1].y, near], 0, 0, way);
          facet(out, [ring[0].x, ring[0].y, far], [ring[i].x, ring[i].y, far], [ring[i + 1].x, ring[i + 1].y, far], 0, 0, -way);
        }
        if (thin > 1e-6) {
          for (let i = 0; i < ring.length; i += 1) {
            const a = ring[i];
            const b = ring[(i + 1) % ring.length];
            /* It goes round anticlockwise, so out of it is to the right of the way round. */
            const ox = b.y - a.y;
            const oy = -(b.x - a.x);
            facet(out, [a.x, a.y, far], [b.x, b.y, far], [b.x, b.y, near], ox, oy, 0);
            facet(out, [a.x, a.y, far], [b.x, b.y, near], [a.x, a.y, near], ox, oy, 0);
          }
        }
      }
      continue;
    }
    const { axis, side, arriving, leaving } = profileOf(o);
    if (side.length < 2) continue;
    for (let k = 0; k < count; k += 1) {
      const middle = k * pitch + each / 2;
      const at = (p: P2, cos: number, sin: number) => [axis + p.x * cos, p.y, way * (middle + p.x * sin * squash)];
      const faces = (n: P2, cos: number, sin: number) => {
        const x = n.x * cos;
        const z = (n.x * sin) / squash;
        const length = Math.hypot(x, n.y, z) || 1;
        return [x / length, n.y / length, (way * z) / length];
      };
      for (let i = 0; i < TURNS; i += 1) {
        const a0 = (i / TURNS) * Math.PI * 2;
        const a1 = ((i + 1) / TURNS) * Math.PI * 2;
        const c0 = Math.cos(a0);
        const s0 = Math.sin(a0);
        const c1 = Math.cos(a1);
        const s1 = Math.sin(a1);
        for (let j = 0; j + 1 < side.length; j += 1) {
          const p = side[j];
          const q = side[j + 1];
          const np = leaving[j];
          const nq = arriving[j + 1];
          const a = at(p, c0, s0);
          const b = at(p, c1, s1);
          const c = at(q, c1, s1);
          const d = at(q, c0, s0);
          round3(out, a, faces(np, c0, s0), b, faces(np, c1, s1), c, faces(nq, c1, s1));
          round3(out, a, faces(np, c0, s0), c, faces(nq, c1, s1), d, faces(nq, c0, s0));
        }
      }
    }
  }
}

/** A stone: its outline straight through, no thicker than it is told, and in the middle of the depth. */
function fillSlab(layer: SymbolLayer, form: Extract<Form, { kind: "slab" }>, depth: number, tier: number, out: Buffers) {
  const way = depth >= 0 ? 1 : -1;
  const deep = Math.abs(depth);
  const thick = Math.min(deep, form.thick);
  fillPrism(layer.template, way * thick, tier, out);
  const shift = (way * (deep - thick)) / 2;
  for (let i = 0; i < out.verts; i += 1) out.position[i * 3 + 2] += shift;
}

/** An arch's two ways out: how many hoops its hallway has, how many rungs its ladder at most, and how far up the arch the hallway's stair begins. */
const HALL_HOOPS = 4;
const LADDER_RUNGS = 7;
const STAIR_SHARE = 0.58;
/** How thick a line of the hallway is, a rung, and a rail of the ladder: in heights of the arch. */
const HALL_LINE = 0.014;
const RUNG = 0.034;
const RAIL = 0.02;
/** How much higher than the arch its ladder goes, for each unit that it comes out. */
const LADDER_ON = 0.8;

/**
 * The two ways out of an arch that has been pulled out. The arch stays what
 * it was drawn as, a flat stone, standing in the middle of the depth, and
 * something leaves each of its faces, the two going opposite ways.
 *
 * Out of the back and down, a hallway that is hardly there: nothing but its
 * lines. The arch again and again as a hoop, so the stone's own shape is a
 * tunnel, and in it the edges of a stair that goes down a step at every hoop
 * until it is on the floor.
 *
 * Out of the front and up, a ladder. Its rails leave the foot of the stone
 * and lean out, and go on up past the head of it, the further the deeper the
 * pull. It is the arch's own shape drawn out tall: every rung is as wide as
 * the arch is that far up it, so the rails close to a point at the top.
 *
 * `flow` moves every hoop and every rung on to the place of the next, away
 * from the stone both ways: the hallway back and down, the ladder out and up.
 */
function fillStair(form: Extract<Form, { kind: "stair" }>, depth: number, out: Buffers) {
  const way = depth >= 0 ? 1 : -1;
  const deep = Math.abs(depth);
  if (deep < 1e-5) return;
  const half = deep / 2;
  const { mouth, base, top } = form;
  const tall = top - base;
  const awake = (form.flow ?? 0) > 1e-6;
  const flow = form.flow ?? 0;
  type P3 = [number, number, number];
  /** A place, given as across, up, and how far behind the stone (or, less than nothing, in front of it). */
  const at = (x: number, y: number, s: number): P3 => [x, y, way * (half - s)];
  /** A straight bar from one place to another, so thick, with no ends. */
  const bar = (a: P3, b: P3, thick: number) => {
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const dz = b[2] - a[2];
    const length = Math.hypot(dx, dy, dz);
    if (length < 1e-9 || thick < 1e-7) return;
    const t = [dx / length, dy / length, dz / length];
    /* Two ways square to it and to each other. */
    const seed = Math.abs(t[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    let u = [t[1] * seed[2] - t[2] * seed[1], t[2] * seed[0] - t[0] * seed[2], t[0] * seed[1] - t[1] * seed[0]];
    const ul = Math.hypot(u[0], u[1], u[2]) || 1;
    u = [u[0] / ul, u[1] / ul, u[2] / ul];
    const v = [t[1] * u[2] - t[2] * u[1], t[2] * u[0] - t[0] * u[2], t[0] * u[1] - t[1] * u[0]];
    const h = thick / 2;
    const corner = (p: P3, i: number, j: number): P3 => [p[0] + (u[0] * i + v[0] * j) * h, p[1] + (u[1] * i + v[1] * j) * h, p[2] + (u[2] * i + v[2] * j) * h];
    const sides: [number, number, number, number, number[]][] = [
      [1, -1, 1, 1, u],
      [-1, 1, -1, -1, [-u[0], -u[1], -u[2]]],
      [1, 1, -1, 1, v],
      [-1, -1, 1, -1, [-v[0], -v[1], -v[2]]],
    ];
    for (const [i0, j0, i1, j1, n] of sides) {
      const p = corner(a, i0, j0);
      const q = corner(a, i1, j1);
      const r = corner(b, i1, j1);
      const w = corner(b, i0, j0);
      facet(out, p, q, r, n[0], n[1], n[2]);
      facet(out, p, r, w, n[0], n[1], n[2]);
    }
  };
  /** A block, from one corner to the opposite one. */
  const block = (x0: number, x1: number, y0: number, y1: number, s0: number, s1: number) => {
    const c = (x: number, y: number, s: number) => at(x, y, s);
    const quad = (p: P3, q: P3, r: P3, w: P3, ox: number, oy: number, oz: number) => {
      facet(out, p, q, r, ox, oy, -way * oz);
      facet(out, p, r, w, ox, oy, -way * oz);
    };
    quad(c(x0, y0, s1), c(x1, y0, s1), c(x1, y1, s1), c(x0, y1, s1), 0, 0, 1);
    quad(c(x0, y0, s0), c(x1, y0, s0), c(x1, y1, s0), c(x0, y1, s0), 0, 0, -1);
    quad(c(x0, y1, s0), c(x1, y1, s0), c(x1, y1, s1), c(x0, y1, s1), 0, 1, 0);
    quad(c(x0, y0, s0), c(x1, y0, s0), c(x1, y0, s1), c(x0, y0, s1), 0, -1, 0);
    quad(c(x0, y0, s0), c(x0, y1, s0), c(x0, y1, s1), c(x0, y0, s1), -1, 0, 0);
    quad(c(x1, y0, s0), c(x1, y1, s0), c(x1, y1, s1), c(x1, y0, s1), 1, 0, 0);
  };
  /** How wide the arch is at a height: its left and its right there. */
  const across = (y: number): [number, number] | null => {
    let left = Infinity;
    let right = -Infinity;
    for (let i = 0; i < mouth.length; i += 1) {
      const a = mouth[i];
      const b = mouth[(i + 1) % mouth.length];
      if (a.y <= y === b.y <= y) continue;
      const x = a.x + ((b.x - a.x) * (y - a.y)) / (b.y - a.y);
      left = Math.min(left, x);
      right = Math.max(right, x);
    }
    return right > left ? [left, right] : null;
  };

  /* The hallway: out of the back. */
  const line = HALL_LINE * tall;
  const hoops: number[] = [];
  if (awake) for (let k = 0; k < HALL_HOOPS; k += 1) hoops.push((k + flow) / HALL_HOOPS);
  else for (let k = 1; k <= HALL_HOOPS; k += 1) hoops.push(k / HALL_HOOPS);
  let before = 0;
  for (const t of hoops) {
    /* A hoop that is running thins away to nothing as it comes to the end. */
    const thick = line * (awake ? Math.min(1, (1 - t) * HALL_HOOPS) : 1);
    const s = t * half;
    for (let i = 0; i < mouth.length; i += 1) {
      const a = mouth[i];
      const b = mouth[(i + 1) % mouth.length];
      bar(at(a.x, a.y, s), at(b.x, b.y, s), thick);
    }
    /* And the stair in it: the edge of a step across this hoop, and that step's two sides back to the hoop before. */
    const level = base + tall * STAIR_SHARE * (1 - t);
    const wide = across(level + 1e-6);
    if (wide && level - base > line) {
      bar(at(wide[0], level, s), at(wide[1], level, s), thick);
      bar(at(wide[0], level, before), at(wide[0], level, s), thick);
      bar(at(wide[1], level, before), at(wide[1], level, s), thick);
    }
    before = s;
  }

  /* The ladder: out of the front. Its rails first, which stay where they are. */
  const rail = RAIL * tall;
  const climb = tall + LADDER_ON * half;
  /** So far up the ladder: where that is, and how wide the arch is as far up itself. */
  const reach = (t: number) => ({ y: base + climb * t, s: -half * t, wide: across(base + tall * Math.min(1 - 1e-6, Math.max(1e-6, t))) });
  const pieces = 22;
  let last: { left: P3; right: P3 } | null = null;
  for (let i = 0; i <= pieces; i += 1) {
    const { y, s, wide } = reach(i / pieces);
    const next = wide ? { left: at(wide[0], y, s), right: at(wide[1], y, s) } : null;
    if (last && next) {
      bar(last.left, next.left, rail);
      bar(last.right, next.right, rail);
    }
    last = next ?? last;
  }
  /* And its rungs, which climb: more of them the longer it is. */
  const rung = RUNG * tall;
  const rungs = Math.max(3, Math.min(LADDER_RUNGS, 2 + Math.round(deep / (0.36 * tall))));
  const tread = Math.max(rung, (0.3 * half) / rungs);
  for (let j = 0; j < rungs; j += 1) {
    const t = (j + (awake ? flow : 0.5)) / rungs;
    const { y, s, wide } = reach(t);
    if (!wide || wide[1] - wide[0] < rail) continue;
    const from = Math.max(-half, s - tread / 2);
    const to = Math.min(0, s + tread / 2);
    if (to - from < 1e-6) continue;
    block(wide[0], wide[1], y - rung / 2, y + rung / 2, from, to);
  }
}

/** How far a wing lifts when it is right up, in radians, and how thick it is. */
const WING = 0.62;
const SHEET_WING = 0.016;
const wingCaps = new WeakMap<Outline, number[]>();

/**
 * Wings pulled out: each is a thin sheet, and lifts about the line down the
 * middle of the drawing, the same either side of it, as far as the pull has
 * got. Flat, they are the drawing. Pulled on past right up, there is another
 * pair over the first.
 */
function fillWings(layer: SymbolLayer, form: Extract<Form, { kind: "wings" }>, depth: number, out: Buffers, gap: number) {
  const way = depth >= 0 ? 1 : -1;
  const deep = Math.abs(depth);
  const { count, each, pitch } = row(form.period, deep, gap, 12);
  const angle = WING * Math.min(1, each / form.period) * (form.beat ?? 1);
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const half = Math.min(SHEET_WING, deep) / 2;
  for (let k = 0; k < count; k += 1) {
    const base = k * pitch + half;
    /* A point of the drawing, on the upper side of its sheet or the under. */
    const at = (p: P2, face: number): number[] => {
      const dx = p.x - form.hinge;
      const s = dx < 0 ? -1 : 1;
      const far = Math.abs(dx);
      return [form.hinge + s * (far * cos - sin * face * half), p.y, way * (base + far * sin + cos * face * half)];
    };
    for (const o of layer.outlines) {
      const rings = [o.outer, ...o.holes];
      let caps = wingCaps.get(o);
      if (!caps) {
        caps = capsOf(rings);
        wingCaps.set(o, caps);
      }
      const all = rings.flat();
      const mid = centroid(o.outer).x - form.hinge;
      const s = Math.abs(mid) < 1e-3 ? 0 : mid < 0 ? -1 : 1;
      for (let i = 0; i < caps.length; i += 3) {
        for (const face of [1, -1]) {
          facet(out, at(all[caps[i]], face), at(all[caps[i + 1]], face), at(all[caps[i + 2]], face), -s * sin * face, 0, way * cos * face);
        }
      }
      for (const ring of rings) {
        for (let i = 0; i < ring.length; i += 1) {
          const p = ring[i];
          const q = ring[(i + 1) % ring.length];
          const nx = q.y - p.y;
          const ny = -(q.x - p.x);
          const ox = nx * cos;
          const oz = way * s * nx * sin;
          facet(out, at(p, -1), at(q, -1), at(q, 1), ox, ny, oz);
          facet(out, at(p, -1), at(q, 1), at(p, 1), ox, ny, oz);
        }
      }
    }
  }
}

/**
 * A ball, or as much of one as lies between two ways round it: about a
 * middle, so far across and so far through. Less than all the way round, it
 * is closed with a flat face at each end, like a cut cheese.
 */
function orb(out: Buffers, cx: number, cy: number, cz: number, r: number, rz: number, way: number, from = 0, to = Math.PI * 2, tint = 0) {
  const whole = to - from > Math.PI * 2 - 1e-4;
  const round = Math.max(4, Math.round((TURNS * (to - from)) / (Math.PI * 2)));
  const up = 14;
  const thin = Math.max(rz, 1e-5);
  out.room((round + 1) * (up + 1), round * up * 6);
  const first = out.verts;
  for (let j = 0; j <= up; j += 1) {
    const lat = -Math.PI / 2 + (j / up) * Math.PI;
    const flat = Math.cos(lat);
    const high = Math.sin(lat);
    for (let i = 0; i <= round; i += 1) {
      const lon = from + ((to - from) * i) / round;
      const x = flat * Math.cos(lon);
      const y = flat * Math.sin(lon);
      const nz = (high * r) / thin;
      const length = Math.hypot(x, y, nz) || 1;
      const made = out.corner(cx + r * x, cy + r * y, cz + way * thin * high, x / length, y / length, (way * nz) / length);
      if (tint > 0) out.mark.set([x, y, way * high, tint], made * 4);
    }
  }
  for (let j = 0; j < up; j += 1) {
    for (let i = 0; i < round; i += 1) {
      const a = first + j * (round + 1) + i;
      const b = a + 1;
      const c = a + round + 1;
      const d = c + 1;
      if (way > 0) {
        out.triangle(a, b, d);
        out.triangle(a, d, c);
      } else {
        out.triangle(a, d, b);
        out.triangle(a, c, d);
      }
    }
  }
  if (whole) return;
  for (const [lon, sx, sy] of [
    [from, Math.sin(from), -Math.cos(from)],
    [to, -Math.sin(to), Math.cos(to)],
  ]) {
    const middle = [cx, cy, cz];
    for (let j = 0; j < up; j += 1) {
      const edge = (step: number) => {
        const lat = -Math.PI / 2 + (step / up) * Math.PI;
        return [cx + r * Math.cos(lat) * Math.cos(lon), cy + r * Math.cos(lat) * Math.sin(lon), cz + way * thin * Math.sin(lat)];
      };
      facet(out, middle, edge(j), edge(j + 1), sx, sy, 0);
    }
  }
}

/**
 * A cloud pulled out: a heap of balls. Flat, it is the drawing. Pulled, each
 * round of it is a ball, with one more where its foot was; and the deeper it
 * goes the more there are behind them, each lot set a little differently from
 * the lot in front. `time` has every one of them swelling and sinking, each in
 * its own time.
 */
function fillPuffs(form: Extract<Form, { kind: "puffs" }>, depth: number, out: Buffers, gap: number) {
  const way = depth >= 0 ? 1 : -1;
  const time = form.time;
  let n = 0;
  for (const cloud of clouds(form, Math.abs(depth), gap)) {
    for (const [x, y, r] of cloud.which === 0 ? form.balls : form.others[cloud.which - 1]) {
      const breath = time === undefined ? 1 : 1 + 0.07 * Math.sin(time * 0.0011 + n * 2.4) + 0.03 * Math.sin(time * 0.0023 + n * 1.3);
      const size = r * breath;
      orb(out, x, y, way * cloud.z, size, size * cloud.squash, way);
      n += 1;
    }
  }
}

/** How much of the first cloud's depth is kept clear between one cloud and the next, and how many clouds there are at the most. */
const CLOUD_ROOM = 0.7;
const CLOUDS_MOST = 8;

/**
 * The clouds there are at a depth: which each one is, how far along the depth
 * the middle of it is, and how much it is squashed. Up to a little more than
 * its own depth there is the one, squashed flat when there is no depth at
 * all. After that there are more, with room between them.
 */
export function clouds(form: Extract<Form, { kind: "puffs" }>, deep: number, gap = 0): { which: number; z: number; squash: number }[] {
  const big = form.period / 2;
  const pitch = form.period * (1 + CLOUD_ROOM + Math.max(0, gap));
  const count = deep <= form.period * 1.3 ? 1 : Math.min(CLOUDS_MOST, 1 + Math.max(1, Math.round((deep - form.period) / pitch)));
  if (count === 1) return [{ which: 0, z: deep / 2, squash: Math.min(1, deep / form.period) }];
  const out: { which: number; z: number; squash: number }[] = [];
  for (let k = 0; k < count; k += 1) {
    out.push({ which: form.others.length ? k % (form.others.length + 1) : 0, z: big + ((deep - 2 * big) * k) / (count - 1), squash: 1 });
  }
  return out;
}

/** How many layers of balls a pack is at the most. */
const PACK_MOST = 26;

/**
 * The balls of a pack at a depth: where the middle of each is, how big it is
 * and how far through. Up to as deep as one ball there is the first lot,
 * squashed. After that, a lot at a time: the one in the hollow, then the lot
 * again. The one that is coming is small and at the far end, and is whole
 * just as it comes to lie on the ones before it.
 */
export function packed(form: Extract<Form, { kind: "pack" }>, deep: number, gap = 0): { x: number; y: number; z: number; r: number; through: number; tint: number }[] {
  const { r, spots, middle } = form;
  const out: { x: number; y: number; z: number; r: number; through: number; tint: number }[] = [];
  /* Which sweet: each of a lot is a different one, the one between them another again, and the next lot starts one further on. */
  const first = 1 + (form.tint ?? 0);
  if (deep <= 2 * r) {
    spots.forEach((p, j) => out.push({ x: p.x, y: p.y, z: deep / 2, r, through: deep / 2, tint: first + j }));
    return out;
  }
  /* One by itself has nothing to lie between: it is a row of itself. */
  const lone = spots.length < 2;
  const pitch = (lone ? 2 * r : form.pitch) * (1 + Math.max(0, gap));
  const lot = (k: number, z: number, size: number) => {
    if (lone) out.push({ x: spots[0].x, y: spots[0].y, z, r: size, through: size, tint: first + k });
    else if (k % 2 === 0) spots.forEach((p, j) => out.push({ x: p.x, y: p.y, z, r: size, through: size, tint: first + j + k / 2 }));
    else out.push({ x: middle.x, y: middle.y, z, r: size, through: size, tint: first + spots.length + (k - 1) / 2 });
  };
  const whole = Math.min(PACK_MOST, Math.floor((deep - 2 * r) / pitch + 1e-6));
  for (let k = 0; k <= whole; k += 1) lot(k, r + k * pitch, r);
  const coming = (deep - 2 * r - whole * pitch) / pitch;
  if (whole < PACK_MOST && coming > 0.03) lot(whole + 1, deep - r * coming, r * coming);
  return out;
}

/** Balls pulled out: four, and one in the hollow between them, and four again. Flat, each is a disc, and it is still a ball that has no depth: so it is marked as one, and can be coloured as one. */
function fillPack(form: Extract<Form, { kind: "pack" }>, depth: number, tier: number, out: Buffers, gap: number) {
  const way = depth >= 0 ? 1 : -1;
  const proud = tier * TIER_GAP;
  for (const each of packed(form, Math.abs(depth), gap)) orb(out, each.x, each.y, way * (each.z + proud), each.r, each.through, way, 0, Math.PI * 2, each.tint);
}

/** How far out past the mountain's corner the sun goes, how far round it from there, and how much of its size it keeps. */
const SUN_OUT = 0.3;
const SUN_ASIDE = 1.15;
const SUN_KEPT = 0.52;

/**
 * The sun of the diamond, pulled out. Flat, it is the quarter of a disc that
 * was drawn in the corner. As it leaves the page it opens out into a whole
 * disc and then fills out into a ball, and it goes out from its corner and
 * round to one side of the mountain, clear of it, about half as high as the
 * mountain is. From there it can be sent on round.
 */
function fillSun(form: Extract<Form, { kind: "sun" }>, depth: number, out: Buffers) {
  const way = depth >= 0 ? 1 : -1;
  const deep = Math.abs(depth);
  const far = Math.min(1, deep / form.tall);
  const ease = (v: number) => v * v * (3 - 2 * v);
  const open = ease(Math.min(1, far / 0.3));
  const go = ease(far);
  const r = form.r * (1 - (1 - SUN_KEPT) * open);
  const through = r * Math.min(1, far / 0.3);
  const half = Math.PI / 4 + (Math.PI * 3 * open) / 4;
  const reach = Math.hypot(form.from.x, form.from.y) + SUN_OUT * go;
  const round = Math.atan2(form.from.y, form.from.x) + SUN_ASIDE * go + (form.turn ?? 0);
  const x = Math.cos(round) * reach;
  const y = Math.sin(round) * reach;
  const z = way * Math.max(through, 0.5 * deep);
  /* What there is of it, before it is whole, is the part that is toward the mountain. */
  orb(out, x, y, z, r, through, way, round + Math.PI - half, round + Math.PI + half);
  form.at = [x, y, z, r];
}

/**
 * Fill in one layer at a depth, the depth being a share of the square's side
 * and either sign. `lift` is how many layers of other parts it lies on, over
 * and above those of its own sketch, and `gap` the space between one of its
 * form and the next.
 */
export function fill(layer: SymbolLayer, depth: number, lift: number, out: Buffers, gap = 0) {
  out.reset();
  const { form } = layer;
  if (layer.only && (layer.only === "flat") !== Math.abs(depth) < 1e-6) return;
  if (form.kind === "line" && form.live) fillLine(form, depth, out);
  else if (form.kind === "pack") fillPack(form, depth, layer.tier + lift, out, gap);
  else if (form.kind === "prism" || Math.abs(depth) < 1e-6) fillPrism(layer.template, (layer.up ? Math.abs(depth) : depth) * (layer.reach ?? 1), layer.tier + lift, out);
  else if (form.kind === "line") fillLine(form, depth, out);
  else if (form.kind === "spikes") fillSpikes(form, depth, out, gap);
  else if (form.kind === "vine") fillVine(form, depth, out);
  else if (form.kind === "pit") fillPit(form, depth, out);
  else if (form.kind === "lathe") fillLathe(layer, form, depth, out, gap);
  else if (form.kind === "slab") fillSlab(layer, form, depth, layer.tier + lift, out);
  else if (form.kind === "stair") fillStair(form, depth, out);
  else if (form.kind === "wings") fillWings(layer, form, depth, out, gap);
  else if (form.kind === "puffs") fillPuffs(form, depth, out, gap);
  else if (form.kind === "sun") fillSun(form, depth, out);
  else fillLoft(layer, depth, layer.tier + lift, out, gap);
}

/** The cuts that say roughly what room a layer takes at a depth: for things to knock against. */
export function slabs(layer: SymbolLayer, depth: number, gap = 0): Station[] {
  return stations(layer.form.kind === "tube" ? PLAIN : layer.form, Math.abs(depth) * (layer.reach ?? 1), false, gap);
}

const WHITE = /^#f{3}(f{3})?$/i;
const INK = "#0b0b0b";

function build(sketch: Sketch): SymbolDef {
  const drawn = read(sketch);
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const outlines of drawn) {
    for (const o of outlines) {
      for (const p of o.outer) {
        minX = Math.min(minX, p.x);
        maxX = Math.max(maxX, p.x);
        minY = Math.min(minY, p.y);
        maxY = Math.max(maxY, p.y);
      }
    }
  }
  const scale = 1 / Math.max(maxX - minX, maxY - minY, 1e-6);
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  /* Into the unit square, top up, the outside of each outline going round anticlockwise and its holes clockwise. */
  const place = (ring: P2[], anticlockwise: boolean) => {
    const out = simplify(tidy(ring.map((p) => ({ x: (p.x - cx) * scale, y: -(p.y - cy) * scale }))), FINE);
    if (area(out) > 0 !== anticlockwise) out.reverse();
    return out;
  };
  const colours: string[] = [];
  const layers: SymbolLayer[] = [];
  /* A sketch drawn all in white was drawn on something dark. The page is white, so here it is ink. */
  const blank = sketch.layers.every((layer) => WHITE.test(layer.fill));
  drawn.forEach((outlines, at) => {
    const placed: Outline[] = outlines
      .map((o) => ({
        outer: place(o.outer, true),
        holes: o.holes.map((hole) => place(hole, false)).filter((hole) => hole.length >= 3),
      }))
      .filter((o) => o.outer.length >= 3 && Math.abs(area(o.outer)) > 1e-5);
    if (!placed.length) return;
    const colour = blank ? INK : sketch.layers[at].fill.toLowerCase();
    if (!colours.includes(colour)) colours.push(colour);
    /* It lies on every earlier layer it overlaps, and one higher than the highest of them. */
    const mine = probes(placed);
    let tier = 0;
    for (const under of layers) {
      if (share(mine, under.outlines) > 0.08 || share(probes(under.outlines), placed) > 0.08) {
        tier = Math.max(tier, under.tier + 1);
      }
    }
    const covered = layers.length > 0 && mine.filter((p) => layers.some((l) => insideOutlines(p, l.outlines))).length / mine.length;
    const pieces: Piece[] = [];
    if (!covered || covered < 0.9) {
      for (const o of placed) {
        const centre = centroid(o.outer);
        for (const points of convexPieces(simplify(o.outer, COARSE))) pieces.push({ points, centre });
      }
    }
    layers.push({
      color: colour,
      slot: colours.indexOf(colour),
      tier,
      outlines: placed,
      template: buildTemplate(placed),
      form: PLAIN,
      loft: [],
      pieces,
      up: sketch.layers[at].rise === true ? true : undefined,
      flat: sketch.layers[at].flat === true ? true : undefined,
    });
  });

  /* What it becomes when it is pulled out. */
  const finishes: SymbolDef["finishes"] = [];
  let form: string | null = null;
  let sunk = false;
  let grid: number | undefined;
  const loftOf = (layer: SymbolLayer, about: P2 | null): LoftOutline[] =>
    layer.outlines.map((o) => {
      const rings = [o.outer, ...o.holes];
      return { rings: rings.map(ringOf), centre: about ?? centroid(o.outer), caps: capsOf(rings) };
    });
  const { pull } = sketch;
  if (pull.kind === "rows" && layers.length) {
    /* Every row a wall, all of a height. They are a square thick and a square apart, so it is one square less across than twice as many as there are. */
    grid = 2 * layers.reduce((sum, layer) => sum + layer.outlines.length, 0) - 1;
  } else if (pull.kind === "dart" && layers.length) {
    /* Every facet has one corner the others have too. That is where they all come to a point, so each ends up as a side. */
    const others = layers.slice(1);
    const apex =
      layers[0].outlines[0].outer.find((p) =>
        others.every((layer) => layer.outlines.some((o) => o.outer.some((q) => Math.hypot(p.x - q.x, p.y - q.y) < 1e-4))),
      ) ?? centroid(layers[0].outlines[0].outer);
    for (const layer of layers) {
      layer.form = {
        kind: "reveal",
        period: pull.tall,
        turnEach: 0,
        stops: [
          { at: 0, s: 1, turn: 0 },
          { at: 1, s: 0, turn: 0 },
        ],
      };
      layer.loft = loftOf(layer, apex);
      layer.pieces.forEach((piece) => (piece.centre = apex));
    }
    finishes.push({ step: pull.tall });
    form = "Ship";
  } else if (pull.kind === "line" && layers.length) {
    const path: P2[] = [];
    for (let i = 0; i + 1 < pull.path.length; i += 2) path.push({ x: pull.path[i], y: pull.path[i + 1] });
    layers[0].form = { kind: "line", path, half: pull.half };
  } else if (pull.kind === "spikes" && layers.length) {
    /* As far as its rays go, and as thick as they are: half the distance across where two of them meet. */
    const outer = layers[0].outlines[0].outer;
    let reach = 0;
    let waist = Infinity;
    for (const p of outer) {
      reach = Math.max(reach, Math.hypot(p.x, p.y));
      waist = Math.min(waist, Math.hypot(p.x, p.y));
    }
    /* Six rays: where two of them meet is twice as far out as a ray is thick. */
    layers[0].form = { kind: "spikes", period: 2 * reach, centre: { x: 0, y: 0 }, reach, half: waist * Math.sin(Math.PI / 6) };
    /* And the ring round them, if it has one, from its outside and its hole. */
    for (const layer of layers.slice(1)) {
      const ring = layer.outlines[0];
      const hole = ring?.holes[0];
      if (!ring || !hole) continue;
      const far = Math.max(...ring.outer.map((p) => Math.hypot(p.x, p.y)));
      const near = Math.max(...hole.map((p) => Math.hypot(p.x, p.y)));
      layer.form = { kind: "spikes", period: 2 * reach, centre: { x: 0, y: 0 }, reach, half: waist * Math.sin(Math.PI / 6), halo: { r: (far + near) / 2, half: (far - near) / 2 } };
    }
    finishes.push({ step: 2 * reach });
    form = "Orb";
  } else if (pull.kind === "pit" && layers.length) {
    const mouth = layers[0].outlines[0].outer;
    let left = Infinity;
    let right = -Infinity;
    let bottom = Infinity;
    let top = -Infinity;
    for (const p of mouth) {
      left = Math.min(left, p.x);
      right = Math.max(right, p.x);
      bottom = Math.min(bottom, p.y);
      top = Math.max(top, p.y);
    }
    /* Where its steps make for: up in the round of the arch, and a little to the side the drawn stair goes down to. */
    const focus = { x: (left + right) / 2 - (right - left) * 0.06, y: bottom + (top - bottom) * 0.64 };
    /* All but what rises out of it: that stays the solid it is. */
    layers.forEach((layer, at) => {
      if (!layer.up) layer.form = { kind: "pit", mouth, lines: at > 0, focus };
    });
    sunk = true;
  } else if (pull.kind === "vine" && layers.length) {
    let left = Infinity;
    let right = -Infinity;
    let bottom = Infinity;
    let top = -Infinity;
    for (const o of layers[0].outlines) {
      for (const p of o.outer) {
        left = Math.min(left, p.x);
        right = Math.max(right, p.x);
        bottom = Math.min(bottom, p.y);
        top = Math.max(top, p.y);
      }
    }
    layers[0].form = { kind: "vine", period: right - left, axis: (left + right) / 2, foot: bottom, tall: top - bottom };
    finishes.push({ step: right - left });
    form = "Vine";
  } else if (pull.kind === "lathe" && layers.length) {
    /* Whole when it is as deep as the widest of what is turned is wide. */
    let wide = 0;
    for (const o of layers[0].outlines) {
      let left = Infinity;
      let right = -Infinity;
      for (const p of o.outer) {
        left = Math.min(left, p.x);
        right = Math.max(right, p.x);
      }
      wide = Math.max(wide, right - left);
    }
    for (const layer of layers) layer.form = layer.flat ? { kind: "lathe", period: wide, sheet: 0.022 } : { kind: "lathe", period: wide };
    finishes.push({ step: wide });
    form = pull.name;
  } else if (pull.kind === "stair" && layers.length) {
    const mouth = layers[0].outlines[0].outer;
    let base = Infinity;
    let top = -Infinity;
    for (const p of mouth) {
      base = Math.min(base, p.y);
      top = Math.max(top, p.y);
    }
    /* The arch is a stone that stays as flat as it was drawn, and its stairs a layer of their own that has no drawing: there is none of them until there is depth. */
    layers[0].form = { kind: "slab", thick: 0.035 };
    layers.push({
      color: "#8a8b8f",
      slot: 1,
      tier: 0,
      outlines: [],
      template: buildTemplate([]),
      form: { kind: "stair", mouth, base, top },
      loft: [],
      pieces: [],
    });
  } else if (pull.kind === "wings" && layers.length) {
    for (const layer of layers) layer.form = { kind: "wings", period: pull.tall, hinge: 0 };
    finishes.push({ step: pull.tall });
    form = "Butterfly";
  } else if (pull.kind === "puffs" && layers.length) {
    const set = (each: number[][]) => each.map(([x, y, r]) => [(x - cx) * scale, -(y - cy) * scale, r * scale]);
    const balls = set(pull.balls);
    layers[0].form = { kind: "puffs", period: 2 * Math.max(...balls.map((each) => each[2])), balls, others: pull.others.map(set) };
  } else if (pull.kind === "peak" && layers.length > 1) {
    /*
     * Flat, it is the rays as they were drawn. With any depth it is a mountain over the same diamond: four sides that
     * come to the one point over the middle of it, and each side one colour all over.
     */
    const middle = { x: 0, y: 0 };
    const sun = layers.pop() as SymbolLayer;
    let bottom = middle;
    let left = middle;
    let top = middle;
    let right = middle;
    for (const layer of layers) {
      layer.only = "flat";
      layer.pieces = [];
      for (const o of layer.outlines) {
        for (const p of o.outer) {
          if (p.y < bottom.y) bottom = p;
          if (p.x < left.x) left = p;
          if (p.y > top.y) top = p;
          if (p.x > right.x) right = p;
        }
      }
    }
    const round = [bottom, left, top, right];
    round.forEach((from, i) => {
      const colour = (pull.sides[i] ?? layers[0].color).toLowerCase();
      if (!colours.includes(colour)) colours.push(colour);
      const outer = [{ ...from }, { ...round[(i + 1) % 4] }, { ...middle }];
      if (area(outer) < 0) outer.reverse();
      const outlines: Outline[] = [{ outer, holes: [] }];
      const side: SymbolLayer = {
        color: colour,
        slot: colours.indexOf(colour),
        tier: 0,
        outlines,
        template: buildTemplate(outlines),
        form: {
          kind: "reveal",
          period: pull.tall,
          turnEach: 0,
          single: true,
          stops: [
            { at: 0, s: 1, turn: 0 },
            { at: 1, s: 0, turn: 0 },
          ],
        },
        loft: [],
        pieces: [{ points: outer, centre: middle }],
        only: "deep",
      };
      side.loft = loftOf(side, middle);
      layers.push(side);
    });
    /* And the last of them is the sun: about its lowest corner, which is the one the rays share, and as far as it reaches from there. */
    const drawn = sun.outlines[0].outer;
    const corner = drawn.reduce((low, p) => (p.y < low.y ? p : low), drawn[0]);
    const r = Math.max(...drawn.map((p) => Math.hypot(p.x - corner.x, p.y - corner.y)));
    sun.form = { kind: "sun", from: { ...corner }, r, tall: pull.tall };
    sun.pieces = [];
    layers.push(sun);
  } else if (pull.kind === "pack" && layers.length) {
    /* A ball over every disc, and the one between them as near as it will lie on them: so far from the middle of each that it touches it. */
    const spots = layers[0].outlines.map((o) => centroid(o.outer));
    const r = Math.sqrt(Math.abs(area(layers[0].outlines[0].outer)) / Math.PI);
    const middle = { x: spots.reduce((sum, p) => sum + p.x, 0) / spots.length, y: spots.reduce((sum, p) => sum + p.y, 0) / spots.length };
    const out = Math.max(...spots.map((p) => Math.hypot(p.x - middle.x, p.y - middle.y)));
    const pitch = out < 2 * r && out > 1e-6 ? Math.sqrt(4 * r * r - out * out) : 2 * r;
    layers[0].form = { kind: "pack", period: 2 * r, spots, middle, r, pitch };
    finishes.push({ step: 2 * r });
    form = pull.name;
  } else if (pull.kind === "balls" && layers.length) {
    /* A disc's bead is as deep as the disc is wide: a ball. */
    const across = 2 * Math.sqrt(Math.abs(area(layers[0].outlines[0].outer)) / Math.PI);
    layers[0].form = { kind: "bead", period: across };
    layers[0].loft = loftOf(layers[0], null);
    finishes.push({ step: across });
    form = "Balls";
  }

  return { id: sketch.id, name: sketch.name, source: sketch.source, layers, form, finishes, sunk, grid };
}

/**
 * A sketch as it would be stamped, small and in one ink: a path for each layer
 * in the order they were drawn, and whether it is ink or the page showing
 * through. A layer lying on one of another colour is the other of the two.
 * Path data in a square from -0.5 to 0.5, with y going down.
 */
export function stamp(sym: SymbolDef): { d: string; ink: boolean }[] {
  const inked: boolean[] = [];
  return sym.layers.map((layer, at) => {
    const mine = probes(layer.outlines);
    let under = -1;
    for (let i = 0; i < at; i += 1) {
      const below = sym.layers[i];
      if (share(mine, below.outlines) > 0.08 || share(probes(below.outlines), layer.outlines) > 0.08) under = i;
    }
    const ink = under < 0 ? true : sym.layers[under].color === layer.color ? inked[under] : !inked[under];
    inked.push(ink);
    const d: string[] = [];
    const ring = (points: P2[]) => {
      const few = simplify(points, 0.008);
      d.push(`${few.map((p, i) => `${i ? "L" : "M"}${p.x.toFixed(3)} ${(-p.y).toFixed(3)}`).join("")}Z`);
    };
    for (const o of layer.outlines) {
      ring(o.outer);
      o.holes.forEach(ring);
    }
    return { d: d.join(""), ink };
  });
}

/** How much of the square a sketch covers, layer on layer, and the box it fits in. */
export function measure(sym: SymbolDef) {
  let cover = 0;
  let left = Infinity;
  let right = -Infinity;
  let bottom = Infinity;
  let top = -Infinity;
  for (const layer of sym.layers) {
    for (const o of layer.outlines) {
      cover += Math.abs(area(o.outer));
      for (const hole of o.holes) cover -= Math.abs(area(hole));
      for (const p of o.outer) {
        left = Math.min(left, p.x);
        right = Math.max(right, p.x);
        bottom = Math.min(bottom, p.y);
        top = Math.max(top, p.y);
      }
    }
  }
  return { cover, left, right, bottom, top };
}

/** A square to take out of a sketch. All that are taken at once have their sides on the lines of one grid. */
export type Box = { x0: number; y0: number; x1: number; y1: number };

/** How far to one side of an edge to look, to say what is on that side of it, and how near a line counts as on it. */
const BESIDE = 1e-6;
const ON_LINE = 1e-9;

/** Whether a point is in what some rings enclose between them: in one and not in a hole of it. */
const insideRings = (p: P2, rings: P2[][]) => rings.reduce((hit, ring) => (inside(p, ring) ? !hit : hit), false);

/**
 * What is left of some rings when squares are taken out of them. Every ring
 * has what it encloses on its left. What is left has the edges it had, less
 * those of what was in a square, and a square's own sides wherever there was
 * something both sides of one. The pieces of edge are then joined up end to
 * end, turning as far to the left as there is a way to at each corner, so that
 * two pieces which only touch at a corner stay two. Nothing comes back if the
 * squares took nothing.
 */
function without(rings: P2[][], boxes: Box[]): P2[][] | null {
  const xs = [...new Set(boxes.flatMap((box) => [box.x0, box.x1]))];
  const ys = [...new Set(boxes.flatMap((box) => [box.y0, box.y1]))];
  const onto = (v: number, lines: number[]) => {
    for (const line of lines) if (Math.abs(v - line) < ON_LINE) return line;
    return v;
  };
  const inBoxes = (x: number, y: number) => boxes.some((box) => x > box.x0 && x < box.x1 && y > box.y0 && y < box.y1);
  type Edge = { a: P2; b: P2; used: boolean };
  const edges: Edge[] = [];
  /* Every corner there is on one of the squares' lines, line by line. */
  const onX = new Map<number, number[]>(xs.map((x) => [x, []]));
  const onY = new Map<number, number[]>(ys.map((y) => [y, []]));
  let taken = false;

  const snapped = rings.map((ring) => ring.map((p) => ({ x: onto(p.x, xs), y: onto(p.y, ys) })));
  for (const ring of snapped) {
    for (let i = 0; i < ring.length; i += 1) {
      const p = ring[i];
      const q = ring[(i + 1) % ring.length];
      /* Cut wherever it crosses one of the lines, so that each piece of it is all in a square or all out of one. */
      const cuts: { t: number; x: number; y: number }[] = [];
      if (p.x !== q.x) {
        for (const x of xs) {
          const t = (x - p.x) / (q.x - p.x);
          if (t > 0 && t < 1) cuts.push({ t, x, y: onto(p.y + (q.y - p.y) * t, ys) });
        }
      }
      if (p.y !== q.y) {
        for (const y of ys) {
          const t = (y - p.y) / (q.y - p.y);
          if (t > 0 && t < 1) cuts.push({ t, x: onto(p.x + (q.x - p.x) * t, xs), y });
        }
      }
      cuts.sort((one, other) => one.t - other.t);
      const points: P2[] = [p, ...cuts.map((cut) => ({ x: cut.x, y: cut.y })), q];
      for (let k = 0; k < points.length - 1; k += 1) {
        const a = points[k];
        const b = points[k + 1];
        onX.get(a.x)?.push(a.y);
        onY.get(a.y)?.push(a.x);
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const length = Math.hypot(dx, dy);
        if (length < 1e-12) continue;
        /* What it is the edge of is on its left: if that is in a square, it goes. */
        if (inBoxes((a.x + b.x) / 2 - (dy / length) * BESIDE, (a.y + b.y) / 2 + (dx / length) * BESIDE)) {
          taken = true;
          continue;
        }
        edges.push({ a, b, used: false });
      }
    }
  }

  for (const box of boxes) {
    /* Round the square the way a hole goes, so that what is outside it is on the left: each side, and which way out of the square it faces. */
    const sides: [P2, P2, number, number][] = [
      [{ x: box.x1, y: box.y1 }, { x: box.x1, y: box.y0 }, 1, 0],
      [{ x: box.x1, y: box.y0 }, { x: box.x0, y: box.y0 }, 0, -1],
      [{ x: box.x0, y: box.y0 }, { x: box.x0, y: box.y1 }, -1, 0],
      [{ x: box.x0, y: box.y1 }, { x: box.x1, y: box.y1 }, 0, 1],
    ];
    for (const [from, to, ox, oy] of sides) {
      /* The square next to it is going too: nothing is left either side. */
      if (inBoxes((from.x + to.x) / 2 + ox * BESIDE, (from.y + to.y) / 2 + oy * BESIDE)) continue;
      const upright = ox !== 0;
      const line = upright ? from.x : from.y;
      const start = upright ? from.y : from.x;
      const end = upright ? to.y : to.x;
      const low = Math.min(start, end);
      const high = Math.max(start, end);
      const between = ((upright ? onX.get(line) : onY.get(line)) ?? []).filter((v) => v > low && v < high);
      const stops = [...new Set([low, ...between, high])].sort((one, other) => one - other);
      if (end < start) stops.reverse();
      for (let k = 0; k < stops.length - 1; k += 1) {
        const a = upright ? { x: line, y: stops[k] } : { x: stops[k], y: line };
        const b = upright ? { x: line, y: stops[k + 1] } : { x: stops[k + 1], y: line };
        const mx = (a.x + b.x) / 2;
        const my = (a.y + b.y) / 2;
        /* A new edge only where there was something on both sides of it. */
        if (!insideRings({ x: mx + ox * BESIDE, y: my + oy * BESIDE }, snapped)) continue;
        if (!insideRings({ x: mx - ox * BESIDE, y: my - oy * BESIDE }, snapped)) continue;
        edges.push({ a, b, used: false });
        taken = true;
      }
    }
  }
  if (!taken) return null;

  const key = (p: P2) => `${Math.round(p.x * 1e9)}|${Math.round(p.y * 1e9)}`;
  const leaving = new Map<string, Edge[]>();
  for (const edge of edges) {
    const from = key(edge.a);
    const list = leaving.get(from);
    if (list) list.push(edge);
    else leaving.set(from, [edge]);
  }
  const out: P2[][] = [];
  for (const first of edges) {
    if (first.used) continue;
    const home = key(first.a);
    const ring: P2[] = [];
    let at: Edge | undefined = first;
    let closed = false;
    while (at && !at.used) {
      at.used = true;
      ring.push(at.a);
      const here = key(at.b);
      if (here === home) {
        closed = true;
        break;
      }
      const dx = at.b.x - at.a.x;
      const dy = at.b.y - at.a.y;
      let next: Edge | undefined;
      let most = -Infinity;
      for (const other of leaving.get(here) ?? []) {
        if (other.used) continue;
        const ex = other.b.x - other.a.x;
        const ey = other.b.y - other.a.y;
        let turn = Math.atan2(dx * ey - dy * ex, dx * ex + dy * ey);
        /* Straight back the way it came is the last thing to try. */
        if (turn > Math.PI - 1e-9) turn = -Math.PI;
        if (turn > most) {
          most = turn;
          next = other;
        }
      }
      at = next;
    }
    /* One that does not come back to where it began is not an outline, and is left out. */
    if (closed && ring.length >= 3) out.push(ring);
  }
  return out;
}

/** A ring without the corners that are on the line between their neighbours. */
function neat(ring: P2[]): P2[] {
  let points = tidy(ring);
  for (let pass = 0; pass < 4; pass += 1) {
    const n = points.length;
    if (n < 3) return [];
    const kept = points.filter((p, i) => Math.abs(cross(points[(i - 1 + n) % n], p, points[(i + 1) % n])) > 1e-13);
    if (kept.length === n) break;
    points = tidy(kept);
  }
  return points.length >= 3 ? points : [];
}

/** A point just inside what a ring is the edge of: beside the middle of its longest edge. */
function beside(ring: P2[]): P2 {
  let best = 0;
  let longest = -1;
  for (let i = 0; i < ring.length; i += 1) {
    const q = ring[(i + 1) % ring.length];
    const length = Math.hypot(q.x - ring[i].x, q.y - ring[i].y);
    if (length > longest) {
      longest = length;
      best = i;
    }
  }
  const a = ring[best];
  const b = ring[(best + 1) % ring.length];
  const length = longest > 0 ? longest : 1;
  return { x: (a.x + b.x) / 2 - ((b.y - a.y) / length) * BESIDE, y: (a.y + b.y) / 2 + ((b.x - a.x) / length) * BESIDE };
}

/**
 * An outline as convex pieces the quick way: cut across into bands so `tall`,
 * each band as many four-sided pieces as the outline crosses it. It follows a
 * slanting edge and steps along a ragged one, which is all that is asked of
 * something for things to knock against.
 */
function rowsOf(o: Outline, tall: number): P2[][] {
  const rings = [o.outer, ...o.holes];
  let bottom = Infinity;
  let top = -Infinity;
  for (const p of o.outer) {
    bottom = Math.min(bottom, p.y);
    top = Math.max(top, p.y);
  }
  if (!(top - bottom > 1e-6)) return [];
  const count = Math.max(1, Math.min(40, Math.ceil((top - bottom) / Math.max(tall, 1e-4) - 1e-6)));
  const high = (top - bottom) / count;
  /* Where the outline crosses a height, from left to right: in at one, out at the next. */
  const crossings = (y: number) => {
    const found: number[] = [];
    for (const ring of rings) {
      for (let i = 0; i < ring.length; i += 1) {
        const a = ring[i];
        const b = ring[(i + 1) % ring.length];
        if (a.y > y !== b.y > y) found.push(a.x + ((b.x - a.x) * (y - a.y)) / (b.y - a.y));
      }
    }
    return found.sort((one, other) => one - other);
  };
  const out: P2[][] = [];
  for (let k = 0; k < count; k += 1) {
    const y0 = bottom + k * high;
    const y1 = y0 + high;
    const under = crossings(y0 + high * 0.04);
    const over = crossings(y1 - high * 0.04);
    if (under.length === over.length && under.length > 0 && under.length % 2 === 0) {
      for (let i = 0; i < under.length; i += 2) {
        if (under[i + 1] - under[i] < 1e-5 && over[i + 1] - over[i] < 1e-5) continue;
        out.push([
          { x: under[i], y: y0 },
          { x: under[i + 1], y: y0 },
          { x: over[i + 1], y: y1 },
          { x: over[i], y: y1 },
        ]);
      }
      continue;
    }
    /* It comes to an end in this band, or a bite begins: square pieces, as wide as it is halfway up. */
    const middle = crossings((y0 + y1) / 2);
    for (let i = 0; i + 1 < middle.length; i += 2) {
      if (middle[i + 1] - middle[i] < 1e-5) continue;
      out.push([
        { x: middle[i], y: y0 },
        { x: middle[i + 1], y: y0 },
        { x: middle[i + 1], y: y1 },
        { x: middle[i], y: y1 },
      ]);
    }
  }
  return out;
}

/**
 * A sketch with squares taken out of it. The squares are on a grid that is
 * not the sketch's own: `place` says where a point of the sketch is on it, as
 * the two directions of the sketch's square and then where its middle is, and
 * is nothing if the two are the same. What is left keeps what the sketch had:
 * its colours, how its layers lie, and for a layer with a form the middle that
 * form grew about. A piece of it smaller than `least`, in squares of the grid,
 * goes with what was taken. `tall` is how big a square is in the sketch.
 * `took` says whether the squares had anything in them, and the sketch is
 * nothing if they had all of it.
 */
export function chipped(
  sym: SymbolDef,
  place: number[] | null,
  boxes: Box[],
  least: number,
  tall: number,
): { sym: SymbolDef | null; took: boolean } {
  const det = place ? place[0] * place[3] - place[1] * place[2] : 1;
  const to = (p: P2): P2 =>
    place ? { x: place[0] * p.x + place[2] * p.y + place[4], y: place[1] * p.x + place[3] * p.y + place[5] } : p;
  const back = (p: P2): P2 => {
    if (!place) return p;
    const x = p.x - place[4];
    const y = p.y - place[5];
    return { x: (x * place[3] - y * place[2]) / det, y: (y * place[0] - x * place[1]) / det };
  };
  /* Seen from behind, a ring goes round the other way. */
  const flipped = det < 0;
  const onGrid = (ring: P2[]) => (flipped ? ring.map(to).reverse() : ring.map(to));
  const offGrid = (ring: P2[]) => (flipped ? ring.map(back).reverse() : ring.map(back));
  let left = Infinity;
  let right = -Infinity;
  let bottom = Infinity;
  let top = -Infinity;
  for (const box of boxes) {
    left = Math.min(left, box.x0);
    right = Math.max(right, box.x1);
    bottom = Math.min(bottom, box.y0);
    top = Math.max(top, box.y1);
  }

  let took = false;
  const layers: SymbolLayer[] = [];
  for (const layer of sym.layers) {
    const rings: P2[][] = [];
    for (const o of layer.outlines) for (const ring of [o.outer, ...o.holes]) rings.push(onGrid(ring));
    const near = rings.some((ring) => {
      let x0 = Infinity;
      let x1 = -Infinity;
      let y0 = Infinity;
      let y1 = -Infinity;
      for (const p of ring) {
        x0 = Math.min(x0, p.x);
        x1 = Math.max(x1, p.x);
        y0 = Math.min(y0, p.y);
        y1 = Math.max(y1, p.y);
      }
      return x0 < right && x1 > left && y0 < top && y1 > bottom;
    });
    const rest = near ? without(rings, boxes) : null;
    if (!rest) {
      layers.push(layer);
      continue;
    }
    took = true;
    const sound = rest.map(neat).filter((ring) => ring.length >= 3 && Math.abs(area(ring)) > least);
    const made = sound.filter((ring) => area(ring) > 0).map((outer) => ({ outer, holes: [] as P2[][], size: area(outer) }));
    for (const hole of sound.filter((ring) => area(ring) < 0)) {
      /* A hole is in the smallest outline that has what the hole is the edge of. */
      const p = beside(hole);
      let home: (typeof made)[number] | null = null;
      for (const each of made) if (inside(p, each.outer) && (!home || each.size < home.size)) home = each;
      home?.holes.push(hole);
    }
    const outlines: Outline[] = [];
    const loft: LoftOutline[] = [];
    const pieces: Piece[] = [];
    for (const each of made) {
      const outline: Outline = { outer: offGrid(each.outer), holes: each.holes.map(offGrid) };
      /* Which of the layer's outlines it is a piece of, for the middle that one grew about. */
      const p = back(beside(each.outer));
      const from = layer.outlines.findIndex((whole) => insideOutlines(p, [whole]));
      const centre = layer.loft[from]?.centre ?? centroid((layer.outlines[from] ?? outline).outer);
      outlines.push(outline);
      if (layer.loft.length) {
        const all = [outline.outer, ...outline.holes];
        loft.push({ rings: all.map(ringOf), centre, caps: capsOf(all) });
      }
      if (layer.pieces.length) for (const points of rowsOf(outline, tall)) pieces.push({ points, centre });
    }
    /* A form that is not made by cutting across its outline cannot show a bite: bitten, it is what is left of its drawing, lying nearly flat. */
    const kind = layer.form.kind;
    const own = kind === "line" || kind === "spikes" || kind === "vine" || kind === "pit" || kind === "lathe" || kind === "wings" || kind === "puffs" || kind === "sun" || kind === "pack";
    if (outlines.length) {
      layers.push(own ? { ...layer, outlines, template: buildTemplate(outlines), loft, pieces, form: PLAIN, reach: FELLED } : { ...layer, outlines, template: buildTemplate(outlines), loft, pieces });
    }
  }
  if (!took) return { sym, took: false };
  if (!layers.length) return { sym: null, took: true };
  return { sym: { ...sym, id: sym.id.includes("/") ? sym.id : `${sym.id}/bitten`, layers }, took: true };
}

let built: SymbolDef[] | null = null;

/** Every shape there is, worked out once. Needs a browser: the path data is read with its parser. */
export function symbols(): SymbolDef[] {
  if (!built) built = SKETCHES.map(build).filter((s) => s.layers.length > 0);
  return built;
}

/**
 * A line that is going somewhere, made from a scribble: the same wire, with a
 * line of its own that whoever is moving it adds to and takes from. It has no
 * outline: it is not a drawing any more.
 */
export function wire(from: SymbolDef, path: P2[], rise: number[], half: number, breaks: boolean[] = []): SymbolDef {
  const first = from.layers[0];
  let far = 0;
  for (const p of path) far = Math.max(far, Math.hypot(p.x, p.y));
  const layer: SymbolLayer = {
    ...first,
    outlines: [],
    loft: [],
    pieces: chords(path, half, breaks),
    form: { kind: "line", path, half, live: true, rise, far, breaks },
    reach: undefined,
  };
  return { ...from, id: `${from.id.split("/")[0]}/live`, layers: [layer], form: null, finishes: [], grid: undefined, plan: undefined };
}

/** A line as so many straight lengths of its own width, for things to knock against. None goes across where a piece has been taken out of it. */
export function chords(path: P2[], half: number, breaks?: boolean[]): Piece[] {
  const pieces: Piece[] = [];
  const every = Math.max(4, Math.ceil(path.length / 90));
  let i = 0;
  while (i + 1 < path.length) {
    if (breaks && breaks[i]) {
      i += 1;
      continue;
    }
    /* As far along as it goes in one length, and no further than the next piece is taken out. */
    let j = i + 1;
    while (j < i + every && j + 1 < path.length && !(breaks && breaks[j])) j += 1;
    const a = path[i];
    const b = path[j];
    i = j;
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    if (length < 1e-6) continue;
    const nx = (-(b.y - a.y) / length) * half;
    const ny = ((b.x - a.x) / length) * half;
    pieces.push({
      points: [
        { x: a.x - nx, y: a.y - ny },
        { x: b.x - nx, y: b.y - ny },
        { x: b.x + nx, y: b.y + ny },
        { x: a.x + nx, y: a.y + ny },
      ],
      centre: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
    });
  }
  return pieces;
}

const ones: SymbolDef[] = [];

/** One of the balls by itself, filling its square: whichever sweet it is. */
export function ball(tint = 0): SymbolDef {
  if (!ones[tint]) {
    const made = build({ ...APPLE, layers: [{ ...APPLE.layers[0], d: disc(0, 0) }] });
    ones[tint] = {
      ...made,
      id: `${APPLE.id}/one${tint || ""}`,
      name: "Sphere",
      form: "Sphere",
      layers: made.layers.map((layer) => (layer.form.kind === "pack" ? { ...layer, form: { ...layer.form, tint } } : layer)),
    };
  }
  return ones[tint];
}

const alone: { sym: SymbolDef; size: number; mid: P2 }[] = [];

/**
 * One of the clouds by itself, filling its square: the first, which is the
 * one that is drawn, or one of those behind it. With it, how big its square
 * is in sides of the square they are all in, and where the middle of it is
 * there.
 */
export function cloud(which: number): { sym: SymbolDef; size: number; mid: P2 } | null {
  const all = symbols().find((sym) => sym.id === CLOUD.id);
  const whole = all?.layers[0]?.form;
  if (!all || !whole || whole.kind !== "puffs") return null;
  if (which === 0 || !whole.others[which - 1]) return { sym: all, size: 1, mid: { x: 0, y: 0 } };
  if (!alone[which]) {
    const balls = CLOUDS_BEHIND[which - 1];
    const sym = { ...build({ ...CLOUD, layers: [{ ...CLOUD.layers[0], d: heap(balls) }], pull: { kind: "puffs", balls, others: [] } }), id: `${CLOUD.id}/${which}` };
    const own = sym.layers[0]?.form;
    if (!own || own.kind !== "puffs") return null;
    /* The same ball in both: how much smaller it is here than there, and where that puts the middle of this. */
    const there = whole.others[which - 1][0];
    const here = own.balls[0];
    const size = there[2] / here[2];
    alone[which] = { sym, size, mid: { x: there[0] - here[0] * size, y: there[1] - here[1] * size } };
  }
  return alone[which];
}

let other: SymbolDef | null = null;

/** The other half of the man: the same figure in the other colour, and the other of whatever two things an effect makes them of. */
export function eve(): SymbolDef {
  if (!other) {
    const made = build({ ...MAN, layers: MAN.layers.map((layer) => ({ ...layer, fill: PALE })) });
    other = { ...made, id: `${MAN.id}/eve`, layers: made.layers.map((layer) => ({ ...layer, slot: 1 })) };
  }
  return other;
}

const halves: { sym: SymbolDef; size: number; mid: P2; high: number }[] = [];

/**
 * The man's head by itself, or his body, filling its square: 0 is the head.
 * With it, how big its square is in sides of the man's, where the middle of
 * it is there, and how high it stands in its own square.
 */
export function half(which: 0 | 1): { sym: SymbolDef; size: number; mid: P2; high: number } | null {
  if (!halves[which]) {
    const whole = symbols().find((sym) => sym.id === MAN.id) ?? build(MAN);
    const boxes = (whole.layers[0]?.outlines ?? []).map((o) => {
      let left = Infinity;
      let right = -Infinity;
      let bottom = Infinity;
      let top = -Infinity;
      for (const p of o.outer) {
        left = Math.min(left, p.x);
        right = Math.max(right, p.x);
        bottom = Math.min(bottom, p.y);
        top = Math.max(top, p.y);
      }
      return { left, right, bottom, top };
    });
    if (boxes.length < 2) return null;
    /* The head is the one that is higher up. */
    boxes.sort((a, b) => b.top + b.bottom - (a.top + a.bottom));
    const box = boxes[which];
    const size = Math.max(box.right - box.left, box.top - box.bottom);
    const sym = { ...build({ ...MAN, layers: [{ ...MAN.layers[0], d: MAN_PARTS[which] }] }), id: `${MAN.id}/${which === 0 ? "head" : "body"}` };
    halves[which] = { sym, size, mid: { x: (box.left + box.right) / 2, y: (box.bottom + box.top) / 2 }, high: (box.top - box.bottom) / size };
  }
  return halves[which];
}

/** The men there are in a row at a depth: how far along the depth the middle of each is, and how deep each is. */
export function men(form: Extract<Form, { kind: "lathe" }>, deep: number, gap = 0): { z: number; each: number }[] {
  const { count, each, pitch } = row(form.period, deep, gap, 12);
  return Array.from({ length: count }, (_, k) => ({ z: k * pitch + each / 2, each }));
}

let range: SymbolDef | null = null;

/** The mountain of the sun by itself, with no sun over it: what its territory is made of. */
export function peak(): SymbolDef | null {
  if (!range) {
    const whole = symbols().find((sym) => sym.id === "sun");
    if (whole) range = { ...whole, id: `${whole.id}/peak`, layers: whole.layers.slice(0, -1) };
  }
  return range;
}

let sprig: { unit: SymbolDef; k: number; top: P2; pitch: number; foot: number } | null = null;

/**
 * One pair of the sprig's leaves by itself, filling its square: what a sprig
 * grows by. It is drawn as two pairs, one above the other on the one stem,
 * and it grows by going on the same way. With it: how big a pair is in the
 * sprig's square, where the middle of the upper one is there, how far it is
 * from one pair to the next in sides of a pair's own square, and how far
 * below the middle of that square a pair's foot is.
 */
export function leaf() {
  if (!sprig) {
    const unit: SymbolDef = { ...build({ ...BLOOM, layers: [{ ...BLOOM.layers[0], d: WINGS(0) }] }), id: `${BLOOM.id}/unit` };
    const box = (sym: SymbolDef | undefined) => {
      let left = Infinity;
      let right = -Infinity;
      let bottom = Infinity;
      let top = -Infinity;
      for (const o of sym?.layers[0]?.outlines ?? []) {
        for (const p of o.outer) {
          left = Math.min(left, p.x);
          right = Math.max(right, p.x);
          bottom = Math.min(bottom, p.y);
          top = Math.max(top, p.y);
        }
      }
      return { left, right, bottom, top };
    };
    const own = box(unit);
    const whole = box(symbols().find((sym) => sym.id === BLOOM.id));
    /* The two are as wide as each other, and the sprig is as much taller than a pair as it is from one pair to the next. */
    const k = Number.isFinite(whole.left) ? (whole.right - whole.left) / (own.right - own.left) : 0.9;
    const high = (own.top - own.bottom) * k;
    sprig = {
      unit,
      k,
      top: Number.isFinite(whole.left) ? { x: (whole.left + whole.right) / 2, y: whole.top - high / 2 } : { x: 0, y: 0.17 },
      pitch: Number.isFinite(whole.left) ? (whole.top - whole.bottom - high) / k : 0.39,
      foot: own.bottom,
    };
  }
  return sprig;
}

/** A straight length of wall, from one line of the grid to another, that need not be a whole number of squares long. */
export type WallBar = { x0: number; y0: number; x1: number; y1: number; reach: number; tag: string; solid?: boolean };
type WallFrame = { cx: number; cy: number; size: number };

/** A wall is a square thick, however many squares there get to be: its top is never bevelled in further than leaves it a top. */
const wallBevel = (frame: WallFrame) => Math.min(BEVEL, 0.3 / frame.size);

const barOutline = (bar: WallBar, frame: WallFrame): Outline => {
  const place = (x: number, y: number): P2 => ({ x: (x - frame.cx) / frame.size, y: (y - frame.cy) / frame.size });
  return { outer: [place(bar.x0, bar.y0), place(bar.x1, bar.y0), place(bar.x1, bar.y1), place(bar.x0, bar.y1)], holes: [] };
};

/**
 * A length of wall that is on its way has got further: its layer is drawn to
 * where it is now. It says whether it had moved.
 */
export function rebar(layer: SymbolLayer, bar: WallBar, frame: WallFrame): boolean {
  const was = layer.bar;
  if (was && was[0] === bar.x0 && was[1] === bar.y0 && was[2] === bar.x1 && was[3] === bar.y1) return false;
  const outline = barOutline(bar, frame);
  layer.outlines = [outline];
  layer.template = buildTemplate([outline], wallBevel(frame));
  layer.bar = [bar.x0, bar.y0, bar.x1, bar.y1];
  return true;
}

/**
 * Walls on a grid, raised from which squares of it are wall. Each lot of
 * squares is one height of wall: it takes `reach` of the pull. The grid is
 * `size` squares across the symbol's own square, with (`cx`, `cy`) at its
 * middle. The squares of a lot are joined up into as few outlines as they
 * make, so a wall is one piece from end to end and round its corners. A lot
 * that says what straight lengths it is made of is knocked against as those.
 * And each of `bars` is a length that is on its way, a layer to itself.
 */
export function walled(
  from: SymbolDef,
  lots: { reach: number; cells: [number, number][]; solid: boolean; tag?: string; blocks?: Box[] }[],
  frame: WallFrame,
  plan: unknown,
  bars: WallBar[] = [],
): SymbolDef {
  const first = from.layers[0];
  const layers: SymbolLayer[] = [];
  const place = (x: number, y: number): P2 => ({ x: (x - frame.cx) / frame.size, y: (y - frame.cy) / frame.size });
  for (const lot of lots) {
    if (!lot.cells.length) continue;
    const wall = new Set<string>();
    for (const [x, y] of lot.cells) wall.add(`${x}|${y}`);
    /* Every side of a square that has no wall beyond it is an edge, going round with the wall on its left. */
    type Edge = { ax: number; ay: number; bx: number; by: number; used: boolean };
    const from0 = new Map<string, Edge[]>();
    const edges: Edge[] = [];
    const edge = (ax: number, ay: number, bx: number, by: number) => {
      const e = { ax, ay, bx, by, used: false };
      edges.push(e);
      const key = `${ax}|${ay}`;
      const list = from0.get(key);
      if (list) list.push(e);
      else from0.set(key, [e]);
    };
    for (const [x, y] of lot.cells) {
      if (!wall.has(`${x}|${y - 1}`)) edge(x, y, x + 1, y);
      if (!wall.has(`${x + 1}|${y}`)) edge(x + 1, y, x + 1, y + 1);
      if (!wall.has(`${x}|${y + 1}`)) edge(x + 1, y + 1, x, y + 1);
      if (!wall.has(`${x - 1}|${y}`)) edge(x, y + 1, x, y);
    }
    const rings: P2[][] = [];
    for (const start of edges) {
      if (start.used) continue;
      const ring: [number, number][] = [];
      let e = start;
      for (let guard = 0; guard < edges.length + 4 && !e.used; guard += 1) {
        e.used = true;
        ring.push([e.ax, e.ay]);
        const next = (from0.get(`${e.bx}|${e.by}`) ?? []).filter((each) => !each.used);
        if (!next.length) break;
        /* Where two walls meet only at a corner, it turns left, and they stay two walls. */
        const dx = e.bx - e.ax;
        const dy = e.by - e.ay;
        e = next.find((each) => (each.bx - each.ax) * -dy + (each.by - each.ay) * dx > 0) ?? next[0];
      }
      /* Only its corners. */
      const corners = ring.filter((p, i) => {
        const a = ring[(i + ring.length - 1) % ring.length];
        const b = ring[(i + 1) % ring.length];
        return (p[0] - a[0]) * (b[1] - p[1]) - (p[1] - a[1]) * (b[0] - p[0]) !== 0;
      });
      if (corners.length >= 4) rings.push(corners.map((p) => place(p[0], p[1])));
    }
    const made = rings.filter((ring) => area(ring) > 0).map((outer) => ({ outer, holes: [] as P2[][], size: area(outer) }));
    for (const hole of rings.filter((ring) => area(ring) < 0)) {
      const p = beside(hole);
      let home: (typeof made)[number] | null = null;
      for (const each of made) if (inside(p, each.outer) && (!home || each.size < home.size)) home = each;
      home?.holes.push(hole);
    }
    const outlines: Outline[] = made.map((each) => ({ outer: each.outer, holes: each.holes }));
    if (!outlines.length) continue;
    const pieces: Piece[] = [];
    if (lot.solid && lot.blocks) {
      /* The squares of each length, the last of them counted in. */
      for (const block of lot.blocks) {
        const points = [place(block.x0, block.y0), place(block.x1 + 1, block.y0), place(block.x1 + 1, block.y1 + 1), place(block.x0, block.y1 + 1)];
        pieces.push({ points, centre: { x: (points[0].x + points[2].x) / 2, y: (points[0].y + points[2].y) / 2 } });
      }
    } else if (lot.solid) {
      for (const o of outlines) {
        const centre = centroid(o.outer);
        for (const points of convexPieces(o.outer)) pieces.push({ points, centre });
      }
    }
    layers.push({ color: first.color, slot: first.slot, tier: 0, outlines, template: buildTemplate(outlines, wallBevel(frame)), form: PLAIN, loft: [], pieces, reach: lot.reach, tag: lot.tag });
  }
  for (const bar of bars) {
    const outline = barOutline(bar, frame);
    layers.push({
      color: first.color,
      slot: first.slot,
      tier: 0,
      outlines: [outline],
      template: buildTemplate([outline], wallBevel(frame)),
      form: PLAIN,
      loft: [],
      /* One that stands is something to knock against, as it stood when it was put up. */
      pieces: bar.solid ? [{ points: outline.outer, centre: { x: (outline.outer[0].x + outline.outer[2].x) / 2, y: (outline.outer[0].y + outline.outer[2].y) / 2 } }] : [],
      reach: bar.reach,
      tag: bar.tag,
      bar: [bar.x0, bar.y0, bar.x1, bar.y1],
    });
  }
  return { ...from, id: `${from.id.split("/")[0]}/plan`, layers, form: null, finishes: [], sunk: false, grid: frame.size, plan };
}
