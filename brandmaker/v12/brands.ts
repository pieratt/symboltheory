import { MARKS } from "./marks";

/**
 * A brand, as far as the things need one: a mark or two, a name, a palette,
 * and which of the palette each thing is filled with and marked in.
 *
 * There is one of each brand, and its symbol and its name go on together:
 * each thing says which of the two it wears. A brand whose name was never
 * drawn has the one mark, and its name is set in type where a name goes.
 *
 * Nothing wears a colour of its own. A thing names two of the palette's
 * colours by number, so a colour changed there changes wherever it is worn;
 * and a mark, where it goes on as it was drawn, reads its colours from the
 * palette the same way (`binds`).
 *
 * There are two lists of twelve. SHIPPED is Ben's list, in his order.
 * STORE is what is for sale: the Pre-Brand marks still unsold, then ideas
 * off his sheet of them. Each brand is set by hand, to be edited. The page
 * has them as one row, in that order.
 *
 * Since the seventh draft the symbol also stands by itself, large, in the
 * page's first box (`logo`), which wears what the icon wears unless a brand
 * gives it something of its own.
 *
 * Since the ninth every other thing comes twice, the second time in another
 * of the palette's sets of colours (`shirt2` beside `shirt`, and so on, and
 * `chart2` beside `chart`), which is what the page shows when it is turned.
 * A brand that gives a thing no second set has its first the other way
 * round: marked in what it was filled with, and filled with what it was
 * marked in.
 *
 * Since the tenth the logo comes twice too (`logo2`), which is what the
 * icon wears the second time unless the brand gives the logo colours of
 * its own.
 */

/** How a name is set where the brand sets it: the shirt, the cover, the phone. */
export type Face = "grotesk" | "caps" | "roman" | "mono";

/** A line from something Ben read or wrote: who said it, the work or the kind of text, and where in it (a Kindle location, or the date). */
export type Quote = { text: string; by: string; of: string; when: string };

/** One colour of a palette. Everything else points at it by its place in the list. */
export type Token = { name?: string; hex: string };

/**
 * What one thing wears: the colour it is filled with (or two, running down),
 * the colour it is marked and lettered in, whether the mark goes on as drawn
 * or in that one ink, and which of the brand's marks it is: 1 the symbol,
 * 2 the name as it is drawn.
 */
export type Wear = { ground: number | readonly [number, number]; on: number; draw: "ink" | "art"; mark: 1 | 2 };

/**
 * The things that wear something. `logo` is the box that shows the symbol
 * by itself, in the middle of the page, and `name` the one that shows the
 * name by itself. The profile has nothing of its own: its banner is the
 * pattern and its face is the icon.
 */
export type First = "logo" | "icon" | "shirt" | "phone" | "cover" | "pattern" | "name";

/** The same things a second time, in another set of colours. */
export type Again = "logo2" | "icon2" | "shirt2" | "phone2" | "cover2" | "pattern2" | "name2";

export type Part = First | Again;

/** The slide with the bars on it: its ground, and the two colours of the bars. */
export type Bars = { ground: number; bars: readonly [number, number] };

/** How the pattern is paced: how large a mark is (the picture is 1000 across), the room between marks as a share of that, and the turn of the whole. */
export type Rhythm = { size: number; gap: number; angle: number };

export type Brand = {
  id: string;
  /** Its marks, as MARKS has them: the symbol, then the name as it is drawn, where it was. */
  marks: readonly string[];
  /** Its name, as a profile gives it. */
  name: string;
  /** The name set large, a line at a time, for a brand whose name was never drawn. Without it a mark stands where the name would. */
  lines?: readonly string[];
  /** The name on one line, where that is not simply its lines with a space between. */
  line?: string;
  face: Face;
  weight?: number;
  /** Where it is found: its handle, or its address where the portfolio gives only that. */
  handle?: string;
  /** What it says for itself. */
  says?: string;
  /** Its own copy, where it has a line that was written to be read as one. Without it the Copy box has only the quotes. */
  copy?: string;
  /** Two quotes for the brand, each with its attribution. */
  quotes: readonly [Quote, Quote];
  /** Who else made it, where it is not Ben's alone, as it is to be read after its name. */
  by?: string;
  /** Whether it is for sale, as everything in the store is: a dot on its icon, and For Sale where a shipped brand shows its name. */
  sale?: boolean;
  palette: readonly Token[];
  /** What each thing wears. */
  wear: Readonly<Record<Part, Wear>>;
  /** The slide with the bars on it, and the same slide a second time. */
  chart: Bars;
  chart2: Bars;
  rhythm: Rhythm;
  /** Which of the palette each colour of each of its marks reads, a list to a mark. */
  binds: readonly (readonly number[])[];
};

/** The mark a thing wears: the one it asks for, or the symbol where the brand has no other. */
export const markOf = (brand: Brand, wear: Wear) => brand.marks[wear.mark - 1] ?? brand.marks[0];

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

type Setting = Omit<Brand, "marks" | "binds" | "rhythm" | "wear" | "chart2"> & {
  marks?: Brand["marks"];
  rhythm?: Rhythm;
  binds?: Brand["binds"];
  /**
   * The box of the name wears what the cover does, and the box of the logo
   * what the icon does, unless either is given something of its own. And
   * a thing's second set of colours is its first the other way round,
   * unless it is given one (`shirt2: ink(2, 0)`).
   */
  wear: Record<Exclude<First, "name" | "logo">, Wear> & { name?: Wear; logo?: Wear } & Partial<Record<Again, Wear>>;
  chart2?: Bars;
};

/** How far apart two colours have to be for one to show on the other, or for one to be seen to have taken the other's place. */
const SEEN = 60;

/**
 * A thing the other way round: marked in what it was filled with, and
 * filled with what it was marked in. A mark that went on as drawn stays as
 * drawn where every colour of it still shows on its new ground; where one
 * would be lost, it goes on in the one ink.
 */
function round(wear: Wear, palette: readonly Token[], inks: readonly number[]): Wear {
  const ground = typeof wear.ground === "number" ? wear.ground : wear.ground[0];
  const shows = wear.draw === "art" && inks.every((n) => apart(palette[n].hex, palette[wear.on].hex) > SEEN);
  return { ground: wear.on, on: ground, draw: shows ? "art" : "ink", mark: wear.mark };
}

/**
 * The slide with the bars on it, a second time: on whichever other colour
 * of the palette its bars show best against. A bar of that colour changes
 * places with the ground, so where the first slide has a bar of its own
 * colour the second has one too.
 */
function rebar(palette: readonly Token[], chart: Bars): Bars {
  const was = chart.ground;
  let best = chart;
  let most = -1;
  // The first bar's colour is tried first, so that where there is nothing to choose between two it is the one.
  const order = [chart.bars[0], ...palette.map((_, n) => n)].filter((n, i, all) => all.indexOf(n) === i);
  for (const ground of order) {
    if (ground === was || apart(palette[ground].hex, palette[was].hex) < SEEN) continue;
    const bars = chart.bars.map((n) => (n === ground ? was : n === was ? ground : n)) as [number, number];
    // A bar the colour of its slide is drawn with a line round it, and is not counted against the slide.
    const clear = Math.min(...bars.filter((n) => n !== ground).map((n) => apart(palette[n].hex, palette[ground].hex)));
    if (clear > most) [best, most] = [{ ground, bars }, clear];
  }
  return best;
}

/** Its marks are <id>-1 and, where there is one, <id>-2; and each of a mark's own colours reads the nearest colour of the palette, unless the brand says otherwise. */
function brand(set: Setting): Brand {
  const marks = set.marks ?? [`${set.id}-1`, `${set.id}-2`].filter((mark) => mark in MARKS);
  const near = (mark: string) => MARKS[mark].slots.map(([hex]) => nearest(set.palette, hex));
  const binds = set.binds ?? marks.map(near);
  const first = { ...set.wear, name: set.wear.name ?? set.wear.cover, logo: set.wear.logo ?? set.wear.icon };
  const again = (wear: Wear) => round(wear, set.palette, binds[wear.mark - 1] ?? binds[0]);
  const icon2 = set.wear.icon2 ?? again(first.icon);
  const wear = {
    ...first,
    // The logo goes with the icon the second time as it does the first, unless it has colours of its own either time.
    logo2: set.wear.logo2 ?? (set.wear.logo ? again(first.logo) : icon2),
    icon2,
    shirt2: set.wear.shirt2 ?? again(first.shirt),
    phone2: set.wear.phone2 ?? again(first.phone),
    cover2: set.wear.cover2 ?? again(first.cover),
    pattern2: set.wear.pattern2 ?? again(first.pattern),
    name2: set.wear.name2 ?? again(first.name),
  };
  return { rhythm: RHYTHM, ...set, marks, wear, binds, chart2: set.chart2 ?? rebar(set.palette, set.chart) };
}

/** One that is for sale. */
const sold = (set: Setting): Brand => brand({ ...set, sale: true });

/* ── Shipped ──────────────────────────────────────────────────────────── */

/**
 * Ben's twelve, in his order. Each reads the same way: who it is, its
 * palette, then what each thing wears:
 *
 *   ink(ground, mark colour)       the mark in one ink
 *   art(ground, lettering colour)  the mark as it was drawn
 *
 * by the colours' places in the palette, counted from 0. A 2 at the end
 * puts the name on the thing in place of the symbol.
 *
 * As they stand the icon, the pattern and the phone carry the symbol, and
 * the shirt, the cover and the box of the name carry the name. The logo's
 * box wears what the icon does; a `logo:` beside the others gives it its own.
 *
 * Each thing's second set of colours is worked out from its first, and so is
 * the second slide of bars. A `shirt2:` beside the others, written the same
 * way, gives a thing a second set of its own, and a `chart2:` beside
 * `chart:` does it for the slide.
 *
 * What each says is the portfolio's line for it. The art is in brandmaker/art.
 */
export const SHIPPED: readonly Brand[] = [
  brand({
    id: "symbol",
    quotes: [
      { text: "a logo is primarily encoded emotion, not information. you don’t look at it to understand, you look at it to feel.", by: "Ben Pieratt", of: "Tweet", when: "Jan 2026" },
      { text: "Saturn symbolizes a psychic process as well as a quality or kind of experience.", by: "Liz Greene and Robert Hand", of: "Saturn: A New Look at an Old Devil", when: "loc. 185" },
    ],
    name: "Symbol",
    copy: "THIS IS A SYMBOL .COM",
    face: "caps",
    palette: [White, Black],
    wear: { icon: ink(0, 1), shirt: ink(1, 0, 2), phone: ink(0, 1), cover: ink(1, 0, 2), pattern: ink(0, 1), name: ink(0, 1, 2) },
    chart: { ground: 0, bars: [1, 0] },
    rhythm: { size: 92, gap: 1.1, angle: 0 },
  }),
  brand({
    id: "listen-public",
    quotes: [
      { text: "they esteem self-government and disdain governing others.", by: "Wen-tzu (trans. Thomas Cleary)", of: "Wen-tzu: Understanding the Mysteries", when: "loc. 344" },
      { text: "the Dikasteria, or supreme court, consisted of over a thousand members (to make bribery expensive), selected by alphabetical rote from the roll of all the citizens.", by: "Will Durant", of: "The Story of Philosophy", when: "loc. 453" },
    ],
    name: "Listen Public",
    face: "grotesk",
    handle: "listenpublic.com",
    says: "Monitor your government.",
    copy: "Monitor your government.",
    palette: [White, { name: "Ink", hex: "#231f20" }, { name: "Blue", hex: "#1100ff" }, { name: "Red", hex: "#f71152" }],
    wear: { icon: ink(2, 0), shirt: ink(0, 1, 2), phone: ink(0, 1), cover: ink(1, 0, 2), pattern: ink(3, 0), name: ink(2, 0, 2) },
    chart: { ground: 0, bars: [2, 3] },
  }),
  brand({
    id: "electric-objects",
    quotes: [
      { text: "taste is not about the object, it is about the environment in which the object is received", by: "Ben Pieratt", of: "Tweet", when: "14 Nov 2025" },
      { text: "The progress of an artist is a continual self-sacrifice, a continual extinction of personality.", by: "T. S. Eliot", of: "The Sacred Wood", when: "loc. 748" },
    ],
    name: "Electric Objects",
    face: "roman",
    says: "Ambient hardware for digital art.",
    palette: [White, { name: "Plum", hex: "#301938" }, { name: "Red", hex: "#ff453a" }, { name: "Blue", hex: "#335fff" }],
    wear: { icon: art(1, 0), shirt: art(0, 1, 2), phone: art(0, 1), cover: art(0, 1, 2), pattern: art(0, 1), name: ink(1, 0, 2) },
    chart: { ground: 0, bars: [3, 2] },
  }),
  brand({
    id: "this",
    quotes: [
      { text: "used its own readers to select and recommend appropriate tools", by: "Kevin Kelly", of: "What Technology Wants", when: "loc. 75" },
      { text: "share the links you wish you’d been sent", by: "Ben Pieratt", of: "Tweet", when: "17 Jun 2026" },
    ],
    name: "This.",
    face: "grotesk",
    says: "This., a social network for The Atlantic.",
    palette: [{ name: "Ink", hex: "#302b28" }, { name: "Paper", hex: "#ecede9" }, Black, White],
    // Its T is paper with a hard black shadow, and in one ink the two run together; so its second set is the T on black, where the shadow is not seen.
    wear: { icon: art(0, 1), shirt: ink(1, 0, 2), phone: art(0, 1), cover: ink(1, 0, 2), pattern: art(0, 1), name: ink(0, 1, 2), icon2: art(2, 1), phone2: art(2, 1), pattern2: art(2, 1) },
    chart: { ground: 1, bars: [0, 2] },
  }),
  brand({
    id: "svpply",
    quotes: [
      { text: "Truth changes her garments frequently (like every seemly lady), but under the new habit she remains always the same.", by: "Will Durant", of: "The Story of Philosophy", when: "loc. 1035" },
      { text: "When a particular fashion, or musical style, sweeps the civilised world and becomes a symbol for a group emotional urge, then we may glimpse Neptune at work.", by: "Liz Greene and Robert Hand", of: "Saturn: A New Look at an Old Devil", when: "loc. 2608" },
    ],
    name: "Svpply",
    face: "roman",
    says: "Fashion social network",
    palette: [Black, White],
    wear: { icon: ink(0, 1), shirt: ink(0, 1, 2), phone: ink(0, 1), cover: ink(1, 0, 2), pattern: ink(1, 0), name: ink(0, 1, 2) },
    chart: { ground: 1, bars: [0, 1] },
  }),
  brand({
    id: "zora",
    quotes: [
      { text: "Cultures take their shape from distinctions such as “gift and theft” … These exactly are the joints of the cultural web", by: "Lewis Hyde", of: "Trickster Makes This World", when: "loc. 3403" },
      { text: "humans move in tribes. don’t market to users market to networks", by: "Ben Pieratt", of: "Tweet", when: "24 Jul 2026" },
    ],
    name: "Zora",
    face: "grotesk",
    handle: "zora.co",
    says: "Culture onchain.",
    copy: "Culture onchain.",
    by: "with Joshua Kaplan",
    palette: [White, Black, { hex: "#b845ff" }, { hex: "#46ccff" }, { hex: "#b8f457" }, { hex: "#a913dd" }, { hex: "#57ff7a" }, { hex: "#efee28" }],
    wear: { icon: art(1, 0), shirt: art(0, 1, 2), phone: art(1, 0), cover: art(0, 1, 2), pattern: art(1, 0), name: art(0, 1, 2) },
    chart: { ground: 0, bars: [1, 2] },
  }),
  brand({
    id: "dai",
    quotes: [
      { text: "settle down to a definite price, rather than spiral on forever.", by: "Kevin Kelly and Andreas Lloyd", of: "Bootstrapping Complexity", when: "loc. 1549" },
      { text: "A market exchange has an equilibrium or stasis: you pay to balance the scale.", by: "Lewis Hyde", of: "The Gift", when: "loc. 315" },
    ],
    name: "DAI",
    face: "grotesk",
    handle: "makerdao.com",
    says: "Symbol for DAI, stablecoin.",
    palette: [White, Black, { name: "Yellow", hex: "#e6c645" }, { name: "Teal", hex: "#00c2b2" }],
    wear: { icon: ink(2, 1), shirt: ink(1, 2), phone: art(0, 1, 2), cover: art(0, 1, 2), pattern: ink(2, 1), name: art(0, 1, 2) },
    chart: { ground: 0, bars: [2, 3] },
  }),
  brand({
    id: "pye",
    quotes: [
      { text: "“Property,” by one old definition, is a “right of action.”", by: "Lewis Hyde", of: "The Gift", when: "loc. 1827" },
      { text: "People like to joke that DAOs are just a “chat group with a bank account,”", by: "Chris Dixon", of: "Read Write Own", when: "loc. 1409" },
    ],
    name: "Pye",
    face: "caps",
    handle: "pye.fi",
    says: "DeFi platform for Solana staking",
    palette: [White, { name: "Ink", hex: "#17131b" }, { hex: "#9917fe" }, { hex: "#8f3fcb" }, { hex: "#d59eff" }, { hex: "#662d91" }, { hex: "#331647" }],
    wear: { icon: art(1, 0), shirt: art(0, 1, 2), phone: art(1, 0), cover: art(0, 1, 2), pattern: art(1, 0), name: ink(2, 0, 2) },
    chart: { ground: 0, bars: [1, 2] },
  }),
  brand({
    id: "new-sounds",
    quotes: [
      { text: "The music that’s closest to silence", by: "Aldous Huxley", of: "Island", when: "loc. 5580" },
      { text: "playlists are a demand for context that can be met by Replies", by: "Ben Pieratt", of: "Playlists Are Replies", when: "21 Dec 2025" },
    ],
    name: "New Sounds",
    face: "caps",
    says: "WQXR’s New Sounds is a staple of NYC radio",
    palette: [White, Black, { name: "Pink", hex: "#ff9efc" }, { name: "Violet", hex: "#b087fa" }, { name: "Blue", hex: "#4ad8ff" }, { name: "Mint", hex: "#96fad7" }],
    wear: { icon: art(1, 0), shirt: art(0, 1, 2), phone: art(0, 1), cover: art(0, 1, 2), pattern: art(1, 0), name: ink(1, 0, 2) },
    chart: { ground: 0, bars: [3, 2] },
  }),
  brand({
    id: "hessian",
    quotes: [
      { text: "“when you create desire, profits are a consequence”", by: "Bernard Arnault, quoted by Ben Pieratt", of: "Tweet", when: "16 Sep 2025" },
      { text: "branding is a form of conjured animism. we give voice, style, soul to things that otherwise would not speak.", by: "Ben Pieratt", of: "Tweet", when: "10 Sep 2025" },
    ],
    name: "Hessian",
    face: "caps",
    handle: "hessian.tv",
    says: "An invader, an ode, a brand for sale.",
    copy: "An invader, an ode, a brand for sale.",
    palette: [{ name: "Red", hex: "#df2528" }, { name: "Yellow", hex: "#f0dd1e" }, { name: "Navy", hex: "#241538" }, White],
    wear: { icon: art(2, 3), shirt: art(3, 2, 2), phone: art(3, 2), cover: art(3, 2, 2), pattern: art(2, 3), name: ink(0, 3, 2) },
    chart: { ground: 3, bars: [0, 2] },
    rhythm: { size: 128, gap: 0.4, angle: 45 },
  }),
  brand({
    id: "caldera",
    quotes: [
      { text: "Matter is the element which enchains spirit, the instrument which serves it", by: "Allan Kardec", of: "The Spirits’ Book", when: "loc. 1362" },
      { text: "Machines that, like monads, apply simple rules to information that is supplied to them from without.", by: "Neal Stephenson", of: "The Confusion", when: "loc. 13716" },
    ],
    name: "Caldera",
    face: "grotesk",
    handle: "caldera.xyz",
    says: "Onchain chain of chains (sorry)",
    palette: [{ name: "Red", hex: "#e02514" }, { name: "Ash", hex: "#1b2329" }, White],
    wear: { icon: ink(0, 1), shirt: art(2, 1, 2), phone: ink(2, 0), cover: art(2, 1, 2), pattern: ink(1, 0), name: ink(1, 2, 2) },
    chart: { ground: 2, bars: [0, 1] },
  }),
  brand({
    id: "ten-thousand",
    quotes: [
      { text: "They considered themselves spiritual athletes—athletae Dei—and they competed with one another in fasting, abstinence, poverty, asceticism, and even humility.", by: "J. Augustine Wetta", of: "Pray. Think. Act.", when: "loc. 101" },
      { text: "his mind, emotions, and body function as a disciplined and finely balanced tool to serve his inner purposes", by: "Liz Greene and Robert Hand", of: "Saturn: A New Look at an Old Devil", when: "loc. 1247" },
    ],
    name: "Ten Thousand",
    face: "caps",
    handle: "tenthousand.cc",
    says: "High performance techwear for athletes",
    palette: [Black, White],
    wear: { icon: ink(0, 1), shirt: ink(0, 1, 2), phone: ink(1, 0), cover: ink(1, 0, 2), pattern: ink(0, 1), name: ink(0, 1, 2) },
    chart: { ground: 1, bars: [0, 1] },
  }),
];

/* ── The store ────────────────────────────────────────────────────────── */

/**
 * As many again, none of them used yet, all of them for sale.
 *
 * First the seven still for sale on pre-brand.com, in the store's order, in
 * the store's colours and by the store's names for them. Then five of the
 * ten ideas on Ben's sheet of them (pre-brand-ideas.ai), in their order
 * there and in their colours there. The sheet gives none a name: each is
 * called here by what it shows, and says nothing for itself. The marks of
 * the other five are ready (tide-1, rose-1, swirl-1, yin-yang-1, ball-1): a
 * brand for one is written like these.
 *
 * None has a name that was drawn, so each has the one mark, and its name is
 * set in its face.
 */
export const STORE: readonly Brand[] = [
  sold({
    id: "rolling-flowers",
    quotes: [
      { text: "a flower or a plant is merely one form of Earth song, sung into specific expression at one moment in time.", by: "Stephen Harrod Buhner", of: "Plant Intelligence and the Imaginal Realm", when: "loc. 7331" },
      { text: "Peace and justice come afterward.", by: "Gene Wolfe", of: "Sword & Citadel", when: "loc. 8191" },
    ],
    name: "Rolling Flowers",
    lines: ["Rolling", "Flowers"],
    face: "grotesk",
    weight: 500,
    handle: "@rollingflowers_",
    says: "Peace on Earth",
    copy: "Peace on Earth",
    by: "by Joshua Kaplan",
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
  sold({
    id: "library",
    quotes: [
      { text: "reading while taking a shower is one of this life’s great pleasures", by: "Ben Pieratt", of: "Tweet", when: "16 Dec 2025" },
      { text: "Seated in his library, Thomas viewed the final report in his knowledge miner’s selection from the last real-time week of news.", by: "Greg Egan", of: "Permutation City", when: "loc. 2826" },
    ],
    name: "LibraryFM",
    lines: ["Libra", "ry·fm"],
    line: "Library·fm",
    face: "roman",
    handle: "@libraryfm_",
    says: "Friends with Libraries",
    copy: "Friends with Libraries",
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
  sold({
    id: "good-damn",
    quotes: [
      { text: "the news magazines were chock-full of cover stories pronouncing computer viruses worse than the plague", by: "Kevin Kelly and Andreas Lloyd", of: "Bootstrapping Complexity", when: "loc. 2910" },
      { text: "had picked up no news reports of a typhoon in the region", by: "Greg Egan", of: "Permutation City", when: "loc. 1057" },
    ],
    name: "Good Damn!",
    lines: ["Good", "Damn"],
    face: "caps",
    handle: "@gooddamn_",
    says: "It’s Not News!",
    copy: "It’s Not News!",
    palette: [Black, White, { name: "Sky", hex: "#00e1ff" }, { name: "Blue", hex: "#00b3ff" }],
    wear: { icon: ink(1, 0), shirt: ink(0, 1), phone: ink(1, 0), cover: ink([2, 3], 1), pattern: ink(0, 1) },
    chart: { ground: 1, bars: [2, 3] },
  }),
  sold({
    id: "thanks-bud",
    quotes: [
      { text: "The lament pattern—Pray, Wait and Repeat, Remain Loyal, and Give Thanks—is our most persuasive way of approaching God.", by: "Alan Pieratt, Nathan Pieratt, Erin Templeton, and Hannah McBratney", of: "Ascend: A Primer on Prayer", when: "loc. 1206" },
      { text: "when you give a gift there is momentum", by: "Lewis Hyde", of: "The Gift", when: "loc. 315" },
    ],
    name: "Thanks Bud",
    lines: ["Thanks", "Bud"],
    face: "grotesk",
    handle: "@thanks_delivery",
    says: "Send Thanks",
    copy: "Send Thanks",
    palette: [{ name: "Red", hex: "#ff002b" }, White, { name: "Petal", hex: "#ff78e1" }, { name: "Blush", hex: "#f55696" }, Black],
    wear: { icon: ink(0, 1), shirt: ink(0, 1), phone: ink(0, 1), cover: ink(0, 1), pattern: ink(0, 1) },
    chart: { ground: 1, bars: [0, 2] },
  }),
  sold({
    id: "artcorp",
    quotes: [
      { text: "How, if art is essentially a gift, is the artist to survive in a society dominated by the market?", by: "Lewis Hyde", of: "The Gift", when: "loc. 5055" },
      { text: "In a free market the people are free, the ideas are locked up.", by: "Lewis Hyde", of: "The Gift", when: "loc. 1612" },
    ],
    name: "ArtCorp",
    lines: ["ArtCorp"],
    face: "grotesk",
    handle: "@artcorpco",
    says: "New Art Money",
    copy: "New Art Money",
    palette: [{ name: "Yves", hex: "#181bc5" }, White, { name: "Gray", hex: "#c7c8c9" }],
    wear: { icon: ink(0, 1), shirt: ink(0, 1), phone: ink(1, 0), cover: ink(0, 1), pattern: ink(0, 1) },
    chart: { ground: 1, bars: [0, 2] },
  }),
  sold({
    id: "you-always-look-good",
    quotes: [
      { text: "When you apprehend something you find beautiful it becomes a part of you, you see it in your future, your dreams are changed to fit its shape.", by: "Ben Pieratt", of: "Beauty Is a Colonist", when: "27 Aug 2025" },
      { text: "Objects are “dumb, beautiful ministers” which articulate their ministration when they are accepted by the self.", by: "Lewis Hyde", of: "The Gift", when: "loc. 3225" },
    ],
    name: "You Always Look Good",
    lines: ["You Always", "Look Good"],
    face: "grotesk",
    handle: "@yalgxyz",
    says: "yalg.xyz",
    palette: [White, Black, { name: "Gray", hex: "#d1d3d4" }],
    wear: { icon: ink(1, 0), shirt: ink(1, 0), phone: ink(0, 1), cover: ink(1, 0), pattern: ink(1, 0) },
    chart: { ground: 0, bars: [1, 2] },
  }),
  sold({
    id: "morning-grid",
    quotes: [
      { text: "Every morning we pick up our desires where we left off: the same person, yet a little different too.", by: "Eknath Easwaran", of: "The Bhagavad Gita", when: "loc. 320" },
      { text: "From the moment you get up in the morning, you may need to think about what kind of breakfast you like, and what rituals make you feel comfortable in the physical world.", by: "Liz Greene", of: "Apollo’s Chariot", when: "loc. 1060" },
    ],
    name: "Morning Grid",
    lines: ["Morning", "Grid"],
    face: "grotesk",
    handle: "@morninggrid_",
    says: "Personal Dashboard",
    palette: [{ hex: "#ff4e08" }, { hex: "#9500a3" }, { hex: "#e02667" }, Black, White],
    wear: { icon: ink(0, 1), shirt: ink(3, 0), phone: ink([1, 0], 4), cover: ink(1, 4), pattern: ink(1, 0) },
    chart: { ground: 3, bars: [2, 0] },
  }),
  sold({
    id: "rosette",
    quotes: [
      { text: "Any field of life is a cloth woven with countless separate loops.", by: "Kevin Kelly and Andreas Lloyd", of: "Bootstrapping Complexity", when: "loc. 2789" },
      { text: "Each circle strengthens the others, until the whole is hard to unravel.", by: "Kevin Kelly and Andreas Lloyd", of: "Bootstrapping Complexity", when: "loc. 2789" },
    ],
    name: "Rosette",
    lines: ["Rosette"],
    face: "grotesk",
    palette: [White, { name: "Ink", hex: "#231f20" }],
    wear: { icon: art(0, 1), shirt: ink(1, 0), phone: art(0, 1), cover: ink(1, 0), pattern: ink(1, 0) },
    chart: { ground: 0, bars: [1, 0] },
  }),
  sold({
    id: "cluster",
    quotes: [
      { text: "The Net is an emblem of multiples. Out of it comes swarm being", by: "Kevin Kelly and Andreas Lloyd", of: "Bootstrapping Complexity", when: "loc. 520" },
      { text: "When the algorithmic bats were run, they flocked like real bats.", by: "Kevin Kelly and Andreas Lloyd", of: "Bootstrapping Complexity", when: "loc. 208" },
    ],
    name: "Cluster",
    lines: ["Cluster"],
    face: "grotesk",
    palette: [White, Black, { hex: "#f7f7f7" }, { hex: "#d1d1d1" }, { hex: "#b4b4b4" }],
    wear: { icon: art(1, 0), shirt: art(0, 1), phone: art(0, 1), cover: ink(1, 0), pattern: art(1, 0) },
    chart: { ground: 0, bars: [1, 4] },
  }),
  sold({
    id: "wave",
    quotes: [
      { text: "in a dynamic system the shortest distance between two points is a wave.", by: "Ben Pieratt", of: "Tweet", when: "12 Oct 2025" },
      { text: "We’re like a wave, or a shout going through the universe.", by: "Gene Wolfe", of: "The Urth of the New Sun", when: "loc. 2667" },
    ],
    name: "Wave",
    lines: ["Wave"],
    face: "grotesk",
    palette: [White, { name: "Ink", hex: "#221f1f" }],
    wear: { icon: ink(1, 0), shirt: ink(0, 1), phone: ink(0, 1), cover: ink(0, 1), pattern: ink(0, 1) },
    chart: { ground: 1, bars: [0, 1] },
  }),
  sold({
    id: "sunrise",
    quotes: [
      { text: "he is the carrier of the Sun, not the Sun itself.", by: "Liz Greene", of: "Apollo’s Chariot", when: "loc. 225" },
      { text: "The darkest hour is just before dawn. Do you know why?", by: "Genesis P-Orridge, Brion Gysin, Ira Cohen, Jhonn Balance, and Jason Louv", of: "Ultraculture Journal", when: "loc. 5183" },
    ],
    name: "Sunrise",
    lines: ["Sunrise"],
    face: "grotesk",
    palette: [
      White,
      Black,
      { name: "Violet", hex: "#662db2" },
      { name: "Green", hex: "#1bca56" },
      { name: "Blue", hex: "#1b5cd3" },
      { name: "Orange", hex: "#f18f0b" },
      { name: "Red", hex: "#e31c24" },
      { name: "Yellow", hex: "#ffde00" },
    ],
    wear: { icon: art(1, 0), shirt: art(0, 1), phone: art(1, 0), cover: ink(7, 1), pattern: art(0, 1) },
    chart: { ground: 0, bars: [4, 6] },
  }),
  sold({
    id: "pyramids",
    quotes: [
      { text: "“As above, so below,” the most famous tenet of Hermeticism, states that the part contains the pattern of the whole", by: "Jim DeKorne", of: "The Cracking Tower", when: "loc. 542" },
      { text: "the servants of Ptah who fashions the Egg of the Universe upon a potter’s wheel", by: "Manly P. Hall", of: "How to Understand Your Bible", when: "loc. 168" },
    ],
    name: "Pyramids",
    lines: ["Pyramids"],
    face: "grotesk",
    palette: [White, { name: "Ink", hex: "#231f20" }, { name: "Teal", hex: "#00948e" }, { name: "Gray", hex: "#525252" }],
    wear: { icon: art(0, 1), shirt: ink(2, 0), phone: art(0, 1), cover: ink(1, 0), pattern: ink(2, 1) },
    chart: { ground: 0, bars: [2, 3] },
  }),
];

/** Every brand, the shipped ones first. */
export const BRANDS: readonly Brand[] = [...SHIPPED, ...STORE];
