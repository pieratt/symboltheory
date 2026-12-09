"use client";

import { useEffect, useRef, useState } from "react";

/*
 * Map, v4. The same things as v3, laid out along one line of sight.
 *
 * You are a point in the middle, looking one way. In front of you is what you
 * are conscious of: objects, and at the far end the idol. Behind you, as much
 * again, is what you are not: meanings, and at the far end the ideal, with
 * the source of good beyond it. Every point behind you is joined through you
 * to a point in front, turned over, as in a dark room with one small hole:
 * the idol is the ideal's picture. The symbol is the ring round the hole,
 * half of it on each side.
 *
 * It is drawn as v3 is. There is the page, with one sky seen through all four
 * boxes and treated differently in each; and over it a sheet of ink, which
 * comes out black wherever the page is light and white wherever it is dark.
 * What stands in the boxes stands on the plane through the middle of them.
 *
 * It begins as one cube with you in it. A press pulls it apart, a step at a
 * time, and everything in it comes out of you. A drag turns the whole row,
 * and let go it goes on turning a while. Nothing else moves by itself.
 */

type P2 = [number, number];
type P3 = [number, number, number];
/** A point on the page: across, down, how near the eye it is, and how large things are there. */
type Seen = [number, number, number, number];

const TAU = Math.PI * 2;
/** How far the eye is from the middle of the row; and how far a drag turns it. */
const CAMERA = 15;
const DRAG = 0.0055;
/** How it stands when the page opens: turned a little, and seen from a little above. Esc turns it square on. */
const REST: P2 = [-0.5, 0.26];
/** Half the height of the row, and half its depth. */
const HIGH = 1;
const DEEP = 1;
/** How wide each of the two middle boxes is: gathered, and pulled open. And each end box, drawn out. */
const SHUT = 1;
const WIDE = 2;
const END = 1.3;
/** The idol and the ideal, and the ring round you. */
const SOLID = 0.36;
const RING = 0.58;
/** The source of good: how far past the last wall it stands, the hole in it, and how far its rays go. */
const BEYOND = 1.05;
const HOLE = 0.17;
const GLORY = 0.36;
/** The objects: how far along the way to the wall each is, and how high. Each has its opposite behind you. */
const OBJECTS: P2[] = [
  [0.775, 0.5],
  [0.775, -0.5],
  [0.525, 0.33],
  [0.525, -0.33],
];
const CUBE = 0.16;
/** The sky: how tall it stands behind the row, in the row's own measure. */
const SKY_TALL = 6.6;
const SKY = ["day", "rainbow", "night", "bw"].map((name) => `/symboliclogic/sky-${name}.jpg`);
const NIGHT = "rgb(9, 9, 11)";
const DARK = "rgb(9, 9, 9)";
/** The ideal's cloud is set in dots this large, in pixels of the page. */
const DOT = 1.5;
const LINE = 1.1;
const HEAVY = 1.7;
const FAINT = 0.34;

/**
 * What a press brings in, in order: the cube pulled open, the two ends drawn
 * out, the ring, the source. Each waits for the one before it.
 */
const STEPS = [
  [0, 0, 0, 0],
  [1, 0, 0, 0],
  [1, 1, 0, 0],
  [1, 1, 1, 0],
  [1, 1, 1, 1],
];
const LAST = STEPS.length - 1;

function clamp(v: number, lo: number, hi: number) {
  return v < lo ? lo : v > hi ? hi : v;
}

function smooth(v: number) {
  const t = clamp(v, 0, 1);
  return t * t * (3 - 2 * t);
}

function mix(from: number, to: number, t: number) {
  return from + (to - from) * t;
}

function toward(v: number, to: number, by: number) {
  return v < to ? Math.min(to, v + by) : Math.max(to, v - by);
}

/** The outline of a set of points, going round. */
function outlineOf(points: P2[]): P2[] {
  const sorted = points.slice().sort((p, q) => p[0] - q[0] || p[1] - q[1]);
  const turn = (o: P2, p: P2, q: P2) => (p[0] - o[0]) * (q[1] - o[1]) - (p[1] - o[1]) * (q[0] - o[0]);
  const half = (list: P2[]) => {
    const out: P2[] = [];
    for (const point of list) {
      while (out.length >= 2 && turn(out[out.length - 2], out[out.length - 1], point) <= 0) out.pop();
      out.push(point);
    }
    out.pop();
    return out;
  };
  return half(sorted).concat(half(sorted.slice().reverse()));
}

/** A tetrahedron stood on its base: its point, then the three of its foot. */
function tetra(r: number): P3[] {
  const corners: P3[] = [[0, r, 0]];
  for (let j = 0; j < 3; j++) {
    const t = Math.PI / 2 + (j * TAU) / 3;
    corners.push([Math.cos(t) * r * 0.943, -r / 3, Math.sin(t) * r * 0.943]);
  }
  return corners;
}
const FACES = [
  [0, 1, 2],
  [0, 2, 3],
  [0, 3, 1],
  [1, 3, 2],
];
/** Where the light comes from: the source's side, a little above and toward the front. */
const LIGHT: P3 = [0.9, 0.3, 0.32];
const SIGNS = [-1, 1];

/** An ordered dither, eight by eight. */
const BAYER = (() => {
  let grid = [[0]];
  for (let n = 0; n < 3; n++) {
    const size = grid.length;
    const next = Array.from({ length: size * 2 }, () => new Array<number>(size * 2).fill(0));
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const v = grid[y][x] * 4;
        next[y][x] = v;
        next[y][x + size] = v + 2;
        next[y + size][x] = v + 3;
        next[y + size][x + size] = v + 1;
      }
    }
    grid = next;
  }
  return grid.flat().map((v) => (v + 0.5) / 64);
})();

export default function MapFigure() {
  /** How many presses there have been. The page opens on the last step, with everything standing. */
  const [press, setPress] = useState(0);
  const step = (press + LAST) % (LAST + 1);
  const stepRef = useRef(step);
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const surfaceRef = useRef<HTMLDivElement>(null);
  const wake = useRef(() => {});
  const square = useRef(() => {});

  useEffect(() => {
    stepRef.current = step;
    wake.current();
  }, [step]);

  // The arrow keys go on and back. Esc turns it square on.
  useEffect(() => {
    function key(event: KeyboardEvent) {
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      if (event.key === "ArrowRight" || event.key === "ArrowUp") setPress((n) => n + 1);
      else if (event.key === "ArrowLeft" || event.key === "ArrowDown") setPress((n) => n + LAST);
      else if (event.key === "Escape") square.current();
      else return;
      event.preventDefault();
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);

  useEffect(() => {
    const stage = stageRef.current;
    const canvas = canvasRef.current;
    const surface = surfaceRef.current;
    const pane = canvas?.getContext("2d");
    if (!stage || !canvas || !surface || !pane) return;
    const view = pane;
    const sheet = document.createElement("canvas");
    const mask = document.createElement("canvas");
    const scratch = document.createElement("canvas");
    const ctx = sheet.getContext("2d")!;
    const night = mask.getContext("2d")!;
    const spare = scratch.getContext("2d")!;
    const grain = stage.closest(".sl-shell")?.querySelector<HTMLElement>(".sl-grain") ?? null;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");

    const skies = SKY.map((src) => {
      const image = new Image();
      image.decoding = "async";
      image.onload = () => {
        etch();
        begin();
      };
      image.src = src;
      return image;
    });

    let width = 0;
    let height = 0;
    let dpr = 1;
    let R = 1;
    let cx = 0;
    let cy = 0;
    let family = "ui-monospace, Menlo, monospace";
    let paperTone = "#ffffff";
    let grainCut = "";
    /** Where each amount is, on its way to where the step has it. */
    const cur = STEPS[stepRef.current].slice();
    // The turn and the tip, which only a drag changes; and how fast it is still going, once let go.
    let rotY = REST[0];
    let tilt = REST[1];
    let spin = 0;
    let lean = 0;
    let squaring = false;
    let dragging = false;
    let cosY = 1;
    let sinY = 0;
    let cosT = 1;
    let sinT = 0;
    /** What the row is turned about: you, and once the source is there, the middle of everything. */
    let pivot = 0;
    /** Where the eye is, in the row's own measure. */
    let eye: P3 = [0, 0, CAMERA];

    /** One point through the turn, the tip and the eye. */
    function V(x: number, y: number, z: number): Seen {
      x -= pivot;
      const x1 = x * cosY + z * sinY;
      const z1 = -x * sinY + z * cosY;
      const y2 = y * cosT - z1 * sinT;
      const z2 = y * sinT + z1 * cosT;
      const s = CAMERA / (CAMERA - z2);
      return [cx + x1 * R * s, cy - y2 * R * s, z2, s];
    }
    const at = (p: P3): P2 => {
      const [x, y] = V(p[0], p[1], p[2]);
      return [x, y];
    };
    /** Whether a face is toward the eye: a point on it, and which way it faces. */
    const seen = (p: P3, n: P3) => n[0] * (eye[0] - p[0]) + n[1] * (eye[1] - p[1]) + n[2] * (eye[2] - p[2]) > 0.0001;

    /** The sky, where it stands on the page: left, top, width, height. */
    function skyBox(image: HTMLImageElement): [number, number, number, number] {
      const h = SKY_TALL * R;
      const w = (h * image.naturalWidth) / image.naturalHeight;
      return [width / 2 - w / 2, cy - h / 2, w, h];
    }

    // The ideal's sky: the cloud alone, pure white on black, set in dots. Made
    // again whenever the page changes size.
    const stark = document.createElement("canvas");
    const starkInk = document.createElement("canvas");
    let starkReady = false;
    function etch() {
      const image = skies[3];
      starkReady = false;
      if (!image.complete || !image.naturalWidth || R < 2) return;
      const cols = Math.ceil(width / DOT);
      const rows = Math.ceil(height / DOT);
      for (const each of [stark, starkInk]) {
        each.width = cols;
        each.height = rows;
      }
      const pen = stark.getContext("2d", { willReadFrequently: true })!;
      const [sl, st, sw, sh] = skyBox(image);
      pen.fillStyle = "#000";
      pen.fillRect(0, 0, cols, rows);
      pen.drawImage(image, sl / DOT, st / DOT, sw / DOT, sh / DOT);
      const shot = pen.getImageData(0, 0, cols, rows);
      const under = starkInk.getContext("2d")!.createImageData(cols, rows);
      for (let y = 0, i = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++, i += 4) {
          const v = smooth((shot.data[i] / 255 - 0.6) / 0.33);
          const on = v > BAYER[(y & 7) * 8 + (x & 7)] ? 255 : 0;
          shot.data[i] = shot.data[i + 1] = shot.data[i + 2] = on;
          shot.data[i + 3] = 255;
          // Ink over it is white, but black where the cloud is thick.
          under.data[i] = under.data[i + 1] = under.data[i + 2] = v > 0.5 ? 0 : 255;
          under.data[i + 3] = 255;
        }
      }
      pen.putImageData(shot, 0, 0);
      starkInk.getContext("2d")!.putImageData(under, 0, 0);
      starkReady = true;
    }

    function measure() {
      const frame = stage!.getBoundingClientRect();
      width = Math.max(1, Math.round(frame.width));
      height = Math.max(1, Math.round(frame.height));
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      for (const each of [canvas!, sheet, mask, scratch]) {
        each.width = Math.round(width * dpr);
        each.height = Math.round(height * dpr);
      }
      const style = getComputedStyle(stage!);
      paperTone = style.getPropertyValue("--sl-paper").trim() || paperTone;
      const mono = style.getPropertyValue("--sl-mono").trim();
      if (mono) family = `${mono}, ui-monospace, Menlo, monospace`;
      // Everything there will ever be, fitted into the window, with room to turn.
      const reach = WIDE + END + (BEYOND + HOLE + GLORY) / 2 + 0.55;
      R = Math.min(width / (reach * 2), height / 4.3, 210);
      cx = width / 2;
      cy = height / 2 - R * 0.12;
      etch();
    }

    function draw(dt: number): boolean {
      // ── Where everything is ──
      const tgt = STEPS[stepRef.current];
      let far = 0;
      for (let i = 0; i < cur.length; i++) far += Math.abs(tgt[i] - cur[i]);
      if (still.matches) for (let i = 0; i < cur.length; i++) cur[i] = tgt[i];
      const by = dt * (far > 1.2 ? 2.3 : 1.45);
      for (let i = 0; i < cur.length; i++) {
        if (cur[i] < tgt[i] && (i === 0 || cur[i - 1] > 0.6)) cur[i] = toward(cur[i], tgt[i], by);
        else if (cur[i] > tgt[i] && (i === cur.length - 1 || cur[i + 1] < 0.4)) cur[i] = toward(cur[i], tgt[i], by);
      }
      let moving = cur.some((v, i) => v !== tgt[i]);

      if (squaring) {
        rotY = Math.atan2(Math.sin(rotY), Math.cos(rotY));
        tilt = Math.atan2(Math.sin(tilt), Math.cos(tilt));
        spin = 0;
        lean = 0;
        if (Math.abs(rotY) + Math.abs(tilt) < 0.003 || still.matches) {
          rotY = 0;
          tilt = 0;
          squaring = false;
        } else {
          const glide = 1 - Math.exp(-dt * 7);
          rotY -= rotY * glide;
          tilt -= tilt * glide;
          moving = true;
        }
      } else if (!dragging && !still.matches) {
        // Let go, it goes on turning whichever way it was sent, a long while. Nothing pulls it upright.
        if (Math.abs(spin) + Math.abs(lean) > 0.015) {
          rotY += spin * dt;
          tilt += lean * dt;
          const slow = Math.exp(-dt * 0.42);
          spin *= slow;
          lean *= slow;
          moving = true;
        } else {
          spin = 0;
          lean = 0;
        }
      }
      cosY = Math.cos(rotY);
      sinY = Math.sin(rotY);
      cosT = Math.cos(tilt);
      sinT = Math.sin(tilt);

      const open = smooth(cur[0]);
      const ends = smooth(cur[1]);
      const ring = smooth(cur[2]);
      const lit = smooth(cur[3]);
      const m = mix(SHUT, WIDE, open);
      const e = END * ends;
      const walls = [-(m + e), -m, 0, m, m + e];
      const size = clamp(R * 0.135, 9.5, 15);
      const small = size * 0.86;
      pivot = ((BEYOND + HOLE + GLORY) / 2) * lit;
      eye = [pivot - CAMERA * cosT * sinY, CAMERA * sinT, CAMERA * cosT * cosY];

      // Which sides of the row are toward the eye.
      const top = seen([0, HIGH, 0], [0, 1, 0]);
      const bottom = seen([0, -HIGH, 0], [0, -1, 0]);
      const front = seen([0, 0, DEEP], [0, 0, 1]);
      const back = seen([0, 0, -DEEP], [0, 0, -1]);
      const leftEnd = seen([walls[0], 0, 0], [-1, 0, 0]);
      const rightEnd = seen([walls[4], 0, 0], [1, 0, 0]);
      /** The four long sides: how high, how far forward, and whether each shows. */
      const sides: [P2, P2, boolean][] = [
        [[HIGH, -DEEP], [HIGH, DEEP], top],
        [[-HIGH, -DEEP], [-HIGH, DEEP], bottom],
        [[-HIGH, DEEP], [HIGH, DEEP], front],
        [[-HIGH, -DEEP], [HIGH, -DEEP], back],
      ];

      // ── The ink: white on a clear sheet ──
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.globalCompositeOperation = "source-over";
      ctx.clearRect(0, 0, width, height);
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      const ink = (alpha: number) => `rgba(255, 255, 255, ${clamp(alpha, 0, 1).toFixed(3)})`;
      const stroke = (points: P2[], level: number, weight = LINE, closed = false) => {
        if (level < 0.004) return;
        ctx.beginPath();
        points.forEach(([x, y], k) => (k ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
        if (closed) ctx.closePath();
        ctx.strokeStyle = ink(level);
        ctx.lineWidth = weight;
        ctx.stroke();
      };
      const line = (a: P3, b: P3, level: number, weight = LINE) => stroke([at(a), at(b)], level, weight);
      /** What is filled on the page, under the ink: a tone, whether ink over it is to be white, and how near it is. */
      const fills: { points: P2[]; tone: string; dark: boolean; level: number; near: number }[] = [];

      // The row of boxes. An edge with both its sides turned away is fainter.
      for (const [y, upper] of [[HIGH, top], [-HIGH, bottom]] as [number, boolean][]) {
        for (const [z, outer] of [[DEEP, front], [-DEEP, back]] as [number, boolean][]) {
          line([walls[0], y, z], [walls[4], y, z], upper || outer ? 1 : FAINT);
        }
      }
      const wall = (x: number, level: number, end: boolean) => {
        for (const [[y0, z0], [y1, z1], shows] of sides) line([x, y0, z0], [x, y1, z1], level * (shows || end ? 1 : FAINT));
      };
      wall(walls[0], 1, leftEnd);
      wall(walls[4], 1, rightEnd);
      wall(0, open, false);
      wall(walls[1], ends, false);
      wall(walls[3], ends, false);

      // What you see: from you to the four corners of the wall in front. And as much again behind you.
      for (const side of SIGNS) {
        for (const up of SIGNS) for (const out of SIGNS) line([0, 0, 0], [side * m, up * HIGH, out * DEEP], open * 0.8);
      }

      // Objects in front, and behind you what each means: the same cube, and the four lines through its middle.
      const h = (CUBE / 2) * open;
      for (const [along, high] of OBJECTS) {
        const ox = -m * along * open;
        const oy = high * open;
        const corner = (sx: number, sy: number, sz: number) => at([ox + sx * h, oy + sy * h, sz * h]);
        const rim = outlineOf(SIGNS.flatMap((a) => SIGNS.flatMap((b) => SIGNS.map((c) => corner(a, b, c)))));
        fills.push({ points: rim, tone: "#fff", dark: false, level: open, near: V(ox, oy, 0)[2] });
        stroke(rim, open, LINE, true);
        // The three edges that meet at its nearest corner.
        const nx = eye[0] > ox ? 1 : -1;
        const ny = eye[1] > oy ? 1 : -1;
        const nz = eye[2] > 0 ? 1 : -1;
        const near = corner(nx, ny, nz);
        for (const other of [corner(-nx, ny, nz), corner(nx, -ny, nz), corner(nx, ny, -nz)]) stroke([near, other], open);
        for (const a of SIGNS) {
          for (const b of SIGNS) line([-ox - h, -oy - a * h, -b * h], [-ox + h, -oy + a * h, b * h], open);
        }
      }

      // The ideal, behind you, and the idol in front: the ideal put through you, every point gone to its opposite.
      if (ends > 0.004) {
        const out = (m + END / 2) * ends;
        const ideal = tetra(SOLID * ends).map(([x, y, z]) => [out + x, y, z] as P3);
        const idol = ideal.map(([x, y, z]) => [-x, -y, -z] as P3);
        ideal.forEach((p, k) => line(p, idol[k], ends));
        for (const [corners, dark] of [[ideal, false], [idol, true]] as [P3[], boolean][]) {
          const mid = corners.reduce((s, p) => [s[0] + p[0] / 4, s[1] + p[1] / 4, s[2] + p[2] / 4] as P3, [0, 0, 0] as P3);
          for (const face of FACES) {
            const [a, b, c] = face.map((n) => corners[n]);
            const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
            const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
            let n: P3 = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
            if (n[0] * (a[0] - mid[0]) + n[1] * (a[1] - mid[1]) + n[2] * (a[2] - mid[2]) < 0) n = [-n[0], -n[1], -n[2]];
            if (!seen(a, n)) continue;
            const length = Math.hypot(n[0], n[1], n[2]) || 1;
            const facing = (n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2]) / length;
            // The ideal is white, and whiter toward the source. The idol is its negative.
            const tone = mix(0.6, 1, clamp((dark ? -facing : facing) * 0.5 + 0.5, 0, 1));
            const grey = Math.round(255 * (dark ? 1 - tone : tone));
            const points = [at(a), at(b), at(c)];
            fills.push({ points, tone: `rgb(${grey}, ${grey}, ${grey})`, dark, level: clamp(ends * 2, 0, 1), near: V(mid[0], mid[1], mid[2])[2] });
            stroke(points, ends, HEAVY, true);
          }
        }
      }

      // The symbol: the ring round you, standing across the wall, half of it on each side. It is drawn from the top, both ways at once.
      const you = V(0, 0, 0);
      if (ring > 0.004) {
        for (const way of SIGNS) {
          const arc: P2[] = [];
          for (let k = 0; k <= 48; k++) {
            const about = TAU / 4 + way * (k / 48) * (TAU / 2) * ring;
            arc.push(at([Math.cos(about) * RING, Math.sin(about) * RING, 0]));
          }
          stroke(arc, clamp(ring * 4, 0, 1));
        }
      }

      // The source of good, beyond everything: three rings of rays, each square
      // to the other two, so that it is whole from in front, from the side and
      // from above. And its light on the ideal.
      if (lit > 0.004) {
        const sx = walls[4] + BEYOND;
        ctx.beginPath();
        for (let which = 0; which < 3; which++) {
          const count = which ? 32 : 96;
          for (let k = 0; k < count; k++) {
            const about = (k / count) * TAU;
            const point = (about / TAU) * 16;
            const off = Math.abs(point - Math.round(point)) * 2;
            const height = Math.round(point) % 2 ? 0.62 : 1;
            const to = HOLE + GLORY * (0.2 + 0.8 * height * (1 - off)) * lit;
            const a = Math.sin(about);
            const b = Math.cos(about);
            const dx = which === 1 ? 0 : a;
            const dy = which === 2 ? 0 : b;
            const dz = which === 0 ? 0 : which === 1 ? a : b;
            const [x0, y0] = at([sx + dx * HOLE, dy * HOLE, dz * HOLE]);
            const [x1, y1] = at([sx + dx * to, dy * to, dz * to]);
            ctx.moveTo(x0, y0);
            ctx.lineTo(x1, y1);
          }
        }
        ctx.strokeStyle = ink(lit * 0.9);
        ctx.lineWidth = LINE * 0.8;
        ctx.stroke();
        // The hole in it is a hole: nothing shows there, from any side.
        const heart = V(sx, 0, 0);
        ctx.globalCompositeOperation = "destination-out";
        ctx.fillStyle = "#000";
        ctx.beginPath();
        ctx.arc(heart[0], heart[1], HOLE * R * heart[3] * 0.96, 0, TAU);
        ctx.fill();
        ctx.globalCompositeOperation = "source-over";
        const out = m + END / 2;
        for (const [x, y, z] of tetra(SOLID)) {
          const d = Math.hypot(out + x - sx, y, z) || 1;
          const from: P3 = [sx + ((out + x - sx) / d) * HOLE, (y / d) * HOLE, (z / d) * HOLE];
          line(from, [mix(from[0], out + x, lit), mix(from[1], y, lit), mix(from[2], z, lit)], lit);
        }
      }

      // You: there from the first.
      ctx.fillStyle = ink(1);
      ctx.beginPath();
      ctx.arc(you[0], you[1], clamp(R * 0.032, 3, 5) * you[3], 0, TAU);
      ctx.fill();

      // The names. Inside the row a name clears the lines under it; under the
      // row it stands on the paper, flat, and gives way where there is no room.
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const say = (word: string, x: number, y: number, level: number, bold: boolean, clear: boolean, room = Infinity) => {
        if (level < 0.004) return;
        const px = bold ? size : small;
        ctx.font = `${bold ? 700 : 500} ${px.toFixed(1)}px ${family}`;
        if ("letterSpacing" in ctx) (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${(px * 0.14).toFixed(1)}px`;
        const w = ctx.measureText(word).width;
        level *= clamp((room - w * 0.85) / (w * 0.3), 0, 1);
        if (level < 0.004) return;
        if (clear) {
          ctx.globalCompositeOperation = "destination-out";
          ctx.fillStyle = `rgba(0, 0, 0, ${clamp(level, 0, 1).toFixed(3)})`;
          ctx.fillRect(x - w / 2 - 4, y - px * 0.7, w + 8, px * 1.4);
          ctx.globalCompositeOperation = "source-over";
        }
        ctx.fillStyle = ink(level);
        ctx.fillText(word, x, y);
      };
      /** All of the row there is, on the page. */
      const whole = [walls[0], walls[4]].flatMap((x) => SIGNS.flatMap((y) => SIGNS.map((z) => at([x, y * HIGH, z * DEEP]))));
      const foot = Math.max(...whole.map((p) => p[1])) + size * 1.7;
      const under = (word: string, x0: number, x1: number, level: number) => {
        const a = V(x0, -HIGH, 0)[0];
        const b = V(x1, -HIGH, 0)[0];
        say(word, (a + b) / 2, foot, level, true, false, Math.abs(b - a));
      };
      under("CONSCIOUS", walls[1], 0, open);
      under("UNCONSCIOUS", 0, walls[3], open);
      under("IDOL", walls[0], walls[1], ends);
      under("IDEAL", walls[3], walls[4], ends);
      under("SOURCE OF GOOD", walls[4] + BEYOND - 1, walls[4] + BEYOND + 1, lit);
      say("OBJECTS", ...at([-m * 0.65, -0.85, 0]), open, false, true);
      say("MEANINGS", ...at([m * 0.65, -0.85, 0]), open, false, true);
      const crown = at([0, RING, 0]);
      say("SYMBOL", crown[0], crown[1] - small * 1.1, ring, false, true);
      say("YOU", you[0], you[1] + Math.max(17, R * 0.2), 1, false, true);

      // ── The page: paper, and the sky seen through the four boxes ──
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
      const path = (pen: CanvasRenderingContext2D, points: P2[]) => {
        pen.beginPath();
        points.forEach(([x, y], k) => (k ? pen.lineTo(x, y) : pen.moveTo(x, y)));
        pen.closePath();
      };
      const trace = (points: P2[], tone: string, dark: boolean, level = 1) => {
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
      // The sky stays where it is on the page, behind the row: every box is a window on the same one.
      const sky = (which: number, hull: P2[], level: number) => {
        const image = skies[which];
        if (level < 0.004 || !image.complete || !image.naturalWidth) return;
        const [l, t, w, hgt] = skyBox(image);
        view.save();
        path(view, hull);
        view.clip();
        view.globalAlpha = level;
        view.drawImage(image, l, t, w, hgt);
        view.restore();
      };
      /** One slice of the row, from wall to wall: all of it that shows. */
      const slice = (x0: number, x1: number): P2[] =>
        outlineOf([x0, x1].flatMap((x) => SIGNS.flatMap((y) => SIGNS.map((z) => at([x, y * HIGH, z * DEEP])))));
      /** One side of the row, from wall to wall. */
      const strip = ([y0, z0]: P2, [y1, z1]: P2, x0: number, x1: number): P2[] => [
        at([x0, y0, z0]),
        at([x1, y0, z0]),
        at([x1, y1, z1]),
        at([x0, y1, z1]),
      ];
      // Whichever box is further along the row from the eye goes down first, so the nearer hides what it covers.
      const order = [0, 1, 2, 3].sort(
        (p, q) => Math.abs((walls[q] + walls[q + 1]) / 2 - eye[0]) - Math.abs((walls[p] + walls[p + 1]) / 2 - eye[0])
      );
      for (const q of order) {
        if ((walls[q + 1] - walls[q]) * R < 0.5) continue;
        const hull = slice(walls[q], walls[q + 1]);
        // Until the cube comes apart it is all one sky. Then each box has its
        // own: the idol's in colours, the conscious as it is, the unconscious
        // at night, and the ideal's black, with the cloud alone in pure white.
        trace(hull, paperTone, false);
        if (q === 0) sky(1, hull, 1);
        if (q === 1 || q === 2) sky(0, hull, 1);
        if (q === 2) {
          trace(hull, NIGHT, true, open);
          sky(2, hull, open);
        }
        if (q === 3) {
          trace(hull, "#000", true);
          if (starkReady) {
            for (const [pen, picture] of [[view, stark], [night, starkInk]] as [CanvasRenderingContext2D, HTMLCanvasElement][]) {
              pen.save();
              path(pen, hull);
              pen.clip();
              pen.imageSmoothingEnabled = false;
              pen.drawImage(picture, 0, 0, stark.width * DOT, stark.height * DOT);
              pen.restore();
            }
          }
        }
        // Each end carries a few thin bars of the other's tone at its far wall, round the sides that show, giving out as they come in.
        if ((q === 0 || q === 3) && e * R > 2) {
          const side = q ? 1 : -1;
          const pitch = (e * 0.2) / 3;
          for (let b = 0; b < 3; b++) {
            const from = side * (m + e - pitch * (b + 0.35));
            const to = from - side * pitch * mix(0.42, 0.1, b / 2);
            for (const [low, high, shows] of sides) if (shows) trace(strip(low, high, from, to), q ? paperTone : DARK, !q, ends);
          }
        }
      }
      // Light from above: the roof a little lighter, the floor and the end walls a little darker, so that it is a row of boxes.
      const shade = (points: P2[], tone: string) => {
        view.fillStyle = tone;
        path(view, points);
        view.fill();
      };
      if (top) shade(strip(sides[0][0], sides[0][1], walls[0], walls[4]), "rgba(255, 255, 255, 0.2)");
      if (bottom) shade(strip(sides[1][0], sides[1][1], walls[0], walls[4]), "rgba(0, 0, 0, 0.14)");
      for (const [x, shows] of [[walls[0], leftEnd], [walls[4], rightEnd]] as [number, boolean][]) {
        if (shows) shade([at([x, -HIGH, -DEEP]), at([x, -HIGH, DEEP]), at([x, HIGH, DEEP]), at([x, HIGH, -DEEP])], "rgba(0, 0, 0, 0.2)");
      }
      // The specks over the page stop at the row.
      if (grain) {
        const spots = outlineOf(whole).map(([x, y]) => `${x.toFixed(1)}px ${y.toFixed(1)}px`);
        const cut = `polygon(evenodd, 0 0, 100% 0, 100% 100%, 0 100%, 0 0, ${spots.join(", ")}, ${spots[0]})`;
        if (cut !== grainCut) {
          grainCut = cut;
          grain.style.clipPath = cut;
        }
      }
      fills.sort((p, q) => p.near - q.near);
      for (const { points, tone, dark, level } of fills) trace(points, tone, dark, level);

      // The ink: black wherever the page is light, white wherever it is dark.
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
      return moving;
    }

    // Drawn only while something is on its way somewhere; then it rests.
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
    document.fonts?.ready.then(begin);

    // The pointer. A drag turns and tips the row. A press that does not move goes on to the next step.
    let moved = false;
    let pressX = 0;
    let pressY = 0;
    let lastX = 0;
    let lastY = 0;
    let movedAt = 0;
    function down(event: PointerEvent) {
      if (event.button > 0) return;
      dragging = true;
      moved = false;
      pressX = lastX = event.clientX;
      pressY = lastY = event.clientY;
      spin = 0;
      lean = 0;
      movedAt = event.timeStamp;
      surface!.setPointerCapture(event.pointerId);
    }
    function move(event: PointerEvent) {
      if (!dragging) return;
      if (!moved) {
        if (Math.hypot(event.clientX - pressX, event.clientY - pressY) < 4) return;
        moved = true;
        surface!.dataset.dragging = "true";
      }
      // Turned past edge-on it is seen from behind, and a pull sideways turns it the other way.
      const turned = (event.clientX - lastX) * DRAG * (cosT < 0 ? -1 : 1);
      const tipped = (event.clientY - lastY) * DRAG * 0.8;
      rotY += turned;
      tilt += tipped;
      // How fast the hand is going, kept for when it lets go.
      const took = Math.max(4, event.timeStamp - movedAt) / 1000;
      spin = clamp(mix(spin, turned / took, 0.5), -16, 16);
      lean = clamp(mix(lean, tipped / took, 0.5), -16, 16);
      movedAt = event.timeStamp;
      lastX = event.clientX;
      lastY = event.clientY;
      squaring = false;
      begin();
    }
    function up(event: PointerEvent) {
      if (!dragging) return;
      dragging = false;
      delete surface!.dataset.dragging;
      if (moved) {
        // Held still before it was let go, it stays where it was put.
        if (event.timeStamp - movedAt > 90) spin = lean = 0;
        begin();
        return;
      }
      setPress((n) => n + 1);
    }
    function cancel() {
      dragging = false;
      delete surface!.dataset.dragging;
    }
    surface.addEventListener("pointerdown", down);
    surface.addEventListener("pointermove", move);
    surface.addEventListener("pointerup", up);
    surface.addEventListener("pointercancel", cancel);

    wake.current = begin;
    square.current = () => {
      squaring = true;
      begin();
    };
    measure();
    draw(0);

    return () => {
      wake.current = () => {};
      square.current = () => {};
      resize.disconnect();
      if (frame) cancelAnimationFrame(frame);
      if (grain) grain.style.clipPath = "";
      for (const image of skies) image.onload = null;
      surface.removeEventListener("pointerdown", down);
      surface.removeEventListener("pointermove", move);
      surface.removeEventListener("pointerup", up);
      surface.removeEventListener("pointercancel", cancel);
    };
  }, []);

  return (
    <figure className="m4">
      <div className="m4-stage" ref={stageRef}>
        <canvas ref={canvasRef} className="m4-canvas" aria-hidden="true" />
        <div className="m4-surface" ref={surfaceRef} />
      </div>
      <p className="m4-sr">
        The map along one line of sight: a row of four boxes, each a window on the same sky. You are a point in the middle,
        looking one way. In front of you, by day, is what you are conscious of: objects, and at the far end the idol, in
        colours. Behind you, at night, is as much again: what the objects mean, and at the far end the ideal, white on
        black, with the source of good beyond it. Every point of the ideal is joined through you to its opposite in the
        idol, so the idol is the ideal turned over, and its negative. The symbol is a ring round you, half in the light and
        half in the dark. It begins as one cube with you in it, and a press goes on one step: the cube pulled open into the
        conscious and the unconscious; the idol and the ideal drawn out of you to the two ends; the symbol; the source of
        good. A drag turns the row, and Esc turns it square on.
      </p>
    </figure>
  );
}
