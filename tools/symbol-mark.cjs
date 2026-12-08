/*
 * This is a Symbol, sixth draft: the label is a sans, and it grows into a mark Ben drew,
 * SYMBOL in outlined block letters on an arch with THIS IS A small under it. This cuts
 * the drawing (thisisasymbol/v6/mark.svg) into its letters, and works out for each which
 * point of the sans's capital becomes which point of the drawn letter, so that the page
 * can draw it anywhere between the two by going part of the way from each point to its
 * partner.
 *
 * A drawn letter of the word is a black band round a white inside. Its outside edge is
 * what the sans's outline turns into, and the holes of a B or an O what the sans's holes
 * turn into. The white inside is kept apart, as it is drawn; the page opens it last.
 *
 * Each outline is walked as a run of close points. The two runs are laid over one
 * square, so that an upright capital and a turned block letter are compared part for
 * part, and paired off in order, round the outline, as near each other and as nearly
 * headed the same way as they can be (a dynamic time warp, tried from every starting
 * point). Last, the pairs that add nothing are dropped.
 *
 * It reads the font with the parser that comes inside Next, so there is nothing to install.
 *
 *   node tools/symbol-mark.cjs
 */
const fs = require("fs");
const path = require("path");
const here = path.dirname(__dirname);
const fontkit = require(path.join(here, "node_modules/next/dist/compiled/@next/font/dist/fontkit")).default;

const SANS = { file: "/System/Library/Fonts/HelveticaNeue.ttc", face: "HelveticaNeue-Bold" };
const MARK = path.join(here, "thisisasymbol/v6/mark.svg");
const OUT = path.join(here, "thisisasymbol/v6/glyphs.ts");
/** What the mark says, in the order the label says it. */
const SLOGAN = "THISISA";
const WORD = "SYMBOL";
/** Thousandths of the sans's em to one unit of the drawing, for the word: its letters come out about as tall as the sans's capitals. */
const UNIT = 13;
/** THIS IS A is this much smaller in the drawing than the word's measure would make it, so its letters too come out as tall as capitals. */
const SMALL = 0.3;

/** How close the points of a walked outline are, in thousandths of an em. */
const STEP = 5;
/** What a turn of a right angle between two paired points costs, against being 100 apart. */
const TURN = Number(process.env.TURN || 1.2);
/** A pair is dropped when leaving it out moves neither outline by more than this. */
const SLACK = 0.2;
/** The side of the square both outlines are laid over for the pairing. */
const SQUARE = Number(process.env.SQUARE ?? 700);

function open(spec) {
  const got = fontkit(fs.readFileSync(spec.file));
  const font = got.fonts ? got.fonts.find((f) => f.postscriptName === spec.face) : got;
  if (!font) throw new Error("No face called " + spec.face + " in " + spec.file);
  return font;
}

/** A letter's outlines as close points, y down, in thousandths of an em times `scale`. */
function walk(font, glyph, scale) {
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

/** The pairs for two outlines of one letter: the best over every place the second could begin. */
function pair(A, B) {
  if (Math.sign(area(A)) !== Math.sign(area(B))) B = B.slice().reverse();
  const tA = headings(A), tB = headings(B);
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
  return pairs.map(([i, j]) => [A[i][0], A[i][1], B[j][0], B[j][1]]);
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

/** The drawing's one path, as closed runs of straight and curved pieces, in its own units, y down. */
function pieces(d) {
  const tokens = d.match(/[a-zA-Z]|-?\d*\.?\d+(?:e-?\d+)?/g);
  const out = [];
  let i = 0, cmd = "", at = [0, 0], start = [0, 0], ctrl = null, run = null;
  const num = () => Number(tokens[i++]);
  while (i < tokens.length) {
    if (/[a-zA-Z]/.test(tokens[i])) cmd = tokens[i++];
    const rel = cmd === cmd.toLowerCase();
    const pt = () => { const x = num(), y = num(); return rel ? [at[0] + x, at[1] + y] : [x, y]; };
    const C = cmd.toUpperCase();
    if (C === "M") { at = pt(); start = at; run = []; out.push(run); cmd = rel ? "l" : "L"; ctrl = null; }
    else if (C === "L") { const p = pt(); run.push(["L", at, p]); at = p; ctrl = null; }
    else if (C === "H") { const x = num(); const p = [rel ? at[0] + x : x, at[1]]; run.push(["L", at, p]); at = p; ctrl = null; }
    else if (C === "V") { const y = num(); const p = [at[0], rel ? at[1] + y : y]; run.push(["L", at, p]); at = p; ctrl = null; }
    else if (C === "C") { const p1 = pt(), p2 = pt(), p3 = pt(); run.push(["C", at, p1, p2, p3]); at = p3; ctrl = p2; }
    else if (C === "S") { const p1 = ctrl ? [2 * at[0] - ctrl[0], 2 * at[1] - ctrl[1]] : at; const p2 = pt(), p3 = pt(); run.push(["C", at, p1, p2, p3]); at = p3; ctrl = p2; }
    else if (C === "Z") { if (Math.hypot(at[0] - start[0], at[1] - start[1]) > 1e-9) run.push(["L", at, start]); at = start; ctrl = null; }
    else throw new Error("The drawing has a " + cmd + ", which this does not read");
  }
  return out;
}

/** A run as close points: moved so `mid` is at 0, then made `by` times larger, the points `STEP` apart after that. */
function walked(run, mid, by) {
  const pts = [];
  const put = (p) => pts.push([(p[0] - mid[0]) * by, (p[1] - mid[1]) * by]);
  for (const piece of run) {
    const f = piece[0] === "L"
      ? (t) => [piece[1][0] + (piece[2][0] - piece[1][0]) * t, piece[1][1] + (piece[2][1] - piece[1][1]) * t]
      : (t) => { const u = 1 - t, [, p0, p1, p2, p3] = piece; return [u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0], u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1]]; };
    let len = 0, prev = f(0);
    for (let i = 1; i <= 16; i++) { const p = f(i / 16); len += Math.hypot(p[0] - prev[0], p[1] - prev[1]); prev = p; }
    const n = Math.max(1, Math.ceil((len * by) / STEP));
    for (let i = 0; i < n; i++) put(f(i / n));
  }
  return pts;
}

const boxOf = (pts) => { const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]); return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; };
const centre = (b) => [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2];
function inside(p, poly) {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if (a[1] > p[1] !== b[1] > p[1] && p[0] < ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1]) + a[0]) hit = !hit;
  }
  return hit;
}

const sans = open(SANS);
const CAP = (sans.capHeight * 1000) / sans.unitsPerEm;
const num = (v) => String(+v.toFixed(1));
const flat = (pts) => pts.map((p) => num(p[0]) + "," + num(p[1])).join(",");
const alone = (c) => thin(c.map((p) => [p[0], p[1], p[0], p[1]])).map((p) => [p[0], p[1]]);

/** Pair two outlines, each laid over one square for the pairing alone, and thin the pairs. */
function both(p, q) {
  const bp = boxOf(p), bq = boxOf(q);
  const sq = (v, b) => [((v[0] - b[0]) / (b[2] - b[0])) * SQUARE, ((v[1] - b[1]) / (b[3] - b[1])) * SQUARE];
  const un = (x, y, b) => [b[0] + (x / SQUARE) * (b[2] - b[0]), b[1] + (y / SQUARE) * (b[3] - b[1])];
  const kept = thin(pair(p.map((v) => sq(v, bp)), q.map((v) => sq(v, bq))).map((v) => [...un(v[0], v[1], bp), ...un(v[2], v[3], bq)]));
  return [kept.map((v) => num(v[0]) + "," + num(v[1])).join(","), kept.map((v) => num(v[2]) + "," + num(v[3])).join(",")];
}

// The drawing, cut up: which run is inside which, and so which runs make a letter.
const svg = fs.readFileSync(MARK, "utf8");
const view = svg.match(/viewBox="([^"]+)"/)[1].split(/\s+/).map(Number);
const runs = pieces(svg.match(/ d="([^"]+)"/)[1]).map((run) => ({ run, poly: walked(run, [0, 0], 1).filter((_, i) => i % 1 === 0) }));
// (walked at the drawing's own size is too coarse for the test below only where a letter is very small; a fifth of a unit is plenty)
for (const r of runs) { r.poly = walked(r.run, [0, 0], 25).map((p) => [p[0] / 25, p[1] / 25]); r.box = boxOf(r.poly); r.area = Math.abs(area(r.poly)); }
for (const r of runs) r.within = runs.filter((o) => o !== r && inside(r.poly[0], o.poly));
const tops = runs.filter((r) => r.within.length === 0);
if (tops.length !== SLOGAN.length + WORD.length) throw new Error("The drawing has " + tops.length + " letters, not " + (SLOGAN.length + WORD.length));
const byArea = tops.slice().sort((a, b) => b.area - a.area);
const across = (a, b) => centre(a.box)[0] - centre(b.box)[0];
const parts = [byArea.slice(WORD.length).sort(across), byArea.slice(0, WORD.length).sort(across)];
const partBox = parts.map((p) => boxOf(p.flatMap((r) => [[r.box[0], r.box[1]], [r.box[2], r.box[3]]])));
const partMid = partBox.map(centre);
const markMid = [view[0] + view[2] / 2, view[1] + view[3] / 2];
const scale = [UNIT / SMALL, UNIT];

const rows = [];
let count = 0;
const row = (ch, part, g, mid, at, outlines, white) => {
  rows.push(`  {\n    ch: "${ch}",\n    part: ${part},\n    adv: ${num(g.adv)},\n    x0: ${num(g.x0)},\n    x1: ${num(g.x1)},\n    mid: [${num(mid[0])}, ${num(mid[1])}],\n    at: [${num(at[0])}, ${num(at[1])}],\n    outlines: [\n${outlines.map((p) => `      [[${p[0]}], [${p[1]}]],`).join("\n")}\n    ],\n    white: [\n${white.map((w) => `      [${w}],`).join("\n")}\n    ],\n  },`);
};

[SLOGAN, WORD].forEach((text, part) => {
  [...text].forEach((ch, n) => {
    const top = parts[part][n];
    const mine = runs.filter((r) => r.within.includes(top));
    const depth = (r) => r.within.length;
    const deepest = Math.max(0, ...mine.map(depth));
    const by = scale[part];
    const c = centre(top.box);
    const g = walk(sans, sans.glyphForCodePoint(ch.codePointAt(0)), 1);
    const A = ordered(g.contours);
    const mid = centre(boxOf(A[0]));
    const off = (pts) => pts.map((p) => [p[0] - mid[0], p[1] - mid[1]]);
    const outlines = [both(off(A[0]), walked(top.run, c, by))];
    // The sans's holes become the innermost of the drawn letter's runs: the holes of its B and O, the eye of its A.
    const holesA = A.slice(1).map(off);
    const holesB = (holesA.length ? mine.filter((r) => depth(r) === deepest) : []).map((r) => walked(r.run, c, by));
    if (holesA.length !== holesB.length) throw new Error(ch + " has " + holesA.length + " holes in the sans and " + holesB.length + " in the drawing");
    const down = (p, q) => middle(p)[1] - middle(q)[1];
    holesA.sort(down); holesB.sort(down);
    holesA.forEach((h, i) => outlines.push(both(h, holesB[i])));
    // What is left is the white inside the band, and the black round each hole within it.
    const white = mine.filter((r) => !(holesA.length && depth(r) === deepest)).map((r) => flat(alone(walked(r.run, c, by))));
    outlines.forEach((o) => (count += o[0].split(",").length / 2));
    row(ch, part, g, mid, [(c[0] - partMid[part][0]) * by, (c[1] - partMid[part][1]) * by], outlines, white);
    console.log(ch, outlines.length, "outlines,", white.length, "of white");
  });
});

// The label's full stop has nothing in the drawing: it closes up to a point by the foot of the L.
{
  const g = walk(sans, sans.glyphForCodePoint(46), 1);
  const A = ordered(g.contours);
  const mid = centre(boxOf(A[0]));
  const t = alone(A[0].map((p) => [p[0] - mid[0], p[1] - mid[1]]));
  const L = parts[1][WORD.length - 1].box;
  const at = [(L[2] + 4 - partMid[1][0]) * UNIT, (L[3] - (L[3] - L[1]) * 0.22 - partMid[1][1]) * UNIT];
  row(".", 1, g, mid, at, [[flat(t), t.map(() => "0,0").join(",")]], []);
}

const out = `/**
 * The letters of THIS IS A SYMBOL. in the order the label says them, each
 * as a sans (${SANS.face}) and as Ben's mark draws it (mark.svg, beside
 * this). Made by tools/symbol-mark.cjs; change that, not this.
 *
 * Lengths are thousandths of the sans's em, y going down. A letter of the
 * word is ${UNIT} of them to one unit of the drawing; a letter of THIS IS A
 * is 1/${SMALL} of that, so that both come out about as tall as capitals,
 * and the page draws THIS IS A that much smaller in the mark (\`MARK.small\`).
 */
export type Letter = {
  ch: string;
  /** 0 for THIS IS A, 1 for SYMBOL and its full stop. */
  part: 0 | 1;
  /** The sans's letter: its width, and where its ink starts and stops, from its origin. */
  adv: number;
  x0: number;
  x1: number;
  /** The middle of the sans's ink, from its origin on the baseline. */
  mid: [number, number];
  /** The middle of the letter in the mark, from the middle of its part. */
  at: [number, number];
  /**
   * Two runs of points, x then y, of one length: the nth point of the sans
   * becomes the nth point of the drawn letter. The first is its outside,
   * the rest its holes. Each run is about the middle of its own letter.
   */
  outlines: [number[], number[]][];
  /** The white inside the drawn letter's black band, and the black round each hole in that white, as the mark has them. */
  white: number[][];
};

/** The height of the sans's capitals. */
export const CAP = ${num(CAP)};

/** The mark: its size, and where the middle of each part is from its own middle, all in the word's measure. */
export const MARK = {
  width: ${num(view[2] * UNIT)},
  height: ${num(view[3] * UNIT)},
  slogan: [${num((partMid[0][0] - markMid[0]) * UNIT)}, ${num((partMid[0][1] - markMid[1]) * UNIT)}] as [number, number],
  word: [${num((partMid[1][0] - markMid[0]) * UNIT)}, ${num((partMid[1][1] - markMid[1]) * UNIT)}] as [number, number],
  small: ${SMALL},
};

export const LETTERS: Letter[] = [
${rows.join("\n")}
];
`;
fs.writeFileSync(OUT, out);
console.log(path.relative(here, OUT) + ":", count, "pairs,", Math.round(out.length / 1024) + " KB");
