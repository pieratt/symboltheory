"use client";

import { useEffect, useId, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";

/**
 * A drinks can, with a label that goes all the way round it.
 *
 * What is printed on the label is drawn flat by whoever asks for the can, once, as wide as the
 * can is round: `LABEL.w` across, `LABEL.h` down, its middle (0 across) the
 * front. Here it is cut into upright strips and each strip is set where
 * that part of the can is seen and as narrow as it is seen there, so the
 * label bends away at the sides as it does on a can. Its top and bottom
 * edges are the near halves of two circles seen a little from above.
 *
 * The can is taken hold of and turned; the label goes round with it, and
 * what is on the back comes to the front. Let go of while it is moving it
 * is thrown: it spins on, leaning into the spin, and slows to a stop. A
 * press that does not drag flicks it. It keeps the turn it was left at,
 * for as long as the page is open, and never starts by itself.
 *
 * Nothing here is a library: it is one SVG, drawn a strip at a time.
 */

/** The can's body: its radius, where the label starts and ends, and how much of a circle's depth is seen from this high. */
const R = 100;
const CX = 200;
const TOP = 118;
const BOTTOM = 458;
const TILT = 0.15;
/** Its shoulder, up to the lid; and its foot. */
const NECK = { r: 79, y: 84 };
const FOOT = { r: 83, y: 474 };

/** The label, flat: once round the can, and from its top to its bottom. */
export const LABEL = { w: 2 * Math.PI * R, h: BOTTOM - TOP, r: R } as const;

/** How many strips the half of the label that is seen is cut into, and how far each runs on under the next. */
const STRIPS = 30;
const LAP = 3;

/** Where each can was left, by name, for as long as the page is open. */
const LEFT = new Map<string, number>();

const ell = (r: number) => r * TILT;
/** The near half of a circle of the can, left to right or right to left. */
const near = (r: number, y: number, back = false) => `A ${r} ${ell(r)} 0 0 ${back ? 1 : 0} ${CX + (back ? -r : r)} ${y}`;

/** The whole outline of the can below its lid. */
const BODY = [`M ${CX - R} ${TOP}`, `L ${CX - NECK.r} ${NECK.y}`, near(NECK.r, NECK.y), `L ${CX + R} ${TOP}`, `L ${CX + R} ${BOTTOM}`, `L ${CX + FOOT.r} ${FOOT.y}`, near(FOOT.r, FOOT.y, true), `L ${CX - R} ${BOTTOM}`, "Z"].join(" ");
/** Its shoulder, and its foot, each between two circles. */
const SHOULDER = [`M ${CX - R} ${TOP}`, `L ${CX - NECK.r} ${NECK.y}`, near(NECK.r, NECK.y), `L ${CX + R} ${TOP}`, near(R, TOP, true), "Z"].join(" ");
const BASE = [`M ${CX - R} ${BOTTOM}`, near(R, BOTTOM), `L ${CX + FOOT.r} ${FOOT.y}`, near(FOOT.r, FOOT.y, true), "Z"].join(" ");
const WRAP = [`M ${CX - R} ${TOP}`, near(R, TOP), `L ${CX + R} ${BOTTOM}`, near(R, BOTTOM, true), "Z"].join(" ");

export default function Can({
  name,
  label,
  ground,
  field = ground,
  defs,
  children,
  start = 0.32,
}: {
  /** What it is called, and what its turn is remembered by. */
  name: string;
  label: string;
  /** What the label is printed on, which the shoulder is printed in too; and the same as a paint, where it is more than the one colour. */
  ground: string;
  field?: string;
  defs?: ReactNode;
  /** The label, flat (see LABEL). */
  children: ReactNode;
  /** How far round it stands to begin with, in radians. */
  start?: number;
}) {
  const key = useId().replace(/[^a-zA-Z0-9]/g, "");
  const [turn, setTurn] = useState(() => LEFT.get(name) ?? start);
  const held = useRef<{ x: number; turn: number; per: number; at: number; moved: boolean } | null>(null);
  /** Where it stands and how fast it is going round (radians a millisecond), outside of what is drawn; and how far it leans. */
  const spin = useRef({ turn, speed: 0, frame: 0, then: 0 });
  const [lean, setLean] = useState(0);

  const stop = () => {
    cancelAnimationFrame(spin.current.frame);
    spin.current.frame = 0;
  };
  const run = () => {
    stop();
    spin.current.then = performance.now();
    const step = (time: number) => {
      const s = spin.current;
      const dt = Math.min(48, time - s.then);
      s.then = time;
      s.turn += s.speed * dt;
      // It loses most of its speed in a second or so, and is still under a twentieth of a turn a second.
      s.speed *= Math.exp(-dt / 900);
      LEFT.set(name, s.turn);
      setTurn(s.turn);
      setLean(Math.max(-9, Math.min(9, -s.speed * 700)));
      if (Math.abs(s.speed) < 0.0003) {
        s.speed = 0;
        s.frame = 0;
        setLean(0);
        return;
      }
      s.frame = requestAnimationFrame(step);
    };
    spin.current.frame = requestAnimationFrame(step);
  };
  useEffect(() => stop, []);

  const down = (event: ReactPointerEvent<SVGSVGElement>) => {
    if (event.button !== 0) return;
    const box = event.currentTarget.getBoundingClientRect();
    // How far the pointer goes for a radian: the can's radius, as large as it is drawn.
    stop();
    spin.current.speed = 0;
    held.current = { x: event.clientX, turn: spin.current.turn, per: (Math.min(box.width / 300, box.height / 452) || 1) * R, at: performance.now(), moved: false };
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const move = (event: ReactPointerEvent<SVGSVGElement>) => {
    const from = held.current;
    if (!from) return;
    const to = from.turn - (event.clientX - from.x) / from.per;
    const time = performance.now();
    const s = spin.current;
    // How fast the hand is taking it, smoothed over the last few moves.
    const dt = Math.max(1, time - from.at);
    s.speed = s.speed * 0.5 + ((to - s.turn) / dt) * 0.5;
    from.at = time;
    if (Math.abs(event.clientX - from.x) > 3) from.moved = true;
    s.turn = to;
    LEFT.set(name, to);
    setTurn(to);
    setLean(Math.max(-9, Math.min(9, -s.speed * 700)));
  };
  const up = () => {
    const from = held.current;
    held.current = null;
    if (!from) return;
    const s = spin.current;
    // Held still before it was let go, it stays; pressed and not dragged, it is flicked.
    if (performance.now() - from.at > 90) s.speed = 0;
    if (!from.moved) s.speed = -0.014;
    s.speed = Math.max(-0.05, Math.min(0.05, s.speed));
    if (s.speed) run();
    else setLean(0);
  };

  // The turn, within one whole turn either way of the front.
  const round = ((((turn + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) - Math.PI;
  const strips = [];
  for (let i = 0; i < STRIPS; i++) {
    const a = -Math.PI / 2 + (i / STRIPS) * Math.PI;
    const b = -Math.PI / 2 + ((i + 1) / STRIPS) * Math.PI;
    const x = CX + R * Math.sin(a);
    // It runs on a little under the strip after it, showing there what that strip shows, so that no line of the ground is seen between two strips however small the can is drawn.
    const far = Math.min(1, Math.sin(b) + LAP / R);
    const w = R * (far - Math.sin(a));
    const from = R * (a + round);
    const over = R * (Math.asin(far) - a);
    const y = ell(R) * Math.cos((a + b) / 2);
    // The label is there once, and again a whole turn to either side: a strip shows whichever of those it lies over.
    const copies = [-LABEL.w, 0, LABEL.w].filter((at) => at + LABEL.w / 2 + R > from && at - LABEL.w / 2 - R < from + over);
    strips.push(
      <svg key={i} x={x} y={TOP + y} width={w} height={LABEL.h} viewBox={`${from} 0 ${over} ${LABEL.h}`} preserveAspectRatio="none">
        {copies.map((at) => (
          <use key={at} href={`#${key}l`} x={at} />
        ))}
      </svg>
    );
  }

  return (
    <svg className="bm-art bm-can" viewBox="50 52 300 452" role="img" aria-label={label} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
      <defs>
        {defs}
        <g id={key + "l"}>{children}</g>
        <clipPath id={key + "c"}>
          <path d={WRAP} />
        </clipPath>
        {/* Light from the upper left: a bright line near that side, and the far side in shade. */}
        <linearGradient id={key + "d"} gradientUnits="userSpaceOnUse" x1={CX - R} x2={CX + R} y1="0" y2="0">
          <stop offset="0" stopColor="#000" stopOpacity="0.4" />
          <stop offset="0.1" stopColor="#000" stopOpacity="0.16" />
          <stop offset="0.24" stopColor="#000" stopOpacity="0" />
          <stop offset="0.56" stopColor="#000" stopOpacity="0.04" />
          <stop offset="0.82" stopColor="#000" stopOpacity="0.24" />
          <stop offset="1" stopColor="#000" stopOpacity="0.52" />
        </linearGradient>
        <linearGradient id={key + "h"} gradientUnits="userSpaceOnUse" x1={CX - R} x2={CX + R} y1="0" y2="0">
          <stop offset="0.13" stopColor="#fff" stopOpacity="0" />
          <stop offset="0.25" stopColor="#fff" stopOpacity="0.42" />
          <stop offset="0.33" stopColor="#fff" stopOpacity="0.1" />
          <stop offset="0.45" stopColor="#fff" stopOpacity="0" />
          <stop offset="0.9" stopColor="#fff" stopOpacity="0" />
          <stop offset="0.965" stopColor="#fff" stopOpacity="0.16" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={key + "m"} gradientUnits="userSpaceOnUse" x1={CX - R} x2={CX + R} y1="0" y2="0">
          <stop offset="0" stopColor="#8d9096" />
          <stop offset="0.26" stopColor="#f4f5f6" />
          <stop offset="0.5" stopColor="#c3c6cb" />
          <stop offset="0.78" stopColor="#9a9da3" />
          <stop offset="1" stopColor="#6f7278" />
        </linearGradient>
        <linearGradient id={key + "t"} x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor="#e9eaec" />
          <stop offset="0.55" stopColor="#b4b7bc" />
          <stop offset="1" stopColor="#8b8e94" />
        </linearGradient>
      </defs>

      {/* What it stands on. */}
      <ellipse cx={CX + 10} cy={FOOT.y + 7} rx={R * 1.5} ry={R * 0.24} fill="url(#bm-drop)" />

      {/* All of it leans into its spin, about its foot. */}
      <g transform={`rotate(${lean.toFixed(2)} ${CX} ${FOOT.y + 8})`}>

      {/* The foot is bare metal; the shoulder is printed, in the label's own ground. */}
      <path d={BASE} fill="#a3a6ac" />
      <path d={SHOULDER} fill={ground} />
      {/* The label's ground is painted here once, whole, and only what is printed on it is cut into strips: a strip with its own ground would let a line of it show at its edge. */}
      <path d={WRAP} fill={field} />
      <g clipPath={`url(#${key}c)`}>{strips}</g>

      {/* The light on all of it. */}
      <path d={BODY} fill={`url(#${key}d)`} />
      <path d={BODY} fill={`url(#${key}h)`} />
      <path d={SHOULDER} fill="#000" opacity="0.1" />

      {/* The lid: its rim, the well inside the rim, and the tab. */}
      <ellipse cx={CX} cy={NECK.y} rx={NECK.r} ry={ell(NECK.r)} fill={`url(#${key}m)`} />
      <ellipse cx={CX} cy={NECK.y - 5} rx={NECK.r} ry={ell(NECK.r)} fill="#d9dbde" />
      <ellipse cx={CX} cy={NECK.y - 5} rx={NECK.r} ry={ell(NECK.r)} fill="none" stroke="#fff" strokeOpacity="0.7" strokeWidth="1.2" />
      <ellipse cx={CX} cy={NECK.y - 3.4} rx={NECK.r - 8} ry={ell(NECK.r - 8)} fill={`url(#${key}t)`} />
      <ellipse cx={CX - 6} cy={NECK.y - 4} rx="24" ry="4.6" fill="#eceded" stroke="#7c7f85" strokeOpacity="0.5" strokeWidth="0.8" />
      <ellipse cx={CX - 15} cy={NECK.y - 4} rx="7" ry="2" fill="#8f9298" />
      </g>
    </svg>
  );
}
