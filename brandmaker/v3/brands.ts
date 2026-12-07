import { MARKS } from "./marks";

/**
 * A brand, as far as the things need one: a mark, a name, a palette, and
 * which of the palette each thing is filled with and marked in.
 *
 * Nothing wears a colour of its own. A thing names two of the palette's
 * colours by number, so a colour changed there changes wherever it is worn;
 * and the mark, where it goes on as it was drawn, reads its colours from the
 * palette the same way (`binds`).
 *
 * All twenty-four are real and set by hand: twelve from the portfolio at
 * pieratt.com, then the twelve on pre-brand.com, seven of them for sale.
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
  /** Where it is found: its handle, or its address where the portfolio gives only that. */
  handle?: string;
  /** What it says for itself. */
  says?: string;
  /** Who else made it, where it is not Ben's alone, as it is to be read after its name. */
  by?: string;
  /** Whether it is for sale on pre-brand.com. */
  sale?: boolean;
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

export const mix = (a: string, b: string, t: number) => {
  const [p, q] = [rgb(a), rgb(b)];
  return toHex([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t]);
};

const nearest = (palette: readonly Token[], hex: string) =>
  palette.reduce((best, token, n) => (apart(token.hex, hex) < apart(palette[best].hex, hex) ? n : best), 0);

/* ── Setting one ──────────────────────────────────────────────────────── */

const ink = (ground: Wear["ground"], on: number): Wear => ({ ground, on, draw: "ink" });
/** The mark as it was drawn, on that ground; the second colour is what the name is lettered in. */
const art = (ground: Wear["ground"], on: number): Wear => ({ ground, on, draw: "art" });

const White: Token = { name: "White", hex: WHITE };
const Black: Token = { name: "Black", hex: BLACK };

/** Five marks or so across, rather more than half their size apart, straight. */
const RHYTHM: Rhythm = { size: 128, gap: 0.56, angle: 0 };

/** Each of the mark's own colours reads the nearest colour of the palette, unless the brand says which. */
function brand(set: Omit<Brand, "binds" | "rhythm"> & { rhythm?: Rhythm; binds?: readonly number[] }): Brand {
  return { rhythm: RHYTHM, ...set, binds: set.binds ?? MARKS[set.mark].slots.map(([hex]) => nearest(set.palette, hex)) };
}

/* ── The portfolio ────────────────────────────────────────────────────── */

/**
 * Twelve from pieratt.com, in the order they are shown there, each in the
 * colours of its own logo. Their names are drawn, not set, and only the
 * marks are here; so nothing sets a name large, and the mark stands where
 * one would. What each says is the portfolio's line for it.
 */
export const PORTFOLIO: readonly Brand[] = [
  brand({
    id: "zora",
    mark: "zora",
    name: "Zora",
    face: "grotesk",
    handle: "zora.co",
    says: "Culture onchain.",
    by: "with Joshua Kaplan",
    palette: [White, Black, { hex: "#a913dd" }, { hex: "#57ff7a" }, { hex: "#f3ee26" }, { hex: "#f3d226" }],
    wear: { icon: art(0, 1), shirt: art(0, 1), phone: ink(2, 0), cover: ink(1, 0), pattern: ink(3, 1) },
    chart: { ground: 0, bars: [1, 2] },
    rhythm: { size: 210, gap: 0.2, angle: -24 },
  }),
  brand({
    id: "dai",
    mark: "dai",
    name: "Dai",
    face: "grotesk",
    handle: "makerdao.com",
    says: "Accepted here",
    palette: [White, Black, { hex: "#e6bf24" }, { hex: "#01b89a" }],
    wear: { icon: ink(2, 1), shirt: ink(1, 2), phone: ink(3, 0), cover: ink(0, 1), pattern: ink(2, 1) },
    chart: { ground: 0, bars: [2, 3] },
  }),
  brand({
    id: "mirror",
    mark: "mirror",
    name: "Mirror",
    face: "grotesk",
    handle: "mirror.xyz",
    says: "The future of authorship.",
    palette: [White, Black, { hex: "#b4b4b4" }, { hex: "#f4f4f4" }, { hex: "#8e8e8e" }],
    wear: { icon: art(0, 1), shirt: art(1, 0), phone: art(3, 1), cover: art(1, 0), pattern: ink(2, 0) },
    chart: { ground: 0, bars: [1, 2] },
  }),
  brand({
    id: "noosphere",
    mark: "noosphere",
    name: "Noosphere",
    face: "grotesk",
    handle: "subconscious.network",
    says: "Noosphere Platform by Gordon Brander.",
    palette: [
      White,
      { hex: "#2b2633" },
      { hex: "#eae0e2" },
      { hex: "#30ffe9" },
      { hex: "#842a9c" },
      { hex: "#ff5e87" },
      { hex: "#6e62b0" },
      { hex: "#bc4293" },
      { hex: "#49c0d2" },
    ],
    wear: { icon: art(2, 1), shirt: art(1, 0), phone: art(0, 1), cover: art(1, 0), pattern: ink(4, 3) },
    chart: { ground: 0, bars: [4, 3] },
  }),
  brand({
    id: "caldera",
    mark: "caldera",
    name: "Caldera",
    face: "grotesk",
    says: "Web3 infrastructure.",
    palette: [{ hex: "#e02514" }, { hex: "#1b2329" }, White],
    wear: { icon: ink(0, 1), shirt: ink(1, 0), phone: ink(2, 0), cover: ink(0, 2), pattern: ink(1, 0) },
    chart: { ground: 2, bars: [0, 1] },
  }),
  brand({
    id: "polarity",
    mark: "polarity",
    name: "Polarity",
    face: "grotesk",
    says: "Polarity Finance Platform.",
    palette: [Black, White],
    wear: { icon: ink(1, 0), shirt: ink(0, 1), phone: ink(1, 0), cover: ink(0, 1), pattern: ink(1, 0) },
    chart: { ground: 1, bars: [0, 1] },
  }),
  brand({
    id: "nftx",
    mark: "nftx",
    name: "NFTX",
    face: "grotesk",
    handle: "nftx.org",
    says: "Collect + trade unique NFT vaults.",
    palette: [Black, White, { hex: "#fa297f" }, { hex: "#ff6d41" }, { hex: "#652cb4" }, { hex: "#1d0d34" }],
    // Its stripes are white wherever it goes on as drawn, which is always on black.
    binds: [1, 3, 2, 4, 5],
    wear: { icon: art(0, 1), shirt: art(0, 1), phone: ink(2, 1), cover: art(0, 1), pattern: ink(3, 0) },
    chart: { ground: 1, bars: [2, 0] },
  }),
  brand({
    id: "dydx",
    mark: "dydx",
    name: "dYdX",
    face: "grotesk",
    handle: "dydx.exchange",
    says: "Beautiful DeFi synthetics.",
    palette: [{ hex: "#141323" }, White, { hex: "#6966ff" }, { hex: "#5973fe" }, { hex: "#0183ff" }, { hex: "#d3e7ff" }],
    wear: { icon: art(0, 1), shirt: art(0, 1), phone: ink(2, 1), cover: art(0, 1), pattern: ink(0, 2) },
    chart: { ground: 1, bars: [0, 2] },
  }),
  brand({
    id: "q",
    mark: "q",
    name: "Q",
    face: "grotesk",
    says: "Real estate investment platform.",
    palette: [Black, White],
    wear: { icon: ink(0, 1), shirt: ink(1, 0), phone: ink(0, 1), cover: ink(1, 0), pattern: ink(0, 1) },
    chart: { ground: 1, bars: [0, 1] },
  }),
  brand({
    id: "union",
    mark: "union",
    name: "Union",
    face: "grotesk",
    handle: "union.finance",
    says: "Build your own bank with friends.",
    palette: [Black, White],
    wear: { icon: ink(1, 0), shirt: ink(0, 1), phone: ink(1, 0), cover: ink(0, 1), pattern: ink(1, 0) },
    chart: { ground: 1, bars: [0, 1] },
  }),
  brand({
    id: "automata",
    mark: "automata",
    name: "Automata",
    face: "grotesk",
    says: "Liquid governance",
    palette: [Black, White],
    wear: { icon: ink(1, 0), shirt: ink(1, 0), phone: ink(0, 1), cover: ink(1, 0), pattern: ink(0, 1) },
    chart: { ground: 1, bars: [0, 1] },
  }),
  brand({
    id: "podbay",
    mark: "podbay",
    name: "Podbay",
    face: "grotesk",
    handle: "podbay.fm",
    says: "Podcast discovery platform",
    palette: [
      { hex: "#161727" },
      White,
      { hex: "#3adee6" },
      { hex: "#21888f" },
      { hex: "#ff78c9" },
      { hex: "#ebbce0" },
      { hex: "#9b7dd9" },
      { hex: "#604a8e" },
    ],
    wear: { icon: art(0, 1), shirt: art(1, 0), phone: ink(2, 0), cover: art(0, 1), pattern: ink(0, 2) },
    chart: { ground: 1, bars: [2, 4] },
  }),
];

/* ── The store ────────────────────────────────────────────────────────── */

/**
 * The twelve on pre-brand.com, in the store's order, in the store's colours
 * and by the store's names for them, each icon as the store's own app
 * picture has it. Seven are for sale; five are sold.
 */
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
    by: "by Joshua Kaplan",
    sale: true,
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
    sale: true,
    palette: [
      White,
      Black,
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
    sale: true,
    palette: [Black, White, { name: "Sky", hex: "#00e1ff" }, { name: "Blue", hex: "#00b3ff" }],
    wear: { icon: ink(1, 0), shirt: ink(0, 1), phone: ink(1, 0), cover: ink([2, 3], 1), pattern: ink(0, 1) },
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
    sale: true,
    palette: [{ name: "Red", hex: "#ff002b" }, White, { name: "Petal", hex: "#ff78e1" }, { name: "Blush", hex: "#f55696" }, Black],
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
    sale: true,
    palette: [{ name: "Yves", hex: "#181bc5" }, White, { name: "Gray", hex: "#c7c8c9" }],
    wear: { icon: ink(0, 1), shirt: ink(0, 1), phone: ink(1, 0), cover: ink(0, 1), pattern: ink(0, 1) },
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
    sale: true,
    palette: [White, Black, { name: "Gray", hex: "#d1d3d4" }],
    wear: { icon: ink(1, 0), shirt: ink(1, 0), phone: ink(0, 1), cover: ink(1, 0), pattern: ink(1, 0) },
    chart: { ground: 0, bars: [1, 2] },
  }),
  brand({
    id: "kiln",
    mark: "kiln",
    name: "Kiln",
    lines: ["kiln"],
    face: "grotesk",
    handle: "@kilnfi",
    says: "Extensible and secure staking as a service platform",
    palette: [
      { name: "Fire", hex: "#cf0000" },
      Black,
      { name: "Charcoal", hex: "#2e292a" },
      { hex: "#808c9e" },
      { hex: "#c78da2" },
      { hex: "#c27a6a" },
      { hex: "#e6b38a" },
      { hex: "#e6e2dd" },
    ],
    wear: { icon: art(1, 7), shirt: art(1, 7), phone: ink(0, 1), cover: ink(1, 7), pattern: art(1, 7) },
    chart: { ground: 1, bars: [5, 0] },
    rhythm: { size: 150, gap: 0.12, angle: 0 },
  }),
  brand({
    id: "mined",
    mark: "mined",
    name: "Mined",
    lines: ["Mined"],
    face: "caps",
    handle: "@mineddotcom",
    says: "mined.com",
    palette: [
      { name: "Emerald", hex: "#12ff51" },
      { name: "Slate", hex: "#364e60" },
      { name: "Purple", hex: "#9b5ae8" },
      { name: "Clear", hex: "#92d0de" },
      Black,
      White,
      { hex: "#7723db" },
      { hex: "#a88fde" },
    ],
    wear: { icon: art(2, 4), shirt: ink(1, 0), phone: ink(0, 1), cover: ink(1, 0), pattern: art(2, 4) },
    chart: { ground: 5, bars: [1, 0] },
  }),
  brand({
    id: "hellosaurus",
    mark: "hellosaurus",
    name: "Hellosaurus",
    lines: ["Hellosaurus"],
    face: "grotesk",
    handle: "@hellosaurus",
    says: "Magic Kids TV",
    palette: [
      { name: "Purple", hex: "#5e3077" },
      { name: "Red", hex: "#f13e47" },
      { name: "Yellow", hex: "#ffb700" },
      { name: "Blue", hex: "#00a4e2" },
      White,
      { hex: "#e8e8da" },
    ],
    wear: { icon: art(5, 0), shirt: art(4, 0), phone: ink(3, 2), cover: ink(2, 0), pattern: ink(0, 1) },
    chart: { ground: 4, bars: [3, 2] },
  }),
  brand({
    id: "hessian",
    mark: "hessian",
    name: "Hessian",
    lines: ["Hessian"],
    face: "caps",
    handle: "hessian.tv",
    says: "Digital Folk",
    palette: [
      { name: "Yellow", hex: "#f0dd1e" },
      { name: "Red", hex: "#ff3425" },
      { name: "Dark Purple", hex: "#241537" },
      { name: "Purple", hex: "#9b5ae8" },
      { name: "Blue", hex: "#27a7df" },
      { name: "Green", hex: "#60bd7b" },
      White,
    ],
    wear: { icon: art(0, 2), shirt: art(2, 0), phone: art(4, 2), cover: ink(5, 2), pattern: art(2, 0) },
    chart: { ground: 6, bars: [1, 3] },
    rhythm: { size: 128, gap: 0.4, angle: 45 },
  }),
  brand({
    id: "uxd",
    mark: "uxd",
    name: "UXD",
    lines: ["UXD"],
    face: "caps",
    handle: "@uxdfinance",
    says: "uxd.fi",
    palette: [{ name: "Highlighter", hex: "#c6ff1c" }, Black, { name: "Gray", hex: "#a7a9ac" }],
    wear: { icon: ink(0, 1), shirt: ink(1, 0), phone: ink([1, 2], 0), cover: ink(0, 1), pattern: ink(1, 0) },
    chart: { ground: 1, bars: [0, 2] },
  }),
  brand({
    id: "morning-grid",
    mark: "morning-grid",
    name: "Morning Grid",
    lines: ["Morning", "Grid"],
    face: "grotesk",
    handle: "@morninggrid_",
    says: "Personal Dashboard",
    sale: true,
    palette: [{ hex: "#ff4e08" }, { hex: "#9500a3" }, { hex: "#e02667" }, Black, White],
    wear: { icon: ink(0, 1), shirt: ink(3, 0), phone: ink([1, 0], 4), cover: ink(1, 4), pattern: ink(1, 0) },
    chart: { ground: 3, bars: [2, 0] },
  }),
];

/** Twenty-four: six across and four down, the portfolio's two rows and then the store's. */
export const BRANDS: readonly Brand[] = [...PORTFOLIO, ...STORE];
