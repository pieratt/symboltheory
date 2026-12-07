"use client";

import { useEffect, useRef } from "react";

/**
 * The map, second cut. It has two states.
 *
 * Shut, it is one cube of blue sky and cloud, as the first step of the shoe
 * figure is, turned a little so that it is seen as a solid. It floats, and
 * tips toward the pointer. In the middle of it is one symbol, made of six
 * parts.
 *
 * Pressed, it opens into four rooms with a point over them and a point under
 * them, and each of the six parts goes to one of those six places and is
 * what that place is. Open, it is hard and drawn clean, in thin even lines. It is held
 * at its two poles, top and bottom, and so only spins about them.
 */

type Point = [number, number];
type Vec = [number, number, number];
type Mat = number[];

const TAU = Math.PI * 2;
const CAMERA = 6.14;
/** Half the box's depth, and half a side of the cube it shuts into. */
const HALF = 0.5;
/** How far outside the open box its two points stand. */
const OUTSIDE = 0.62;
/** How far the open box is tipped to the eye. Its poles stay one over the other. */
const PITCH = 0.13;
const SKY_TALL = 3.977;
const SKY = ["day.jpg", "rainbow.jpg", "night.jpg", "white.png"].map((name) => `/symboliclogic/sky-${name}`);
const NIGHT = "rgb(9, 9, 11)";
const BOLD = '"Helvetica Neue", Helvetica, Arial, sans-serif';
const ROOMS = ["SEMANTICS", "SYMBOLS", "IDOL", "IDEAL"];

function clamp(v: number, lo: number, hi: number) {
  return v < lo ? lo : v > hi ? hi : v;
}
function smooth(v: number) {
  const t = clamp(v, 0, 1);
  return t * t * (3 - 2 * t);
}
function mix(a: number, b: number, t: number) {
  return a + (b - a) * t;
}
/** A number from 0 up to 1, always the same for the same two whole numbers. */
function jot(i: number, salt: number) {
  let h = Math.imul(i + 1, 0x9e3779b1) ^ Math.imul(salt + 1, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}

function rotX(a: number): Mat {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [1, 0, 0, 0, c, -s, 0, s, c];
}
function rotY(a: number): Mat {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [c, 0, s, 0, 1, 0, -s, 0, c];
}
function rotZ(a: number): Mat {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [c, -s, 0, s, c, 0, 0, 0, 1];
}
function mul(a: Mat, b: Mat): Mat {
  const o = new Array(9);
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) o[r * 3 + c] = a[r * 3] * b[c] + a[r * 3 + 1] * b[3 + c] + a[r * 3 + 2] * b[6 + c];
  return o;
}
function apply(m: Mat, x: number, y: number, z: number): Vec {
  return [m[0] * x + m[1] * y + m[2] * z, m[3] * x + m[4] * y + m[5] * z, m[6] * x + m[7] * y + m[8] * z];
}
/** Part of the way from one turn to another, made square again. */
function between(a: Mat, b: Mat, t: number): Mat {
  if (t <= 0) return a;
  if (t >= 1) return b;
  const m = a.map((v, i) => mix(v, b[i], t));
  // Columns: the first made a unit, the second square to it, the third square to both.
  let x: Vec = [m[0], m[3], m[6]];
  let y: Vec = [m[1], m[4], m[7]];
  const len = (v: Vec) => Math.hypot(v[0], v[1], v[2]) || 1;
  const lx = len(x);
  x = [x[0] / lx, x[1] / lx, x[2] / lx];
  const d = x[0] * y[0] + x[1] * y[1] + x[2] * y[2];
  y = [y[0] - d * x[0], y[1] - d * x[1], y[2] - d * x[2]];
  const ly = len(y);
  y = [y[0] / ly, y[1] / ly, y[2] / ly];
  const z: Vec = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]];
  return [x[0], y[0], z[0], x[1], y[1], z[1], x[2], y[2], z[2]];
}

function outlineOf(points: Point[]): Point[] {
  const sorted = points.slice().sort((p, q) => p[0] - q[0] || p[1] - q[1]);
  const turn = (o: Point, p: Point, q: Point) => (p[0] - o[0]) * (q[1] - o[1]) - (p[1] - o[1]) * (q[0] - o[0]);
  const half = (list: Point[]) => {
    const out: Point[] = [];
    for (const point of list) {
      while (out.length >= 2 && turn(out[out.length - 2], out[out.length - 1], point) <= 0) out.pop();
      out.push(point);
    }
    out.pop();
    return out;
  };
  return half(sorted).concat(half(sorted.slice().reverse()));
}

/** The cube corner on: the diagonal through it turned to the eye. */
const CORNER_ON = mul(rotX(Math.atan(1 / Math.SQRT2)), rotY(-Math.PI / 4));

/**
 * The six parts of the symbol. For each: where its middle is and how large
 * it is while they are one symbol, and where and how large once the map is
 * open. In the open map x and y are in rooms, the middle of the box at 0, 0.
 */
const PARTS = {
  // The source: rays.
  rays: { shut: 0.4, open: 0.2, at: [0, 1 + OUTSIDE] as Point },
  // Symbols: a ring.
  ring: { shut: 0.3, open: 0.21, at: [0.5, -0.5] as Point },
  // Semantics, things: a cube, which corner on is a hexagon.
  cube: { shut: 0.245, open: 0.2, at: [-0.5, -0.5] as Point },
  // The ideal: a triangle.
  triangle: { shut: 0.2, open: 0.22, at: [0.5, 0.5] as Point },
  // The idol: a star.
  star: { shut: 0.098, open: 0.21, at: [-0.5, 0.5] as Point },
  // You: a point.
  point: { shut: 0.02, open: 0.036, at: [0, -1 - OUTSIDE] as Point },
};

export default function MapFigure() {
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const surfaceRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const stage0 = stageRef.current;
    const canvas0 = canvasRef.current;
    const surface0 = surfaceRef.current;
    const view0 = canvas0?.getContext("2d");
    const sheet = document.createElement("canvas");
    const ctx0 = sheet.getContext("2d");
    const mask = document.createElement("canvas");
    const night0 = mask.getContext("2d");
    const scratch = document.createElement("canvas");
    const spare0 = scratch.getContext("2d");
    if (!stage0 || !canvas0 || !surface0 || !view0 || !ctx0 || !night0 || !spare0) return;
    const stage: HTMLDivElement = stage0;
    const canvas: HTMLCanvasElement = canvas0;
    const surface: HTMLDivElement = surface0;
    const view: CanvasRenderingContext2D = view0;
    const ctx: CanvasRenderingContext2D = ctx0;
    const night: CanvasRenderingContext2D = night0;
    const spare: CanvasRenderingContext2D = spare0;
    const scope: ParentNode = stage.closest(".sl-page") ?? document;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    const spaced = "letterSpacing" in ctx;

    const skies = SKY.map((src) => {
      const image = new Image();
      image.decoding = "async";
      image.onload = () => begin();
      image.src = src;
      return image;
    });

    let width = 0;
    let height = 0;
    let dpr = 1;
    let family = "ui-monospace, Menlo, monospace";
    let paperTone = "#ffffff";
    /** Pixels to a room, and where the middle of the figure rests. */
    let R = 100;
    let homeX = 0;
    let homeY = 0;

    // Whether it is open, and how far it has got: 0 shut, 1 open.
    let open = false;
    let t = 0;
    let clock = 0;
    // Shut: how far round it has turned, how it is tipped (a spring), where it has drifted to (a spring), and a throb.
    let spin = 0;
    let tipX = 0;
    let tipY = 0;
    let tipVX = 0;
    let tipVY = 0;
    let driftX = 0;
    let driftY = 0;
    let driftVX = 0;
    let driftVY = 0;
    let throb = 0;
    let throbV = 0;
    // Its eight corners, each shaken off its place and sprung back: that is what makes it jelly.
    const shake = new Float32Array(24);
    const shakeV = new Float32Array(24);
    // Open: how far round its poles it has turned, and how fast it is turning.
    let yaw = 0;
    let whirl = 0;

    // The pointer.
    let px = -9999;
    let py = -9999;
    let over = false;
    let dragging = false;
    let moved = false;
    let pressX = 0;
    let lastX = 0;
    let lastY = 0;
    let lastT = 0;

    function measure() {
      width = stage.clientWidth;
      height = stage.clientHeight;
      if (!width || !height) return;
      dpr = Math.max(1, Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(9e6 / (width * height))));
      const dotsWide = Math.max(1, Math.round(width * dpr));
      const dotsTall = Math.max(1, Math.round(height * dpr));
      if (canvas.width !== dotsWide || canvas.height !== dotsTall) {
        for (const each of [canvas, sheet, mask, scratch]) {
          each.width = dotsWide;
          each.height = dotsTall;
        }
      }
      const style = getComputedStyle(stage);
      paperTone = style.getPropertyValue("--sl-paper").trim() || paperTone;
      const mono = style.getPropertyValue("--sl-mono").trim();
      family = mono ? `${mono}, ui-monospace, Menlo, monospace` : family;
      // Beside the corner where there is room, and under it where there is not.
      const frame = stage.getBoundingClientRect();
      const panel = scope.querySelector(".sl-panel")?.getBoundingClientRect();
      let x0 = 12;
      let y0 = 12;
      if (panel && panel.width) {
        if (width - (panel.right - frame.left) > 460) x0 = panel.right - frame.left + 16;
        else y0 = Math.min(panel.bottom - frame.top + 10, height * 0.5);
      }
      const w = width - 12 - x0;
      const h = height - 12 - y0;
      R = clamp(Math.min(w / 2.7, h / (2 + 2 * OUTSIDE + 0.95)), 40, 300);
      homeX = x0 + w / 2;
      homeY = y0 + h / 2;
    }

    // ── One frame ──
    let cx = 0;
    let cy = 0;
    function project(p: Vec): Point & { z?: number } {
      const s = CAMERA / (CAMERA - p[2]);
      return [cx + p[0] * R * s, cy - p[1] * R * s];
    }

    function draw(dt: number): boolean {
      if (!width || !height) return false;
      clock += dt;
      const quiet = still.matches;

      // ── How far open ──
      const goal = open ? 1 : 0;
      if (t !== goal) t = quiet ? goal : clamp(t + (goal > t ? 1 : -1) * dt * 1.15, 0, 1);
      const e = smooth(t);
      const soft = 1 - e;

      // ── Shut: afloat ──
      if (!quiet) spin += dt * 0.22 * soft;
      // Tipped a little this way and that, of itself, and toward the pointer when it is near.
      const wantX = Math.sin(clock * 0.43) * 0.2 + (over ? clamp((py - homeY) / R, -1, 1) * 0.5 : 0);
      const wantY = Math.sin(clock * 0.31 + 1.7) * 0.26 + (over ? clamp((px - homeX) / R, -1, 1) * 0.5 : 0);
      tipVX += ((wantX - tipX) * 9 - tipVX * 2.2) * dt;
      tipVY += ((wantY - tipY) * 9 - tipVY * 2.2) * dt;
      tipX += tipVX * dt;
      tipY += tipVY * dt;
      driftVX += (-driftX * 5 - driftVX * 1.6) * dt;
      driftVY += (-driftY * 5 - driftVY * 1.6) * dt;
      driftX += driftVX * dt;
      driftY += driftVY * dt;
      throbV += (-throb * 70 - throbV * 5) * dt;
      throb += throbV * dt;
      for (let i = 0; i < 24; i++) {
        shakeV[i] += (-shake[i] * 85 - shakeV[i] * 4.2) * dt;
        shake[i] += shakeV[i] * dt;
      }
      const bobX = quiet ? 0 : Math.sin(clock * 0.37) * 0.07;
      const bobY = quiet ? 0 : Math.sin(clock * 0.53 + 0.8) * 0.09;
      cx = homeX + (bobX + driftX) * R * soft;
      cy = homeY + (bobY + driftY) * R * soft;

      // ── Open: about its poles ──
      if (!dragging) {
        yaw += whirl * dt;
        whirl *= Math.exp(-dt * 0.42);
        if (Math.abs(whirl) < 0.004) whirl = 0;
      }

      // ── The turn of the box, and of what stands in it ──
      // Turned and tipped a little, as the shoe's cube stands; the symbol in it faces the eye more nearly.
      const shutBox = mul(rotX(0.34 + tipX * 0.5), rotY(-0.52 + tipY * 0.5));
      const shutIn = mul(rotX(0.1 + tipX * 0.3), rotY(-0.16 + tipY * 0.3));
      const stand = mul(rotX(PITCH), rotY(yaw));
      const box = between(shutBox, stand, e);
      const inside = between(shutIn, stand, e);
      const grow = mix(1.25, 1, e);
      const hx = mix(HALF, 1, e);
      const hy = hx;

      // The eight corners; and any place in the box, by how far along each side it is.
      const corner: Vec[] = [];
      for (let i = 0; i < 8; i++) {
        const p = apply(box, (i & 1 ? hx : -hx) * grow, (i & 2 ? hy : -hy) * grow, (i & 4 ? HALF : -HALF) * grow);
        corner.push(p);
      }
      const at = (u: number, v: number, w: number): Vec => {
        const o: Vec = [0, 0, 0];
        for (let i = 0; i < 8; i++) {
          const k = ((i & 1 ? 1 + u : 1 - u) * (i & 2 ? 1 + v : 1 - v) * (i & 4 ? 1 + w : 1 - w)) / 8;
          o[0] += corner[i][0] * k;
          o[1] += corner[i][1] * k;
          o[2] += corner[i][2] * k;
        }
        return o;
      };
      const pin = (u: number, v: number, w: number) => project(at(u, v, w));
      // The middle lags the walls, as a seed does in jelly.
      let lagX = 0;
      let lagY = 0;
      for (let i = 0; i < 8; i++) {
        lagX += shake[i * 3] / 8;
        lagY += shake[i * 3 + 1] / 8;
      }
      /** A place on the plane what is in the box stands on, in rooms. */
      const on = (x: number, y: number): Point => {
        const p = apply(inside, x * grow, y * grow, 0);
        return project(p);
      };
      /** Whether a wall, by the way it faces, is turned to the eye. */
      const shows = (nx: number, ny: number, nz: number) => {
        const n = apply(box, nx, ny, nz);
        const reach = nx ? hx : ny ? hy : HALF;
        return n[2] * CAMERA > reach * grow + 0.0001;
      };
      const facing = Math.abs(stand[8] / Math.cos(PITCH));

      // ── The page: paper, and the sky through the box ──
      view.setTransform(dpr, 0, 0, dpr, 0, 0);
      view.globalCompositeOperation = "source-over";
      view.globalAlpha = 1;
      view.fillStyle = paperTone;
      view.fillRect(0, 0, width, height);
      night.setTransform(dpr, 0, 0, dpr, 0, 0);
      night.globalCompositeOperation = "source-over";
      night.globalAlpha = 1;
      night.fillStyle = "#000";
      night.fillRect(0, 0, width, height);
      const path = (pen: CanvasRenderingContext2D, points: Point[]) => {
        pen.beginPath();
        points.forEach(([x, y], k) => (k ? pen.lineTo(x, y) : pen.moveTo(x, y)));
        pen.closePath();
      };
      const trace = (points: Point[], tone: string, dark: boolean, level = 1) => {
        if (level < 0.004) return;
        view.globalAlpha = level;
        view.fillStyle = tone;
        path(view, points);
        view.fill();
        view.globalAlpha = 1;
        night.globalAlpha = level;
        night.fillStyle = dark ? "#fff" : "#000";
        path(night, points);
        night.fill();
        night.globalAlpha = 1;
      };
      const sky = (which: number, hull: Point[], level: number) => {
        const image = skies[which];
        if (level < 0.004 || !image.complete || !image.naturalWidth) return;
        const h = SKY_TALL * R;
        const w = (h * image.naturalWidth) / image.naturalHeight;
        view.save();
        path(view, hull);
        view.clip();
        view.globalAlpha = level;
        view.translate(cx, 0);
        view.scale(-1, 1);
        view.drawImage(image, -w / 2, cy - h / 2, w, h);
        view.restore();
      };
      const rooms: { q: number; depth: number }[] = [];
      for (let q = 0; q < 4; q++) rooms.push({ q, depth: at(q % 2 ? 0.5 : -0.5, q < 2 ? -0.5 : 0.5, 0)[2] });
      rooms.sort((a, b) => a.depth - b.depth);
      const whole: Point[] = [];
      for (const { q } of rooms) {
        const u0 = q % 2 ? 0 : -1;
        const v0 = q < 2 ? -1 : 0;
        const corners: Point[] = [];
        for (const u of [u0, u0 + 1]) for (const v of [v0, v0 + 1]) for (const w of [-1, 1]) corners.push(pin(u, v, w));
        whole.push(...corners);
        const hull = outlineOf(corners);
        trace(hull, paperTone, false);
        // Shut, it is all one sky. Open, each room has the same sky its own way.
        sky(0, hull, q === 0 ? 1 : soft);
        if (q === 1) sky(1, hull, e);
        if (q === 2) {
          trace(hull, NIGHT, true, e);
          sky(2, hull, e);
        }
        if (q === 3) sky(3, hull, e);
      }
      // Light from above: the roof a little lighter, the end walls a little darker.
      const quad = (a: Vec, b: Vec, c: Vec, d: Vec): Point[] => [project(a), project(b), project(c), project(d)];
      const wallOf = (n: number, side: number): Point[] => {
        const f = (a: number, b: number): Vec => (n === 0 ? at(side, a, b) : n === 1 ? at(a, side, b) : at(a, b, side));
        return quad(f(-1, -1), f(1, -1), f(1, 1), f(-1, 1));
      };
      for (const [n, side, tone] of [
        [1, 1, "255, 255, 255"],
        [0, -1, "0, 0, 0"],
        [0, 1, "0, 0, 0"],
        [1, -1, "0, 0, 0"],
      ] as [number, number, string][]) {
        if (!shows(n === 0 ? side : 0, n === 1 ? side : 0, 0)) continue;
        view.fillStyle = `rgba(${tone}, ${mix(0.16, 0.2, e)})`;
        path(view, wallOf(n, side));
        view.fill();
      }
      // ── The sheet of ink ──
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 1;
      ctx.clearRect(0, 0, width, height);
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.setLineDash([]);
      const unit = clamp(Math.sqrt(R / 132), 0.9, 1.7);
      const paper = "#000000";
      const white = (alpha: number) => `rgba(255, 255, 255, ${clamp(alpha, 0, 1).toFixed(3)})`;
      /** What is white on the page whatever is behind it. */
      const plates: [Point[], number][] = [];

      /**
       * One line: thin, even and straight.
       */
      const cut = (a: Point, b: Point, w: number, alpha: number, seed: number, pool = true) => {
        if (alpha < 0.015) return;
        const vx = b[0] - a[0];
        const vy = b[1] - a[1];
        const len = Math.hypot(vx, vy);
        if (len < 0.4) return;
        ctx.fillStyle = white(alpha);
        ctx.strokeStyle = white(alpha);
        ctx.lineWidth = w;
        ctx.lineCap = pool ? "round" : "butt";
        ctx.beginPath();
        ctx.moveTo(a[0], a[1]);
        ctx.lineTo(b[0], b[1]);
        ctx.stroke();
      };
      const chain = (points: Point[], w: number, alpha: number, seed: number, closed = false) => {
        for (let k = 0; k + 1 < points.length; k++) cut(points[k], points[k + 1], w, alpha, seed + k);
        if (closed && points.length > 2) cut(points[points.length - 1], points[0], w, alpha, seed + points.length);
      };

      // The box's twelve edges. Those of a wall turned to the eye are firm;
      // the rest are seen through it, faintly when open and plainly in jelly.
      const firm = 1.1 * unit;
      const faint = mix(0.34, 0.24, e);
      let seed = 100;
      for (let axis = 0; axis < 3; axis++) {
        for (const a of [-1, 1]) {
          for (const b of [-1, 1]) {
            const end = (w: number): Vec => (axis === 0 ? at(w, a, b) : axis === 1 ? at(a, w, b) : at(a, b, w));
            const seen =
              axis === 0 ? shows(0, a, 0) || shows(0, 0, b) : axis === 1 ? shows(a, 0, 0) || shows(0, 0, b) : shows(a, 0, 0) || shows(0, b, 0);
            cut(project(end(-1)), project(end(1)), seen ? firm : firm * 0.6, seen ? 0.92 : faint, seed++);
          }
        }
      }
      // The cross that cuts it into rooms comes as it opens.
      if (e > 0.02) {
        for (const side of [-1, 1]) {
          const front = shows(0, 0, side);
          cut(pin(0, -1, side), pin(0, 1, side), front ? firm : firm * 0.6, (front ? 0.92 : faint) * e, seed++);
          cut(pin(-1, 0, side), pin(1, 0, side), front ? firm : firm * 0.6, (front ? 0.92 : faint) * e, seed++);
          const end = shows(side, 0, 0);
          cut(pin(side, 0, -1), pin(side, 0, 1), end ? firm : firm * 0.6, (end ? 0.92 : faint) * e, seed++);
          const lid = shows(0, side, 0);
          cut(pin(0, side, -1), pin(0, side, 1), lid ? firm : firm * 0.6, (lid ? 0.92 : faint) * e, seed++);
        }
      }

      // ── Where the six parts are: one symbol in the middle, or each in its place ──
      const place = (part: { shut: number; open: number; at: Point }) => ({
        x: part.at[0] * e,
        y: part.at[1] * e,
        r: mix(part.shut, part.open, e),
      });
      const rays = place(PARTS.rays);
      const ring = place(PARTS.ring);
      const cube = place(PARTS.cube);
      const tri = place(PARTS.triangle);
      const star = place(PARTS.star);
      const dot = place(PARTS.point);
      const round = (c: { x: number; y: number }, r: number, n: number, from = Math.PI / 2): Point[] =>
        Array.from({ length: n }, (_, k) => on(c.x + Math.cos(from + (k / n) * TAU) * r, c.y + Math.sin(from + (k / n) * TAU) * r));

      // The two poles hold the box: each to the four corners of its end of
      // it, and to what stands in the two rooms on its side.
      if (e > 0.02) {
        const top = on(rays.x, rays.y);
        const foot = on(dot.x, dot.y);
        for (const a of [-1, 1]) {
          for (const b of [-1, 1]) {
            cut(top, pin(a, 1, b), 0.7 * unit, 0.7 * e, seed++);
            cut(foot, pin(a, -1, b), 0.7 * unit, 0.7 * e, seed++);
          }
        }
        cut(top, on(star.x, star.y), 0.9 * unit, 0.9 * e, seed++);
        cut(top, on(tri.x, tri.y), 0.9 * unit, 0.9 * e, seed++);
        cut(foot, on(cube.x, cube.y), 0.9 * unit, 0.9 * e, seed++);
        cut(foot, on(ring.x, ring.y), 0.9 * unit, 0.9 * e, seed++);
        cut(on(star.x, star.y), on(tri.x, tri.y), 0.9 * unit, 0.9 * e, seed++);
        cut(on(cube.x, cube.y), on(ring.x, ring.y), 0.9 * unit, 0.9 * e, seed++);
        cut(on(cube.x, cube.y), on(star.x, star.y), 0.9 * unit, 0.9 * e, seed++);
        cut(on(ring.x, ring.y), on(tri.x, tri.y), 0.9 * unit, 0.9 * e, seed++);
      }
      seed = 400;

      // A part stands on clear paper, so that no line runs through it.
      const clear = (points: Point[], plate: number) => {
        ctx.fillStyle = paper;
        ctx.globalAlpha = 1;
        path(ctx, points);
        ctx.fill();
        if (plate > 0.01) plates.push([points, plate]);
      };
      const heavy = 1.5 * unit;

      // The source: rays, long and short by turns, round an empty middle.
      {
        const n = 32;
        clear(round(rays, rays.r * mix(1, 0.34, e), 40), e);
        for (let k = 0; k < n; k++) {
          const turn = (k / n) * TAU + 0.05;
          const r0 = rays.r * mix(0.86, 0.36, e);
          const r1 = rays.r * (k % 4 === 0 ? 1 : k % 2 === 0 ? mix(0.96, 0.8, e) : mix(0.93, 0.62, e));
          cut(
            on(rays.x + Math.cos(turn) * r0, rays.y + Math.sin(turn) * r0),
            on(rays.x + Math.cos(turn) * r1, rays.y + Math.sin(turn) * r1),
            0.9 * unit,
            0.95,
            seed++,
            false
          );
        }
      }
      // Symbols: a ring.
      clear(round(ring, ring.r * 1.04, 48), 0);
      chain(round(ring, ring.r, 48), heavy, 0.95, seed, true);
      seed += 60;
      if (e > 0.02) chain(round(ring, ring.r * 0.56, 36), heavy * 0.8, 0.95 * e, seed, true);
      seed += 60;
      // Things: a cube corner on, as the whole of it is when shut.
      {
        const rim = round(cube, cube.r, 6);
        clear(rim, e);
        chain(rim, heavy, 0.95, seed, true);
        seed += 10;
        const mid = on(cube.x, cube.y);
        for (const k of [1, 3, 5]) cut(mid, rim[k], heavy * 0.85, 0.95 * e, seed++);
      }
      // The ideal: a triangle.
      {
        const rim = round(tri, tri.r, 3);
        clear(rim, e);
        chain(rim, heavy, 0.95, seed, true);
        seed += 6;
        if (e > 0.02) chain(round(tri, tri.r * 0.42, 3), heavy * 0.8, 0.95 * e, seed, true);
        seed += 6;
      }
      // The idol: a star, each point cut in two, one half black.
      {
        const tips: Point[] = [];
        for (let k = 0; k < 10; k++) {
          const turn = Math.PI / 2 + (k * Math.PI) / 5;
          const reach = k % 2 ? star.r * 0.4 : star.r;
          tips.push(on(star.x + Math.cos(turn) * reach, star.y + Math.sin(turn) * reach));
        }
        clear(tips, e);
        const mid = on(star.x, star.y);
        ctx.fillStyle = white(0.96);
        for (let k = 0; k < 10; k += 2) path(ctx, [mid, tips[k], tips[k + 1]]), ctx.fill();
        chain(tips, heavy * 0.8, 0.95, seed, true);
        seed += 12;
      }
      // You: a point.
      {
        const rim = round(dot, dot.r, 20);
        ctx.fillStyle = white(1);
        path(ctx, rim);
        ctx.fill();
        if (e > 0.02) chain(round(dot, dot.r * 1.9, 24), 1.2 * unit, 0.9 * e, seed, true);
      }

      // ── The names, once it is open ──
      const named = smooth((e - 0.7) / 0.3);
      if (named > 0.02) {
        const label = (word: string, x: number, y: number, level: number, font: string, gap: string, align: CanvasTextAlign = "center") => {
          if (level < 0.02) return;
          ctx.font = font;
          if (spaced) ctx.letterSpacing = gap;
          ctx.textAlign = align;
          const wide = ctx.measureText(word).width;
          const left = align === "center" ? x - wide / 2 : x;
          ctx.globalCompositeOperation = "destination-out";
          ctx.fillStyle = `rgba(0, 0, 0, ${clamp(level, 0, 1).toFixed(3)})`;
          ctx.fillRect(left - 4, y - 11, wide + 8, 15);
          ctx.globalCompositeOperation = "source-over";
          ctx.fillStyle = white(level);
          ctx.fillText(word, x, y);
        };
        ctx.textBaseline = "alphabetic";
        const small = `10px ${family}`;
        const top = on(rays.x, rays.y + rays.r);
        label("SOURCE OF GOOD", top[0], top[1] - 12, 0.92 * named, small, "1.3px");
        const foot = on(dot.x, dot.y - dot.r * 1.9);
        label("YOU", foot[0], foot[1] + 20, 0.92 * named, small, "1.3px");
        // The rooms, each over its own top left corner as it is seen; gone while the box is edge on.
        const turned = named * smooth((facing - 0.3) / 0.3);
        const big = Math.round(clamp(9 + 6 * unit, 14, 20));
        for (let q = 0; q < 4; q++) {
          const u = q % 2 ? 0 : -1;
          const v = q < 2 ? 0 : 1;
          const a = on(u, v);
          const b = on(u + 1, v);
          const lead = a[0] < b[0] ? a : b;
          const run = Math.abs(b[0] - a[0]);
          ctx.textBaseline = "top";
          ctx.font = `700 ${big}px ${BOLD}`;
          if (spaced) ctx.letterSpacing = "-0.3px";
          ctx.textAlign = "left";
          const wide = ctx.measureText(ROOMS[q]).width;
          const level = turned * smooth((run - wide - 10) / 30);
          if (level < 0.02) continue;
          const x = lead[0] + 0.06 * run;
          const y = lead[1] + 9 + R * 0.07;
          ctx.globalCompositeOperation = "destination-out";
          ctx.fillStyle = `rgba(0, 0, 0, ${clamp(level, 0, 1).toFixed(3)})`;
          ctx.fillRect(x - 4, y - 3, wide + 8, big + 5);
          ctx.globalCompositeOperation = "source-over";
          ctx.fillStyle = white(level);
          ctx.fillText(ROOMS[q], x, y);
        }
        if (spaced) ctx.letterSpacing = "0px";
        ctx.textAlign = "left";
        ctx.textBaseline = "alphabetic";
      }

      // ── Lay the ink on the page ──
      for (const pen of [view, night]) {
        const tone = pen === view ? "255, 255, 255" : "0, 0, 0";
        for (const [points, level] of plates) {
          pen.fillStyle = `rgba(${tone}, ${clamp(level * 0.92, 0, 1).toFixed(3)})`;
          path(pen, points);
          pen.fill();
        }
      }
      spare.setTransform(1, 0, 0, 1, 0, 0);
      spare.globalCompositeOperation = "source-over";
      spare.fillStyle = "#000";
      spare.fillRect(0, 0, scratch.width, scratch.height);
      spare.drawImage(sheet, 0, 0);
      night.setTransform(1, 0, 0, 1, 0, 0);
      night.globalCompositeOperation = "multiply";
      night.drawImage(scratch, 0, 0);
      spare.globalCompositeOperation = "difference";
      spare.fillStyle = "#fff";
      spare.fillRect(0, 0, scratch.width, scratch.height);
      view.setTransform(1, 0, 0, 1, 0, 0);
      view.globalCompositeOperation = "multiply";
      view.drawImage(scratch, 0, 0);
      view.globalCompositeOperation = "screen";
      view.drawImage(mask, 0, 0);
      view.globalCompositeOperation = "source-over";
      view.setTransform(dpr, 0, 0, dpr, 0, 0);

      if (!stage.dataset.ready) stage.dataset.ready = "true";
      // Shut, it never rests. Open, it rests once it has stopped turning.
      return !quiet && (t < 1 || whirl !== 0 || dragging);
    }

    let frame = 0;
    let last = 0;
    function tick(now: number) {
      const dt = last ? clamp((now - last) / 1000, 0, 0.05) : 0;
      last = now;
      if (draw(dt)) frame = requestAnimationFrame(tick);
      else {
        frame = 0;
        last = 0;
      }
    }
    function begin() {
      if (!frame) frame = requestAnimationFrame(tick);
    }

    const resize = new ResizeObserver(() => {
      measure();
      draw(0);
      begin();
    });
    resize.observe(stage);
    const panel = scope.querySelector(".sl-panel");
    if (panel) resize.observe(panel);

    /** Shake the jelly: every corner pushed the way the pointer went, the nearer ones more. */
    function jolt(dx: number, dy: number, hard: number) {
      for (let i = 0; i < 8; i++) {
        const k = hard * (0.5 + jot(i, 11 + Math.floor(clock * 3)));
        shakeV[i * 3] += dx * k;
        shakeV[i * 3 + 1] -= dy * k;
        shakeV[i * 3 + 2] += (jot(i, 17) - 0.5) * Math.hypot(dx, dy) * k;
      }
    }
    function locate(event: PointerEvent) {
      const box = stage.getBoundingClientRect();
      px = ((event.clientX - box.left) * width) / (box.width || 1);
      py = ((event.clientY - box.top) * height) / (box.height || 1);
    }
    function down(event: PointerEvent) {
      if (event.button > 0) return;
      locate(event);
      dragging = true;
      moved = false;
      pressX = lastX = event.clientX;
      lastY = event.clientY;
      lastT = performance.now();
      if (open) whirl = 0;
      surface.setPointerCapture(event.pointerId);
      begin();
    }
    function move(event: PointerEvent) {
      locate(event);
      const dx = event.clientX - lastX;
      const dy = event.clientY - lastY;
      const now = performance.now();
      const dt = Math.max(0.004, (now - lastT) / 1000);
      lastX = event.clientX;
      lastY = event.clientY;
      lastT = now;
      const near = Math.hypot(px - homeX, py - homeY) < R * (open ? 1.9 : 0.95);
      if (near !== over) {
        over = near;
        if (near) surface.dataset.over = "true";
        else delete surface.dataset.over;
        // Touched, it starts.
        if (near && !open) throbV += 0.9;
      }
      if (!open) {
        if (near || dragging) {
          const push = clamp(Math.hypot(dx, dy), 0, 40) / 40;
          jolt(dx / R, dy / R, 1.6 + push);
          tipVX += (dy / R) * 2.4;
          tipVY += (dx / R) * 2.4;
          driftVX += (dx / R) * 0.5;
          driftVY += (dy / R) * 0.5;
        }
      } else if (dragging) {
        if (!moved && Math.abs(event.clientX - pressX) > 4) {
          moved = true;
          surface.dataset.dragging = "true";
        }
        if (moved) {
          const turn = (dx / R) * 1.5;
          yaw += turn;
          // It keeps the speed it was last turned at.
          whirl = mix(whirl, turn / dt, 0.55);
        }
      }
      begin();
    }
    function up() {
      if (!dragging) return;
      dragging = false;
      delete surface.dataset.dragging;
      if (moved) {
        whirl = clamp(whirl, -34, 34);
        begin();
        return;
      }
      if (!open && Math.hypot(px - homeX, py - homeY) > R * 0.95) return;
      open = !open;
      if (!open) {
        whirl = 0;
        throbV += 1.4;
        jolt(0.4, -0.6, 3);
      } else {
        // It opens facing the eye, by the shortest way round.
        yaw = 0;
      }
      stage.dataset.open = open ? "true" : "false";
      begin();
    }
    function away() {
      if (over && !dragging) {
        over = false;
        delete surface.dataset.over;
      }
    }
    surface.addEventListener("pointerdown", down);
    surface.addEventListener("pointermove", move);
    surface.addEventListener("pointerup", up);
    surface.addEventListener("pointercancel", up);
    surface.addEventListener("pointerleave", away);

    measure();
    stage.dataset.open = "false";
    begin();

    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      for (const image of skies) image.onload = null;
      surface.removeEventListener("pointerdown", down);
      surface.removeEventListener("pointermove", move);
      surface.removeEventListener("pointerup", up);
      surface.removeEventListener("pointercancel", up);
      surface.removeEventListener("pointerleave", away);
    };
  }, []);

  return (
    <figure className="sl-fig sl-map2">
      <div className="sl-fig-stage" ref={stageRef}>
        <canvas ref={canvasRef} className="sl-fig-canvas" aria-hidden="true" />
        <div className="sl-fig-surface" ref={surfaceRef} />
      </div>
      <div className="sl-sr">
        <p>
          A cube, seen corner on, floating. In it is one symbol made of six parts: rays, a ring, a cube, a triangle, a star and a
          point. Pressed, it opens into four rooms with a point above them and a point below. The rays are the source of good,
          above. The triangle is the ideal, upper right. The star is the idol, upper left. The ring is symbols, lower right. The
          cube is semantics, lower left. The point is you, below. Open, it spins about the line from the source to you.
        </p>
      </div>
    </figure>
  );
}
