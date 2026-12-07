/**
 * A maze that is being built. The symbol is so many square walls one inside
 * another; woken, each of those walls has a will of its own, and what any of
 * them does it does slowly and all at once. A wall strides a whole side of
 * itself out, several squares at a time: the new face comes up out of the
 * ground where it will stand while the old one goes down into it. A wall
 * goes up in open ground, as big as the ground lets it. And a court that has
 * got big fills with walls one inside another, each a step lower than the
 * last, down to its middle. And one of its great walls goes down where it
 * stands, through the ground it stood on and a long way under it, or comes
 * up again: so that what was all above its ground is about it, some of it
 * over and some of it under. As it goes on, each wall makes for the middle
 * of the one it is inside, and the whole of it for one axis. Only a couple
 * of things are ever under way, so each can be watched from beginning to
 * end, and no two come out alike.
 *
 * Everything is on one grid of squares, y going up. A wall is a square
 * thick. There is always a square clear between a wall and the one it is
 * inside, and between two that are side by side, so there is a way round
 * everything, and the doors are the ways through.
 */

/** A gap in a wall: which side it is in (east, north, west, south) and how far along that side, from nought to one. */
export type Door = { side: number; t: number };

type Rect = { x0: number; y0: number; x1: number; y1: number };

export type Loop = {
  /** Its outermost squares, all of them counted in. */
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  /** How many walls it is inside, and which one it is directly inside: -1 for the outermost. */
  depth: number;
  parent: number;
  doors: Door[];
  /** What it would rather do: 0 stand open, a court; 1 hold one wall close inside it, as the symbol does; 2 hold several; 3 fill with walls one inside another. */
  kind: number;
  /** The side it would sooner stride out. */
  lean: number;
  /** How quick it is, beside the others. */
  pace: number;
  /** When it next does anything. */
  next: number;
  /** How high it stands, as a share of the pull, and which way the walls inside it step if it is filling with them. */
  high: number;
  step: number;
  /** What it is in the middle of: where it was (nothing, if it is only now going up), when that began and how long it takes. Nothing is under way when it takes no time. */
  from: Rect | null;
  since: number;
  takes: number;
  /** How high it stood, if what it is in the middle of is going to another height where it stands. Under nought is under the ground. */
  was?: number | null;
};

export type Plan = {
  loops: Loop[];
  /** Squares of wall that have been bitten away, and when: they are back after a while. */
  gone: Record<string, number>;
  /** Which squares the symbol's own square is over: its middle, and how many it is across. */
  frame: { cx: number; cy: number; size: number };
  /** When the next thing may begin. */
  next: number;
};

/** So many squares of wall that stand at one height. One with a `tag` is on its way up or down, and is found again by it. */
export type Lot = { reach: number; cells: [number, number][]; solid: boolean; tag?: string };

/** How high each wall stands, as a share of the pull, by how many it is inside: up toward the middle and down again. */
const REACH = [0.25, 0.5, 0.75, 1, 0.75, 0.5];
/** How many squares across the outermost wall gets to, how many walls there get to be, and how long a bitten square stays gone. */
const MOST = 72;
const WALLS = 64;
const HEAL = 5200;
/** The smallest a wall is: four squares, round a court of two. */
const SMALL = 4;
/** How big a wall has to be before it fills with walls one inside another. */
const RINGS = 10;
/** How many things are under way at once, at most. */
const AT_ONCE = 2;
/** How long a wall takes to go up, and a side to stride out: so long, and so much more for every square it goes. */
const RISE = 1900;
const STRIDE = 1500;
const STRIDE_BY = 190;
/** How long a wall takes to go down through its ground, or to come back up: so long, and so much more for every height of the pull it goes. And how often a great wall that is due does that sooner than anything else. */
const PLUNGE = 2600;
const PLUNGE_BY = 1100;
const PLUNGES = 0.3;

type Rand = () => number;

const ease = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
const progress = (loop: Loop, now: number) => (loop.takes > 0 ? ease(Math.max(0, Math.min(1, (now - loop.since) / loop.takes))) : 1);

/** The symbol as it is drawn: so many walls, each two squares in from the last, round a court of two. */
export function seed(rings: number, now: number, rand: Rand): Plan {
  const loops: Loop[] = [];
  for (let r = 0; r < rings; r += 1) {
    const half = 2 * (rings - r);
    loops.push({
      x0: -half,
      y0: -half,
      x1: half - 1,
      y1: half - 1,
      depth: r,
      parent: r - 1,
      doors: [],
      kind: r === rings - 1 ? 0 : r % 2 === 0 ? 2 : 1,
      lean: Math.floor(rand() * 4),
      pace: 0.75 + rand() * 0.6,
      next: now + 500 + r * 900 + rand() * 600,
      high: REACH[r % REACH.length],
      step: -0.25,
      from: null,
      since: 0,
      takes: 0,
    });
  }
  return { loops, gone: {}, frame: { cx: 0, cy: 0, size: 4 * rings }, next: now + 450 };
}

export function copy(plan: Plan): Plan {
  return {
    loops: plan.loops.map((loop) => ({ ...loop, doors: loop.doors.map((door) => ({ ...door })), from: loop.from ? { ...loop.from } : null })),
    gone: { ...plan.gone },
    frame: { ...plan.frame },
    next: plan.next,
  };
}

/** Whatever is under way is done with, there and then. It says whether anything was. */
export function still(plan: Plan): boolean {
  let any = false;
  for (const loop of plan.loops) {
    if (!(loop.takes > 0)) continue;
    loop.takes = 0;
    loop.from = null;
    loop.was = null;
    any = true;
  }
  return any;
}

/** A plan taken up again some time later: everything in it is due from now, and nothing is half done. */
export function resume(plan: Plan, now: number, rand: Rand): Plan {
  const next = copy(plan);
  still(next);
  next.loops.forEach((loop, at) => {
    loop.high = loop.high ?? REACH[loop.depth % REACH.length];
    loop.step = loop.step ?? -0.25;
    loop.next = now + 400 + at * 250 + rand() * 900;
  });
  for (const key of Object.keys(next.gone)) next.gone[key] = now;
  next.next = now + 350;
  return next;
}

/** The squares the whole of it lies within: the far edges are one past the last square. */
export function bounds(plan: Plan) {
  const root = plan.loops[0];
  return { x0: root.x0, y0: root.y0, x1: root.x1 + 1, y1: root.y1 + 1 };
}

/** Where a door is: the square of its wall it takes out. No corner is ever a door. */
function doorAt(loop: Loop, door: Door): [number, number] | null {
  const upright = door.side === 0 || door.side === 2;
  const n = (upright ? loop.y1 - loop.y0 : loop.x1 - loop.x0) - 1;
  if (n < 1) return null;
  const along = Math.min(n - 1, Math.floor(door.t * n)) + 1;
  if (door.side === 0) return [loop.x1, loop.y0 + along];
  if (door.side === 2) return [loop.x0, loop.y0 + along];
  if (door.side === 1) return [loop.x0 + along, loop.y1];
  return [loop.x0 + along, loop.y0];
}

/** Every square of a wall, doors and all. */
function ring(loop: Rect, each: (x: number, y: number) => void) {
  for (let x = loop.x0; x <= loop.x1; x += 1) {
    each(x, loop.y0);
    each(x, loop.y1);
  }
  for (let y = loop.y0 + 1; y < loop.y1; y += 1) {
    each(loop.x0, y);
    each(loop.x1, y);
  }
}

/**
 * The squares that are wall just now, in lots by which wall they are of and
 * how high they stand. A wall that is going up is one lot, on its way to its
 * height. One that is striding a side out is three: what of it stays where
 * it was, the new face coming up, and the old one going down. The outer two
 * walls are `solid`: they are what anything outside it knocks against.
 */
export function lots(plan: Plan, now: number): Lot[] {
  const out: Lot[] = [];
  plan.loops.forEach((loop, at) => {
    const open = new Set<string>();
    for (const door of loop.doors) {
      const where = doorAt(loop, door);
      if (where) open.add(`${where[0]}|${where[1]}`);
    }
    const solid = loop.depth < 2;
    const moving = loop.takes > 0;
    const t = progress(loop, now);
    if (moving && loop.was !== null && loop.was !== undefined) {
      /* All of it, on its way from one height to another where it stands. */
      const all: [number, number][] = [];
      ring(loop, (x, y) => {
        const key = `${x}|${y}`;
        if (!open.has(key) && plan.gone[key] === undefined) all.push([x, y]);
      });
      out.push({ reach: loop.was + (loop.high - loop.was) * t, cells: all, solid, tag: `${at}/all` });
      return;
    }
    const was = new Set<string>();
    if (moving && loop.from) ring(loop.from, (x, y) => was.add(`${x}|${y}`));
    const here = new Set<string>();
    const stay: [number, number][] = [];
    const rise: [number, number][] = [];
    ring(loop, (x, y) => {
      const key = `${x}|${y}`;
      here.add(key);
      if (open.has(key) || plan.gone[key] !== undefined) return;
      if (!moving || was.has(key)) stay.push([x, y]);
      else rise.push([x, y]);
    });
    out.push({ reach: loop.high, cells: stay, solid });
    if (!moving) return;
    out.push({ reach: loop.high * t, cells: rise, solid, tag: `${at}/up` });
    if (!loop.from) return;
    const sink: [number, number][] = [];
    ring(loop.from, (x, y) => {
      const key = `${x}|${y}`;
      if (!here.has(key) && plan.gone[key] === undefined) sink.push([x, y]);
    });
    out.push({ reach: loop.high * (1 - t), cells: sink, solid: false, tag: `${at}/down` });
  });
  return out;
}

/** How high everything that is on its way up or down stands just now, by its tag. Nothing, if nothing is. */
export function heights(plan: Plan, now: number): Map<string, number> | null {
  let out: Map<string, number> | null = null;
  plan.loops.forEach((loop, at) => {
    if (!(loop.takes > 0)) return;
    const t = progress(loop, now);
    out ??= new Map();
    if (loop.was !== null && loop.was !== undefined) {
      out.set(`${at}/all`, loop.was + (loop.high - loop.was) * t);
      return;
    }
    out.set(`${at}/up`, loop.high * t);
    if (loop.from) out.set(`${at}/down`, loop.high * (1 - t));
  });
  return out;
}

/** Whether a square is wall just now. If it is, it is bitten away. */
export function bitten(plan: Plan, x: number, y: number, now: number): boolean {
  const key = `${x}|${y}`;
  if (plan.gone[key] !== undefined) return false;
  for (const loop of plan.loops) {
    if (x < loop.x0 || x > loop.x1 || y < loop.y0 || y > loop.y1) continue;
    if (x !== loop.x0 && x !== loop.x1 && y !== loop.y0 && y !== loop.y1) continue;
    if (loop.doors.some((door) => {
      const at = doorAt(loop, door);
      return at !== null && at[0] === x && at[1] === y;
    })) {
      continue;
    }
    plan.gone[key] = now;
    return true;
  }
  return false;
}

const pushed = (rect: Rect, side: number, by: number): Rect => ({
  x0: rect.x0 - (side === 2 ? by : 0),
  y0: rect.y0 - (side === 3 ? by : 0),
  x1: rect.x1 + (side === 0 ? by : 0),
  y1: rect.y1 + (side === 1 ? by : 0),
});

/** Too near: they touch, or there is not a square clear between them. */
const crowds = (a: Rect, b: Rect) => !(a.x1 + 1 < b.x0 || b.x1 + 1 < a.x0 || a.y1 + 1 < b.y0 || b.y1 + 1 < a.y0);

/** Whether a wall has room where it would be: a square clear of the wall it is inside, and of every wall beside it. */
function fits(plan: Plan, at: number, rect: Rect, parent: number, outside: (rect: Rect) => boolean): boolean {
  if (parent < 0) return rect.x1 - rect.x0 < MOST && rect.y1 - rect.y0 < MOST && outside(rect);
  const p = plan.loops[parent];
  if (rect.x0 < p.x0 + 2 || rect.y0 < p.y0 + 2 || rect.x1 > p.x1 - 2 || rect.y1 > p.y1 - 2) return false;
  for (let i = 0; i < plan.loops.length; i += 1) {
    if (i === at || plan.loops[i].parent !== parent) continue;
    if (crowds(rect, plan.loops[i])) return false;
  }
  return true;
}

/** A way through a wall, somewhere along one of its sides. Once it has a few, one of them is moved instead. */
function breach(loop: Loop, rand: Rand) {
  const door = { side: Math.floor(rand() * 4), t: rand() };
  const most = Math.min(4, 1 + Math.floor((loop.x1 - loop.x0 + loop.y1 - loop.y0) / 12));
  if (loop.doors.length < most) loop.doors.push(door);
  else loop.doors[Math.floor(rand() * loop.doors.length)] = door;
}

/**
 * Which side a wall would stride out to be more in the middle, and how far: the side it has most room on, inside the
 * wall it is in, by as much as would leave it as much room there as on the side across from it. The outermost goes by
 * the walls inside it: out on the side they are nearest, so that they come to be in the middle of it. Nothing, if it is
 * as near the middle as makes no difference.
 */
function toMiddle(plan: Plan, at: number): { side: number; by: number } | null {
  const loop = plan.loops[at];
  /* How much room there is on each side: east, north, west, south. */
  let room: number[];
  if (loop.parent >= 0) {
    const p = plan.loops[loop.parent];
    room = [p.x1 - loop.x1, p.y1 - loop.y1, loop.x0 - p.x0, loop.y0 - p.y0];
  } else {
    const inside = plan.loops.filter((each) => each.parent === at);
    if (!inside.length) return null;
    const x0 = Math.min(...inside.map((each) => each.x0));
    const y0 = Math.min(...inside.map((each) => each.y0));
    const x1 = Math.max(...inside.map((each) => each.x1));
    const y1 = Math.max(...inside.map((each) => each.y1));
    /* For the outermost it is the other way about: the side to go out on is the one there is least room on. */
    room = [x1 - loop.x1, y1 - loop.y1, loop.x0 - x0, loop.y0 - y0];
  }
  let best: { side: number; by: number } | null = null;
  for (let side = 0; side < 4; side += 1) {
    const by = room[side] - room[(side + 2) % 4];
    if (by >= 2 && (!best || by > best.by)) best = { side, by };
  }
  return best;
}

/** A wall strides one of its sides out, as far as it means to or as far as there is room, and never by less than two squares. More often than not it is the side that puts it more in the middle. */
function stride(plan: Plan, at: number, now: number, rand: Rand, outside: (rect: Rect) => boolean): boolean {
  const loop = plan.loops[at];
  const outer = loop.parent < 0;
  let want = (outer ? 4 : 3) + Math.floor(rand() * (outer ? 6 : 5));
  const sides = [0, 1, 2, 3].sort(() => rand() - 0.5);
  if (rand() < 0.6) sides.unshift(loop.lean);
  const middle = rand() < 0.78 ? toMiddle(plan, at) : null;
  if (middle) {
    sides.unshift(middle.side);
    want = Math.min(12, middle.by);
  }
  for (const side of sides) {
    for (let by = want; by >= 2; by -= 1) {
      const rect = pushed(loop, side, by);
      if (!fits(plan, at, rect, loop.parent, outside)) continue;
      loop.from = { x0: loop.x0, y0: loop.y0, x1: loop.x1, y1: loop.y1 };
      Object.assign(loop, rect);
      loop.since = now;
      loop.takes = STRIDE + by * STRIDE_BY;
      /* Now and then it changes its mind about which way it likes. */
      if (rand() < 0.2) loop.lean = Math.floor(rand() * 4);
      return true;
    }
  }
  return false;
}

/** The next wall of a court that is filling with them: close inside the last all the way round, and a step lower, or a step higher once they have got to the ground. */
function within(plan: Plan, at: number, now: number): boolean {
  const loop = plan.loops[at];
  const rect = { x0: loop.x0 + 2, y0: loop.y0 + 2, x1: loop.x1 - 2, y1: loop.y1 - 2 };
  if (rect.x1 - rect.x0 + 1 < SMALL || rect.y1 - rect.y0 + 1 < SMALL || plan.loops.length >= WALLS) return false;
  let step = loop.step;
  if (loop.high + step < 0.25 - 1e-6 || loop.high + step > 1 + 1e-6) step = -step;
  plan.loops.push({
    ...rect,
    depth: loop.depth + 1,
    parent: at,
    doors: [],
    kind: 3,
    lean: loop.lean,
    pace: loop.pace,
    next: now,
    high: loop.high + step,
    step,
    from: null,
    since: now,
    takes: RISE,
  });
  return true;
}

/** Another wall, inside this one, in the biggest open ground there is for it. One that is big fills with walls of its own. */
function nest(plan: Plan, at: number, now: number, rand: Rand): boolean {
  const loop = plan.loops[at];
  const wide = loop.x1 - loop.x0 - 3;
  const tall = loop.y1 - loop.y0 - 3;
  if (wide < SMALL || tall < SMALL || plan.loops.length >= WALLS) return false;
  const inside = plan.loops.some((each) => each.parent === at);
  let rect: Rect | null = null;
  if (loop.kind === 1 && !inside) {
    /* Close inside it all the way round, as the symbol has it. */
    rect = { x0: loop.x0 + 2, y0: loop.y0 + 2, x1: loop.x1 - 2, y1: loop.y1 - 2 };
  } else {
    let most = 0;
    for (let tries = 0; tries < 24; tries += 1) {
      const w = SMALL + Math.floor(rand() * Math.min(wide - SMALL + 1, 20));
      const h = SMALL + Math.floor(rand() * Math.min(tall - SMALL + 1, 20));
      const x0 = loop.x0 + 2 + Math.floor(rand() * (wide - w + 1));
      const y0 = loop.y0 + 2 + Math.floor(rand() * (tall - h + 1));
      const tried = { x0, y0, x1: x0 + w - 1, y1: y0 + h - 1 };
      if (w * h > most && fits(plan, -1, tried, at, () => true)) {
        rect = tried;
        most = w * h;
      }
    }
  }
  if (!rect || !fits(plan, -1, rect, at, () => true)) return false;
  const big = Math.min(rect.x1 - rect.x0, rect.y1 - rect.y0) + 1 >= RINGS;
  const kind = rand();
  const high = REACH[(loop.depth + 1) % REACH.length];
  const made: Loop = {
    ...rect,
    depth: loop.depth + 1,
    parent: at,
    doors: [],
    kind: big && kind < 0.8 ? 3 : kind < 0.3 ? 0 : kind < 0.65 ? 1 : 2,
    lean: Math.floor(rand() * 4),
    pace: 0.7 + rand() * 0.7,
    next: now,
    high,
    step: high > 0.4 ? -0.25 : 0.25,
    from: null,
    since: now,
    takes: RISE + rand() * 500,
  };
  if (made.kind !== 3) breach(made, rand);
  plan.loops.push(made);
  return true;
}

/** Whether a wall is one of the great ones: one of the outer three, or as big as a court that fills. */
const great = (loop: Loop) => loop.depth <= 2 || Math.min(loop.x1 - loop.x0, loop.y1 - loop.y0) + 1 >= RINGS;

/**
 * A great wall goes down where it stands: through its ground, and a long way under it. One that is under already comes
 * up again, as high as it would have stood. Never more than half of them are under at once, so that there is always
 * as much of it over its ground as under.
 */
function plunge(plan: Plan, at: number, now: number, rand: Rand): boolean {
  const loop = plan.loops[at];
  if (!great(loop)) return false;
  const greats = plan.loops.filter(great);
  const under = greats.filter((each) => each.high < 0).length;
  let to: number;
  if (loop.high < 0) to = rand() < 0.75 ? REACH[loop.depth % REACH.length] : -(0.7 + rand() * 1.6);
  else if (under + 1 > Math.ceil(greats.length / 2)) return false;
  else to = -(0.8 + rand() * 1.5);
  loop.was = loop.high;
  loop.high = to;
  loop.from = null;
  loop.since = now;
  loop.takes = PLUNGE + Math.abs(to - loop.was) * PLUNGE_BY;
  return true;
}

/** One wall does one thing, if there is anything it can do. It says how far in what changed is, or -1. */
function move(plan: Plan, at: number, now: number, rand: Rand, outside: (rect: Rect) => boolean): number {
  const loop = plan.loops[at];
  const inside = plan.loops.some((each) => each.parent === at);
  /* A great wall, now and then, sooner than anything else. */
  if (rand() < PLUNGES && plunge(plan, at, now, rand)) return loop.depth;
  if (loop.kind === 3) {
    /* It is filling, and that is all it does. */
    return !inside && within(plan, at, now) ? loop.depth + 1 : -1;
  }
  /* Nothing strides out through a wall that is itself on the move. */
  const held = loop.parent >= 0 && plan.loops[loop.parent].takes > 0;
  /* A court would sooner be bigger than anything, and so would the outermost wall, which is what makes room for the rest. */
  const keen = loop.parent < 0 ? 0.72 : loop.kind === 0 ? 0.6 : 0.34;
  const pick = rand();
  if (!held && pick < keen && stride(plan, at, now, rand, outside)) return loop.depth;
  /* Empty, and big enough: it begins to fill. */
  if (!inside && Math.min(loop.x1 - loop.x0, loop.y1 - loop.y0) + 1 >= RINGS && rand() < (loop.kind === 0 ? 0.3 : 0.7)) {
    loop.kind = 3;
    loop.step = loop.high > 0.4 ? -0.25 : 0.25;
    return within(plan, at, now) ? loop.depth + 1 : -1;
  }
  if (loop.kind !== 0 && pick < keen + 0.5 && nest(plan, at, now, rand)) return loop.depth + 1;
  if (rand() < 0.25) {
    breach(loop, rand);
    return loop.depth;
  }
  return -1;
}

/**
 * What is under way goes on, and if there is room for another thing to
 * begin, one wall that is due begins it. `outside` says whether the
 * outermost wall may be where it would be, which is for whoever knows where
 * the page ends. It says how far in the outermost wall that changed is, or
 * -1 if nothing did: something beginning or ending is a change, and how far
 * up or down a thing has got is not (see `heights`).
 */
export function act(plan: Plan, now: number, rand: Rand, outside: (rect: Rect) => boolean): number {
  let changed = -1;
  const note = (depth: number) => {
    changed = changed < 0 ? depth : Math.min(changed, depth);
  };
  for (const key of Object.keys(plan.gone)) {
    if (now - plan.gone[key] < HEAL) continue;
    delete plan.gone[key];
    note(0);
  }
  let busy = 0;
  for (const loop of plan.loops) {
    if (!(loop.takes > 0)) continue;
    if (now - loop.since < loop.takes) {
      busy += 1;
      continue;
    }
    /* Done. One that is filling goes straight on to its next wall, and the rest stand a while. */
    loop.takes = 0;
    loop.from = null;
    loop.was = null;
    loop.next = loop.kind === 3 ? now + 120 : now + (900 + rand() * 2600) * loop.pace;
    note(loop.depth);
  }
  if (busy >= AT_ONCE || now < plan.next) return changed;
  const due: number[] = [];
  plan.loops.forEach((loop, at) => {
    if (!(loop.takes > 0) && now >= loop.next) due.push(at);
  });
  if (!due.length) return changed;
  /* The outermost as often as not, when it is due: it is what makes room. */
  const at = due[0] === 0 && rand() < 0.5 ? 0 : due[Math.floor(rand() * due.length)];
  const loop = plan.loops[at];
  loop.next = now + (1200 + rand() * 3200) * loop.pace;
  const did = move(plan, at, now, rand, outside);
  if (did >= 0) {
    plan.next = now + 550 + rand() * 900;
    note(did);
  }
  return changed;
}
