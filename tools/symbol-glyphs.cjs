/*
 * This is a Symbol is set in ten capitals, and the page draws them itself so that every
 * space between them can be set by hand. This cuts the ten out of Helvetica Neue, as it
 * is on a Mac, and writes them to thisisasymbol/v1/glyphs.ts as outlines, each with its
 * width and where its ink starts and stops. It reads the font with the parser that comes
 * inside Next, so there is nothing to install.
 *
 *   node tools/symbol-glyphs.cjs                       (Helvetica Neue Bold)
 *   node tools/symbol-glyphs.cjs HelveticaNeue-Medium
 */
const fs = require("fs");
const path = require("path");
const here = path.dirname(__dirname);
const fontkit = require(path.join(here, "node_modules/next/dist/compiled/@next/font/dist/fontkit")).default;

const FILE = "/System/Library/Fonts/HelveticaNeue.ttc";
const FACE = process.argv[2] || "HelveticaNeue-Bold";
const LETTERS = "THISAYMBOL";
const DRAW = { moveTo: "M", lineTo: "L", quadraticCurveTo: "Q", bezierCurveTo: "C", closePath: "Z" };

const font = fontkit(fs.readFileSync(FILE)).fonts.find((f) => f.postscriptName === FACE);
if (!font) throw new Error("No face called " + FACE + " in " + FILE);

const round = (v) => +v.toFixed(1);
const rows = [];
for (const ch of LETTERS) {
  const glyph = font.glyphForCodePoint(ch.codePointAt(0));
  // The font's y goes up; the page's goes down.
  const d = glyph.path.commands.map((c) => DRAW[c.command] + c.args.map((v, i) => round(i % 2 ? -v : v)).join(" ")).join("");
  const box = glyph.bbox;
  rows.push(`  ${ch}: { adv: ${glyph.advanceWidth}, x0: ${round(box.minX)}, x1: ${round(box.maxX)}, d: "${d}" },`);
}

const out = `/**
 * The ten capitals of THIS IS A SYMBOL, as outlines: ${FACE}.
 * Made by tools/symbol-glyphs.cjs; change that, not this.
 *
 * Everything is in thousandths of an em, with y going down and the baseline
 * at 0. \`adv\` is the letter's width as the font sets it, and \`x0\` and \`x1\`
 * are where its ink starts and stops.
 */
export type Glyph = { adv: number; x0: number; x1: number; d: string };

/** The height of a capital. */
export const CAP = ${font.capHeight};

/** How far a round letter goes past the baseline and the cap line. */
export const OVER = ${Math.round(-font.glyphForCodePoint(79).bbox.minY)};

export const GLYPHS: Record<string, Glyph> = {
${rows.join("\n")}
};
`;
fs.writeFileSync(path.join(here, "thisisasymbol/v1/glyphs.ts"), out);
console.log("thisisasymbol/v1/glyphs.ts:", FACE);
