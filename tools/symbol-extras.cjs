/*
 * This is a Symbol, from the twenty-second draft on: the few outlines the page
 * needs besides the ten letters of the phrase. The label ends in .COM, so the
 * serif's full stop and C (its O and M are in glyphs.ts already); and the
 * sticker on the box says .com! in the object's face, the sans leaned as
 * tools/symbol-lean.cjs leans it. Outlines are runs of close points, as there.
 *
 *   node tools/symbol-extras.cjs
 */
const fs = require("fs");
const path = require("path");
const here = path.dirname(__dirname);
const fontkit = require(path.join(here, "node_modules/next/dist/compiled/@next/font/dist/fontkit")).default;

const SANS = { file: "/System/Library/Fonts/Supplemental/Futura.ttc", face: "Futura-Bold" };
const SERIF = { file: "/System/Library/Fonts/Supplemental/BigCaslon.ttf", face: "BigCaslon-Medium" };
const OUT = path.join(here, process.env.OUT || "thisisasymbol/v22/extras.ts");
const LEAN = 11;
const STICKER = ".com!";
const STEP = 6;

function open(spec) {
  const got = fontkit(fs.readFileSync(spec.file));
  const font = got.fonts ? got.fonts.find((f) => f.postscriptName === spec.face) : got;
  if (!font) throw new Error("No face called " + spec.face + " in " + spec.file);
  return font;
}

/** A letter's outlines as close points, y down, in thousandths of an em times `scale`, leaned by `lean` degrees, moved right by `dx`. */
function walk(font, ch, scale, lean, dx) {
  const glyph = font.glyphForCodePoint(ch.codePointAt(0));
  const k = (1000 / font.unitsPerEm) * scale;
  const shear = Math.tan((lean * Math.PI) / 180);
  const to = (x, y) => [(x + y * shear) * k + dx, -y * k];
  const contours = [];
  let pts = null, at = [0, 0];
  const curve = (f, b) => {
    let len = 0, prev = at;
    for (let i = 1; i <= 16; i++) { const p = f(i / 16); len += Math.hypot(p[0] - prev[0], p[1] - prev[1]); prev = p; }
    const n = Math.max(1, Math.ceil(len / STEP));
    for (let i = 1; i <= n; i++) pts.push(f(i / n));
    at = b;
  };
  for (const c of glyph.path.commands) {
    const a = c.args;
    if (c.command === "moveTo") { pts = []; contours.push(pts); at = to(a[0], a[1]); pts.push(at); }
    else if (c.command === "lineTo") { at = to(a[0], a[1]); pts.push(at); }
    else if (c.command === "quadraticCurveTo") {
      const p0 = at, p1 = to(a[0], a[1]), p2 = to(a[2], a[3]);
      curve((t) => { const u = 1 - t; return [u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0], u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1]]; }, p2);
    } else if (c.command === "bezierCurveTo") {
      const p0 = at, p1 = to(a[0], a[1]), p2 = to(a[2], a[3]), p3 = to(a[4], a[5]);
      curve((t) => { const u = 1 - t; return [u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0], u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1]]; }, p3);
    }
  }
  const xs = contours.flat().map((p) => p[0]);
  return { adv: glyph.advanceWidth * k, x0: Math.min(...xs), x1: Math.max(...xs), contours };
}

const num = (v) => String(+v.toFixed(1));
const run = (c) => "[" + c.map((p) => num(p[0]) + "," + num(p[1])).join(",") + "]";

const sans = open(SANS), serif = open(SERIF);
const fit = sans.capHeight / sans.unitsPerEm / (serif.capHeight / serif.unitsPerEm);

const rows = [];
for (const ch of ".C") {
  const g = walk(serif, ch, fit, 0, 0);
  rows.push(`  "${ch}": { adv: ${num(g.adv)}, x0: ${num(g.x0)}, x1: ${num(g.x1)}, outlines: [${g.contours.map(run).join(", ")}] },`);
}

// The sticker's word, set as the font sets it, then moved so the middle of its ink is at 0, 0.
let x = 0;
const all = [];
for (const ch of STICKER) { const g = walk(sans, ch, 1, LEAN, x); all.push(...g.contours); x += g.adv; }
const pts = all.flat();
const x0 = Math.min(...pts.map((p) => p[0])), x1 = Math.max(...pts.map((p) => p[0]));
const y0 = Math.min(...pts.map((p) => p[1])), y1 = Math.max(...pts.map((p) => p[1]));
const mx = (x0 + x1) / 2, my = (y0 + y1) / 2;

fs.writeFileSync(OUT, `/**
 * What the page draws besides the ten letters of the phrase. Made by
 * tools/symbol-extras.cjs; change that, not this. Thousandths of an em, y down.
 *
 * SERIF: the full stop and the C of ${SERIF.face}, at the height of the
 * capitals in glyphs.ts, for the .COM the label ends in.
 *
 * STICKER: "${STICKER}" in ${SANS.face} leaned ${LEAN} degrees, as one drawing with the
 * middle of its ink at 0, 0; \`w\` and \`h\` are the ink's width and height.
 */
export const SERIF: Record<string, { adv: number; x0: number; x1: number; outlines: number[][] }> = {
${rows.join("\n")}
};

export const STICKER: { w: number; h: number; outlines: number[][] } = {
  w: ${num(x1 - x0)},
  h: ${num(y1 - y0)},
  outlines: [${all.map((c) => run(c.map((p) => [p[0] - mx, p[1] - my]))).join(", ")}],
};
`);
console.log(path.relative(here, OUT), Math.round(fs.statSync(OUT).size / 1024) + " KB", "sticker", num(x1 - x0), "x", num(y1 - y0));
