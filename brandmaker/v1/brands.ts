import { MARKS, SKETCH_IDS } from "./marks";

/**
 * A brand, as far as the things need one: a mark, a name, and what colour
 * each thing is when it wears them.
 *
 * Six are set by hand, from pre-brand.com. The rest are worked out from
 * nothing but a sketch (`derive`), which is the point: the same things take
 * whatever geometry they are given.
 */

/** A flat colour, or two that run from the top to the bottom. */
export type Ground = string | readonly [string, string];

/** How a name is set where the brand sets it: the shirt, the cover, the phone. */
export type Face = "grotesk" | "caps" | "roman" | "mono";

/** One surface: what it is filled with, what is put on it, and whether the mark goes on as drawn or in one ink. */
export type Side = { ground: Ground; on: string; draw: "art" | "ink" };

export type Swatch = { name?: string; fill: Ground };

export type Brand = {
  id: string;
  /** Which of MARKS it wears. */
  mark: string;
  /** Its name, as a profile gives it. */
  name: string;
  /** The name set large, a line at a time. Without it the mark stands where the name would. */
  lines?: readonly string[];
  face: Face;
  weight?: number;
  handle: string;
  /** What it says for itself. */
  says?: string;
  icon: Side;
  shirt: Side;
  cover: Side;
  banner: Side;
  avatar: Side;
  phone: Side;
  chart: { ground: string; ink: string; bars: readonly [string, string] };
  swatches: readonly Swatch[];
  /** Whose it is, where it is not Ben's. */
  by?: string;
};

const WHITE = "#ffffff";
const BLACK = "#000000";

const ink = (ground: Ground, on: string): Side => ({ ground, on, draw: "ink" });
const art = (ground: Ground, on = BLACK): Side => ({ ground, on, draw: "art" });

/** The six on pre-brand.com that are still for sale, in the store's order, in the store's colours. */
export const STORE: readonly Brand[] = [
  {
    id: "rolling-flowers",
    mark: "rolling-flowers",
    name: "Rolling Flowers",
    lines: ["Rolling", "Flowers"],
    face: "grotesk",
    weight: 500,
    handle: "@rollingflowers_",
    says: "Peace on Earth",
    icon: ink("#a2e0e0", "#182d30"),
    shirt: ink("#deffb7", "#36a977"),
    cover: ink("#182d30", WHITE),
    banner: ink("#36a977", "#deffb7"),
    avatar: ink("#deffb7", "#182d30"),
    phone: ink("#182d30", "#a2e0e0"),
    chart: { ground: WHITE, ink: "#182d30", bars: ["#182d30", "#36a977"] },
    swatches: [
      { name: "Bone", fill: WHITE },
      { name: "Moss", fill: "#182d30" },
      { name: "Wind", fill: "#a2e0e0" },
      { name: "Glade", fill: "#deffb7" },
      { name: "Tree", fill: "#36a977" },
    ],
    by: "Joshua Kaplan",
  },
  {
    id: "library",
    mark: "library",
    name: "LibraryFM",
    lines: ["Libra", "ry·fm"],
    face: "roman",
    handle: "@libraryfm_",
    says: "Friends with Libraries",
    icon: ink(BLACK, WHITE),
    shirt: ink(BLACK, WHITE),
    cover: ink(BLACK, WHITE),
    banner: ink("#e6e2dd", BLACK),
    avatar: ink(BLACK, WHITE),
    phone: ink("#c78349", BLACK),
    chart: { ground: BLACK, ink: WHITE, bars: ["#888f8b", "#f7e4c8"] },
    swatches: [
      { name: "White", fill: WHITE },
      { name: "Black", fill: BLACK },
      { name: "Le Guin", fill: "#e6e2dd" },
      { name: "Burroughs", fill: "#c78349" },
      { name: "Steinbeck", fill: "#69654d" },
      { name: "Tidbeck", fill: "#888f8b" },
    ],
  },
  {
    id: "good-damn",
    mark: "good-damn",
    name: "Good Damn!",
    lines: ["Good", "Damn"],
    face: "caps",
    handle: "@gooddamn_",
    says: "It’s Not News!",
    icon: ink(BLACK, WHITE),
    shirt: ink(BLACK, WHITE),
    cover: ink(["#00e1ff", "#00b3ff"], WHITE),
    banner: ink(BLACK, WHITE),
    avatar: ink(["#00e1ff", "#00b3ff"], WHITE),
    phone: art(WHITE),
    chart: { ground: WHITE, ink: BLACK, bars: ["#00e1ff", "#00b3ff"] },
    swatches: [
      { name: "Black", fill: BLACK },
      { name: "White", fill: WHITE },
      { name: "Sky", fill: ["#00e1ff", "#00b3ff"] },
    ],
  },
  {
    id: "thanks-bud",
    mark: "thanks-bud",
    name: "Thanks Bud",
    lines: ["Thanks", "Bud"],
    face: "grotesk",
    handle: "@thanks_delivery",
    says: "Send Thanks",
    icon: ink("#ff002b", WHITE),
    shirt: ink("#ff002b", WHITE),
    cover: ink("#ff002b", WHITE),
    banner: ink("#ff002b", WHITE),
    avatar: ink("#ff002b", WHITE),
    phone: ink("#ff002b", WHITE),
    chart: { ground: WHITE, ink: BLACK, bars: ["#ff002b", "#ff78e1"] },
    swatches: [
      { name: "Red", fill: "#ff002b" },
      { name: "White", fill: WHITE },
      { name: "Petal", fill: "#ff78e1" },
      { name: "Blush", fill: "#f55696" },
      { name: "Black", fill: BLACK },
    ],
  },
  {
    id: "artcorp",
    mark: "artcorp",
    name: "ArtCorp",
    lines: ["ArtCorp"],
    face: "grotesk",
    handle: "@artcorpco",
    says: "New Art Money",
    icon: art(WHITE),
    shirt: ink("#181bc5", WHITE),
    cover: ink("#181bc5", WHITE),
    banner: ink("#181bc5", WHITE),
    avatar: ink("#181bc5", WHITE),
    phone: ink("#181bc5", WHITE),
    chart: { ground: WHITE, ink: "#181bc5", bars: ["#181bc5", "#c7c8c9"] },
    swatches: [
      { name: "Yves", fill: "#181bc5" },
      { name: "White", fill: WHITE },
      { name: "Gray", fill: "#c7c8c9" },
    ],
  },
  {
    id: "you-always-look-good",
    mark: "you-always-look-good",
    name: "You Always Look Good",
    lines: ["You Always", "Look Good"],
    face: "grotesk",
    handle: "@yalgxyz",
    says: "yalg.xyz",
    icon: ink(BLACK, WHITE),
    shirt: ink(BLACK, WHITE),
    cover: ink(BLACK, WHITE),
    banner: ink(BLACK, WHITE),
    avatar: ink(BLACK, WHITE),
    phone: art(WHITE),
    chart: { ground: WHITE, ink: BLACK, bars: [BLACK, "#d1d3d4"] },
    swatches: [
      { name: "White", fill: WHITE },
      { name: "Black", fill: BLACK },
    ],
  },
];

/* ── A brand from nothing but a sketch ────────────────────────────────── */

type Rgb = readonly [number, number, number];

export function rgb(hex: string): Rgb {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

const toHex = ([r, g, b]: Rgb) => "#" + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");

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

const far = (a: string, b: string) => {
  const [p, q] = [rgb(a), rgb(b)];
  return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) > 70;
};

/** A colour, as against a grey, a black or a white. */
const coloured = (hex: string) => {
  const [r, g, b] = rgb(hex);
  const [top, low] = [Math.max(r, g, b), Math.min(r, g, b)];
  return top > 50 && (top - low) / top > 0.2;
};

const mix = (a: string, b: string, t: number) => {
  const [p, q] = [rgb(a), rgb(b)];
  return toHex([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t]);
};

/** The first colour of a ground: what shows through a hole in the ink. */
export const flat = (ground: Ground) => (typeof ground === "string" ? ground : ground[0]);

/**
 * A brand worked out from a sketch alone. Its heaviest colour is the
 * brand's; the next one that is not the same is the second. Whatever is
 * filled with the brand's colour takes the mark in one ink, and a mark of
 * several colours is shown as drawn wherever the ground is plain.
 */
export function derive(id: string): Brand {
  const mark = MARKS[id];
  const made = mark.colors.map(([hex]) => hex).filter((hex) => light(hex) < 0.92);
  const tints = made.filter(coloured);
  const apart = made.filter((hex, i) => made.slice(0, i).every((seen) => far(seen, hex)));
  const several = mark.shaded || apart.length > 1;

  const first = tints[0] ?? BLACK;
  const second = tints.find((hex) => far(hex, first)) ?? (tints.length ? mix(first, WHITE, 0.62) : "#c8c8c8");
  const on = over(first);

  // As drawn, it goes on white unless it is too pale to be seen there.
  const pale = made.length > 0 && made.every((hex) => light(hex) > 0.55);
  const plain: Side = several ? art(pale ? BLACK : WHITE, pale ? WHITE : BLACK) : ink(first, on);
  const full = ink(first, on);

  const rest = tints.filter((hex) => far(hex, first) && far(hex, second));
  const swatches: Swatch[] = [{ fill: first }, { fill: on }, { fill: second }];
  for (const hex of rest) {
    if (swatches.length >= 5) break;
    if (swatches.every((s) => far(flat(s.fill), hex))) swatches.push({ fill: hex });
  }

  return {
    id,
    mark: id,
    name: id.toUpperCase(),
    face: "mono",
    handle: `@${id}`,
    icon: plain,
    shirt: full,
    cover: full,
    banner: full,
    avatar: plain,
    phone: plain,
    chart: { ground: WHITE, ink: BLACK, bars: [first, second] },
    swatches,
  };
}

/** The sketches that were never a brand. */
export const SKETCHES: readonly Brand[] = SKETCH_IDS.map(derive);

export const BRANDS: readonly Brand[] = [...STORE, ...SKETCHES];
