"use client";

import { useLayoutEffect, useRef } from "react";
import { CAP, GLYPHS } from "./glyphs";
import { STICKER } from "./extras";
import { compose, sticker, WAYS, type WayName } from "./set";

/** Where the ball was left, kept for the tab: its middle as shares of the window. Not kept until it has been moved. */
const KEPT = "tias-orb-1";

/** A throw dies away over about this long, in seconds, and then the ball stops where it is. */
const CALM = 1.3;

/** And it loses this much speed besides, in pixels a second each second, so it does stop. */
const RUB = 36;

/** Held, it hangs from the finger by a spring this stiff and this damped. */
const PULL = 210;
const DRAG = 22;

/** How much of its speed it keeps off the edge of the window. */
const BOUNCE = 0.86;

/** It rolls as a ball would over the page under it: this much of that turn. */
const ROLL = 0.85;

/** Once it is slow, it is turned back to face the reader this strongly, and its spin is damped this much. */
const HOME = 10;
const STILL = 5.5;

/** How far round the ball the words reach, to each side of the middle of their face, in radians. */
const FRONT = 0.8;
const BACK = 0.98;

/** The words on the back: two lines, in the object's sans. */
const LINES = ["THIS IS", "A SYMBOL"];
const TRACK = -18;
const SPACE = 215;

/** Room round the ball for its shadow, in pixels. */
const PAD = 22;

type V = [number, number, number];
type M = [number, number, number, number, number, number, number, number, number];

/** A flat drawing, as runs of x and y, laid on the ball: `k` radians to a unit, more points put in along its straight sides so that they bend with it. */
function wrap(runs: number[][], k: number, back: boolean) {
  const out: Float32Array[] = [];
  for (const run of runs) {
    const pts: number[] = [];
    const n = run.length / 2;
    for (let i = 0; i < n; i++) {
      const x0 = run[2 * i];
      const y0 = run[2 * i + 1];
      const x1 = run[2 * ((i + 1) % n)];
      const y1 = run[2 * ((i + 1) % n) + 1];
      const parts = Math.max(1, Math.ceil((Math.hypot(x1 - x0, y1 - y0) * k) / 0.05));
      for (let j = 0; j < parts; j++) {
        const a = (x0 + ((x1 - x0) * j) / parts) * k;
        const b = (y0 + ((y1 - y0) * j) / parts) * k;
        const x = Math.cos(b) * Math.sin(a);
        const y = Math.sin(b);
        const z = Math.cos(b) * Math.cos(a);
        // The back is the front turned half round, about the upright.
        if (back) pts.push(-x, y, -z);
        else pts.push(x, y, z);
      }
    }
    out.push(Float32Array.from(pts));
  }
  return out;
}

/** The words on the ball: .com! on its face, leaning as the sticker did, and THIS IS A SYMBOL on its back. */
function lettered(turn: number) {
  const c = Math.cos(turn);
  const s = Math.sin(turn);
  const front = STICKER.outlines.map((run) => {
    const to: number[] = [];
    for (let i = 0; i < run.length; i += 2) to.push(run[i] * c - run[i + 1] * s, run[i] * s + run[i + 1] * c);
    return to;
  });

  // The back's two lines, each centred, the pair centred on the face.
  const rows: { runs: number[][]; wide: number }[] = [];
  for (const text of LINES) {
    const runs: number[][] = [];
    let x = 0;
    let end = 0;
    for (const ch of text) {
      if (ch === " ") {
        x += SPACE + TRACK;
        continue;
      }
      const g = GLYPHS[ch];
      for (const pair of g.outlines) {
        const run = pair[1];
        const to: number[] = [];
        for (let i = 0; i < run.length; i += 2) to.push(run[i] + x, run[i + 1]);
        runs.push(to);
      }
      end = x + g.x1[1];
      x += g.adv[1] + TRACK;
    }
    rows.push({ runs, wide: end });
  }
  const lead = 1.22 * CAP;
  const widest = Math.max(...rows.map((r) => r.wide));
  const tall = CAP + lead * (rows.length - 1);
  const back: number[][] = [];
  rows.forEach((row, n) => {
    // The baseline of each line, from the middle of the block.
    const dy = -tall / 2 + CAP + n * lead;
    const dx = -row.wide / 2;
    for (const run of row.runs) back.push(run.map((v, i) => (i % 2 ? v + dy : v + dx)));
  });

  return [...wrap(front, FRONT / (STICKER.w / 2), false), ...wrap(back, BACK / (widest / 2), true)];
}

const I: M = [1, 0, 0, 0, 1, 0, 0, 0, 1];

function times(a: M, b: M): M {
  const o = [0, 0, 0, 0, 0, 0, 0, 0, 0] as M;
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) o[3 * r + c] = a[3 * r] * b[c] + a[3 * r + 1] * b[3 + c] + a[3 * r + 2] * b[6 + c];
  return o;
}

/** The turn about `w`, as far as it is long. */
function turned(w: V): M {
  const t = Math.hypot(w[0], w[1], w[2]);
  if (t < 1e-9) return I;
  const [x, y, z] = [w[0] / t, w[1] / t, w[2] / t];
  const c = Math.cos(t);
  const s = Math.sin(t);
  const d = 1 - c;
  return [c + x * x * d, x * y * d - z * s, x * z * d + y * s, y * x * d + z * s, c + y * y * d, y * z * d - x * s, z * x * d - y * s, z * y * d + x * s, c + z * z * d];
}

/** Made square again, after many small turns. */
function squared(m: M): M {
  let a: V = [m[0], m[3], m[6]];
  let b: V = [m[1], m[4], m[7]];
  const la = Math.hypot(...a);
  a = [a[0] / la, a[1] / la, a[2] / la];
  const d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  b = [b[0] - d * a[0], b[1] - d * a[1], b[2] - d * a[2]];
  const lb = Math.hypot(...b);
  b = [b[0] / lb, b[1] / lb, b[2] / lb];
  const c: V = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  return [a[0], b[0], c[0], a[1], b[1], c[1], a[2], b[2], c[2]];
}

/**
 * The .com!, as a black ball over the page with no weight. It starts on the
 * top right corner of the box, where the sticker was, and it is there at
 * every level: the page goes in and out under it. It can be taken hold of
 * anywhere and thrown; it comes back off the edges of the window, slows,
 * and stops where it stops.
 *
 * It is a ball, and rolls as one would over the page under it: the way it
 * is carried or thrown. On its face is .com!, and on its back THIS IS A
 * SYMBOL, so the name comes round as it turns. When it is slow it turns
 * back to face the reader.
 *
 * The wheel still goes through it to the page under it; a press on it is not
 * a press on the page.
 */
export default function Orb({ way = "box" }: { way?: WayName }) {
  const ref = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    const stage = el?.parentElement;
    const cv = el?.querySelector("canvas");
    const ctx = cv?.getContext("2d");
    if (!el || !stage || !cv || !ctx) return;

    let W = stage.clientWidth;
    let H = stage.clientHeight;
    let home = sticker(compose(W, H, WAYS[way]));
    let R = home.r;
    const words = lettered(home.turn);

    // On the corner of the box, unless it has been moved.
    let x = home.x;
    let y = home.y;
    let moved = false;
    try {
      const kept = JSON.parse(sessionStorage.getItem(KEPT) ?? "null");
      if (kept && [kept.x, kept.y].every(Number.isFinite)) {
        x = kept.x * W;
        y = kept.y * H;
        moved = true;
      }
    } catch {}
    let vx = 0;
    let vy = 0;
    // How it is turned, and how fast it is turning, about each of the three axes.
    let m: M = I;
    let w: V = [0, 0, 0];

    let held: { id: number; lx: number; ly: number; px: number; py: number } | null = null;
    let frame = 0;
    let last = performance.now();
    let dpr = 1;

    function fit() {
      dpr = window.devicePixelRatio || 1;
      const side = 2 * (R + PAD);
      el!.style.width = el!.style.height = `${2 * R}px`;
      cv!.style.width = cv!.style.height = `${side}px`;
      cv!.style.left = cv!.style.top = `${-PAD}px`;
      cv!.width = cv!.height = Math.round(side * dpr);
    }

    function show() {
      el!.style.transform = `translate3d(${(x - R).toFixed(2)}px, ${(y - R).toFixed(2)}px, 0)`;
      const r = R * dpr;
      const o = (R + PAD) * dpr;
      ctx!.setTransform(1, 0, 0, 1, 0, 0);
      ctx!.clearRect(0, 0, cv!.width, cv!.height);
      ctx!.translate(o, o);

      const ball = new Path2D();
      ball.arc(0, 0, r, 0, 2 * Math.PI);
      // Its shadow on the page.
      ctx!.save();
      ctx!.shadowColor = "rgba(0, 0, 0, 0.22)";
      ctx!.shadowBlur = 10 * dpr;
      ctx!.shadowOffsetY = 7 * dpr;
      ctx!.fillStyle = "#000";
      ctx!.fill(ball);
      ctx!.restore();

      // The words that are on the near side; what is past the edge is drawn along the edge, and so is not seen.
      const ink = new Path2D();
      for (const run of words) {
        let near = false;
        const pts: number[] = [];
        for (let i = 0; i < run.length; i += 3) {
          const px = m[0] * run[i] + m[1] * run[i + 1] + m[2] * run[i + 2];
          const py = m[3] * run[i] + m[4] * run[i + 1] + m[5] * run[i + 2];
          const pz = m[6] * run[i] + m[7] * run[i + 1] + m[8] * run[i + 2];
          if (pz > 0) {
            near = true;
            pts.push(px * r, py * r);
          } else {
            const l = Math.hypot(px, py) || 1;
            pts.push((px / l) * r, (py / l) * r);
          }
        }
        if (!near) continue;
        ink.moveTo(pts[0], pts[1]);
        for (let i = 2; i < pts.length; i += 2) ink.lineTo(pts[i], pts[i + 1]);
        ink.closePath();
      }
      ctx!.save();
      ctx!.clip(ball);
      ctx!.fillStyle = "#fff";
      ctx!.fill(ink);
      // Light from the upper left, and the edge falling away into shade: over the words too, so they are on the ball and not on a disc.
      const lit = ctx!.createRadialGradient(-0.38 * r, -0.42 * r, 0, -0.38 * r, -0.42 * r, 1.1 * r);
      lit.addColorStop(0, "rgba(255, 255, 255, 0.26)");
      lit.addColorStop(0.5, "rgba(255, 255, 255, 0.05)");
      lit.addColorStop(1, "rgba(255, 255, 255, 0)");
      ctx!.fillStyle = lit;
      ctx!.fill(ball);
      const shade = ctx!.createRadialGradient(-0.12 * r, -0.16 * r, 0.45 * r, 0, 0, r);
      shade.addColorStop(0, "rgba(0, 0, 0, 0)");
      shade.addColorStop(0.75, "rgba(0, 0, 0, 0.28)");
      shade.addColorStop(1, "rgba(0, 0, 0, 0.78)");
      ctx!.fillStyle = shade;
      ctx!.fill(ball);
      ctx!.restore();
    }

    function advance(dt: number) {
      if (held) {
        const fx = PULL * (held.px - x - held.lx) - DRAG * vx;
        const fy = PULL * (held.py - y - held.ly) - DRAG * vy;
        vx += fx * dt;
        vy += fy * dt;
      } else {
        const speed = Math.hypot(vx, vy);
        if (speed > 0) {
          const next = Math.max(0, speed * Math.exp(-dt / CALM) - RUB * dt);
          vx *= next / speed;
          vy *= next / speed;
        }
      }
      const speed = Math.hypot(vx, vy);
      if (speed > 4500) {
        vx *= 4500 / speed;
        vy *= 4500 / speed;
      }

      // Its near side goes the way it goes: the turn a ball makes rolling over the page under it.
      const roll: V = [(-vy / R) * ROLL, (vx / R) * ROLL, 0];
      // How fast it is going, from 0 (slow enough to be turned home) to 1.
      const going = held ? 1 : Math.min(1, Math.max(0, (speed - 30) / 220));
      const take = Math.min(1, (held ? 12 : 5 * going) * dt);
      w = [w[0] + (roll[0] - w[0]) * take, w[1] + (roll[1] - w[1]) * take, w[2] + (0 - w[2]) * take];
      if (!held) {
        // Slow, it is turned back to face the reader: by the turn that would put it right.
        const back: V = [(m[5] - m[7]) / 2, (m[6] - m[2]) / 2, (m[1] - m[3]) / 2];
        const pull = HOME * (1 - going) * dt;
        w = [w[0] + back[0] * pull, w[1] + back[1] * pull, w[2] + back[2] * pull];
        // Dead on its back there is no way home shorter than another: it is tipped off.
        if (m[0] + m[4] + m[8] < -0.96 && Math.hypot(...w) < 0.4) w[1] += 3 * (1 - going) * dt;
        const damp = Math.exp(-dt * (1 / CALM + STILL * (1 - going)));
        w = [w[0] * damp, w[1] * damp, w[2] * damp];
      }
      const fast = Math.hypot(...w);
      if (fast > 40) w = [(w[0] * 40) / fast, (w[1] * 40) / fast, (w[2] * 40) / fast];

      x += vx * dt;
      y += vy * dt;
      m = times(turned([w[0] * dt, w[1] * dt, w[2] * dt]), m);

      // The edges of the window send it back.
      if (x < R && vx < 0) vx = -vx * BOUNCE;
      if (x > W - R && vx > 0) vx = -vx * BOUNCE;
      if (y < R && vy < 0) vy = -vy * BOUNCE;
      if (y > H - R && vy > 0) vy = -vy * BOUNCE;
      if (!held) {
        x = Math.max(Math.min(R, W / 2), Math.min(Math.max(W - R, W / 2), x));
        y = Math.max(Math.min(R, H / 2), Math.min(Math.max(H - R, H / 2), y));
      }
    }

    function tick(now: number) {
      let dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      while (dt > 1e-6) {
        const step = Math.min(dt, 0.004);
        advance(step);
        dt -= step;
      }
      m = squared(m);
      // At rest, facing the reader, it is left alone.
      const home = Math.hypot(m[5] - m[7], m[6] - m[2], m[1] - m[3]) < 0.004 && m[0] + m[4] + m[8] > 2.9;
      if (!held && Math.hypot(vx, vy) < 0.5 && Math.hypot(...w) < 0.004 && home) {
        vx = vy = 0;
        w = [0, 0, 0];
        m = I;
        frame = 0;
        keep();
      } else frame = requestAnimationFrame(tick);
      show();
    }

    function go() {
      if (frame) return;
      last = performance.now();
      frame = requestAnimationFrame(tick);
    }

    function press(e: PointerEvent) {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      // The page under it is not pressed.
      e.stopPropagation();
      if (held) return;
      try {
        el!.setPointerCapture(e.pointerId);
      } catch {}
      held = { id: e.pointerId, lx: e.clientX - x, ly: e.clientY - y, px: e.clientX, py: e.clientY };
      moved = true;
      el!.toggleAttribute("data-held", true);
      go();
    }

    function drag(e: PointerEvent) {
      if (!held || e.pointerId !== held.id) return;
      held.px = e.clientX;
      held.py = e.clientY;
    }

    function lift(e: PointerEvent) {
      if (!held || e.pointerId !== held.id) return;
      held = null;
      el!.toggleAttribute("data-held", false);
    }

    function size() {
      const w0 = W;
      const h0 = H;
      W = stage!.clientWidth;
      H = stage!.clientHeight;
      if (!W || !H) return;
      home = sticker(compose(W, H, WAYS[way]));
      const grew = home.r !== R;
      R = home.r;
      if (!moved) {
        x = home.x;
        y = home.y;
      } else if (w0 && h0) {
        x *= W / w0;
        y *= H / h0;
      }
      if (grew || (window.devicePixelRatio || 1) !== dpr) fit();
      show();
      go();
    }

    function keep() {
      if (!moved) return;
      try {
        sessionStorage.setItem(KEPT, JSON.stringify({ x: x / W, y: y / H }));
      } catch {}
    }

    fit();
    show();
    el.style.opacity = "1";
    const watch = new ResizeObserver(size);
    watch.observe(stage);
    el.addEventListener("pointerdown", press);
    el.addEventListener("pointermove", drag);
    el.addEventListener("pointerup", lift);
    el.addEventListener("pointercancel", lift);
    window.addEventListener("pagehide", keep);

    return () => {
      keep();
      cancelAnimationFrame(frame);
      watch.disconnect();
      el.removeEventListener("pointerdown", press);
      el.removeEventListener("pointermove", drag);
      el.removeEventListener("pointerup", lift);
      el.removeEventListener("pointercancel", lift);
      window.removeEventListener("pagehide", keep);
    };
  }, [way]);

  return (
    <div className="tias-orb" ref={ref} role="img" aria-label="A black ball that says .com! On its back: this is a symbol">
      <canvas />
    </div>
  );
}
