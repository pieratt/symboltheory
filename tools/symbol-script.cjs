/*
 * This is a Symbol, fourth draft: the label is a sans, and its last word becomes a
 * script as it grows, the kind a ball club has across its shirts. This cuts the letters
 * out of both faces, as they are on a Mac, and works out for every letter of SYMBOL
 * which point of the sans capital becomes which point of the script's letter, so that
 * the page can draw it anywhere between the two by going part of the way from each
 * point to its partner. THIS IS A stays the sans, and is here as the sans alone.
 *
 * The script's letters are taken as it writes the word, joined up, and not one by one.
 * A letter's outline is walked as a run of close points in each face. The two runs are
 * then paired off in order, round the outline, so that the pairs are as near each other
 * and as nearly headed the same way as they can be (a dynamic time warp, tried from
 * every starting point). Last, the pairs that add nothing are dropped. A hole that only
 * one of the two has (the top of the B, the loop of the l) is kept apart: the page
 * paints it over the letter, closing or opening.
 *
 * It reads the fonts with the parser that comes inside Next, so there is nothing to install.
 *
 *   node tools/symbol-script.cjs
 */
const fs = require("fs");
const path = require("path");
const here = path.dirname(__dirname);
const fontkit = require(path.join(here, "node_modules/next/dist/compiled/@next/font/dist/fontkit")).default;

const SANS = { file: "/System/Library/Fonts/HelveticaNeue.ttc", face: "HelveticaNeue-Bold" };
const SCRIPT = { file: "/System/Library/Fonts/Supplemental/SignPainter.ttc", face: "SignPainter-HouseScript" };
const OUT = path.join(here, "thisisasymbol/v4/glyphs.ts");
/** The letters that stay the sans, and the word that becomes the script. */
const PLAIN = "THIA";
const WORD = "SYMBOL.";
const WRITTEN = "Symbol.";
/** How many of the sans's ems one em of the script is: its small letters come out about as tall as the sans's capitals and a fifth. */
const FIT = Number(process.env.FIT || 1.7);

/** How close the points of a walked outline are, in thousandths of an em. */
const STEP = 5;
/** What a turn of a right angle between two paired points costs, against being 100 apart. */
const TURN = Number(process.env.TURN || 1.2);
/** A pair is dropped when leaving it out moves neither outline by more than this. */
const SLACK = 0.2;
/** The side of the square both outlines are laid over for the pairing; 0 pairs them as they stand. */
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

const sans = open(SANS);
const script = open(SCRIPT);
const CAP = (sans.capHeight * 1000) / sans.unitsPerEm;
const num = (v) => String(+v.toFixed(1));
const flat = (pts) => pts.map((p) => num(p[0]) + "," + num(p[1])).join(",");

/** Thin one outline alone, by the same rule. */
const alone = (c) => thin(c.map((p) => [p[0], p[1], p[0], p[1]])).map((p) => [p[0], p[1]]);

const rows = [];
const row = (ch, adv, x0, x1, outlines, holes) =>
  rows.push(
    `  "${ch}": {\n    adv: [${adv.map(num)}],\n    x0: [${x0.map(num)}],\n    x1: [${x1.map(num)}],\n    outlines: [\n${outlines.map((p) => `      [[${p[0]}], [${p[1]}]],`).join("\n")}\n    ],\n    holes: [\n${holes.map((h) => `      { from: [${h.from}], to: [${h.to}], over: [${h.over}] },`).join("\n")}\n    ],\n  },`,
  );

for (const ch of PLAIN) {
  const a = walk(sans, sans.glyphForCodePoint(ch.codePointAt(0)), 1);
  const outlines = ordered(a.contours).map((c) => { const s = flat(alone(c)); return [s, s]; });
  row(ch, [a.adv, a.adv], [a.x0, a.x0], [a.x1, a.x1], outlines, []);
  console.log(ch, outlines.length, "outlines, the sans alone");
}

// The word as the script writes it. A letter the script would tie to the next (its "ol") is asked for untied, so each stays its own.
const run = script.layout(WRITTEN, { liga: false, dlig: false, clig: false });
if (run.glyphs.length !== WORD.length) throw new Error("The script wrote " + run.glyphs.map((g) => g.name).join(" ") + ", not a letter for a letter");
const k = (1000 / script.unitsPerEm) * FIT;
[...WORD].forEach((ch, n) => {
  const a = walk(sans, sans.glyphForCodePoint(ch.codePointAt(0)), 1);
  const b = walk(script, run.glyphs[n], FIT);
  b.adv = run.positions[n].xAdvance * k;
  const A = ordered(a.contours), B = ordered(b.contours);
  // For the pairing, each letter is set on the middle of its own ink.
  const ca = (a.x0 + a.x1) / 2, cb = (b.x0 + b.x1) / 2;
  const both = (p, q) => {
    // For the pairing alone, each outline is laid over one square, so a tall thin letter and a short wide one are compared part for part.
    const box = (c) => { const xs = c.map((v) => v[0]), ys = c.map((v) => v[1]); return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; };
    const bp = box(p), bq = box(q);
    const sq = (v, b) => [((v[0] - b[0]) / (b[2] - b[0])) * SQUARE, ((v[1] - b[1]) / (b[3] - b[1])) * SQUARE];
    const un = (x, y, b) => [b[0] + (x / SQUARE) * (b[2] - b[0]), b[1] + (y / SQUARE) * (b[3] - b[1])];
    const got = SQUARE
      ? pair(p.map((v) => sq(v, bp)), q.map((v) => sq(v, bq))).map((v) => [...un(v[0], v[1], bp), ...un(v[2], v[3], bq)])
      : pair(p.map((v) => [v[0] - ca, v[1]]), q.map((v) => [v[0] - cb, v[1]])).map((v) => [v[0] + ca, v[1], v[2] + cb, v[3]]);
    const kept = thin(got);
    return [kept.map((v) => num(v[0]) + "," + num(v[1])).join(","), kept.map((v) => num(v[2]) + "," + num(v[3])).join(",")];
  };
  const outlines = [both(A[0], B[0])];
  // Holes go with the nearest hole of the other face, as far as there are two; the rest close or open by themselves.
  const ha = A.slice(1), hb = B.slice(1), holes = [];
  while (ha.length && hb.length) {
    let best = Infinity, at = [0, 0];
    ha.forEach((p, i) => hb.forEach((q, j) => {
      const mp = middle(p), mq = middle(q);
      const d = Math.hypot(mp[0] - ca - (mq[0] - cb), mp[1] / CAP - mq[1] / (CAP * 1.2));
      if (d < best) { best = d; at = [i, j]; }
    }));
    outlines.push(both(ha[at[0]], hb[at[1]]));
    ha.splice(at[0], 1); hb.splice(at[1], 1);
  }
  const still = (c, mid) => c.map(() => num(mid[0]) + "," + num(mid[1])).join(",");
  for (const c of ha) { const t = alone(c); holes.push({ from: flat(t), to: still(t, middle(c)), over: [0, 0.4] }); }
  for (const c of hb) { const t = alone(c); holes.push({ from: still(t, middle(c)), to: flat(t), over: [0.6, 1] }); }
  row(ch, [a.adv, b.adv], [a.x0, b.x0], [a.x1, b.x1], outlines, holes);
  console.log(ch, "to", run.glyphs[n].name, outlines.length, "outlines,", holes.length, "holes apart, script adv", num(b.adv));
});

const out = `/**
 * The letters of THIS IS A SYMBOL. Those of THIS IS A are a sans alone
 * (${SANS.face}). Those of SYMBOL, and its full stop, are each that sans
 * and a script (${SCRIPT.face}, ${FIT} of the sans's ems to its one), as the
 * script writes the word. Made by tools/symbol-script.cjs; change that, not this.
 *
 * Everything is in thousandths of the sans's em, with y going down and the
 * baseline at 0. Where there are two numbers, the first is the sans's and
 * the second the script's. An outline is two runs of points, x then y, of
 * one length: the nth point of the sans becomes the nth point of the script.
 * A hole is one that only one face has, painted over the letter in the
 * page's colour: it goes \`from\` one run \`to\` the other \`over\` that
 * stretch of the change.
 */
export type Glyph = {
  /** The letter's width as each font sets it. */
  adv: [number, number];
  /** Where its ink starts and stops. */
  x0: [number, number];
  x1: [number, number];
  outlines: [number[], number[]][];
  holes: { from: number[]; to: number[]; over: [number, number] }[];
};

/** The height of the sans's capitals. */
export const CAP = ${num(CAP)};

export const GLYPHS: Record<string, Glyph> = {
${rows.join("\n")}
};
`;
fs.writeFileSync(OUT, out);
console.log("wrote", OUT, (out.length / 1024).toFixed(0) + " KB");
