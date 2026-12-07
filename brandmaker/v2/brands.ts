import { MARKS, SKETCH_IDS } from "./marks";

/**
 * A brand, as far as the things need one: a mark, a name, a palette, and
 * which of the palette each thing is filled with and marked in.
 *
 * Nothing wears a colour of its own. A thing names two of the palette's
 * colours by number, so a colour changed there changes wherever it is worn;
 * and the mark, where it goes on as it was drawn, reads its colours from the
 * palette the same way (`binds`).
 *
 * Six are set by hand, from pre-brand.com. The rest are worked out from
 * nothing but a sketch (`derive`), which is the point: the same things take
 * whatever geometry they are given.
 */

/** How a name is set where the brand sets it: the shirt, the cover, the phone. */
export type Face = "grotesk" | "caps" | "roman" | "mono";

/** One colour of a palette. Everything else points at it by its place in the list. */
export type Token = { name?: string; hex: string };

/**
 * What one thing wears: the colour it is filled with (or two, running down),
 * the colour it is marked and lettered in, and whether the mark goes on as
 * drawn or in that one ink.
 */
export type Wear = { ground: number | readonly [number, number]; on: number; draw: "ink" | "art" };

/** The things that wear something. The profile has nothing of its own: its banner is the pattern and its face is the icon. */
export type Part = "icon" | "shirt" | "phone" | "cover" | "pattern";

/** How the pattern is paced: how large a mark is (the picture is 1000 across), the room between marks as a share of that, and the turn of the whole. */
export type Rhythm = { size: number; gap: number; angle: number };

export type Brand = {
  id: string;
  /** Which of MARKS it wears. */
  mark: string;
  /** Its name, as a profile gives it. */
  name: string;
  /** The name set large, a line at a time. Without it the mark stands where the name would. */
  lines?: readonly string[];
  /** The name on one line, where that is not simply its lines with a space between. */
  line?: string;
  face: Face;
  weight?: number;
  handle: string;
  /** What it says for itself. */
  says?: string;
  /** Whose it is, where it is not Ben's. */
  by?: string;
  palette: readonly Token[];
  wear: Readonly<Record<Part, Wear>>;
  /** The slide with the bars on it: its ground, and the two colours of the bars. */
  chart: { ground: number; bars: readonly [number, number] };
  rhythm: Rhythm;
  /** Which of the palette each of the mark's own colours reads. */
  binds: readonly number[];
};

const WHITE = "#ffffff";
const BLACK = "#000000";

/* ── Colour ───────────────────────────────────────────────────────────── */

type Rgb = readonly [number, number, number];

export function rgb(hex: string): Rgb {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export const toHex = ([r, g, b]: Rgb) =>
  "#" + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("");

/** How light a colour is, 0 to 1, as the eye has it. */
export function light(hex: string) {
  const [r, g, b] = rgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** White or black, whichever reads on it. Set a little toward white, as a printer would. */
export const over = (hex: string) => (light(hex) > 0.36 ? BLACK : WHITE);

/** How far apart two colours are, as plain distance. */
export const apart = (a: string, b: string) => {
  const [p, q] = [rgb(a), rgb(b)];
  return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
};

const far = (a: string, b: string, by = 70) => apart(a, b) > by;

/** A colour, as against a grey, a black or a white. */
const coloured = (hex: string) => {
  const [r, g, b] = rgb(hex);
  const [top, low] = [Math.max(r, g, b), Math.min(r, g, b)];
  return top > 50 && (top - low) / top > 0.2;
};

/** White, or as good as. */
const blank = (hex: string) => rgb(hex).every((v) => v >= 245);

export const mix = (a: string, b: string, t: number) => {
  const [p, q] = [rgb(a), rgb(b)];
  return toHex([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t]);
};

const nearest = (palette: readonly Token[], hex: string) =>
  palette.reduce((best, token, n) => (apart(token.hex, hex) < apart(palette[best].hex, hex) ? n : best), 0);

/* ── The six from the store ───────────────────────────────────────────── */

const ink = (ground: Wear["ground"], on: number): Wear => ({ ground, on, draw: "ink" });

/** Five marks or so across, rather more than half their size apart, straight. */
const RHYTHM: Rhythm = { size: 128, gap: 0.56, angle: 0 };

function brand(set: Omit<Brand, "binds" | "rhythm"> & { rhythm?: Rhythm }): Brand {
  return { rhythm: RHYTHM, ...set, binds: MARKS[set.mark].slots.map(([hex]) => nearest(set.palette, hex)) };
}

/** The six on pre-brand.com that are still for sale, in the store's order, in the store's colours. */
export const STORE: readonly Brand[] = [
  brand({
    id: "rolling-flowers",
    mark: "rolling-flowers",
    name: "Rolling Flowers",
    lines: ["Rolling", "Flowers"],
    face: "grotesk",
    weight: 500,
    handle: "@rollingflowers_",
    says: "Peace on Earth",
    by: "Joshua Kaplan",
    palette: [
      { name: "Bone", hex: WHITE },
      { name: "Moss", hex: "#182d30" },
      { name: "Wind", hex: "#a2e0e0" },
      { name: "Glade", hex: "#deffb7" },
      { name: "Tree", hex: "#36a977" },
    ],
    wear: { icon: ink(2, 1), shirt: ink(3, 4), phone: ink(1, 2), cover: ink(1, 0), pattern: ink(4, 3) },
    chart: { ground: 0, bars: [1, 4] },
  }),
  brand({
    id: "library",
    mark: "library",
    name: "LibraryFM",
    lines: ["Libra", "ry·fm"],
    line: "Library·fm",
    face: "roman",
    handle: "@libraryfm_",
    says: "Friends with Libraries",
    palette: [
      { name: "White", hex: WHITE },
      { name: "Black", hex: BLACK },
      { name: "Le Guin", hex: "#e6e2dd" },
      { name: "Burroughs", hex: "#c78349" },
      { name: "Steinbeck", hex: "#69654d" },
      { name: "Tidbeck", hex: "#888f8b" },
    ],
    wear: { icon: ink(1, 0), shirt: ink(1, 0), phone: ink(3, 1), cover: ink(1, 0), pattern: ink(2, 1) },
    chart: { ground: 1, bars: [5, 2] },
  }),
  brand({
    id: "good-damn",
    mark: "good-damn",
    name: "Good Damn!",
    lines: ["Good", "Damn"],
    face: "caps",
    handle: "@gooddamn_",
    says: "It’s Not News!",
    palette: [
      { name: "Black", hex: BLACK },
      { name: "White", hex: WHITE },
      { name: "Sky", hex: "#00e1ff" },
      { name: "Blue", hex: "#00b3ff" },
    ],
    wear: { icon: ink(0, 1), shirt: ink(0, 1), phone: ink(1, 0), cover: ink([2, 3], 1), pattern: ink(0, 1) },
    chart: { ground: 1, bars: [2, 3] },
  }),
  brand({
    id: "thanks-bud",
    mark: "thanks-bud",
    name: "Thanks Bud",
    lines: ["Thanks", "Bud"],
    face: "grotesk",
    handle: "@thanks_delivery",
    says: "Send Thanks",
    palette: [
      { name: "Red", hex: "#ff002b" },
      { name: "White", hex: WHITE },
      { name: "Petal", hex: "#ff78e1" },
      { name: "Blush", hex: "#f55696" },
      { name: "Black", hex: BLACK },
    ],
    wear: { icon: ink(0, 1), shirt: ink(0, 1), phone: ink(0, 1), cover: ink(0, 1), pattern: ink(0, 1) },
    chart: { ground: 1, bars: [0, 2] },
  }),
  brand({
    id: "artcorp",
    mark: "artcorp",
    name: "ArtCorp",
    lines: ["ArtCorp"],
    face: "grotesk",
    handle: "@artcorpco",
    says: "New Art Money",
    palette: [
      { name: "Yves", hex: "#181bc5" },
      { name: "White", hex: WHITE },
      { name: "Gray", hex: "#c7c8c9" },
    ],
    wear: { icon: ink(1, 0), shirt: ink(0, 1), phone: ink(0, 1), cover: ink(0, 1), pattern: ink(0, 1) },
    chart: { ground: 1, bars: [0, 2] },
  }),
  brand({
    id: "you-always-look-good",
    mark: "you-always-look-good",
    name: "You Always Look Good",
    lines: ["You Always", "Look Good"],
    face: "grotesk",
    handle: "@yalgxyz",
    says: "yalg.xyz",
    palette: [
      { name: "White", hex: WHITE },
      { name: "Black", hex: BLACK },
      { name: "Gray", hex: "#d1d3d4" },
    ],
    wear: { icon: ink(1, 0), shirt: ink(1, 0), phone: ink(0, 1), cover: ink(1, 0), pattern: ink(1, 0) },
    chart: { ground: 0, bars: [1, 2] },
  }),
];

/* ── A brand from nothing but a sketch ────────────────────────────────── */

/**
 * A brand worked out from a sketch alone. Its heaviest colour is the
 * brand's; the next one that is not the same is the second. Whatever is
 * filled with the brand's colour takes the mark in one ink, and a mark of
 * several colours is shown as drawn wherever the ground is plain.
 *
 * Its palette is those colours, what reads on them, and every other colour
 * the sketch is drawn in, so the drawing itself can be repainted from it.
 */
export function derive(id: string): Brand {
  const mark = MARKS[id];
  const own = mark.slots.map(([hex]) => hex);
  const made = own.filter((hex) => !blank(hex));
  const tints = made.filter(coloured);
  const several = mark.shaded || made.length > 1;

  const first = tints[0] ?? made[0] ?? BLACK;
  const on = over(first);
  const second = tints.find((hex) => far(hex, first)) ?? (tints.length ? mix(first, WHITE, 0.62) : "#c8c8c8");
  // As drawn, it goes on white unless it is too pale to be seen there.
  const faint = made.length > 0 && made.every((hex) => light(hex) > 0.55);
  const paper = faint ? BLACK : WHITE;

  const palette: Token[] = [];
  /** Where a colour is in the palette, put there if it is not. */
  const at = (hex: string) => {
    const n = palette.findIndex((token) => !far(token.hex, hex, 12));
    return n < 0 ? palette.push({ hex }) - 1 : n;
  };
  const [a, b, c] = [at(first), at(on), at(second)];
  own.forEach(at);
  const [p, q, w] = [at(paper), at(over(paper)), at(WHITE)];

  const full: Wear = { ground: a, on: b, draw: "ink" };
  const plain: Wear = several ? { ground: p, on: q, draw: "art" } : full;

  return {
    id,
    mark: id,
    name: id.toUpperCase(),
    face: "mono",
    handle: `@${id}`,
    palette,
    wear: { icon: plain, shirt: full, phone: plain, cover: full, pattern: full },
    chart: { ground: w, bars: [a, c] },
    rhythm: RHYTHM,
    binds: own.map((hex) => nearest(palette, hex)),
  };
}

/** The sketches that were never a brand. */
export const SKETCHES: readonly Brand[] = SKETCH_IDS.map(derive);

/** Twenty: five across and four down. */
export const BRANDS: readonly Brand[] = [...STORE, ...SKETCHES];
