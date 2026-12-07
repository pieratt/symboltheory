/**
 * Data for Fig. 1: an abstraction ladder in four layers.
 *
 *   the ultimate ideal  one point, the same whichever version is showing
 *   an ideal            the best of its kind: Jordan, or NASA, or Chanel
 *   symbols             the few forms that stand for that ideal
 *   semantics           a cloud of things, which every symbol draws on
 *
 * The figure comes in three versions, one for each ideal, and shows one at a
 * time. The top and the cloud are common to all three; the ideal and its ring
 * of symbols are what change.
 *
 * Lines run between the layers. The ideal answers to the top. Every symbol
 * belongs to its ideal, and also goes up to the top itself. A thing is
 * carried by any number of symbols, of any ideal: that is the overlap.
 *
 * Everything here is plain tables. Rename, add, cut or re-letter freely; the
 * figure, its lines and its counts follow.
 */

export type Tier = 0 | 1 | 2 | 3;

/** What each layer is called down the edge of the figure. */
export const TIERS = ["Ideal", "Idol", "Symbols", "Semantics"] as const;

/** The top of the ladder: one point, the same in every version. */
export const TOP = "Aspiration";

/** The three versions. One ideal is on screen at a time; the first is shown first. */
export const IDEALS = [
  { id: "jordan", label: "Jordan" },
  { id: "nasa", label: "NASA" },
  { id: "chanel", label: "Chanel" },
] as const;

export type IdealId = (typeof IDEALS)[number]["id"];

/**
 * What the first scene's picture comes apart into: these symbols, by name, in
 * the order its outline, the stripe on its side, its number and its colours.
 * They are the first symbols there are; an ideal that has none of them begins
 * with its own first few.
 */
export const PARTS = ["Silhouette", "Swoosh", "23", "Black and red"] as const;

/**
 * The symbols, named in words only. For each: its letter in the table below,
 * its name, and the ideal it belongs to. Listed in order round the ring.
 */
const SYMBOLS: [key: string, label: string, ideal: IdealId][] = [
  ["k", "Swoosh", "jordan"],
  ["j", "Jumpman", "jordan"],
  ["n", "23", "jordan"],
  ["w", "Wings", "jordan"],
  ["c", "Black and red", "jordan"],
  ["a", "The name", "jordan"],
  ["h", "Silhouette", "jordan"],
  ["g", "Signature", "jordan"],

  ["m", "Meatball", "nasa"],
  ["t", "Countdown", "nasa"],
  ["o", "Worm", "nasa"],
  ["p", "Mission patch", "nasa"],
  ["s", "The suit", "nasa"],

  ["v", "Tweed", "chanel"],
  ["f", "No. 5", "chanel"],
  ["b", "Black and white", "chanel"],
  ["d", "Double C", "chanel"],
  ["l", "Camellia", "chanel"],
];

/**
 * The cloud. Each row is a kind of thing in the world, and the letters say
 * which symbols it carries:
 *
 *   Jordan   j Jumpman   w Wings   n 23   c black and red   a the name   g signature
 *            k swoosh   h silhouette
 *   NASA     m meatball   o worm   p mission patch   s the suit   t countdown
 *   Chanel   d double C   f No. 5   l camellia   v tweed   b black and white
 *
 * A thing shows in a version when one of that version's symbols carries it.
 */
const THINGS: [thing: string, symbols: string][] = [
  ["shoes", "jwcnagmodvbkh"],
  ["posters", "jwgamosfh"],
  ["drinks", "as"],
  ["t-shirts", "jwcnmopdfkh"],
  ["jackets", "jwcmopvdk"],
  ["bags", "jwmodvbk"],
  ["hats", "jwcnmodk"],
  ["films", "anstmf"],
  ["perfume", "afdb"],
  ["jerseys", "ncagk"],
  ["trading cards", "nag"],
  ["statues", "jns"],
  ["video games", "anmst"],
  ["tattoos", "jnmdh"],
  ["cereal boxes", "as"],
  ["murals", "jcns"],
  ["billboards", "jadfk"],
  ["balls", "gj"],
  ["banners", "nca"],
  ["commercials", "ajtsfk"],
  ["courts", "jcn"],
  ["documentaries", "antsm"],
  ["stickers", "jwnmopdh"],
  ["fakes", "jwcadfvkh"],
  ["socks", "jcmok"],
  ["books", "agmosdf"],
  ["toys", "ansm"],
  ["photographs", "gasf"],
  ["shorts", "jcnk"],
  ["magazines", "asdfv"],
  ["hoodies", "jwcmok"],
  ["auctions", "gnapsdv"],
  ["songs", "antd"],
  ["pins", "wjmopldh"],
  ["race cars", "nj"],
  ["shoe boxes", "jcblkh"],
  ["nicknames", "a"],
  ["patches", "wnmop"],
  ["keychains", "jnmodh"],
  ["uniforms", "jcmps"],
  ["store signs", "jadbk"],
  ["contracts", "g"],
  ["collaborations", "jamod"],
  ["lunchboxes", "asm"],
  ["tickets", "a"],
  ["phone cases", "jwmodfh"],
  ["headlines", "at"],
  ["necklaces", "njdl"],
  ["backpacks", "jcmopk"],
  ["hang tags", "jwdkh"],
  ["memes", "as"],
  ["cakes", "njcdfmh"],
  ["cups", "amo"],
  ["certificates", "g"],
  ["wristbands", "jck"],
  ["customs", "jcdkh"],
  ["gloves", "js"],
  ["burgers", "a"],
  ["graffiti", "njd"],
  ["costumes", "ncsmpv"],
  ["museum cases", "naspfv"],
  ["shop windows", "jcdbl"],
  ["queues", "jad"],
  ["cleats", "jck"],
  ["camps", "ajsm"],
  ["exhibitions", "aspfv"],
  ["restaurants", "a"],
  ["wallpapers", "jcnmodh"],
  ["catalogs", "jadv"],
  ["unboxings", "jadblh"],
  ["headbands", "jcdk"],
  ["underwear", "a"],
  ["raffles", "jah"],
  ["videotapes", "aj"],
  ["poses", "j"],
  ["car dealerships", "a"],
  ["display cases", "js"],
  ["golf courses", "n"],
  ["resale listings", "jadfvh"],
  ["websites", "jamo"],
  ["rockets", "mot"],
  ["launches", "tm"],
  ["control rooms", "tp"],
  ["snacks", "sm"],
  ["pens", "mo"],
  ["building sets", "mos"],
  ["calendars", "msa"],
  ["stamps", "sp"],
  ["earrings", "dl"],
  ["sunglasses", "d"],
  ["lipstick", "db"],
  ["nails", "dlj"],
  ["scarves", "dl"],
  ["suits", "v"],
  ["dresses", "bl"],
  ["buttons", "dl"],
  ["shopping bags", "bdl"],
  ["ribbons", "bl"],
  ["bottles", "fda"],
  ["soap", "f"],
  ["runway shows", "vdlb"],
  ["model kits", "sm"],
  ["science fairs", "ms"],
  ["classrooms", "ms"],
  ["pajamas", "ms"],
  ["bedsheets", "smn"],
  ["watches", "mpdb"],
  ["helmets", "sm"],
  ["skateboards", "mo"],
  ["water bottles", "moj"],
  ["magnets", "mop"],
  ["trophies", "na"],
  ["airplanes", "jnmo"],
  ["gift wrap", "bld"],
  ["flowers", "l"],
  ["mannequins", "vd"],
  ["sketches", "vd"],
  ["notebooks", "mo"],
  ["rugs", "jnd"],
  ["neon signs", "jndh"],
  ["air fresheners", "jd"],
  ["ornaments", "msjd"],
  ["baby clothes", "jnmo"],
  ["lawsuits", "jad"],
  ["trademarks", "jwdfmoh"],
  ["new year's eve", "t"],
  ["product launches", "tja"],
];

/**
 * What plays when nobody is touching it, version by version: a symbol, a
 * thing, two symbols side by side to show what they share, the ideal, another
 * symbol, the top. Each is named as it is above.
 */
const PLAY: Record<IdealId, (string | [string, string])[]> = {
  jordan: ["Jumpman", "shoes", ["Jumpman", "23"], "Jordan", "Signature", TOP],
  nasa: ["Worm", "posters", ["Worm", "Meatball"], "NASA", "The suit", TOP],
  chanel: ["Double C", "perfume", ["Double C", "Camellia"], "Chanel", "No. 5", TOP],
};

const TAU = Math.PI * 2;

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ── The graph ───────────────────────────────────────────────────────── */

export type GraphNode = {
  tier: Tier;
  label: string;
  /** The version an ideal or a symbol belongs to. The top and the things are in all of them: -1. */
  version: number;
  /** A thing's place in the table. */
  rank?: number;
};

/** A line between two layers. Kinds: 0 top to ideal, 1 top to symbol, 2 ideal to symbol, 3 symbol to thing. */
export type GraphLink = { up: number; down: number; kind: 0 | 1 | 2 | 3; version: number };

export type Graph = {
  /** The top, then the ideals, then every version's symbols, then the things. */
  nodes: GraphNode[];
  /** Where each layer starts in `nodes`, and where the last one ends. */
  start: [number, number, number, number, number];
  links: GraphLink[];
  /** For each node, the lines that go up from it and the lines that go down. */
  ups: number[][];
  downs: number[][];
  /** Where each symbol sits round the ring, in radians. */
  angle: Float32Array;
  /** Stagger for each line, 0..1, so a network's lines do not all land at once. */
  delay: Float32Array;
  /**
   * Each symbol has a small ring of its own, and every thing sits on one of
   * them. For each version and each thing (version * things + thing): the
   * symbol whose ring it sits on in that version, or -1 where the version
   * does not carry it; and where round that ring it sits, in radians.
   */
  home: Int16Array;
  spoke: Float32Array;
  /** For each thing, in order, a bit for every version that carries it. */
  member: Uint8Array;
};

let cached: Graph | null = null;

export function buildGraph(): Graph {
  if (cached) return cached;
  const rand = mulberry32(2026);

  const nodes: GraphNode[] = [{ tier: 0, label: TOP, version: -1 }];
  const firstIdeal = nodes.length;
  IDEALS.forEach((ideal, version) => nodes.push({ tier: 1, label: ideal.label, version }));
  const firstSymbol = nodes.length;
  const symbolAt = new Map<string, number>();
  for (const [key, label, ideal] of SYMBOLS) {
    const version = IDEALS.findIndex((item) => item.id === ideal);
    if (version < 0) continue;
    symbolAt.set(key, nodes.length);
    nodes.push({ tier: 2, label, version });
  }
  const firstThing = nodes.length;

  const links: GraphLink[] = [];
  // Each ideal answers to the top.
  for (let version = 0; version < IDEALS.length; version++) {
    links.push({ up: 0, down: firstIdeal + version, kind: 0, version });
  }
  // A symbol belongs to its ideal, and goes up to the top itself.
  for (let symbol = firstSymbol; symbol < firstThing; symbol++) {
    const version = nodes[symbol].version;
    links.push({ up: 0, down: symbol, kind: 1, version });
    links.push({ up: firstIdeal + version, down: symbol, kind: 2, version });
  }
  // A thing is carried by whichever symbols its row names.
  const members: number[] = [];
  THINGS.forEach(([text, keys], rank) => {
    const carriers = [...new Set([...keys].map((key) => symbolAt.get(key)).filter((at): at is number => at !== undefined))];
    if (!carriers.length) return;
    const thing = nodes.length;
    nodes.push({ tier: 3, label: text, version: -1, rank });
    let bits = 0;
    for (const symbol of carriers) {
      links.push({ up: symbol, down: thing, kind: 3, version: nodes[symbol].version });
      bits |= 1 << nodes[symbol].version;
    }
    members.push(bits);
  });

  const ups: number[][] = nodes.map(() => []);
  const downs: number[][] = nodes.map(() => []);
  links.forEach((link, at) => {
    downs[link.up].push(at);
    ups[link.down].push(at);
  });
  const delay = new Float32Array(links.length);
  for (let i = 0; i < delay.length; i++) delay[i] = rand();

  // Each version's symbols go evenly round the whole ring. The versions start
  // at different places round it, so one does not come in on top of the last.
  const angle = new Float32Array(firstThing);
  for (let version = 0; version < IDEALS.length; version++) {
    const own: number[] = [];
    for (let symbol = firstSymbol; symbol < firstThing; symbol++) if (nodes[symbol].version === version) own.push(symbol);
    own.forEach((symbol, i) => {
      angle[symbol] = (i / own.length) * TAU + version * 0.37;
    });
  }

  // A ring of things for each symbol. A thing carried by several symbols of
  // a version sits on the ring of whichever has fewest so far, so the rings
  // come out much of a size; those with only one carrier are seated first.
  const things = nodes.length - firstThing;
  const home = new Int16Array(IDEALS.length * things).fill(-1);
  const spoke = new Float32Array(IDEALS.length * things);
  for (let version = 0; version < IDEALS.length; version++) {
    const rings = new Map<number, number[]>();
    for (let symbol = firstSymbol; symbol < firstThing; symbol++) if (nodes[symbol].version === version) rings.set(symbol, []);
    const carriersOf = (t: number) =>
      ups[firstThing + t].map((at) => links[at].up).filter((symbol) => nodes[symbol].version === version);
    const waiting = Array.from({ length: things }, (_, t) => t)
      .filter((t) => carriersOf(t).length > 0)
      .sort((p, q) => carriersOf(p).length - carriersOf(q).length || p - q);
    for (const t of waiting) {
      let best = -1;
      for (const symbol of carriersOf(t)) {
        if (best < 0 || (rings.get(symbol)?.length ?? 0) < (rings.get(best)?.length ?? 0)) best = symbol;
      }
      rings.get(best)?.push(t);
    }
    for (const [symbol, seated] of rings) {
      seated.sort((p, q) => p - q);
      seated.forEach((t, i) => {
        home[version * things + t] = symbol;
        // The first of them points straight out from the middle of the figure.
        spoke[version * things + t] = angle[symbol] + (i / seated.length) * TAU;
      });
    }
  }

  cached = {
    nodes,
    start: [0, firstIdeal, firstSymbol, firstThing, nodes.length],
    links,
    ups,
    downs,
    angle,
    delay,
    home,
    spoke,
    member: Uint8Array.from(members),
  };
  return cached;
}

/** True when a node is part of a version: the top always, an ideal or a symbol of that version, a thing it carries. */
export function inVersion(node: number, version: number): boolean {
  const graph = buildGraph();
  const item = graph.nodes[node];
  if (!item) return false;
  if (item.tier === 3) return (graph.member[node - graph.start[3]] & (1 << version)) !== 0;
  return item.version < 0 || item.version === version;
}

/** The points of a version's top three layers: the top, its ideal, its symbols in ring order. */
export function upperOf(version: number): number[] {
  const { nodes, start } = buildGraph();
  const out = [0];
  for (let at = start[1]; at < start[3]; at++) if (nodes[at].version === version) out.push(at);
  return out;
}

/* ── Networks ────────────────────────────────────────────────────────── */

/**
 * A node's network in one version: everything above it, everything below it,
 * and every line between those. This is what lights when the node is hovered.
 */
export type Network = {
  node: number;
  /** 1 for each node that is in it. */
  inNodes: Uint8Array;
  /** For each line: -1 if it is not in the network, else how many steps from the node its near end is. */
  order: Int8Array;
  /** For each line, how strongly it is drawn, 0..1. */
  weight: Float32Array;
  /** For each line, 1 if it runs down from its upper end, 0 if it runs up from its lower end. */
  fromUp: Uint8Array;
  /** How many nodes of each layer are in it, the node itself left out. */
  counts: [number, number, number, number];
  /** How many of its lines go into the cloud. */
  reach: number;
};

const networks = new Map<number, Network>();

export function networkOf(node: number, version: number): Network {
  const key = node * 8 + version;
  const known = networks.get(key);
  if (known) return known;
  const graph = buildGraph();
  const { nodes, links, ups, downs } = graph;

  const inNodes = new Uint8Array(nodes.length);
  const steps = new Int16Array(nodes.length).fill(-1);
  const order = new Int8Array(links.length).fill(-1);
  const weight = new Float32Array(links.length);
  const fromUp = new Uint8Array(links.length);
  inNodes[node] = 1;
  steps[node] = 0;

  // Down from it, a layer at a time; then up from it the same way. Only along
  // this version's lines: a point of another version reaches nothing here.
  for (const down of inVersion(node, version) ? [true, false] : []) {
    let edge = [node];
    while (edge.length) {
      const next: number[] = [];
      for (const from of edge) {
        for (const at of down ? downs[from] : ups[from]) {
          if (links[at].version !== version) continue;
          const to = down ? links[at].down : links[at].up;
          if (order[at] < 0) {
            order[at] = steps[from];
            fromUp[at] = down ? 1 : 0;
            weight[at] = 1;
          }
          if (steps[to] < 0) {
            steps[to] = steps[from] + 1;
            inNodes[to] = 1;
            next.push(to);
          }
        }
      }
      edge = next;
    }
  }

  // The lines between what is above it and what is below it.
  links.forEach((link, at) => {
    if (link.version !== version || order[at] >= 0 || !inNodes[link.up] || !inNodes[link.down]) return;
    order[at] = Math.min(steps[link.up], steps[link.down]);
    fromUp[at] = steps[link.up] <= steps[link.down] ? 1 : 0;
    weight[at] = 0.6;
  });

  const counts: [number, number, number, number] = [0, 0, 0, 0];
  nodes.forEach((other, at) => {
    if (inNodes[at] && at !== node) counts[other.tier]++;
  });
  let reach = 0;
  links.forEach((link, at) => {
    if (order[at] >= 0 && link.kind === 3) reach++;
  });

  const network: Network = { node, inNodes, order, weight, fromUp, counts, reach };
  networks.set(key, network);
  return network;
}

/* ── In words ────────────────────────────────────────────────────────── */

function say(count: number, one: string, many: string) {
  return `${count} ${count === 1 ? one : many}`;
}

/** A node's name and what its network takes in, for the readout under the figure. */
export function describe(node: number, version: number): { label: string; counts: string[] } {
  const graph = buildGraph();
  const [, ideals, symbols, things] = networkOf(node, version).counts;
  const tier = graph.nodes[node].tier;
  const counts =
    tier === 0
      ? [say(ideals, "ideal", "ideals"), say(symbols, "symbol", "symbols"), say(things, "thing", "things")]
      : tier === 1
        ? [say(symbols, "symbol", "symbols"), say(things, "thing", "things")]
        : tier === 2
          ? [say(things, "thing", "things")]
          : [say(symbols, "symbol", "symbols")];
  return { label: graph.nodes[node].label, counts };
}

/** What two networks share: things, or symbols when one of the two is itself a thing. */
export function overlap(a: number, b: number, version: number): string {
  const graph = buildGraph();
  const first = networkOf(a, version).inNodes;
  const second = networkOf(b, version).inNodes;
  const count = (tier: Tier) => {
    let n = 0;
    for (let at = graph.start[tier]; at < graph.start[tier + 1]; at++) if (first[at] && second[at]) n++;
    return n;
  };
  return graph.nodes[a].tier < 3 && graph.nodes[b].tier < 3
    ? say(count(3), "thing", "things")
    : say(count(2), "symbol", "symbols");
}

/** What a node is, for a screen reader. */
export function spoken(node: number, version: number): string {
  const graph = buildGraph();
  const item = graph.nodes[node];
  const { counts } = describe(node, version);
  const kind =
    item.tier === 0
      ? "the ideal"
      : item.tier === 1
        ? "an idol"
        : item.tier === 2
          ? `a symbol of ${IDEALS[item.version]?.label ?? "an ideal"}`
          : "a thing";
  return `${item.label}, ${kind}: ${counts.join(", ")}`;
}

/** A version's idle sequence as node numbers. A step that names something no longer in the tables is dropped. */
export function sequence(version: number): [number, number | null][] {
  const graph = buildGraph();
  const find = (label: string) =>
    graph.nodes.findIndex((node, at) => node.label === label && inVersion(at, version));
  const out: [number, number | null][] = [];
  for (const step of PLAY[IDEALS[version]?.id] ?? []) {
    const a = find(typeof step === "string" ? step : step[0]);
    const b = typeof step === "string" ? null : find(step[1]);
    if (a < 0 || (b !== null && b < 0)) continue;
    out.push([a, b]);
  }
  return out;
}

/** The whole figure as a list, version by version, for the text alternative. */
export function inWords(): { ideal: string; symbols: { label: string; things: string[] }[] }[] {
  const graph = buildGraph();
  const { nodes, links, downs, start } = graph;
  return IDEALS.map((ideal, version) => {
    const symbols: { label: string; things: string[] }[] = [];
    for (let symbol = start[2]; symbol < start[3]; symbol++) {
      if (nodes[symbol].version !== version) continue;
      symbols.push({
        label: nodes[symbol].label,
        things: downs[symbol].map((at) => nodes[links[at].down].label),
      });
    }
    return { ideal: ideal.label, symbols };
  });
}
