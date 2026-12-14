/**
 * The maze, as it was in the draft before this one (builder/v2/maze.ts, 8
 * December 2026), brought back beside the rows (13 December 2026: "bring the
 * animated shapes from the previous v2 to this page as well"). Nothing in it
 * is changed. The rows that only grow are in maze.ts; this is the one wall
 * that is run out and turns.
 *
 * A wall that is being run out. The symbol is a square of rows: so many bars
 * one above another, each a square thick with a square between it and the
 * next. Woken, the rows are made one wall: each is joined to the one under
 * it, at the right and then at the left, from the top down, so that what was
 * so many lines is one line folded on itself. Then the end of that wall sets
 * off. It is run out across the page a square thick, in straight lengths,
 * and turns only at right angles. It never meets itself, and never comes
 * nearer itself than a square. First it goes round the rows, keeping them
 * on one hand, so that they have a frame. Then it strikes out into open
 * ground, in a straight run, and builds something there: rows of its own,
 * each joined to the last at one end as the symbol's are, or a square that
 * it goes round and round into the middle of, leaving a way between that it
 * then comes back out by. It goes some way round what it has built, and
 * strikes out again. It is one wall from end to end the whole time. Once it
 * is as long as it is let be, the end it began at is taken back as fast as
 * the other is run out. And if the end that is run out has nowhere left to
 * go, the wall is taken up by its other end instead, if that has; if
 * neither has, it waits while the one is taken back until the other has.
 *
 * Everything is on one grid of squares, y going up. The wall turns only on
 * every other square, so there is always a square clear between two lengths
 * of it that lie side by side: a step is two squares.
 */

/** A square the wall may turn on. Both of its numbers are even. */
export type Node = [number, number];

type Rect = { x0: number; y0: number; x1: number; y1: number };

export type Plan = {
  /** How many rows it began as. Each is as long as they are high together. */
  rows: number;
  /** While it is still rows: how many of them have been joined to the one under, and how far the join under way has got, from nought to one. */
  joined: number;
  joining: number;
  /** Once it is one wall: its corners, from the end it began at to the end that is run out. The last is where that end is making for. There are none while it is rows. */
  nodes: Node[];
  /** How far along its last length the one end has got, and how far along its first the other has been taken back, in steps. */
  head: number;
  tail: number;
  /** Whether it is being run out just now. If not, nothing of it is part way anywhere. */
  live: boolean;
  /** Which hand it keeps its own wall on as it goes round it, 1 for the left and -1 for the right, and how many more steps it means to go round for. */
  hand: number;
  left: number;
  /** The lengths it means to run next: each a turn (1 left, -1 right, 0 straight on), how many steps, and the fewest it will make do with. And the hand and the steps it goes round by once they are run. */
  todo: [number, number, number][];
  thenHand: number;
  thenLeft: number;
  /** Squares of wall that have been bitten away, and when: they are back after a while. */
  gone: Record<string, number>;
  /** Which squares the symbol's own square is over: its middle, and how many it is across. */
  frame: { cx: number; cy: number; size: number };
  /** The squares it lies within, the last of them counted in. */
  box: Rect;
  /** When it was last moved on. */
  at: number;
};

/** So many squares of wall that stand at one height. `blocks` are the same squares as so many straight lengths, for things to knock against. */
export type Lot = { reach: number; cells: [number, number][]; solid: boolean; tag?: string; blocks?: Rect[] };

/** A straight length of wall that is not a whole number of squares long: an end of it that is on its way. It is found again by its tag. */
export type Bar = { x0: number; y0: number; x1: number; y1: number; reach: number; tag: string };

/** East, north, west, south: each is a turn to the left of the one before. */
const WAYS: Node[] = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
];
/** How fast its end is run out, in steps a second, and how fast the rows are joined. */
const SPEED = 6;
const JOIN = 4;
/** How long it gets, in steps, before its other end is taken back; and how short it may be taken back to. */
const LONGEST = 1400;
const LEAST = 10;
/** How many squares across it may get to be. */
const FAR = 220;
/** How long a bitten square stays gone. */
const HEAL = 5200;
/** How much ground there has to be where a length ends for it to be run there by choice, in squares it could turn on; how far that is looked into; and what is said of ground that goes on past everything there is of the wall, which is open. */
const ROOMY = 120;
const SCOPE = 400;
const OPEN = 1e6;
/** The least of it that is left when an end with nowhere to go is waiting for the other to be taken back. */
const STUB = 2;

type Rand = () => number;

const steps = (a: Node, b: Node) => (Math.abs(b[0] - a[0]) + Math.abs(b[1] - a[1])) / 2;
const toward = (a: Node, b: Node): Node => [Math.sign(b[0] - a[0]), Math.sign(b[1] - a[1])];
const keyOf = (x: number, y: number) => (x / 2 + 4096) * 8192 + (y / 2 + 4096);

/** The symbol as it is drawn: so many rows, a square apart. */
export function seed(rows: number, now: number, _rand: Rand): Plan {
  const count = Math.max(2, rows);
  const wide = 2 * count - 1;
  return {
    rows: count,
    joined: 0,
    joining: 0,
    nodes: [],
    head: 0,
    tail: 0,
    live: false,
    hand: -1,
    left: 0,
    todo: [],
    thenHand: -1,
    thenLeft: 0,
    gone: {},
    frame: { cx: wide / 2, cy: wide / 2, size: wide },
    box: { x0: 0, y0: 0, x1: wide - 1, y1: wide - 1 },
    at: now,
  };
}

export function copy(plan: Plan): Plan {
  return {
    ...plan,
    nodes: plan.nodes.map((node) => [node[0], node[1]]),
    todo: plan.todo.map((leg) => [leg[0], leg[1], leg[2]]),
    gone: { ...plan.gone },
    frame: { ...plan.frame },
    box: { ...plan.box },
  };
}

/** The rows as one line: along the top one, down to the next at the right, back along that, down at the left, and so on to the foot. */
function folded(rows: number): Node[] {
  const far = 2 * (rows - 1);
  const nodes: Node[] = [];
  for (let r = 0; r < rows; r += 1) {
    const y = far - 2 * r;
    nodes.push([r % 2 === 0 ? 0 : far, y], [r % 2 === 0 ? far : 0, y]);
  }
  return nodes;
}

/** The squares all its corners lie within. */
function boxOf(nodes: Node[]): Rect {
  const box = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
  for (const [x, y] of nodes) {
    box.x0 = Math.min(box.x0, x);
    box.y0 = Math.min(box.y0, y);
    box.x1 = Math.max(box.x1, x);
    box.y1 = Math.max(box.y1, y);
  }
  return box;
}

/** How long the wall is, in steps. */
function long(plan: Plan): number {
  const { nodes } = plan;
  let sum = plan.head - plan.tail;
  for (let i = 0; i + 2 < nodes.length; i += 1) sum += steps(nodes[i], nodes[i + 1]);
  return sum;
}

/**
 * Whatever is on its way is done with, there and then: a join that is most
 * of the way is made and one that is not is left, and each end of the wall
 * stops on the nearest square it can turn on. If it was in the middle of
 * building something, what was left of the length it was on is the first
 * thing it means to run when it goes on. It says whether anything was on
 * its way.
 */
export function still(plan: Plan): boolean {
  if (!plan.live) return false;
  plan.live = false;
  if (!plan.nodes.length) {
    if (plan.joining >= 0.5) plan.joined = Math.min(plan.rows - 1, plan.joined + 1);
    plan.joining = 0;
    return true;
  }
  const { nodes } = plan;
  if (nodes.length === 2) {
    /* It is all one length: both its ends are on it. */
    const [ux, uy] = toward(nodes[0], nodes[1]);
    const back = Math.round(plan.tail);
    const on = Math.max(back + 1, Math.round(plan.head));
    nodes[1] = [nodes[0][0] + ux * 2 * on, nodes[0][1] + uy * 2 * on];
    nodes[0] = [nodes[0][0] + ux * 2 * back, nodes[0][1] + uy * 2 * back];
    plan.head = on - back;
    plan.tail = 0;
  } else {
    const a = nodes[nodes.length - 2];
    const [ux, uy] = toward(a, nodes[nodes.length - 1]);
    const whole = steps(a, nodes[nodes.length - 1]);
    const on = Math.round(plan.head);
    if (on < 1) {
      /* It had hardly turned the corner: the corner is not made, and is to make again. */
      const [px, py] = toward(nodes[nodes.length - 3], a);
      nodes.pop();
      if (plan.todo.length) plan.todo.unshift([px * uy - py * ux > 0 ? 1 : -1, whole, whole]);
    } else {
      nodes[nodes.length - 1] = [a[0] + ux * 2 * on, a[1] + uy * 2 * on];
      if (plan.todo.length && whole > on) plan.todo.unshift([0, whole - on, whole - on]);
    }
    if (plan.tail > 0) {
      const first = steps(nodes[0], nodes[1]);
      const back = Math.round(plan.tail);
      const [vx, vy] = toward(nodes[0], nodes[1]);
      if (nodes.length > 2 && back >= first) nodes.shift();
      else {
        /* There is always a step of it left. */
        const by = Math.min(back, first - 1);
        nodes[0] = [nodes[0][0] + vx * 2 * by, nodes[0][1] + vy * 2 * by];
      }
    }
    plan.tail = 0;
    plan.head = steps(nodes[nodes.length - 2], nodes[nodes.length - 1]);
  }
  plan.box = boxOf(nodes);
  return true;
}

/** A plan taken up again some time later: nothing of it is part way anywhere, and it goes on from now. */
export function resume(plan: Plan, now: number, _rand: Rand): Plan {
  const next = copy(plan);
  still(next);
  next.live = false;
  for (const key of Object.keys(next.gone)) next.gone[key] = now;
  next.at = now;
  return next;
}

/** The squares the whole of it lies within: the far edges are one past the last square. */
export function bounds(plan: Plan) {
  const { box } = plan;
  return { x0: box.x0, y0: box.y0, x1: box.x1 + 1, y1: box.y1 + 1 };
}

/** Each straight length of what stands whole, end to end: the rows and what joins them, or the wall less whichever of its ends is on its way. */
function lengths(plan: Plan, each: (a: Node, b: Node) => void) {
  const { nodes } = plan;
  if (!nodes.length) {
    const far = 2 * (plan.rows - 1);
    for (let r = 0; r < plan.rows; r += 1) {
      const y = far - 2 * r;
      each([0, y], [far, y]);
      if (r < plan.joined) {
        const x = r % 2 === 0 ? far : 0;
        each([x, y], [x, y - 2]);
      }
    }
    return;
  }
  /* The length that is being run out is not of it yet, and nor is one that is being taken back. */
  const last = plan.live ? nodes.length - 2 : nodes.length - 1;
  for (let i = plan.tail > 0 ? 1 : 0; i < last; i += 1) each(nodes[i], nodes[i + 1]);
}

/** The squares that are wall just now and stand whole, as one lot. Whatever is on its way is not among them: see `bars`. */
export function lots(plan: Plan, _now: number): Lot[] {
  const cells: [number, number][] = [];
  const blocks: Rect[] = [];
  const had = new Set<string>();
  lengths(plan, (a, b) => {
    const [ux, uy] = toward(a, b);
    const n = 2 * steps(a, b);
    for (let j = 0; j <= n; j += 1) {
      const x = a[0] + ux * j;
      const y = a[1] + uy * j;
      const key = `${x}|${y}`;
      if (had.has(key)) continue;
      had.add(key);
      if (plan.gone[key] === undefined) cells.push([x, y]);
    }
    blocks.push({ x0: Math.min(a[0], b[0]), y0: Math.min(a[1], b[1]), x1: Math.max(a[0], b[0]), y1: Math.max(a[1], b[1]) });
  });
  return [{ reach: 1, cells, solid: true, blocks }];
}

/**
 * Whichever ends of it are on their way, as far as they have got: the join
 * being made between two rows, the length that is being run out, and the
 * length that is being taken back. Each goes from the middle of one square
 * so far toward the middle of another and is a square wide, so it takes in
 * all of the square it starts from, and where that is a corner of what
 * stands whole there is no seam.
 */
export function bars(plan: Plan): Bar[] {
  if (!plan.live) return [];
  const out: Bar[] = [];
  const bar = (a: Node, b: Node, from: number, to: number, tag: string) => {
    const [ux, uy] = toward(a, b);
    const xa = a[0] + 0.5 + ux * 2 * from;
    const xb = a[0] + 0.5 + ux * 2 * to;
    const ya = a[1] + 0.5 + uy * 2 * from;
    const yb = a[1] + 0.5 + uy * 2 * to;
    out.push({ x0: Math.min(xa, xb) - 0.5, y0: Math.min(ya, yb) - 0.5, x1: Math.max(xa, xb) + 0.5, y1: Math.max(ya, yb) + 0.5, reach: 1, tag });
  };
  const { nodes } = plan;
  if (!nodes.length) {
    if (plan.joined < plan.rows - 1) {
      const far = 2 * (plan.rows - 1);
      const x = plan.joined % 2 === 0 ? far : 0;
      const y = far - 2 * plan.joined;
      bar([x, y], [x, y - 2], 0, Math.min(1, plan.joining), "join");
    }
    return out;
  }
  const k = nodes.length;
  bar(nodes[k - 2], nodes[k - 1], k === 2 ? plan.tail : 0, plan.head, "head");
  if (k > 2 && plan.tail > 0) bar(nodes[0], nodes[1], plan.tail, steps(nodes[0], nodes[1]), "tail");
  return out;
}

/** Whether a square is wall that stands whole just now. If it is, it is bitten away. */
export function bitten(plan: Plan, x: number, y: number, now: number): boolean {
  const key = `${x}|${y}`;
  if (plan.gone[key] !== undefined) return false;
  let wall = false;
  lengths(plan, (a, b) => {
    if (x >= Math.min(a[0], b[0]) && x <= Math.max(a[0], b[0]) && y >= Math.min(a[1], b[1]) && y <= Math.max(a[1], b[1])) wall = true;
  });
  if (!wall) return false;
  plan.gone[key] = now;
  return true;
}

/**
 * What the end that is run out can tell of where it is: how many steps are
 * clear one way, and how much ground it would be left with at the end of a
 * length. A square it could turn on is clear if no wall is on it and the
 * whole of it would still be where `outside` lets it be with that square
 * counted in. Ground that can be got out of, past everything there is of
 * the wall, is open; ground that is shut in is as much as there is of it.
 */
function survey(plan: Plan, outside: (rect: Rect) => boolean) {
  const taken = new Set<number>();
  const { nodes, box } = plan;
  for (let i = 0; i + 1 < nodes.length; i += 1) {
    const a = nodes[i];
    const [ux, uy] = toward(a, nodes[i + 1]);
    const n = steps(a, nodes[i + 1]);
    for (let j = i === 0 ? Math.floor(plan.tail) : 0; j <= n; j += 1) taken.add(keyOf(a[0] + ux * 2 * j, a[1] + uy * 2 * j));
  }
  const known = new Map<number, boolean>();
  const free = (x: number, y: number) => {
    const key = keyOf(x, y);
    if (taken.has(key)) return false;
    if (x >= box.x0 && x <= box.x1 && y >= box.y0 && y <= box.y1) return true;
    let ok = known.get(key);
    if (ok === undefined) {
      const rect = { x0: Math.min(box.x0, x), y0: Math.min(box.y0, y), x1: Math.max(box.x1, x), y1: Math.max(box.y1, y) };
      ok = rect.x1 - rect.x0 < FAR && rect.y1 - rect.y0 < FAR && outside(rect);
      known.set(key, ok);
    }
    return ok;
  };
  const clear = (at: Node, way: number, n: number) => {
    const [wx, wy] = WAYS[way];
    let got = 0;
    for (let j = 1; j <= n; j += 1) {
      if (!free(at[0] + wx * 2 * j, at[1] + wy * 2 * j)) break;
      got = j;
    }
    return got;
  };
  const room = (at: Node, way: number, n: number) => {
    const [wx, wy] = WAYS[way];
    const mine = new Set<number>();
    for (let j = 1; j <= n; j += 1) mine.add(keyOf(at[0] + wx * 2 * j, at[1] + wy * 2 * j));
    const seen = new Set<number>();
    const queue: Node[] = [[at[0] + wx * 2 * n, at[1] + wy * 2 * n]];
    let count = 0;
    while (queue.length && count < SCOPE) {
      const [x, y] = queue.pop() as Node;
      for (const [dx, dy] of WAYS) {
        const nx = x + dx * 2;
        const ny = y + dy * 2;
        const key = keyOf(nx, ny);
        if (seen.has(key) || mine.has(key) || !free(nx, ny)) continue;
        if (nx < box.x0 || nx > box.x1 || ny < box.y0 || ny > box.y1) return OPEN;
        seen.add(key);
        count += 1;
        queue.push([nx, ny]);
      }
    }
    return count;
  };
  return { free, clear, room };
}

type Sight = ReturnType<typeof survey>;
type Leg = [number, number, number];

/** Where so many lengths would take it, run one after another from a square and a heading: every square it could turn on that it would come to, in order, and the heading it would end with. */
function trace(at: Node, ahead: number, legs: Leg[]): { nodes: Node[]; way: number } {
  let way = ahead;
  let [x, y] = at;
  const nodes: Node[] = [];
  for (const [turn, n] of legs) {
    way = (way + (turn > 0 ? 1 : turn < 0 ? 3 : 0)) % 4;
    for (let j = 0; j < n; j += 1) {
      x += WAYS[way][0] * 2;
      y += WAYS[way][1] * 2;
      nodes.push([x, y]);
    }
  }
  return { nodes, way };
}

/**
 * Something new to build, from wherever it has got to. It strikes out first:
 * away from the wall it has been going round, or straight on, a few steps or
 * a long way. Then it is one of two things. Rows of its own: so many, so
 * long, off to one side and going on away from where it came, each joined to
 * the last at one end; as often as not they are the symbol's own over again.
 * Or a square it goes round and round into the middle of, each time round
 * two steps inside the last, so that there is a way left between; it comes
 * back out by that, and so the square is full. Whichever it is has to have
 * clear ground to stand in, with a step to spare all round, or it is not
 * begun. It says whether anything was.
 */
function begin(plan: Plan, rand: Rand, see: Sight, at: Node, ahead: number): boolean {
  for (let tries = 0; tries < 10; tries += 1) {
    const far = rand() < 0.3 ? 7 + Math.floor(rand() * 12) : 2 + Math.floor(rand() * 4);
    const out: Leg = [rand() < 0.75 ? -plan.hand : 0, far, far];
    const side = rand() < 0.5 ? 1 : -1;
    const legs: Leg[] = [];
    let thenHand: number;
    let thenLeft: number;
    if (rand() < 0.5) {
      const same = rand() < 0.45;
      const rows = same ? plan.rows : 4 + Math.floor(rand() * 6);
      const length = same ? plan.rows - 1 : 4 + Math.floor(rand() * 7);
      legs.push([side, length, length]);
      for (let i = 1; i < rows; i += 1) {
        const turn = i % 2 === 1 ? -side : side;
        legs.push([turn, 1, 1], [turn, length, length]);
      }
      /* The row before the last is on the side it last turned to. */
      thenHand = (rows - 1) % 2 === 1 ? -side : side;
      thenLeft = 2 * (rows + length) + 2 + Math.floor(rand() * (rows + length));
    } else {
      let a = 5 + Math.floor(rand() * 7);
      let b = 5 + Math.floor(rand() * 7);
      const round = a + b;
      legs.push([0, a, a], [side, b, b], [side, a, a]);
      for (;;) {
        b -= 2;
        if (b < 1) break;
        legs.push([side, b, b]);
        a -= 2;
        if (a < 1) break;
        legs.push([side, a, a]);
      }
      /* Out again by the way it left, which is on its other hand, and then some of the way round the outside. */
      thenHand = -side;
      thenLeft = legs.reduce((sum, leg) => sum + leg[1], 0) + Math.floor(rand() * round);
    }
    const stride = trace(at, ahead, [out]);
    if (!stride.nodes.every(([x, y]) => see.free(x, y))) continue;
    const from = stride.nodes[stride.nodes.length - 1];
    const built = trace(from, stride.way, legs);
    const mine = new Set<number>([keyOf(at[0], at[1])]);
    for (const [x, y] of stride.nodes) mine.add(keyOf(x, y));
    let x0 = from[0];
    let y0 = from[1];
    let x1 = from[0];
    let y1 = from[1];
    for (const [x, y] of built.nodes) {
      x0 = Math.min(x0, x);
      y0 = Math.min(y0, y);
      x1 = Math.max(x1, x);
      y1 = Math.max(y1, y);
    }
    let fits = true;
    for (let x = x0 - 2; fits && x <= x1 + 2; x += 2) {
      for (let y = y0 - 2; y <= y1 + 2; y += 2) {
        if (mine.has(keyOf(x, y)) || see.free(x, y)) continue;
        fits = false;
        break;
      }
    }
    if (!fits) continue;
    plan.todo = [out, ...legs];
    plan.thenHand = thenHand;
    plan.thenLeft = thenLeft;
    return true;
  }
  return false;
}

/**
 * Which way the end that is run out goes next, and how many steps: a turn
 * (1 left, -1 right, 0 straight on). What it meant to do, if that can be
 * done; or round its own wall, on the hand it keeps it on; or something new.
 * It goes nowhere by choice that would leave it shut in, and if there is
 * nowhere it would choose it goes wherever there is most ground. Nothing, if
 * there is no way at all.
 */
function choose(plan: Plan, rand: Rand, see: Sight): { turn: number; n: number } | null {
  const k = plan.nodes.length;
  const at = plan.nodes[k - 1];
  const [ux, uy] = toward(plan.nodes[k - 2], at);
  const ahead = WAYS.findIndex((way) => way[0] === ux && way[1] === uy);
  const wayOf = (turn: number) => (ahead + (turn > 0 ? 1 : turn < 0 ? 3 : 0)) % 4;
  for (let tries = 0; tries < 2; tries += 1) {
    if (plan.todo.length) {
      const [turn, n, least] = plan.todo[0];
      const got = Math.min(n, see.clear(at, wayOf(turn), n));
      if (got >= least && see.room(at, wayOf(turn), got) >= ROOMY) {
        plan.todo.shift();
        if (!plan.todo.length) {
          plan.hand = plan.thenHand;
          plan.left = plan.thenLeft;
        }
        return { turn, n: got };
      }
      /* Something is in the way of it. It gives that up, and goes round whatever it is. */
      plan.todo = [];
      plan.left = 6 + Math.floor(rand() * 12);
    }
    if (plan.left > 0) {
      for (const turn of [plan.hand, 0, -plan.hand]) {
        if (see.clear(at, wayOf(turn), 1) < 1 || see.room(at, wayOf(turn), 1) < ROOMY) continue;
        plan.left -= 1;
        return { turn, n: 1 };
      }
      break;
    }
    /* Nowhere to build just here: it goes on round a little further, and looks again. */
    if (!begin(plan, rand, see, at, ahead)) plan.left = 4 + Math.floor(rand() * 8);
  }
  let best: number | null = null;
  let most = -1;
  for (const turn of [0, plan.hand, -plan.hand]) {
    if (see.clear(at, wayOf(turn), 1) < 1) continue;
    const room = see.room(at, wayOf(turn), 1);
    if (room > most) {
      most = room;
      best = turn;
    }
  }
  if (best === null) return null;
  if (plan.left > 0) plan.left -= 1;
  return { turn: best, n: 1 };
}

/**
 * The wall taken the other way round, so that the end it began at is the
 * one that is run out, if that end has open ground before it. It is brought
 * to the next square it can turn on first. It says whether it was.
 */
function about(plan: Plan, outside: (rect: Rect) => boolean): boolean {
  const nodes = plan.nodes.map((node): Node => [node[0], node[1]]);
  const back = Math.ceil(plan.tail - 1e-9);
  if (back > 0) {
    const [vx, vy] = toward(nodes[0], nodes[1]);
    if (nodes.length > 2 && back >= steps(nodes[0], nodes[1])) nodes.shift();
    else nodes[0] = [nodes[0][0] + vx * 2 * back, nodes[0][1] + vy * 2 * back];
  }
  const n = nodes.length;
  if (steps(nodes[0], nodes[1]) < 1) return false;
  nodes.reverse();
  const tried: Plan = { ...plan, nodes, head: steps(nodes[n - 2], nodes[n - 1]), tail: 0 };
  const see = survey(tried, outside);
  const end = nodes[n - 1];
  const [ux, uy] = toward(nodes[n - 2], end);
  const ahead = WAYS.findIndex((way) => way[0] === ux && way[1] === uy);
  if (![0, 1, 3].some((turn) => see.clear(end, (ahead + turn) % 4, 1) === 1 && see.room(end, (ahead + turn) % 4, 1) >= ROOMY)) return false;
  plan.nodes = nodes;
  plan.head = tried.head;
  plan.tail = 0;
  plan.todo = [];
  plan.left = 0;
  plan.box = boxOf(nodes);
  return true;
}

/**
 * It goes on for as long as it has been since the last time. `outside` says
 * whether all of it may lie within some squares, which is for whoever knows
 * where the page ends, and `most` is how long it may get, in steps. It says
 * nought if what stands whole has changed, so that it has to be put up
 * again, and -1 if not: how far an end has got along its length is not a
 * change (see `bars`).
 */
export function act(plan: Plan, now: number, rand: Rand, outside: (rect: Rect) => boolean, most = LONGEST): number {
  let changed = -1;
  for (const key of Object.keys(plan.gone)) {
    if (now - plan.gone[key] < HEAL) continue;
    delete plan.gone[key];
    changed = 0;
  }
  const dt = Math.max(0, Math.min(80, now - plan.at)) / 1000;
  plan.at = now;
  if (!plan.live) {
    plan.live = true;
    changed = 0;
  }
  let go = dt * SPEED;
  const budget = go;
  if (!plan.nodes.length) {
    plan.joining += dt * JOIN;
    while (plan.joining >= 1 && plan.joined < plan.rows - 1) {
      plan.joined += 1;
      plan.joining -= 1;
      changed = 0;
    }
    if (plan.joined < plan.rows - 1) return changed;
    /* They are one wall. Its end is at the foot of it, and sets off round it, with it on the hand it is on. */
    go = (plan.joining / JOIN) * SPEED;
    plan.joining = 0;
    plan.nodes = folded(plan.rows);
    plan.head = steps(plan.nodes[plan.nodes.length - 2], plan.nodes[plan.nodes.length - 1]);
    plan.tail = 0;
    plan.hand = (plan.rows - 1) % 2 === 1 ? -1 : 1;
    /* Once round them, and a little more. */
    plan.left = 4 * (plan.rows + 1) + Math.floor(rand() * 2 * plan.rows);
    plan.todo = [];
    changed = 0;
  }
  let nodes = plan.nodes;
  let stuck = false;
  for (let guard = 0; guard < 6 && go > 1e-9; guard += 1) {
    const k = nodes.length;
    const length = steps(nodes[k - 2], nodes[k - 1]);
    if (plan.head < length - 1e-9) {
      const by = Math.min(length - plan.head, go);
      plan.head += by;
      go -= by;
      if (plan.head < length - 1e-9) break;
    }
    plan.head = length;
    /* It has got to where it was making for. */
    const next = choose(plan, rand, survey(plan, outside));
    if (!next) {
      /* Nowhere to go. If its other end has open ground before it, that is the end that is run out from now on. */
      if (about(plan, outside)) {
        nodes = plan.nodes;
        changed = 0;
        continue;
      }
      stuck = true;
      break;
    }
    const at = nodes[k - 1];
    const [ux, uy] = toward(nodes[k - 2], at);
    const ahead = WAYS.findIndex((way) => way[0] === ux && way[1] === uy);
    const way = WAYS[(ahead + (next.turn > 0 ? 1 : next.turn < 0 ? 3 : 0)) % 4];
    const to: Node = [at[0] + way[0] * 2 * next.n, at[1] + way[1] * 2 * next.n];
    if (next.turn === 0) nodes[k - 1] = to;
    else {
      /* A corner: what it has just run is part of what stands whole. */
      nodes.push(to);
      plan.head = 0;
      changed = 0;
    }
    const { box } = plan;
    if (to[0] < box.x0 || to[0] > box.x1 || to[1] < box.y0 || to[1] > box.y1) {
      plan.box = { x0: Math.min(box.x0, to[0]), y0: Math.min(box.y0, to[1]), x1: Math.max(box.x1, to[0]), y1: Math.max(box.y1, to[1]) };
      changed = 0;
    }
  }
  /* The other end: taken back by as much as the wall is too long, or, if the end that is run out has nowhere to go, until it has. */
  const length = long(plan);
  let back = stuck ? Math.min(budget, Math.max(0, length - STUB)) : Math.min(budget, Math.max(0, length - most), Math.max(0, length - LEAST));
  let shorter = false;
  while (back > 1e-9) {
    if (nodes.length === 2) {
      plan.tail += back;
      break;
    }
    const first = steps(nodes[0], nodes[1]);
    /* From now its first length is one that is on its way. */
    if (plan.tail === 0) changed = 0;
    const by = Math.min(first - plan.tail, back);
    plan.tail += by;
    back -= by;
    if (plan.tail >= first - 1e-9) {
      nodes.shift();
      plan.tail = 0;
      shorter = true;
      changed = 0;
    }
  }
  if (shorter) plan.box = boxOf(nodes);
  return changed;
}
