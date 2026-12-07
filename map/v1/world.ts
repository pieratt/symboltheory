import { buildGraph } from "../../economics/field-data";

/**
 * The world the map is shown with: one idol, the ideal it answers to, its few
 * symbols, and the many things that carry them. It is read out of the
 * economics figure's own tables, so the two never disagree.
 */

export type Thing = {
  name: string;
  /** The symbol whose ring it sits on, by its place in `symbols`. */
  home: number;
  /** Its seat on that ring, and how many seats the ring has. */
  seat: number;
  of: number;
  /** Every symbol that carries it. */
  carriers: number[];
};

export type World = {
  idol: string;
  ideal: string;
  /** In order round their ring. */
  symbols: string[];
  things: Thing[];
};

/** How many versions the figure's data has: one to an idol. */
export function worldCount(): number {
  const [, firstIdeal, firstSymbol] = buildGraph().start;
  return firstSymbol - firstIdeal;
}

/** One of the figure's three versions: 0 Jordan, 1 NASA, 2 Chanel. */
export function buildWorld(version = 0): World {
  const graph = buildGraph();
  const [, firstIdeal, firstSymbol, firstThing, end] = graph.start;
  const own: number[] = [];
  for (let n = firstSymbol; n < firstThing; n++) if (graph.nodes[n].version === version) own.push(n);

  const count = end - firstThing;
  const seated = new Array<number>(own.length).fill(0);
  const things: Thing[] = [];
  for (let t = 0; t < count; t++) {
    const symbol = graph.home[version * count + t];
    if (symbol < 0) continue;
    const home = own.indexOf(symbol);
    const carriers = graph.ups[firstThing + t]
      .map((at) => own.indexOf(graph.links[at].up))
      .filter((at) => at >= 0);
    things.push({ name: graph.nodes[firstThing + t].label, home, seat: seated[home]++, of: 0, carriers });
  }
  for (const thing of things) thing.of = seated[thing.home];

  return {
    idol: graph.nodes[firstIdeal + version].label,
    ideal: graph.nodes[0].label,
    symbols: own.map((n) => graph.nodes[n].label),
    things,
  };
}
