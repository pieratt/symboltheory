/**
 * The shapes a dot can turn out to be: the garden. Each is one primitive, and
 * each has a nature. The wall, the snake and the tree are off Ben's board
 * (symboltheory_1a.ai); the rest were asked for in words, and drawn here. Two
 * more are kept and not shown: the arch, and the sun, which is his drawing
 * (`SHELVED`).
 *
 *   dock      symbol            pulled out                         woken
 *   dots      four discs        balls, four then one then four     each drops out and bounces
 *   wave      scribble          a line drawn in the air            is the line, and draws itself on
 *   leaf      sprig             a bloom about its stem             grows on by its own leaves, and forks
 *   man       head, shoulders   a body that is round every way     his head is a balloon and his body its anchor, on a thread
 *   stripes   rows              walls, all of a height             every wall grows the way it lies, off the page and on again
 *   cloud     cloud             clouds, one behind another         each goes up in a wind of its own
 *   wings     four wings        the wings lift                     flies about, near and far, and settles on things
 *   arrow     faceted dart      a ship, to a point                 flies, flocks, shoots
 *   square    rows              walls, all of a height             made one wall, whose end runs on and turns
 *
 * The last two are from the draft before this one (builder/v2), as they were
 * there (13 December 2026: "bring the animated shapes from the previous v2 to
 * this page as well: the flying spaceship triangle and the L-shaped cut maze
 * thing too").
 *
 * A layer is one filled path of the symbol, in the order it is drawn, in the
 * units it was drawn in with y going down; they are set in a square when they
 * are built. A dock mark is drawn in a square from -0.5 to 0.5, and is filled
 * unless it has a stroke.
 */
/** One with `rise` comes up out of the page when its symbol is pulled, though the rest of that symbol goes down into it. One with `flat` stays a thin sheet when the rest of its symbol is turned into something round. */
export type SketchLayer = { fill: string; d: string; rule?: string; rise?: boolean; flat?: boolean };
export type DockMark = { d: string; stroke?: number };

/** What a shape does when it is woken. */
export type Nature = "maze" | "ship" | "snake" | "saw" | "void" | "vine" | "ball" | "stair" | "man" | "cloud" | "peak";

/** What a symbol becomes when it is pulled out. */
export type Pull =
  /** Every row a wall, all of a height. */
  | { kind: "rows" }
  /** Every layer comes to the one point they share, so many sides of the square above it. */
  | { kind: "dart"; tall: number }
  /** A wire along a line, given as x, y, x, y in the symbol's square, so wide either side. */
  | { kind: "line"; path: number[]; half: number }
  /** Needles every way out of the middle. A second layer is the ring round them, and stays a ring. */
  | { kind: "spikes" }
  /** Down into the page and away, by steps. The first layer is the mouth; the rest are its lines, but for any that rise: those come up out of it as they are. */
  | { kind: "pit" }
  /** One vine, longer: its foot stays where it is and its tip comes away, and more of it comes out at the foot. */
  | { kind: "vine" }
  /** Every disc a ball. */
  | { kind: "balls" }
  /** Every disc a ball, and behind each lot of them one ball more, lying in the hollow between them: four, one, four, one. */
  | { kind: "pack"; name: string }
  /** Every outline turned about its own upright middle: a body that is round from every side, and is whole when it is as deep as the widest of them is wide. */
  | { kind: "lathe"; name: string }
  /** Its outline stays a slab, and a stair comes through the middle of it: up and to the right, and down and to the left, a step further each way the deeper it is. */
  | { kind: "stair" }
  /** Every layer a wing, or two: each lifts about the line down the middle, as far as the pull, and is right up when it is so deep. */
  | { kind: "wings"; tall: number }
  /** Clouds, each a heap of balls: the first is the one that is drawn, as x, y and radius in the units it is drawn in, and behind it are the others, one after another the deeper it is. */
  | { kind: "puffs"; balls: number[][]; others: number[][][] }
  /** Every layer but the last comes to a point over the middle, so many sides of the square above it: a mountain, each side of it one of `sides`. The last is a sun, and goes out beside it. */
  | { kind: "peak"; tall: number; sides: string[] };

export type Sketch = {
  id: string;
  name: string;
  source: string;
  /** His three words for it. */
  words: [string, string, string];
  nature: Nature;
  /** Which way its nose points in its square, if it goes nose first. */
  nose?: [number, number];
  /** Which effect it starts in, by its id: every shape starts in one of its own. */
  skin: string;
  /** It is in no hurry: one that flies does not dart or shoot. */
  calm?: boolean;
  dock: DockMark[];
  layers: SketchLayer[];
  pull: Pull;
};

const INK = "#0b0b0b";
const BOARD = "symboltheory_1a.ai";

/** A square of rows on a grid: so many bars one above another, each a unit thick with a unit between, and as long as they are high together. */
export function rowLayers(rows: number): SketchLayer[] {
  const wide = 2 * rows - 1;
  const bars: string[] = [];
  for (let r = 0; r < rows; r += 1) bars.push(`M 0 ${2 * r} H ${wide} V ${2 * r + 1} H 0 Z`);
  return [{ fill: INK, d: bars.join(" ") }];
}

/** Three bars of one width through a middle, as one outline: six rays, one of them straight up. */
function asterisk(): string {
  const reach = 26.8;
  const half = 1.9;
  /* Where one ray's side meets the next one's. */
  const crook = half / Math.sin(Math.PI / 6);
  const points: string[] = [];
  for (let i = 0; i < 6; i += 1) {
    const a = Math.PI / 2 + (i * Math.PI) / 3;
    const cos = Math.cos(a);
    const sin = Math.sin(a);
    const before = a - Math.PI / 6;
    points.push(`${(Math.cos(before) * crook).toFixed(3)} ${(Math.sin(before) * crook).toFixed(3)}`);
    points.push(`${(cos * reach + sin * half).toFixed(3)} ${(sin * reach - cos * half).toFixed(3)}`);
    points.push(`${(cos * reach - sin * half).toFixed(3)} ${(sin * reach + cos * half).toFixed(3)}`);
  }
  return `M ${points.join(" L ")} Z`;
}

/** The ring round it, halfway out along its rays: a halo. */
function halo(): string {
  const r = 14.2;
  const half = 1.5;
  const circle = (at: number) => `M ${at} 0 A ${at} ${at} 0 1 1 ${-at} 0 A ${at} ${at} 0 1 1 ${at} 0 Z`;
  return `${circle(r + half)} ${circle(r - half)}`;
}

/** One disc of the four, about a middle. */
export function disc(x: number, y: number): string {
  const r = 12.83;
  return `M ${x + r} ${y} A ${r} ${r} 0 1 1 ${x - r} ${y} A ${r} ${r} 0 1 1 ${x + r} ${y} Z`;
}

/** Four discs, two by two. */
function discs(): string {
  const at = 14.8;
  return [disc(-at, -at), disc(at, -at), disc(-at, at), disc(at, at)].join(" ");
}

/* The sprig's two leaves-and-leaves, one above the other on one stem. */
export const WINGS = (y: number) =>
  `M 2497.39 ${6926.6 + y} C 2497.39 ${6943.67 + y} 2466.49 ${6933.5 + y} 2466.49 ${6957.5 + y} C 2466.49 ${6933.02 + y} 2435.6 ${6943.67 + y} 2435.6 ${6926.6 + y} C 2435.6 ${6909.55 + y} 2466.49 ${6915.2 + y} 2466.49 ${6946.57 + y} C 2466.49 ${6915.67 + y} 2497.39 ${6909.55 + y} 2497.39 ${6926.6 + y} Z`;

const GREEN = "#127a3a";
const RED = "#b8050e";


/* A cloud: three rounds of it standing on one flat foot. As x, y and radius, with y going down. */
const PUFFS: number[][] = [
  [-27, 10, 17],
  [-4, -6, 25],
  [25, 7, 20],
];
/** What its foot is filled in with between the first and the last of them, when it is a heap of balls. */
const PUFF_FILL: number[] = [-2, 12, 16];
/** The clouds behind the first, in the same units: none of them like another. A round one, a tall one, a long low one, a small one, and a fat one with a head. */
const OTHER_CLOUDS: number[][][] = [
  [
    [-9, 4, 21],
    [13, 0, 17],
  ],
  [
    [0, 12, 17],
    [3, -12, 14],
    [-12, 6, 11],
  ],
  [
    [-26, 8, 11],
    [-9, 3, 15],
    [9, 5, 13],
    [25, 9, 10],
  ],
  [
    [-5, 6, 13],
    [8, 3, 10],
  ],
  [
    [0, 9, 24],
    [-17, 14, 13],
    [15, -6, 14],
  ],
];

/** The cloud's outline: how far it goes every way from a place inside it, round all three and the foot they stand on. */
function cloud(k = 1): string {
  const ox = -2;
  const oy = 8;
  const foot = 27;
  const left = PUFFS[0][0];
  const right = PUFFS[2][0];
  const points: string[] = [];
  const steps = 220;
  for (let i = 0; i < steps; i += 1) {
    const angle = (i / steps) * Math.PI * 2;
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    let far = 0;
    for (const [x, y, r] of PUFFS) {
      /* Where the line from the middle leaves this round, if it is ever in it. */
      const bx = ox - x;
      const by = oy - y;
      const b = bx * dx + by * dy;
      const under = b * b - (bx * bx + by * by - r * r);
      if (under > 0) far = Math.max(far, -b + Math.sqrt(under));
    }
    /* And where it leaves the foot: the room between the two end ones, from halfway up them down to the ground. */
    let t = Infinity;
    if (dx > 1e-9) t = Math.min(t, (right - ox) / dx);
    if (dx < -1e-9) t = Math.min(t, (left - ox) / dx);
    if (dy > 1e-9) t = Math.min(t, (foot - oy) / dy);
    if (dy < -1e-9) t = Math.min(t, (oy - 2) / -dy);
    far = Math.max(far, t);
    points.push(`${((ox + dx * far) * k).toFixed(4)} ${((oy + dy * far) * k).toFixed(4)}`);
  }
  return `M ${points.join(" L ")} Z`;
}

/** One of the other clouds as it would be drawn flat: how far it goes every way from the middle of it, round all its balls. */
export function heap(balls: number[][]): string {
  let ox = 0;
  let oy = 0;
  let all = 0;
  for (const [x, y, r] of balls) {
    ox += x * r * r;
    oy += y * r * r;
    all += r * r;
  }
  ox /= all;
  oy /= all;
  const points: string[] = [];
  const steps = 160;
  for (let i = 0; i < steps; i += 1) {
    const angle = (i / steps) * Math.PI * 2;
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    let far = 1;
    for (const [x, y, r] of balls) {
      const bx = ox - x;
      const by = oy - y;
      const b = bx * dx + by * dy;
      const under = b * b - (bx * bx + by * by - r * r);
      if (under > 0) far = Math.max(far, -b + Math.sqrt(under));
    }
    points.push(`${(ox + dx * far).toFixed(4)} ${(oy + dy * far).toFixed(4)}`);
  }
  return `M ${points.join(" L ")} Z`;
}

/* The man: a head, and the shoulders under it. In a square a hundred across. */
const HEAD = "M 69 23 A 19 19 0 1 1 31 23 A 19 19 0 1 1 69 23 Z";
const SHOULDERS = "M 10 100 L 10 80 A 40 33 0 0 1 90 80 L 90 100 Z";
/** The two of them, for either by itself: the head first. */
export const MAN_PARTS = [HEAD, SHOULDERS];
/** What the other half of a man is drawn in. */
export const PALE = "#dcdcdc";

/* The sun: Ben's diamond, as he drew it. Five rays from its lowest corner, and the sun that is rising there. */
const SUN_RAYS: [string, string][] = [
  ["#5e2fa9", "M 169.36 338.73 L 0 169.36 L 55.94 113.42 Z"],
  ["#5ec766", "M 169.36 338.73 L 55.94 113.42 L 116.51 52.85 Z"],
  ["#2e5ccc", "M 169.36 338.73 L 116.51 52.85 L 169.36 0 L 222.22 52.85 Z"],
  ["#e39536", "M 169.36 338.73 L 222.22 52.85 L 282.79 113.42 Z"],
  ["#cf3630", "M 169.36 338.73 L 282.79 113.42 L 338.73 169.36 Z"],
];
const SUN_DISC = "M 169.36 338.73 L 106.84 276.21 A 88.42 88.42 0 0 1 231.88 276.21 Z";

export const SKETCHES: Sketch[] = [
  {
    /* It was an apple, and is still known as one: now only a ball. */
    id: "apple",
    name: "Sphere",
    source: BOARD,
    words: ["Create", "Fun", "Bounce"],
    nature: "ball",
    skin: "candy",
    /* A grid of dots, as it is: not one disc. */
    dock: [{ d: [-0.235, 0.235].flatMap((y) => [-0.235, 0.235].map((x) => `M ${x + 0.195} ${y} A 0.195 0.195 0 1 1 ${x - 0.195} ${y} A 0.195 0.195 0 1 1 ${x + 0.195} ${y} Z`)).join(" ") }],
    layers: [{ fill: RED, d: discs() }],
    pull: { kind: "pack", name: "Spheres" },
  },
  {
    id: "scribble",
    name: "Snake",
    source: BOARD,
    words: ["Express", "Explore", "Create"],
    nature: "snake",
    skin: "rainbow",
    nose: [0.55, 0.83],
    dock: [{ d: "M -0.479 0 C -0.008 0.467 0.085 -0.526 0.479 0", stroke: 0.0715 }],
    layers: [{ fill: INK, d: "M 2163.71 6935.38 C 2171.24 6925.74 2191.55 6901.82 2204.65 6903.49 C 2209.92 6904.53 2210.62 6910.16 2209.34 6914.27 C 2206.73 6922.98 2201.07 6930 2195.84 6936.97 C 2188.99 6945.83 2181.5 6954.32 2174.68 6963.07 C 2172.68 6965.77 2170.42 6968.55 2169.45 6971.29 C 2169.54 6970.49 2168.91 6969.46 2168.2 6969.04 C 2168.11 6968.96 2167.94 6968.9 2167.88 6968.87 C 2167.77 6968.79 2167.55 6968.77 2167.56 6968.75 C 2172.52 6968 2177.77 6965.16 2182.42 6962.75 C 2192.18 6957.47 2201.36 6951.18 2210.89 6945.28 C 2214 6943.41 2217.3 6941.39 2220.9 6939.99 C 2222.01 6939.57 2223.36 6939.21 2224.6 6939.23 C 2225.93 6939.25 2227.28 6939.71 2228.28 6940.62 C 2232.8 6945.03 2226.96 6952.34 2224.45 6956.29 C 2220.02 6963.04 2214.36 6972.2 2215.51 6980.43 C 2215.79 6981.5 2216.02 6981.93 2216.53 6982.21 C 2217.93 6982.62 2219.39 6981.77 2220.8 6980.89 C 2225 6977.99 2228.27 6973.32 2231.16 6968.99 L 2233.92 6970.45 C 2232.78 6973.08 2231.49 6975.68 2229.93 6978.17 C 2226.97 6982.7 2222.72 6988.21 2216.55 6988.35 C 2210.85 6988.35 2208.21 6981.96 2208.41 6977.15 C 2208.47 6970.77 2210.55 6965 2213.24 6959.46 C 2215.52 6954.52 2219.11 6950.02 2221.28 6945.16 L 2221.41 6944.83 L 2221.48 6944.59 C 2221.52 6944.45 2221.5 6944.39 2221.5 6944.59 C 2221.45 6946.02 2222.76 6947.49 2224.2 6947.69 C 2224.35 6947.72 2224.51 6947.72 2224.66 6947.71 C 2224.68 6947.7 2224.64 6947.72 2224.64 6947.72 C 2224.62 6947.73 2224.61 6947.73 2224.59 6947.73 C 2221.36 6948.84 2218.51 6950.81 2215.39 6952.63 C 2210.68 6955.5 2205.96 6958.56 2201.17 6961.54 C 2192.6 6966.76 2183.89 6972.29 2174.26 6975.61 C 2170.51 6976.91 2164.11 6978.49 2161.8 6973.66 C 2160.93 6971.77 2161.29 6969.66 2162.02 6967.9 C 2163.6 6964.21 2166.15 6961.09 2168.41 6958.17 C 2172 6953.67 2175.69 6949.43 2179.39 6945.21 C 2186.56 6936.91 2194.13 6928.54 2199.97 6919.38 C 2201.75 6916.38 2204.01 6912.53 2203.66 6909.44 C 2201.98 6908.86 2199.12 6910.08 2197.27 6910.91 C 2185.17 6917.21 2175.48 6927.33 2166.1 6937.39 C 2166.1 6937.39 2163.71 6935.38 2163.71 6935.38" }],
    pull: {
      kind: "line",
      half: 0.0399,
      path: [-0.3726, 0.1272, -0.3520, 0.1531, -0.3299, 0.1777, -0.3077, 0.2022, -0.2850, 0.2264, -0.2617, 0.2499, -0.2383, 0.2733, -0.2145, 0.2963, -0.1903, 0.3189, -0.1655, 0.3409, -0.1398, 0.3618, -0.1137, 0.3821, -0.0869, 0.4016, -0.0593, 0.4199, -0.0308, 0.4368, -0.0006, 0.4502, 0.0312, 0.4592, 0.0641, 0.4619, 0.0929, 0.4487, 0.1026, 0.4180, 0.1001, 0.3851, 0.0901, 0.3536, 0.0764, 0.3235, 0.0606, 0.2944, 0.0433, 0.2662, 0.0250, 0.2386, 0.0058, 0.2116, -0.0135, 0.1847, -0.0342, 0.1588, -0.0545, 0.1327, -0.0754, 0.1070, -0.0964, 0.0814, -0.1177, 0.0561, -0.1389, 0.0306, -0.1603, 0.0053, -0.1818, -0.0198, -0.2030, -0.0453, -0.2245, -0.0705, -0.2458, -0.0958, -0.2670, -0.1212, -0.2880, -0.1469, -0.3085, -0.1729, -0.3285, -0.1993, -0.3501, -0.2242, -0.3718, -0.2487, -0.3803, -0.2804, -0.3725, -0.3115, -0.3436, -0.3249, -0.3112, -0.3203, -0.2829, -0.3036, -0.2537, -0.2882, -0.2236, -0.2743, -0.1939, -0.2598, -0.1643, -0.2449, -0.1349, -0.2297, -0.1064, -0.2129, -0.0777, -0.1963, -0.0492, -0.1794, -0.0210, -0.1621, 0.0073, -0.1450, 0.0354, -0.1275, 0.0633, -0.1096, 0.0913, -0.0918, 0.1195, -0.0745, 0.1474, -0.0568, 0.1754, -0.0390, 0.2033, -0.0212, 0.2268, 0.0020, 0.2511, 0.0245, 0.2812, 0.0371, 0.3135, 0.0354, 0.3363, 0.0121, 0.3362, -0.0205, 0.3215, -0.0496, 0.2980, -0.0728, 0.2746, -0.0962, 0.2561, -0.1237, 0.2394, -0.1522, 0.2234, -0.1812, 0.2085, -0.2108, 0.1956, -0.2413, 0.1847, -0.2725, 0.1763, -0.3046, 0.1704, -0.3371, 0.1697, -0.3702, 0.1740, -0.4030, 0.1837, -0.4343, 0.2078, -0.4557, 0.2406, -0.4570, 0.2719, -0.4470, 0.2994, -0.4287, 0.3236, -0.4062, 0.3450, -0.3809, 0.3650, -0.3545, 0.3830, -0.3267, 0.4005, -0.2987],
    },
  },
  {
    id: "bloom",
    name: "Tree",
    source: BOARD,
    words: ["Grow", "Spread", "Thrive"],
    nature: "vine",
    skin: "noir",
    dock: [{ d: "M -0.414 0.414 A 0.828 0.828 0 0 1 0.414 -0.414 A 0.828 0.828 0 0 1 -0.414 0.414 Z" }],
    layers: [{ fill: GREEN, d: `${WINGS(0)} ${WINGS(23.83)}` }],
    pull: { kind: "vine" },
  },
  {
    id: "man",
    name: "Man",
    source: "asked for",
    words: ["Float", "Anchor", "Tether"],
    nature: "man",
    skin: "gold",
    dock: [{ d: "M 0.17 -0.25 A 0.17 0.17 0 1 1 -0.17 -0.25 A 0.17 0.17 0 1 1 0.17 -0.25 Z" }, { d: "M -0.36 0.44 L -0.36 0.27 A 0.36 0.3 0 0 1 0.36 0.27 L 0.36 0.44 Z" }],
    layers: [{ fill: INK, d: `${HEAD} ${SHOULDERS}` }],
    pull: { kind: "lathe", name: "Man" },
  },
  {
    id: "maze",
    name: "Wall",
    source: BOARD,
    /* The board's three words for this are the maze's, which has them again now that it is back. */
    words: ["Extend", "Wrap", "Bend"],
    nature: "maze",
    skin: "chrome",
    dock: [{ d: "M -0.42 -0.42 H 0.42 V -0.3 H -0.42 Z M -0.42 -0.18 H 0.42 V -0.06 H -0.42 Z M -0.42 0.06 H 0.42 V 0.18 H -0.42 Z M -0.42 0.3 H 0.42 V 0.42 H -0.42 Z" }],
    layers: rowLayers(8),
    pull: { kind: "rows" },
  },
  {
    id: "cloud",
    name: "Cloud",
    source: "asked for",
    words: ["Drift", "Gather", "Billow"],
    nature: "cloud",
    skin: "chalk",
    dock: [{ d: cloud(0.0105) }],
    layers: [{ fill: "#d4d4d4", d: cloud() }],
    pull: { kind: "puffs", balls: [...PUFFS, PUFF_FILL], others: OTHER_CLOUDS },
  },
  {
    id: "butterfly",
    name: "Butterfly",
    source: "asked for",
    words: ["Flutter", "Wander", "Settle"],
    nature: "ship",
    calm: true,
    nose: [0, 1],
    skin: "holo",
    dock: [
      { d: "M 0.03 -0.03 L 0.47 -0.4 L 0.36 0.06 Z M -0.03 -0.03 L -0.47 -0.4 L -0.36 0.06 Z" },
      { d: "M 0.03 0.03 L 0.33 0.11 L 0.15 0.43 Z M -0.03 0.03 L -0.33 0.11 L -0.15 0.43 Z" },
    ],
    layers: [
      { fill: "#6b6bc7", d: "M 52 47 L 98 10 L 86 56 Z M 48 47 L 2 10 L 14 56 Z" },
      { fill: "#6d6e71", d: "M 52 53 L 84 61 L 66 93 Z M 48 53 L 16 61 L 34 93 Z" },
      /* It had a body down the middle, and has none now (13 December 2026: "lose the center shape, just the wings"). */
    ],
    pull: { kind: "wings", tall: 0.4 },
  },
  {
    id: "ship",
    name: "Ship",
    source: BOARD,
    words: ["Speed", "Agility", "Flight"],
    nature: "ship",
    nose: [0.74, 0.67],
    skin: "gloss",
    dock: [{ d: "M 0.461 -0.466 L -0.46 -0.169 L 0.059 -0.079 L 0.176 0.466 Z" }],
    layers: [
      { fill: "#6b6bc7", d: "M 2063.11 6930.57 L 2129.07 6906.96 L 2091.39 6939.21 Z" },
      { fill: "#6d6e71", d: "M 2063.11 6930.57 L 2091.39 6939.21 L 2097.16 6971.67 Z" },
      { fill: INK, d: "M 2129.07 6906.96 L 2097.16 6971.67 L 2091.39 6939.21 Z" },
    ],
    pull: { kind: "dart", tall: 0.36 },
  },
  {
    /* The same rows as the wall, and another thing when it is woken (labyrinth.ts). */
    id: "labyrinth",
    name: "Maze",
    source: BOARD,
    words: ["Maze", "Explore", "Civilize"],
    nature: "maze",
    skin: "copper",
    dock: [{ d: "M -0.417 -0.417 H 0.417 V 0.417 H -0.417 Z", stroke: 0.08 }],
    layers: rowLayers(8),
    pull: { kind: "rows" },
  },
];

/** Two that are kept, and are not in the dock for now: the arch, and the sun with its mountain. */
export const SHELVED: Sketch[] = [
  {
    id: "death",
    name: "Death",
    source: BOARD,
    words: ["Worship", "Cleanse", "Destroy"],
    nature: "stair",
    skin: "noir",
    dock: [{ d: "M 0.412 0.491 L -0.412 0.491 L -0.412 -0.079 A 0.412 0.412 0 0 1 0.412 -0.079 Z" }],
    /* The arch and nothing in it. Its stair is not drawn: it is what the arch is pulled out into. */
    layers: [{ fill: INK, d: "M 2408.99 6976.22 L 2356.29 6976.22 L 2356.29 6939.7 A 26.35 26.35 0 0 1 2408.99 6939.7 Z" }],
    pull: { kind: "stair" },
  },
  {
    id: "sun",
    name: "Sunlight",
    source: "Ben's diamond",
    words: ["Rise", "Light", "Claim"],
    nature: "peak",
    skin: "ink",
    dock: [{ d: "M 0 -0.4 L 0.46 0.38 L -0.46 0.38 Z" }],
    layers: [...SUN_RAYS.map(([fill, d]) => ({ fill, d })), { fill: "#ffde00", d: SUN_DISC }],
    /* Its sides, going round from the lower left: the two outer rays keep their own, and the two between them are the rays that were at the top. */
    pull: { kind: "peak", tall: 0.5, sides: ["#5e2fa9", "#5ec766", "#e39536", "#cf3630"] },
  },
];

const called = (id: string) => [...SKETCHES, ...SHELVED].find((sketch) => sketch.id === id) as Sketch;

/** The balls, for one of them by itself. */
export const APPLE = called("apple");

/** The clouds, for one of them by itself, and the ones that are behind the first. */
export const CLOUD = called("cloud");
export const CLOUDS_BEHIND = OTHER_CLOUDS;

/** The sprig, for one pair of its leaves by itself. */
export const BLOOM = called("bloom");

/** The man, and the other half of him: the same, in the other colour. */
export const MAN = called("man");
