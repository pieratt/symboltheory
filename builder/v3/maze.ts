/**
 * The rows of the wall, awake. Each row grows: the end it began at stays
 * where it is, and its other end runs on along the line it lies on, the way
 * it was drawn. Every other row goes the other way. When the end of one comes
 * to the edge of the page it comes on again at the edge opposite, on the line
 * it would have been on had the page gone round, and runs on from there.
 *
 * Rarely, a row bends: it turns a corner, runs a little way to the side, and
 * turns back the way it was going, on a line of its own. It does so of its
 * own accord only where it has a clear run to turn into, which is to say
 * hardly ever, and at first only the rows on the outside can; and it does so
 * when there is a wall a square ahead of it and room to one side. It is the
 * same row all the way.
 *
 * Everything is in squares, with y going up: a row is a square thick, and as
 * first drawn the rows are a square apart. A length need not be a whole
 * number of squares long, nor lie on a line of the grid: where a row comes on
 * again is wherever the page puts it.
 *
 * A row gets very long before anything is taken from it. Once it is as long
 * as it is let get, the end it began at is taken up as fast as its other end
 * is run out.
 *
 * (What was here before, one wall that turned corners all the time and made a
 * maze of itself, is in builder/v2.)
 */

export type Rect = { x0: number; y0: number; x1: number; y1: number };

/** One straight length of a row: a square thick, from the middle of the end it began at, so far the way it goes. */
export type Seg = { id: number; x: number; y: number; dx: number; dy: number; long: number };

/** A row: the lengths it is in, the oldest first, how long they are together, how far it has yet to go before it may turn of its own accord, how far it goes on blind, through whatever is there, and, while it is off to one side, the way it was going and means to go again. */
export type Line = { segs: Seg[]; long: number; bend: number; blind: number; home: { dx: number; dy: number } | null };

export type Plan = {
  rows: number;
  lines: Line[];
  /** Whether its ends are on their way. */
  live: boolean;
  /** How many lengths there have been: what the next is known by. */
  made: number;
  /** The square it is all drawn in: its middle, and how many squares across. */
  frame: { cx: number; cy: number; size: number };
  /** What it all lies within, with room to spare so that it need not be moved for every square a row is run out. */
  box: Rect;
  at: number;
};

/** A length as it is drawn. */
export type Bar = { x0: number; y0: number; x1: number; y1: number; reach: number; tag: string; solid: boolean };

/**
 * What the page says of somewhere on a row and a way along the grid: how many
 * squares it is from there to the edge of the page, and where on the grid the
 * row comes on again at the edge opposite. Nothing, if that way leads nowhere.
 */
export type Edge = (x: number, y: number, dx: number, dy: number) => { far: number; x: number; y: number } | null;

/** How fast an end runs, in squares a second, and how much room is kept round everything, in squares. */
const SPEED = 9;
const SPARE = 18;
/** No length is ever shorter than this: there has to be something of it to draw. */
const LEAST = 0.05;
/** How near a wall ahead a row comes before it turns, and how clear a run it settles for when it has to turn. */
const GAP = 1;
const ENOUGH = 3;
/** How far a row runs before it first thinks of bending, one on the outside and any other, and between one time and the next, at the least and the most. */
const FIRST_OUTER = [70, 190];
const FIRST = [500, 1500];
const AFTER = [700, 1700];
/** How far to the side a bend takes it, in squares: a whole number of rows, so that it lies where a row would. */
const aside = () => 2 * (2 + Math.floor(Math.random() * Math.random() * 14));
const between = (range: number[]) => range[0] + Math.random() * (range[1] - range[0]);

/** The rows as they are drawn: so many, a square thick and a square apart, and as long as they are high together. */
export function seed(rows: number, now: number): Plan {
  const count = Math.max(2, rows);
  const wide = 2 * count - 1;
  const lines: Line[] = [];
  for (let r = 0; r < count; r += 1) {
    const way = r % 2 === 0 ? 1 : -1;
    lines.push({ segs: [{ id: r, x: way > 0 ? 0 : wide, y: 2 * r + 0.5, dx: way, dy: 0, long: wide }], long: wide, bend: between(r === 0 || r === count - 1 ? FIRST_OUTER : FIRST), blind: 0, home: null });
  }
  return { rows: count, lines, live: false, made: count, frame: { cx: wide / 2, cy: wide / 2, size: wide }, box: { x0: 0, y0: 0, x1: wide, y1: wide }, at: now };
}

export function copy(plan: Plan): Plan {
  return {
    ...plan,
    lines: plan.lines.map((line) => ({ ...line, home: line.home ? { ...line.home } : null, segs: line.segs.map((seg) => ({ ...seg })) })),
    frame: { ...plan.frame },
    box: { ...plan.box },
  };
}

/** One that was kept, taken up again: as it stood, and at rest. */
export function resume(plan: Plan, now: number): Plan {
  return { ...copy(plan), live: false, at: now };
}

/** It stops where it is. It says whether it had been going. */
export function still(plan: Plan): boolean {
  if (!plan.live) return false;
  plan.live = false;
  return true;
}

export function bounds(plan: Plan): Rect {
  return plan.box;
}

/** What a length covers. */
function rect(seg: Seg): Rect {
  const long = Math.max(seg.long, LEAST);
  const ex = seg.x + seg.dx * long;
  const ey = seg.y + seg.dy * long;
  return seg.dx !== 0
    ? { x0: Math.min(seg.x, ex), x1: Math.max(seg.x, ex), y0: seg.y - 0.5, y1: seg.y + 0.5 }
    : { x0: seg.x - 0.5, x1: seg.x + 0.5, y0: Math.min(seg.y, ey), y1: Math.max(seg.y, ey) };
}

/** Every length there is of it. */
export function bars(plan: Plan): Bar[] {
  const out: Bar[] = [];
  for (const line of plan.lines) {
    for (const seg of line.segs) out.push({ ...rect(seg), reach: 1, tag: `s${seg.id}`, solid: true });
  }
  return out;
}

/** Nothing takes a bite out of a row that is running. */
export function bitten(_plan: Plan, _x: number, _y: number, _now: number): boolean {
  return false;
}

/** What it all lies within, just now, and no more. */
function exact(plan: Plan): Rect {
  const box = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
  for (const line of plan.lines) {
    for (const seg of line.segs) {
      const r = rect(seg);
      box.x0 = Math.min(box.x0, r.x0);
      box.x1 = Math.max(box.x1, r.x1);
      box.y0 = Math.min(box.y0, r.y0);
      box.y1 = Math.max(box.y1, r.y1);
    }
  }
  return box;
}

/**
 * How far it is clear from somewhere, a way along the grid, for something a
 * square thick: to the nearest length that lies across that way, or `most`
 * if there is none so near. What it is already in is not in its way.
 */
function clear(plan: Plan, skip: Seg[], x: number, y: number, dx: number, dy: number, most: number): number {
  const half = 0.49;
  let far = most;
  for (const line of plan.lines) {
    for (const seg of line.segs) {
      if (skip.includes(seg)) continue;
      const r = rect(seg);
      let d: number;
      if (dx !== 0) {
        if (r.y1 <= y - half || r.y0 >= y + half) continue;
        d = dx > 0 ? r.x0 - x : x - r.x1;
      } else {
        if (r.x1 <= x - half || r.x0 >= x + half) continue;
        d = dy > 0 ? r.y0 - y : y - r.y1;
      }
      if (d > -0.01 && d < far) far = Math.max(0, d);
    }
  }
  return far;
}

/**
 * A row turns a corner, if there is run enough to turn into: to whichever
 * side has the clearer run, or, if it is told which way, that way and no
 * other. It says whether it did.
 */
function corner(plan: Plan, line: Line, need: number, to?: { dx: number; dy: number }): boolean {
  const seg = line.segs[line.segs.length - 1];
  /* The corner is the last square of it: there has to be one. */
  if (!seg || seg.long < 1) return false;
  const hx = seg.x + seg.dx * seg.long;
  const hy = seg.y + seg.dy * seg.long;
  let best: Seg | null = null;
  let room = -1;
  for (const side of Math.random() < 0.5 ? [1, -1] : [-1, 1]) {
    const dx = seg.dx !== 0 ? 0 : side;
    const dy = seg.dx !== 0 ? side : 0;
    if (to && (to.dx !== dx || to.dy !== dy)) continue;
    /* Off the side of its last square. */
    const x = hx - 0.5 * seg.dx + 0.5 * dx;
    const y = hy - 0.5 * seg.dy + 0.5 * dy;
    const run = clear(plan, [seg], x, y, dx, dy, need + GAP + 1);
    if (run > room) {
      room = run;
      best = { id: 0, x, y, dx, dy, long: LEAST };
    }
  }
  if (!best || room < need + GAP) return false;
  best.id = plan.made;
  plan.made += 1;
  line.segs.push(best);
  line.long += LEAST;
  return true;
}

/**
 * Every row a little further on. It says what came of it: -1 if only ends
 * moved, which can be drawn where they are, and 0 if a length began or ended
 * or the room it all takes changed, so that it has to be put up again.
 */
export function act(plan: Plan, now: number, edge: Edge, most: number): number {
  const dt = Math.max(0, Math.min(80, now - plan.at)) / 1000;
  plan.at = now;
  let changed = -1;
  if (!plan.live) {
    plan.live = true;
    changed = 0;
  }
  const go = dt * SPEED;
  if (go <= 0) return changed;
  for (const line of plan.lines) {
    let left = go;
    for (let guard = 0; guard < 6 && left > 1e-9; guard += 1) {
      const seg = line.segs[line.segs.length - 1];
      if (!seg) break;
      const hx = seg.x + seg.dx * seg.long;
      const hy = seg.y + seg.dy * seg.long;
      const hit = edge(hx, hy, seg.dx, seg.dy);
      if (!hit) break;
      let step = Math.min(left, hit.far);
      /* A wall a square ahead of it stops it, unless it is going through. And it may be time it turned anyway. */
      let stopped = false;
      if (line.blind <= 0) {
        const before = line.segs[line.segs.length - 2];
        const free = clear(plan, before ? [seg, before] : [seg], hx, hy, seg.dx, seg.dy, step + GAP + 0.01) - GAP;
        if (free < step) {
          step = Math.max(0, free);
          stopped = true;
        }
      }
      const due = !stopped && line.bend <= step;
      if (due) step = Math.max(0, line.bend);
      seg.long += step;
      line.long += step;
      line.bend -= step;
      line.blind = Math.max(0, line.blind - step);
      left -= step;
      const way = { dx: seg.dx, dy: seg.dy };
      if (stopped) {
        /* A wall ahead: back the way it was going, if it was off to one side and can; or else round it, to whichever side is clear. */
        if (line.home && corner(plan, line, ENOUGH, line.home)) {
          line.home = null;
          line.bend = between(AFTER);
          changed = 0;
        } else if (!line.home && corner(plan, line, ENOUGH)) {
          line.home = way;
          line.bend = 2 * (1 + Math.floor(Math.random() * 3));
          changed = 0;
        } else {
          /* Nowhere to turn: on it goes, through whatever is there. */
          line.blind = GAP + 2.5;
        }
        continue;
      }
      if (due) {
        if (line.home) {
          /* It has been as far to the side as it meant to go: and back the way it was going, as soon as there is room to. */
          if (corner(plan, line, ENOUGH, line.home)) {
            line.home = null;
            line.bend = between(AFTER);
            changed = 0;
          } else line.bend = 2;
        } else {
          const far = aside();
          if (corner(plan, line, far + ENOUGH)) {
            line.home = way;
            line.bend = far;
            changed = 0;
          } else {
            /* Not here: it thinks of it again a little further on. */
            line.bend = 12 + Math.random() * 20;
          }
        }
        continue;
      }
      if (left <= 1e-9) break;
      /* It has come to the edge: and on again, at the one opposite. */
      const next: Seg = { id: plan.made, x: hit.x, y: hit.y, dx: seg.dx, dy: seg.dy, long: LEAST };
      plan.made += 1;
      line.long += LEAST;
      left = Math.max(0, left - LEAST);
      line.segs.push(next);
      changed = 0;
    }
    /* And the end it began at is taken up, once it is as long as it is let get. */
    let back = line.long - most;
    while (back > 1e-9 && line.segs.length) {
      const seg = line.segs[0];
      if (seg.long - back > LEAST || line.segs.length === 1) {
        const take = Math.min(back, Math.max(0, seg.long - LEAST));
        seg.x += seg.dx * take;
        seg.y += seg.dy * take;
        seg.long -= take;
        line.long -= take;
        break;
      }
      line.segs.shift();
      line.long -= seg.long;
      back -= seg.long;
      changed = 0;
    }
  }
  /* The room it takes: more when anything is out of it, and less when there is far more than is used. */
  const now0 = exact(plan);
  const box = plan.box;
  const out = now0.x0 < box.x0 || now0.x1 > box.x1 || now0.y0 < box.y0 || now0.y1 > box.y1;
  const loose = now0.x0 - box.x0 > 3 * SPARE || box.x1 - now0.x1 > 3 * SPARE || now0.y0 - box.y0 > 3 * SPARE || box.y1 - now0.y1 > 3 * SPARE;
  if (out || loose) {
    plan.box = { x0: now0.x0 - SPARE, y0: now0.y0 - SPARE, x1: now0.x1 + SPARE, y1: now0.y1 + SPARE };
    changed = 0;
  }
  return changed;
}
