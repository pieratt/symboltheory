import * as THREE from "three";
import { SVGLoader } from "three/addons/loaders/SVGLoader.js";
import { SKETCHES, type Sketch } from "./shapes";

/**
 * A sketch, made ready to be a block. Its outlines are read out of the path
 * data, set in a square one unit a side with its middle at nought and its top
 * up, and every layer of it is given a mesh that can be any depth: flat, it is
 * the sketch as drawn; pulled out, each layer is a prism of its own outline,
 * running the whole way through, so the sketch reads the same from behind.
 *
 * A layer that lies on another is a little deeper than the one it lies on, at
 * both ends, so no two faces ever share a plane and the upper one stands proud
 * like an inlay.
 */

export type P2 = { x: number; y: number };
export type Outline = { outer: P2[]; holes: P2[][] };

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

export type SymbolLayer = {
  color: string;
  /** Which of the sketch's colours this is, counted from the first one drawn. */
  slot: number;
  /** How many layers it lies on. */
  tier: number;
  outlines: Outline[];
  template: LayerTemplate;
};

export type SymbolDef = {
  id: string;
  name: string;
  source: string;
  layers: SymbolLayer[];
  /** The outline again as convex pieces, roughly, for things to knock against. */
  pieces: P2[][];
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

function segmentDistance(p: P2, a: P2, b: P2) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const length = dx * dx + dy * dy;
  const t = length > 0 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / length)) : 0;
  return Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t);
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

const insideOutlines = (p: P2, outlines: Outline[]) =>
  outlines.some((o) => inside(p, o.outer) && !o.holes.some((hole) => inside(p, hole)));

/** A layer's own corners, each drawn in a touch toward the middle of its outline so that a shared edge is not a tie. */
function probes(outlines: Outline[]): P2[] {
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

function buildTemplate(outlines: Outline[]): LayerTemplate {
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
    const rings = [outline.outer, ...outline.holes];
    const drawnIn: P2[][] = [];
    for (const ring of rings) {
      const n = ring.length;
      /* Material is on the left of the way round, so out of it is to the right. */
      const edge = ring.map((p, i) => {
        const q = ring[(i + 1) % n];
        const dx = q.x - p.x;
        const dy = q.y - p.y;
        const length = Math.hypot(dx, dy) || 1;
        return { x: dy / length, y: -dx / length };
      });
      const arriving: P2[] = [];
      const leaving: P2[] = [];
      const within: P2[] = [];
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
        const reach = BEVEL / Math.max(0.35, mx * b.x + my * b.y);
        within.push({ x: ring[i].x - mx * reach, y: ring[i].y - my * reach });
      }
      drawnIn.push(within);
      for (let i = 0; i < n; i += 1) {
        const j = (i + 1) % n;
        const p0 = ring[i];
        const p1 = ring[j];
        const n0 = leaving[i];
        const n1 = arriving[j];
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
    const triangles = THREE.ShapeUtils.triangulateShape(
      drawnIn[0].map((p) => new THREE.Vector2(p.x, p.y)),
      drawnIn.slice(1).map((ring) => ring.map((p) => new THREE.Vector2(p.x, p.y))),
    );
    const near = all.map((p) => add(p, 1, 0, 0, null, 0));
    const far = all.map((p) => add(p, -1, 0, 0, null, 0));
    for (const [a, b, c] of triangles) {
      const [i, j, k] = cross(all[a], all[b], all[c]) > 0 ? [a, b, c] : [a, c, b];
      index.push(near[i], near[j], near[k], far[i], far[k], far[j]);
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

/**
 * Set a layer's corners and normals for a block this deep, the depth being a
 * share of the square's side and either sign: it runs from nought to `depth`.
 */
export function applyDepth(t: LayerTemplate, position: Float32Array, normal: Float32Array, depth: number, tier: number) {
  const low = Math.min(0, depth);
  const high = Math.max(0, depth);
  const deep = high - low;
  /* A thin block has a thin bevel, and none at all when it is flat. */
  const full = Math.min(1, deep / (3 * BEVEL));
  const proud = tier * (TIER_GAP + TIER_STEP * Math.min(1, deep / 0.1));
  const bevel = BEVEL * full;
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
}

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
  const pieces: P2[][] = [];
  drawn.forEach((outlines, at) => {
    const placed: Outline[] = outlines
      .map((o) => ({
        outer: place(o.outer, true),
        holes: o.holes.map((hole) => place(hole, false)).filter((hole) => hole.length >= 3),
      }))
      .filter((o) => o.outer.length >= 3 && Math.abs(area(o.outer)) > 1e-5);
    if (!placed.length) return;
    const colour = sketch.layers[at].fill.toLowerCase();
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
    if (!covered || covered < 0.9) {
      for (const o of placed) pieces.push(...convexPieces(simplify(o.outer, COARSE)));
    }
    layers.push({ color: colour, slot: colours.indexOf(colour), tier, outlines: placed, template: buildTemplate(placed) });
  });
  return { id: sketch.id, name: sketch.name, source: sketch.source, layers, pieces };
}

let built: SymbolDef[] | null = null;

/** Every shape there is, worked out once. Needs a browser: the path data is read with its parser. */
export function symbols(): SymbolDef[] {
  if (!built) built = SKETCHES.map(build).filter((s) => s.layers.length > 0);
  return built;
}
