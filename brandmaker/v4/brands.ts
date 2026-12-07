import { MARKS } from "./marks";

/**
 * A brand, as far as the things need one: two marks, a name, a palette, and
 * which of the palette each thing is filled with and marked in.
 *
 * A brand has two states. In the first everything wears what `wear` says. In
 * the second only the things named in `second` change, and all the rest stay
 * exactly as they are: the palette, the pattern, the deck, the profile.
 *
 * Nothing wears a colour of its own. A thing names two of the palette's
 * colours by number, so a colour changed there changes wherever it is worn;
 * and a mark, where it goes on as it was drawn, reads its colours from the
 * palette the same way (`binds`).
 *
 * The twelve are Ben's list, in his order, each set by hand, to be edited.
 */

/** How a name is set where the brand sets it: the shirt, the cover, the phone. */
export type Face = "grotesk" | "caps" | "roman" | "mono";

/** One colour of a palette. Everything else points at it by its place in the list. */
export type Token = { name?: string; hex: string };

/**
 * What one thing wears: the colour it is filled with (or two, running down),
 * the colour it is marked and lettered in, whether the mark goes on as drawn
 * or in that one ink, and which of the brand's two marks it is: 1 the symbol,
 * 2 the name.
 */
export type Wear = { ground: number | readonly [number, number]; on: number; draw: "ink" | "art"; mark: 1 | 2 };

/** The things that wear something. The profile has nothing of its own: its banner is the pattern and its face is the icon. */
export type Part = "icon" | "shirt" | "phone" | "cover" | "pattern";

/** How the pattern is paced: how large a mark is (the picture is 1000 across), the room between marks as a share of that, and the turn of the whole. */
export type Rhythm = { size: number; gap: number; angle: number };

export type Brand = {
  id: string;
  /** Its two marks, as MARKS has them: the symbol, then the name as it is drawn. */
  marks: readonly [string, string];
  /** Its name, as a profile gives it. */
  name: string;
  /** The name set large, a line at a time. Without it a mark stands where the name would. */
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
  /** The first state: what each thing wears. */
  wear: Readonly<Record<Part, Wear>>;
  /** The second state: only the things that change. Whatever is not named here stays as `wear` has it. */
  second: Readonly<Partial<Record<Part, Wear>>>;
  /** The slide with the bars on it: its ground, and the two colours of the bars. */
  chart: { ground: number; bars: readonly [number, number] };
  rhythm: Rhythm;
  /** Which of the palette each colour of each of its marks reads: the symbol's, then the name's. */
  binds: readonly [readonly number[], readonly number[]];
};

/** A brand in one of its two states, with everything it wears there worked out. */
export type Look = Brand & { state: 1 | 2; key: string };

/** The second state goes by the brand's id with a 2 after it (zora, zora-2). */
export function look(brand: Brand, state: 1 | 2): Look {
  return state === 1 ? { ...brand, state, key: brand.id } : { ...brand, state, key: `${brand.id}-2`, wear: { ...brand.wear, ...brand.second } };
}

/** The mark a thing wears. */
export const markOf = (brand: Brand, wear: Wear) => brand.marks[wear.mark - 1];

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

/** The mark in one ink (the second colour) on that ground. The third says which mark: 1 the symbol, as a rule, or 2 the name. */
const ink = (ground: Wear["ground"], on: number, mark: 1 | 2 = 1): Wear => ({ ground, on, draw: "ink", mark });
/** The mark as it was drawn, on that ground; the second colour is what anything beside it is lettered in. */
const art = (ground: Wear["ground"], on: number, mark: 1 | 2 = 1): Wear => ({ ground, on, draw: "art", mark });

const White: Token = { name: "White", hex: WHITE };
const Black: Token = { name: "Black", hex: BLACK };

/** Five marks or so across, rather more than half their size apart, straight. */
const RHYTHM: Rhythm = { size: 128, gap: 0.56, angle: 0 };

/** Its marks are <id>-1 and <id>-2, and each of a mark's own colours reads the nearest colour of the palette, unless the brand says otherwise. */
function brand(set: Omit<Brand, "marks" | "binds" | "rhythm"> & { marks?: Brand["marks"]; rhythm?: Rhythm; binds?: Brand["binds"] }): Brand {
  const marks = set.marks ?? ([`${set.id}-1`, `${set.id}-2`] as const);
  const near = (mark: string) => MARKS[mark].slots.map(([hex]) => nearest(set.palette, hex));
  return { rhythm: RHYTHM, ...set, marks, binds: set.binds ?? [near(marks[0]), near(marks[1])] };
}

/* ── The twelve ───────────────────────────────────────────────────────── */

/**
 * Each brand reads the same way: who it is, its palette, then its two states.
 *
 *   wear    the first state. Every thing: ink(ground, mark colour) or
 *           art(ground, lettering colour), by the colours' places in the
 *           palette, counted from 0. A 2 at the end puts the name on it
 *           in place of the symbol.
 *   second  the second state. Only the things that change.
 *
 * As they stand the icon, the shirt and the phone change, and the pattern,
 * both slides, the profile and the palette stay. The cover carries the name
 * in both states and the pattern the symbol.
 *
 * What each says is the portfolio's line for it. The art is in brandmaker/art.
 */
export const BRANDS: readonly Brand[] = [
  brand({
    id: "symbol",
    name: "Symbol",
    face: "caps",
    palette: [White, Black],
    wear: { icon: ink(0, 1), shirt: ink(1, 0), phone: ink(0, 1), cover: ink(1, 0, 2), pattern: ink(0, 1) },
    second: { icon: ink(1, 0, 2), shirt: ink(0, 1, 2), phone: ink(1, 0, 2) },
    chart: { ground: 0, bars: [1, 0] },
    rhythm: { size: 92, gap: 1.1, angle: 0 },
  }),
  brand({
    id: "listen-public",
    name: "Listen Public",
    face: "grotesk",
    handle: "listenpublic.com",
    says: "Monitor your government.",
    palette: [White, { name: "Ink", hex: "#231f20" }, { name: "Blue", hex: "#1100ff" }, { name: "Red", hex: "#f71152" }],
    wear: { icon: ink(2, 0), shirt: ink(3, 1), phone: ink(0, 1), cover: ink(1, 0, 2), pattern: ink(3, 0) },
    second: { icon: ink(0, 1, 2), shirt: ink(0, 1, 2), phone: ink(2, 0, 2) },
    chart: { ground: 0, bars: [2, 3] },
  }),
  brand({
    id: "electric-objects",
    name: "Electric Objects",
    face: "roman",
    says: "Ambient hardware for digital art.",
    palette: [White, { name: "Plum", hex: "#301938" }, { name: "Red", hex: "#ff453a" }, { name: "Blue", hex: "#335fff" }],
    wear: { icon: art(1, 0), shirt: art(1, 0), phone: art(0, 1), cover: art(0, 1, 2), pattern: art(0, 1) },
    second: { icon: art(0, 1, 2), shirt: art(0, 1, 2), phone: art(0, 1, 2) },
    chart: { ground: 0, bars: [3, 2] },
  }),
  brand({
    id: "this",
    name: "This.",
    face: "grotesk",
    says: "This., a social network for The Atlantic.",
    palette: [{ name: "Ink", hex: "#302b28" }, { name: "Paper", hex: "#ecede9" }, Black, White],
    wear: { icon: art(0, 1), shirt: art(0, 1), phone: art(0, 1), cover: ink(1, 0, 2), pattern: art(0, 1) },
    second: { icon: ink(1, 0, 2), shirt: ink(1, 0, 2), phone: ink(1, 0, 2) },
    chart: { ground: 1, bars: [0, 2] },
  }),
  brand({
    id: "svpply",
    name: "Svpply",
    face: "roman",
    says: "Fashion social network",
    palette: [Black, White],
    wear: { icon: ink(0, 1), shirt: ink(1, 0), phone: ink(0, 1), cover: ink(1, 0, 2), pattern: ink(1, 0) },
    second: { icon: ink(1, 0, 2), shirt: ink(0, 1, 2), phone: ink(1, 0, 2) },
    chart: { ground: 1, bars: [0, 1] },
  }),
  brand({
    id: "zora",
    name: "Zora",
    face: "grotesk",
    handle: "zora.co",
    says: "Culture onchain.",
    by: "with Joshua Kaplan",
    palette: [White, Black, { hex: "#b845ff" }, { hex: "#46ccff" }, { hex: "#b8f457" }, { hex: "#a913dd" }, { hex: "#57ff7a" }, { hex: "#efee28" }],
    wear: { icon: art(1, 0), shirt: art(1, 0), phone: art(1, 0), cover: art(0, 1, 2), pattern: art(1, 0) },
    second: { icon: art(0, 1, 2), shirt: art(0, 1, 2), phone: art(0, 1, 2) },
    chart: { ground: 0, bars: [1, 2] },
  }),
  brand({
    id: "dai",
    name: "DAI",
    face: "grotesk",
    handle: "makerdao.com",
    says: "Symbol for DAI, stablecoin.",
    palette: [White, Black, { name: "Yellow", hex: "#e6c645" }, { name: "Teal", hex: "#00c2b2" }],
    wear: { icon: ink(2, 1), shirt: ink(1, 2), phone: ink(0, 1), cover: art(0, 1, 2), pattern: ink(2, 1) },
    second: { icon: art(0, 1, 2), shirt: art(0, 1, 2), phone: art(0, 1, 2) },
    chart: { ground: 0, bars: [2, 3] },
  }),
  brand({
    id: "pye",
    name: "Pye",
    face: "caps",
    handle: "pye.fi",
    says: "DeFi platform for Solana staking",
    palette: [White, { name: "Ink", hex: "#17131b" }, { hex: "#9917fe" }, { hex: "#8f3fcb" }, { hex: "#d59eff" }, { hex: "#662d91" }, { hex: "#331647" }],
    wear: { icon: art(1, 0), shirt: art(1, 0), phone: art(1, 0), cover: art(0, 1, 2), pattern: art(1, 0) },
    second: { icon: art(0, 1, 2), shirt: art(0, 1, 2), phone: art(0, 1, 2) },
    chart: { ground: 0, bars: [1, 2] },
  }),
  brand({
    id: "new-sounds",
    name: "New Sounds",
    face: "caps",
    says: "WQXR’s New Sounds is a staple of NYC radio",
    palette: [White, Black, { name: "Pink", hex: "#ff9efc" }, { name: "Violet", hex: "#b087fa" }, { name: "Blue", hex: "#4ad8ff" }, { name: "Mint", hex: "#96fad7" }],
    wear: { icon: art(1, 0), shirt: art(1, 0), phone: art(0, 1), cover: art(0, 1, 2), pattern: art(1, 0) },
    second: { icon: art(0, 1, 2), shirt: art(0, 1, 2), phone: art(0, 1, 2) },
    chart: { ground: 0, bars: [3, 2] },
  }),
  brand({
    id: "hessian",
    name: "Hessian",
    face: "caps",
    handle: "hessian.tv",
    says: "An invader, an ode, a brand for sale.",
    palette: [{ name: "Red", hex: "#df2528" }, { name: "Yellow", hex: "#f0dd1e" }, { name: "Navy", hex: "#241538" }, White],
    wear: { icon: art(2, 3), shirt: art(2, 3), phone: art(3, 2), cover: art(3, 2, 2), pattern: art(2, 3) },
    second: { icon: art(3, 2, 2), shirt: art(3, 2, 2), phone: art(3, 2, 2) },
    chart: { ground: 3, bars: [0, 2] },
    rhythm: { size: 128, gap: 0.4, angle: 45 },
  }),
  brand({
    id: "caldera",
    name: "Caldera",
    face: "grotesk",
    handle: "caldera.xyz",
    says: "Onchain chain of chains (sorry)",
    palette: [{ name: "Red", hex: "#e02514" }, { name: "Ash", hex: "#1b2329" }, White],
    wear: { icon: ink(0, 1), shirt: ink(1, 0), phone: ink(2, 0), cover: art(2, 1, 2), pattern: ink(1, 0) },
    second: { icon: art(2, 1, 2), shirt: art(2, 1, 2), phone: art(2, 1, 2) },
    chart: { ground: 2, bars: [0, 1] },
  }),
  brand({
    id: "ten-thousand",
    name: "Ten Thousand",
    face: "caps",
    handle: "tenthousand.cc",
    says: "High performance techwear for athletes",
    palette: [Black, White],
    wear: { icon: ink(0, 1), shirt: ink(0, 1), phone: ink(1, 0), cover: ink(1, 0, 2), pattern: ink(0, 1) },
    second: { icon: ink(1, 0, 2), shirt: ink(1, 0, 2), phone: ink(0, 1, 2) },
    chart: { ground: 1, bars: [0, 1] },
  }),
];

/** Twenty-four, six across and four down: each brand's two states side by side, three brands to a row. */
export const LOOKS: readonly Look[] = BRANDS.flatMap((b) => [look(b, 1), look(b, 2)]);
