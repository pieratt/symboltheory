/**
 * The seven shapes a dot can turn out to be. Each is one primitive, and each
 * has a nature. They are Ben's, taken off his board (symboltheory_1a.ai) point
 * for point: the mark it waits as in the dock, the symbol it is pulled apart
 * into, what that becomes when it is pulled out, and what it does when woken.
 *
 *   dock      symbol            pulled out                 woken
 *   square    maze              tiers, higher further in   every wall grows, nests, opens
 *   arrow     faceted dart      a ship, to a point         flies, flocks, shoots
 *   wave      scribble          a line drawn in the air    is the line, and draws itself on
 *   star      asterisk, ringed  an orb of spires, haloed   spins and cuts in its own light and smoke
 *   arch      arch with stairs  its stair comes out of it  takes in whatever comes to it
 *   leaf      sprig             a bloom about its stem     grows on by its own leaves, and forks
 *   disc      four discs        balls                      each ball drops out and bounces
 *
 * A layer is one filled path of the symbol, in the order it is drawn, in the
 * units it was drawn in with y going down; they are set in a square when they
 * are built. A dock mark is drawn in a square from -0.5 to 0.5, and is filled
 * unless it has a stroke.
 */
/** One with `rise` comes up out of the page when its symbol is pulled, though the rest of that symbol goes down into it. */
export type SketchLayer = { fill: string; d: string; rule?: string; rise?: boolean };
export type DockMark = { d: string; stroke?: number };

/** What a shape does when it is woken. */
export type Nature = "maze" | "ship" | "snake" | "saw" | "void" | "vine" | "ball";

/** What a symbol becomes when it is pulled out. */
export type Pull =
  /** Each layer rises higher than the one before it. */
  | { kind: "tiers" }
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
  | { kind: "balls" };

export type Sketch = {
  id: string;
  name: string;
  source: string;
  /** His three words for it. */
  words: [string, string, string];
  nature: Nature;
  /** Which way its nose points in its square, if it goes nose first. */
  nose?: [number, number];
  dock: DockMark[];
  layers: SketchLayer[];
  pull: Pull;
};

const INK = "#0b0b0b";
const BOARD = "symboltheory_1a.ai";

/** Square walls, one inside another, on a grid: each a unit thick with a unit between, and a court two units across in the middle. */
export function mazeLayers(rings: number): SketchLayer[] {
  const out: SketchLayer[] = [];
  for (let r = 0; r < rings; r += 1) {
    const a = 2 * (rings - r);
    const b = a - 1;
    out.push({ fill: INK, rule: "evenodd", d: `M ${-a} ${-a} H ${a} V ${a} H ${-a} Z M ${-b} ${-b} H ${b} V ${b} H ${-b} Z` });
  }
  return out;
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

export const SKETCHES: Sketch[] = [
  {
    id: "maze",
    name: "Maze",
    source: BOARD,
    words: ["Maze", "Explore", "Civilize"],
    nature: "maze",
    dock: [{ d: "M -0.417 -0.417 H 0.417 V 0.417 H -0.417 Z", stroke: 0.08 }],
    layers: mazeLayers(4),
    pull: { kind: "tiers" },
  },
  {
    id: "ship",
    name: "Ship",
    source: BOARD,
    words: ["Speed", "Agility", "Flight"],
    nature: "ship",
    nose: [0.74, 0.67],
    dock: [{ d: "M 0.461 -0.466 L -0.46 -0.169 L 0.059 -0.079 L 0.176 0.466 Z" }],
    layers: [
      { fill: "#6b6bc7", d: "M 2063.11 6930.57 L 2129.07 6906.96 L 2091.39 6939.21 Z" },
      { fill: "#6d6e71", d: "M 2063.11 6930.57 L 2091.39 6939.21 L 2097.16 6971.67 Z" },
      { fill: INK, d: "M 2129.07 6906.96 L 2097.16 6971.67 L 2091.39 6939.21 Z" },
    ],
    pull: { kind: "dart", tall: 0.36 },
  },
  {
    id: "scribble",
    name: "Scribble",
    source: BOARD,
    words: ["Express", "Explore", "Create"],
    nature: "snake",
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
    id: "star",
    name: "Star",
    source: BOARD,
    words: ["Understand", "Behold", "Communicate"],
    nature: "saw",
    dock: [{ d: "M 0 -0.44 L 0 0.44 M -0.381 -0.22 L 0.381 0.22 M 0.381 -0.22 L -0.381 0.22", stroke: 0.08 }],
    layers: [
      { fill: INK, d: asterisk() },
      { fill: INK, rule: "evenodd", d: halo() },
    ],
    pull: { kind: "spikes" },
  },
  {
    id: "arch",
    name: "Arch",
    source: BOARD,
    words: ["Worship", "Cleanse", "Destroy"],
    nature: "void",
    dock: [{ d: "M 0.412 0.491 L -0.412 0.491 L -0.412 -0.079 A 0.412 0.412 0 0 1 0.412 -0.079 Z" }],
    layers: [
      { fill: INK, d: "M 2408.99 6976.22 L 2356.29 6976.22 L 2356.29 6939.7 A 26.35 26.35 0 0 1 2408.99 6939.7 Z" },
      /* The stair he drew in it, as the thing it is: all of the arch that is under its line. Pulled, it is a stair, and comes out as far as the pull. */
      {
        fill: INK,
        rise: true,
        d: "M 2356.29 6966.76 L 2371.65 6966.76 L 2371.65 6950.48 L 2387.46 6950.48 L 2387.46 6937.47 L 2408.89 6937.47 L 2408.99 6939.7 L 2408.99 6976.22 L 2356.29 6976.22 Z",
      },
      {
        fill: "#ffffff",
        d: [
          /* The stair, in a line a point wide, and the two lines that give it depth. */
          "M 2408.99 6937.47 L 2387.46 6937.47 L 2387.46 6950.48 L 2371.65 6950.48 L 2371.65 6966.76 L 2356.29 6966.76 L 2356.29 6967.76 L 2372.65 6967.76 L 2372.65 6951.48 L 2388.46 6951.48 L 2388.46 6938.47 L 2408.99 6938.47 Z",
          "M 2372.07 6966.87 L 2381.43 6976.22 L 2380.01 6976.22 L 2371.37 6967.57 Z",
          "M 2388.3 6950.64 L 2408.99 6971.32 L 2408.99 6972.74 L 2387.6 6951.34 Z",
        ].join(" "),
      },
      /* And the stair's line again, to come out with it: what is trodden on, and a hair outside the stair so that it is the one that shows. */
      {
        fill: "#ffffff",
        rise: true,
        d: "M 2408.89 6937.27 L 2387.26 6937.27 L 2387.26 6950.28 L 2371.45 6950.28 L 2371.45 6966.56 L 2356.29 6966.56 L 2356.29 6967.76 L 2372.65 6967.76 L 2372.65 6951.48 L 2388.46 6951.48 L 2388.46 6938.47 L 2408.94 6938.47 Z",
      },
    ],
    pull: { kind: "pit" },
  },
  {
    id: "bloom",
    name: "Bloom",
    source: BOARD,
    words: ["Grow", "Spread", "Thrive"],
    nature: "vine",
    dock: [{ d: "M -0.414 0.414 A 0.828 0.828 0 0 1 0.414 -0.414 A 0.828 0.828 0 0 1 -0.414 0.414 Z" }],
    layers: [{ fill: INK, d: `${WINGS(0)} ${WINGS(23.83)}` }],
    pull: { kind: "vine" },
  },
  {
    id: "balls",
    name: "Balls",
    source: BOARD,
    words: ["Create", "Fun", "Bounce"],
    nature: "ball",
    dock: [{ d: "M 0.434 0 A 0.434 0.434 0 1 1 -0.434 0 A 0.434 0.434 0 1 1 0.434 0 Z" }],
    layers: [{ fill: INK, d: discs() }],
    pull: { kind: "balls" },
  },
];

/** The four balls, for one of them by itself. */
export const BALLS = SKETCHES[6];

/** The sprig, for one pair of its leaves by itself. */
export const BLOOM = SKETCHES[5];
