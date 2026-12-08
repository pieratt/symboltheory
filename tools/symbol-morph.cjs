/*
 * This is a Symbol: the phrase is a sans as the label and a serif as the object, and
 * one turns into the other as it grows. (The second, third and fifth drafts set it in
 * capitals, the seventh in small letters, the eighth in both with three stops and the
 * ninth in both without, and their glyphs.ts were made by this as it then was. In the
 * tenth the label is small letters and the object capitals, which is what this makes
 * now. The eleventh is capitals again and draws a copy of the second's file.) This cuts the ten letters out of both faces, as they are on a Mac, the small
 * ones out of the sans and the capitals out of the serif, and works out for every
 * letter which point of the small sans letter becomes which point of the serif
 * capital, so that the page can draw any letter anywhere between the two by going part
 * of the way from each point to its partner.
 *
 * A letter's outline is walked as a run of close points in each face. The two runs are
 * then paired off in order, round the outline, so that the pairs are as near each other
 * and as nearly headed the same way as they can be (a dynamic time warp, tried from
 * every starting point). A corner of the sans may take a whole serif to itself, which
 * is how a serif comes out of a corner. Last, the pairs that add nothing are dropped.
 *
 * A small letter and its capital need not have as many outlines as each other. Each
 * outline is paired with the nearest of its own kind, an outside with an outside and a
 * hole with a hole. One left over in the sans (the dot of the i) closes to a point in
 * the ink of the capital; one left over in the serif (the upper hole of the B) opens
 * from a point in the ink of the small letter.
 *
 * It reads the fonts with the parser that comes inside Next, so there is nothing to install.
 *
 *   node tools/symbol-morph.cjs
 */
const fs = require("fs");
const path = require("path");
const here = path.dirname(__dirname);
const fontkit = require(path.join(here, "node_modules/next/dist/compiled/@next/font/dist/fontkit")).default;

const SANS = { file: "/System/Library/Fonts/HelveticaNeue.ttc", face: "HelveticaNeue-Bold" };
const SERIF = { file: "/System/Library/Fonts/Supplemental/BigCaslon.ttf", face: "BigCaslon-Medium" };
const OUT = path.join(here, "thisisasymbol/v10/glyphs.ts");
const LETTERS = "thisaymbol";
/** The letters whose small form is fitted to the frame of the capital before the two are paired. */
const FRAMED = process.env.FRAMED === undefined ? "thisaymbol" : process.env.FRAMED;

/** How close the points of a walked outline are, in thousandths of an em. */
const STEP = 5;
/** What a turn of a right angle between two paired points costs, against being 100 apart. */
const TURN = Number(process.env.TURN || 1.2);
/** A pair is dropped when leaving it out moves neither outline by more than this. */
const SLACK = 0.2;

function open(spec) {
  const got = fontkit(fs.readFileSync(spec.file));
  const font = got.fonts ? got.fonts.find((f) => f.postscriptName === spec.face) : got;
  if (!font) throw new Error("No face called " + spec.face + " in " + spec.file);
  return font;
}

/** A letter's outlines as close points, y down, in thousandths of an em times `scale`. */
function walk(font, ch, scale) {
  const glyph = font.glyphForCodePoint(ch.codePointAt(0));
  const k = (1000 / font.unitsPerEm) * scale;
  const contours = [];
  let pts = null;
  let at = [0, 0];
  const to = (x, y) => [x * k, -y * k];
  const line = (b) => {
    const n = Math.max(1, Math.ceil(Math.hypot(b[0] - at[0], b[1] - at[1]) / STEP));
    for (let i = 1; i <= n; i++) pts.push([at[0] + ((b[0] - at[0]) * i) / n, at[1] + ((b[1] - at[1]) * i) / n]);
    at = b;
  };
  const curve = (f, b) => {
    // Its length, roughly, then points at even steps along it.
    let len = 0;
    let prev = at;
    for (let i = 1; i <= 16; i++) {
      const p = f(i / 16);
      len += Math.hypot(p[0] - prev[0], p[1] - prev[1]);
      prev = p;
    }
    const n = Math.max(2, Math.ceil(len / STEP));
    for (let i = 1; i <= n; i++) pts.push(f(i / n));
    at = b;
  };
  for (const c of glyph.path.commands) {
    const a = c.args;
    if (c.command === "moveTo") {
      pts = [];
      contours.push(pts);
      at = to(a[0], a[1]);
      pts.push(at);
    } else if (c.command === "lineTo") line(to(a[0], a[1]));
    else if (c.command === "quadraticCurveTo") {
      const p0 = at, p1 = to(a[0], a[1]), p2 = to(a[2], a[3]);
      curve((t) => { const u = 1 - t; return [u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0], u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1]]; }, p2);
    } else if (c.command === "bezierCurveTo") {
      const p0 = at, p1 = to(a[0], a[1]), p2 = to(a[2], a[3]), p3 = to(a[4], a[5]);
      curve((t) => { const u = 1 - t; return [u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0], u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1]]; }, p3);
    }
  }
  const box = glyph.bbox;
  return {
    adv: glyph.advanceWidth * k,
    x0: box.minX * k,
    x1: box.maxX * k,
    contours: contours.map((c) => {
      // No point twice running, and the last is not the first again.
      const out = [];
      for (const p of c) if (!out.length || Math.hypot(p[0] - out[out.length - 1][0], p[1] - out[out.length - 1][1]) > 1e-6) out.push(p);
      if (out.length > 1 && Math.hypot(out[0][0] - out[out.length - 1][0], out[0][1] - out[out.length - 1][1]) < 1e-6) out.pop();
      return out;
    }),
  };
}

function area(c) {
  let a = 0;
  for (let i = 0; i < c.length; i++) {
    const p = c[i], q = c[(i + 1) % c.length];
    a += p[0] * q[1] - q[0] * p[1];
  }
  return a / 2;
}

function middle(c) {
  let x = 0, y = 0;
  for (const p of c) { x += p[0]; y += p[1]; }
  return [x / c.length, y / c.length];
}

/** Largest first (the outside), then the holes from the top down. */
function ordered(contours) {
  const by = contours.slice().sort((a, b) => Math.abs(area(b)) - Math.abs(area(a)));
  return [by[0], ...by.slice(1).sort((a, b) => middle(a)[1] - middle(b)[1])];
}

function headings(c) {
  const n = c.length;
  return c.map((_, i) => {
    const a = c[(i - 1 + n) % n], b = c[(i + 1) % n];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
  });
}

/** Pair two closed runs off in order, the second begun at `shift`. Gives the cost, and the pairs if asked. */
function warp(A, tA, B, tB, shift, want) {
  const n = A.length, m = B.length;
  const W = m + 1;
  const cost = new Float64Array((n + 1) * W);
  const from = want ? new Uint8Array((n + 1) * W) : null;
  for (let i = 0; i <= n; i++) {
    const a = A[i % n], ta = tA[i % n];
    for (let j = 0; j <= m; j++) {
      const jj = (j + shift) % m;
      const b = B[jj], tb = tB[jj];
      const dx = (a[0] - b[0]) / 100, dy = (a[1] - b[1]) / 100;
      const here = dx * dx + dy * dy + TURN * (1 - (ta[0] * tb[0] + ta[1] * tb[1]));
      let best = 0, step = 0;
      if (i || j) {
        best = Infinity;
        if (i && j && cost[(i - 1) * W + j - 1] < best) { best = cost[(i - 1) * W + j - 1]; step = 1; }
        if (i && cost[(i - 1) * W + j] < best) { best = cost[(i - 1) * W + j]; step = 2; }
        if (j && cost[i * W + j - 1] < best) { best = cost[i * W + j - 1]; step = 3; }
      }
      cost[i * W + j] = best + here;
      if (from) from[i * W + j] = step;
    }
  }
  if (!want) return { cost: cost[n * W + m] };
  const pairs = [];
  let i = n, j = m;
  while (i || j) {
    pairs.push([i % n, (j + shift) % m]);
    const s = from[i * W + j];
    if (s === 1) { i--; j--; } else if (s === 2) i--; else j--;
  }
  pairs.reverse();
  return { cost: cost[n * W + m], pairs };
}

/**
 * The pairs for two outlines of one letter: the best over every place the second could
 * begin. `near` is the first again, point for point, as it is to be judged for nearness.
 */
function pair(A, B, near) {
  if (Math.sign(area(A)) !== Math.sign(area(B))) B = B.slice().reverse();
  const tA = headings(A), tB = headings(B);
  const out = A;
  A = near || A;
  // Begin the first where it turns most sharply, so the seam is at a corner.
  let best = { cost: Infinity }, bestShift = 0;
  const coarse = Math.max(1, Math.round(B.length / 48));
  for (let s = 0; s < B.length; s += coarse) {
    const got = warp(A, tA, B, tB, s, false);
    if (got.cost < best.cost) { best = got; bestShift = s; }
  }
  for (let s = bestShift - coarse; s <= bestShift + coarse; s++) {
    const ss = ((s % B.length) + B.length) % B.length;
    const got = warp(A, tA, B, tB, ss, false);
    if (got.cost < best.cost) { best = got; bestShift = ss; }
  }
  const { pairs } = warp(A, tA, B, tB, bestShift, true);
  return pairs.map(([i, j]) => [out[i][0], out[i][1], B[j][0], B[j][1]]);
}

/** Drop the pairs that both outlines can do without (Douglas and Peucker's way, on a closed run of pairs). */
function thin(pairs) {
  const far = (p, a, b) => {
    // How far p is from the line a to b, in each outline, taking the same share of the way along both.
    let t = 0;
    const len = (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2 + (b[2] - a[2]) ** 2 + (b[3] - a[3]) ** 2;
    if (len > 0) t = ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1]) + (p[2] - a[2]) * (b[2] - a[2]) + (p[3] - a[3]) * (b[3] - a[3])) / len;
    t = Math.min(1, Math.max(0, t));
    const d1 = Math.hypot(p[0] - (a[0] + t * (b[0] - a[0])), p[1] - (a[1] + t * (b[1] - a[1])));
    const d2 = Math.hypot(p[2] - (a[2] + t * (b[2] - a[2])), p[3] - (a[3] + t * (b[3] - a[3])));
    return Math.max(d1, d2);
  };
  const keep = new Uint8Array(pairs.length + 1);
  const run = pairs.concat([pairs[0]]);
  // Hold on to the two pairs farthest apart, so the closed run has two ends to work between.
  let apart = 0, other = 0;
  for (let i = 1; i < pairs.length; i++) {
    const d = Math.hypot(pairs[i][0] - pairs[0][0], pairs[i][1] - pairs[0][1]);
    if (d > apart) { apart = d; other = i; }
  }
  keep[0] = keep[other] = keep[pairs.length] = 1;
  const stack = [[0, other], [other, pairs.length]];
  while (stack.length) {
    const [a, b] = stack.pop();
    let worst = 0, at = -1;
    for (let i = a + 1; i < b; i++) {
      const d = far(run[i], run[a], run[b]);
      if (d > worst) { worst = d; at = i; }
    }
    if (worst > SLACK) { keep[at] = 1; stack.push([a, at], [at, b]); }
  }
  return pairs.filter((_, i) => keep[i]);
}

/** Is the point within the closed run? */
function within(p, c) {
  let odd = false;
  for (let i = 0, j = c.length - 1; i < c.length; j = i++) {
    const a = c[i], b = c[j];
    if (a[1] > p[1] !== b[1] > p[1] && p[0] < ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1]) + a[0]) odd = !odd;
  }
  return odd;
}

/** A point in the ink of a letter, as near `p` as there is one. */
function inked(p, outers, holes) {
  const ink = (q) => outers.some((c) => within(q, c)) && !holes.some((c) => within(q, c));
  if (ink(p)) return p;
  let near = null, d = Infinity;
  for (const c of outers.concat(holes)) {
    for (const q of c) {
      const dd = Math.hypot(q[0] - p[0], q[1] - p[1]);
      if (dd < d) { d = dd; near = q; }
    }
  }
  // A little past the nearest edge, on into the ink.
  for (const step of [24, 14, 8, 36, 4]) {
    const q = [near[0] + ((near[0] - p[0]) / d) * step, near[1] + ((near[1] - p[1]) / d) * step];
    if (ink(q)) return q;
  }
  return near;
}

/** Pair each of the first with the nearest of the second, nearest pairs first. What is left over of either comes back too. */
function match(As, Bs) {
  const a = As.slice(), b = Bs.slice(), pairs = [];
  while (a.length && b.length) {
    let best = Infinity, at = [0, 0];
    a.forEach((x, i) => b.forEach((y, j) => {
      const mx = middle(x), my = middle(y), d = Math.hypot(mx[0] - my[0], mx[1] - my[1]);
      if (d < best) { best = d; at = [i, j]; }
    }));
    pairs.push([a.splice(at[0], 1)[0], b.splice(at[1], 1)[0]]);
  }
  return { pairs, overA: a, overB: b };
}

const sans = open(SANS);
const serif = open(SERIF);
// The serif's capitals at the height of the sans's.
const X = (sans.xHeight * 1000) / sans.unitsPerEm;
const CAP = (sans.capHeight * 1000) / sans.unitsPerEm;
const fit = CAP / ((serif.capHeight * 1000) / serif.unitsPerEm);
let up = 0, down = 0;
const num = (v) => String(+v.toFixed(1));

const rows = [];
let count = 0;
for (const ch of LETTERS) {
  const a = walk(sans, ch, 1), b = walk(serif, ch.toUpperCase(), fit);
  for (const p of [...a.contours.flat(), ...b.contours.flat()]) { up = Math.max(up, -p[1]); down = Math.max(down, p[1]); }
  // For the pairing, each letter is set on the middle of its own ink.
  const ca = (a.x0 + a.x1) / 2, cb = (b.x0 + b.x1) / 2;
  const A = ordered(a.contours).map((c) => c.map((p) => [p[0] - ca, p[1]]));
  const B = ordered(b.contours).map((c) => c.map((p) => [p[0] - cb, p[1]]));
  const split = (list) => {
    const way = Math.sign(area(list[0]));
    return { outers: list.filter((c) => Math.sign(area(c)) === way), holes: list.filter((c) => Math.sign(area(c)) !== way) };
  };
  const sa = split(A), sb = split(B);
  // A small letter is judged against its capital as if it filled the capital's frame: the bar of the t is then near the bar of the T.
  const frame = (list) => {
    const pts = list.flat();
    const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
    return { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
  };
  const fa = frame(A), fb = frame(B);
  const framed = (c) => (FRAMED.includes(ch) ? c.map((p) => [fb.x + ((p[0] - fa.x) / fa.w) * fb.w, fb.y + ((p[1] - fa.y) / fa.h) * fb.h]) : undefined);
  const got = [];
  for (const kind of ["outers", "holes"]) {
    const m = match(sa[kind], sb[kind]);
    for (const [x, y] of m.pairs) got.push({ hole: kind === "holes", pairs: thin(pair(x, y, framed(x))) });
    for (const x of m.overA) {
      const q = inked(middle(x), sb.outers, sb.holes);
      got.push({ hole: kind === "holes", pairs: thin(x.map((p) => [p[0], p[1], q[0], q[1]])) });
    }
    for (const y of m.overB) {
      const q = inked(middle(y), sa.outers, sa.holes);
      got.push({ hole: kind === "holes", pairs: thin(y.map((p) => [q[0], q[1], p[0], p[1]])) });
    }
  }
  // Does a hole ever stand outside the letter on the way? (The page draws the holes in white over the ink, so it does no harm.)
  let out = 0;
  for (let m = 0.05; m < 1; m += 0.05) {
    const at = (o) => o.pairs.map((p) => [p[0] + (p[2] - p[0]) * m, p[1] + (p[3] - p[1]) * m]);
    const outers = got.filter((o) => !o.hole).map(at);
    for (const o of got.filter((o) => o.hole)) for (const p of at(o)) if (!outers.some((c) => within(p, c))) out++;
  }
  const parts = got.map((o) => {
    count += o.pairs.length;
    return { a: o.pairs.map((p) => num(p[0] + ca) + "," + num(p[1])).join(","), b: o.pairs.map((p) => num(p[2] + cb) + "," + num(p[3])).join(",") };
  });
  rows.push(`  "${ch}": {\n    adv: [${num(a.adv)}, ${num(b.adv)}],\n    x0: [${num(a.x0)}, ${num(b.x0)}],\n    x1: [${num(a.x1)}, ${num(b.x1)}],\n    outers: ${got.filter((o) => !o.hole).length},\n    outlines: [\n${parts.map((p) => `      [[${p.a}], [${p.b}]],`).join("\n")}\n    ],\n  },`);
  console.log(ch, a.contours.length, "to", b.contours.length, "outlines", out ? "(hole points outside on the way: " + out + ")" : "");
}

const out = `/**
 * The ten letters of "this is a symbol", each as a small letter of a sans and as a
 * capital of a serif:
 * ${SANS.face} and ${SERIF.face}, the serif's capitals brought to the
 * height of the sans's. Made by tools/symbol-morph.cjs; change that, not this.
 *
 * Everything is in thousandths of an em, with y going down and the baseline
 * at 0. Where there are two numbers, the first is the sans's and the second
 * the serif's. An outline is two runs of points, x then y, of one length:
 * the nth point of the sans becomes the nth point of the serif. An outline
 * that only one of the two has is a single point in the other. On the way
 * from the one to the other a hole may stand partly outside its letter, so
 * the holes are to be drawn in white over the ink, not cut out of it.
 */
export type Glyph = {
  /** The letter's width as each font sets it. */
  adv: [number, number];
  /** Where its ink starts and stops. */
  x0: [number, number];
  x1: [number, number];
  /** How many of its outlines are outsides. They come first; the rest are holes. */
  outers: number;
  outlines: [number[], number[]][];
};

/** The height of a small letter of the sans with nothing standing up from it, an x. */
export const X = ${num(X)};

/** The height of the capitals, the same in both faces. */
export const CAP = ${num(CAP)};

/** How far the tallest letter stands over the baseline, and how far the y hangs under it, in either face. */
export const UP = ${num(up)};
export const DOWN = ${num(down)};

export const GLYPHS: Record<string, Glyph> = {
${rows.join("\n")}
};
`;
fs.writeFileSync(OUT, out);
console.log(path.relative(here, OUT) + ":", count, "pairs,", Math.round(out.length / 1024) + " KB");
