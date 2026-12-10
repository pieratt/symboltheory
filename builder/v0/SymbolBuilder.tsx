"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { applyDepth, symbols, type LayerTemplate, type SymbolDef, type SymbolLayer } from "./geometry";
import { Physics, type Body } from "./physics";
import { TIME, makeEnvironment, makeSkins } from "./skins";
import "./symbolbuilder.css";

/**
 * A dot is taken from the dock and pulled apart into two. The square that has
 * the line between them as its diagonal is where a symbol is drawn: which
 * symbol, the dot does not say until it is pulled. A third dot then comes to
 * the square's upper corner and pulls the symbol out into a block, toward the
 * viewer or away.
 *
 * A block can be turned in the hand, and stays how it was left. Its dots still
 * work from any angle. Shift and a drag moves a figure, Option and a drag pulls
 * a copy off it.
 *
 * Once there is a block there are two more things to give it. Effects changes
 * what it is made of. Weight lets go of it: it falls to the bottom of the
 * window and knocks against whatever is in its way, and from then on it is
 * only thrown about, not shaped, until the weight is taken off again.
 *
 * The handling of the dots is the Basis trust study's, with a symbol where its
 * ruled square was.
 */

/** A dot's radius, and the side of one cell of the grid everything settles to, in pixels. */
const R = 12;
const CELL = 14;
/** How far back a symbol has tipped by the time it is as deep as it is wide. */
const TIP = 0.72;
/** Fewer cells a side than this and two dots fall back into one. */
const LEAST = 3;
/** The third comes once the square is at least this many cells a side. */
const ROOM = 3.5;
/** A dot can be caught this far outside its edge. */
const REACH = 9;
/** Settling closes this share of what is left every SETTLE milliseconds. */
const SETTLE = 90;
/** The furthest a block can be pulled either way, in cells. */
const TALLEST = 40;
/** A drag this many pixels long turns a block one radian. */
const TURN = 150;
/** Let go while moving, it keeps turning, and loses this share of its speed every GLIDE milliseconds. */
const GLIDE = 500;
/** A press that moves less than this is a click, not a drag. */
const CLICK = 4;
/** The pointer counts as on a block this far outside it. */
const NEAR = 34;
/** The dots wait this long after the pointer has gone, then take FADE to go. They come back in SHOW. */
const LINGER = 120;
const FADE = 160;
const SHOW = 110;
/** Too nearly edge-on to say where in a plane, or along a line, the pointer is. */
const EDGE_ON = 0.25;
/** Left alone, a flat symbol turns to the nearest of these, in radians: upright is one of them. */
const NOTCH = Math.PI / 12;
/** How many dots wait in the dock, and how long an empty place takes to fill. */
const PLACES = 9;
const REFILL = 650;

const INK = "#0b0b0b";
const GROUND = "#dbd9d3";

const KEYS = [
  ["Drag", "Turn"],
  ["Shift + drag", "Move"],
  ["Option + drag", "Duplicate"],
  ["Double-click", "Set back"],
  ["Delete", "Remove"],
];

const STAGES = [
  "Take a dot from the dock, or pull this one apart.",
  "Keep pulling.",
  "A symbol. Either dot sizes and turns it. Pull the third toward you or away.",
  "A block. Drag it to turn it, then give it effects, or weight.",
  "A block. Still yours to change, from any side.",
  "It has weight now. Throw it. Take the weight off to shape it again.",
];

type Point = { x: number; y: number };
type Vec = [number, number, number];
type Part = "a" | "b" | "c";
type Hold = "a" | "b" | "c" | "turn" | "move" | "grab";

type Drawn = {
  layer: SymbolLayer;
  mesh: THREE.Mesh;
  position: THREE.BufferAttribute;
  normal: THREE.BufferAttribute;
};

/**
 * One figure, measured from the middle of the window with y going up. The two
 * dots are on its X, half of `apart` either side of `mid`; the square's other
 * corners are on its Y; its depth is along its Z. Until it has been turned by
 * hand those three are worked out from `dir` and the depth, which tips the
 * symbol back as it deepens. Once it has, they are simply kept.
 */
type Figure = {
  sym: SymbolDef;
  mid: Vec;
  dir: Point;
  /** Which side of the line between the two the third stands on: the upper one. */
  side: number;
  apart: number;
  height: number;
  single: boolean;
  /** Whichever of the two is holding still. */
  anchor: "a" | "b";
  turned: boolean;
  homing: boolean;
  X: Vec;
  Y: Vec;
  Z: Vec;
  third: number;
  dots: number;
  away: number;
  spin: { x: number; y: number; rate: number };
  /** Where it is making its own way to, after a click in the dock. */
  goal: Point | null;
  skin: number;
  weight: boolean;
  body: Body | null;
  bodyKey: string;
  /** How it stood when its body was made: the body only ever turns it about the line of sight from there. */
  stood: { X: Vec; Y: Vec; Z: Vec; z: number } | null;
  pulse: number;
  a: Vec;
  b: Vec;
  c: Vec;
  box: [number, number, number, number];
  group: THREE.Group;
  drawn: Drawn[];
  depthShown: number;
  skinShown: number;
};

/** v turned about a unit axis, by an angle. */
function about(v: Vec, k: Vec, angle: number): Vec {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const dot = (k[0] * v[0] + k[1] * v[1] + k[2] * v[2]) * (1 - cos);
  return [
    v[0] * cos + (k[1] * v[2] - k[2] * v[1]) * sin + k[0] * dot,
    v[1] * cos + (k[2] * v[0] - k[0] * v[2]) * sin + k[1] * dot,
    v[2] * cos + (k[0] * v[1] - k[1] * v[0]) * sin + k[2] * dot,
  ];
}

const spanOf = (s: Figure) => s.apart / Math.SQRT2;
const floorsOf = (s: Figure) => Math.round(s.height / CELL);
/** How far back the symbol is tipped when the block is this deep. */
const tipFor = (s: Figure, height: number) => {
  const span = spanOf(s);
  return span > 0 ? TIP * Math.min(1, Math.abs(height) / span) : 0;
};

/** Where its three directions point when it has not been turned by hand. */
function rest(s: Figure): [Vec, Vec, Vec] {
  const ux = -s.dir.y * s.side;
  const uy = s.dir.x * s.side;
  const tip = tipFor(s, s.height);
  const cos = Math.cos(tip);
  const sin = Math.sin(tip);
  return [
    [s.dir.x, s.dir.y, 0],
    [ux * cos, uy * cos, -sin],
    [ux * sin, uy * sin, cos],
  ];
}

function settle(s: Figure) {
  if (s.turned) return;
  [s.X, s.Y, s.Z] = rest(s);
}

/** Turn the whole figure about the middle of the block, so it turns in place. */
function turn(s: Figure, axis: Vec, angle: number) {
  const before = s.Z;
  s.X = about(s.X, axis, angle);
  s.Y = about(s.Y, axis, angle);
  s.Z = about(s.Z, axis, angle);
  const half = s.height / 2;
  s.mid = [
    s.mid[0] + half * (before[0] - s.Z[0]),
    s.mid[1] + half * (before[1] - s.Z[1]),
    s.mid[2] + half * (before[2] - s.Z[2]),
  ];
}

const see = (s: Figure, x: number, y: number, z: number): Vec => [
  s.mid[0] + x * s.X[0] + y * s.Y[0] + z * s.Z[0],
  s.mid[1] + x * s.X[1] + y * s.Y[1] + z * s.Z[1],
  s.mid[2] + x * s.X[2] + y * s.Y[2] + z * s.Z[2],
];

/** What the sketch calls right and up, from the figure's own directions: the two dots are its top left and bottom right. */
function upright(s: Figure): [Vec, Vec] {
  const { X, Z } = s;
  const p: Vec = [Z[1] * X[2] - Z[2] * X[1], Z[2] * X[0] - Z[0] * X[2], Z[0] * X[1] - Z[1] * X[0]];
  const k = Math.SQRT1_2;
  return [
    [(X[0] + p[0]) * k, (X[1] + p[1]) * k, (X[2] + p[2]) * k],
    [(p[0] - X[0]) * k, (p[1] - X[1]) * k, (p[2] - X[2]) * k],
  ];
}

function shuffled<T>(list: T[]): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export default function SymbolBuilder() {
  const rootRef = useRef<HTMLElement>(null);
  const resetRef = useRef<() => void>(() => {});
  const toolRef = useRef<(tool: "effects" | "weight", all: boolean) => void>(() => {});

  useEffect(() => {
    const root = rootRef.current;
    const canvas = root?.querySelector<HTMLCanvasElement>(".sb-scene");
    const over = root?.querySelector<HTMLCanvasElement>(".sb-dots");
    const dock = root?.querySelector<HTMLElement>(".sb-dock");
    const places = root ? Array.from(root.querySelectorAll<HTMLButtonElement>(".sb-place")) : [];
    const skinName = root?.querySelector<HTMLElement>("[data-says='skin']");
    const weightName = root?.querySelector<HTMLElement>("[data-says='weight']");
    const weightButton = root?.querySelector<HTMLButtonElement>("[data-tool='weight']");
    const axes = root ? Array.from(root.querySelectorAll<HTMLElement>("[data-axis]")) : [];
    const ctx = over?.getContext("2d");
    if (!root || !canvas || !over || !dock || !ctx || !skinName || !weightName || !weightButton) return;

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    const shapes = symbols();
    const skins = makeSkins();

    /* The scene: looked at square on, a pixel to the unit. The page is at nought and everything lies on it, so a shadow starts where its block does. */
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    renderer.setClearColor(0x000000, 0);
    renderer.toneMapping = THREE.NeutralToneMapping;
    renderer.toneMappingExposure = 1;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    const scene = new THREE.Scene();
    scene.environment = makeEnvironment(renderer);
    scene.environmentIntensity = 0.95;
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 9000);
    camera.position.set(0, 0, 4500);
    const key = new THREE.DirectionalLight(0xffffff, 0.78);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.radius = 7;
    key.shadow.blurSamples = 16;
    key.shadow.bias = -0.0004;
    key.shadow.normalBias = 1.5;
    scene.add(key, key.target);
    /* Blocks without colour of their own are lit by this and the key alone, so the lamps' colours stay off them. */
    scene.add(new THREE.HemisphereLight(0xffffff, 0x8f8c86, 0.5));
    const page = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShadowMaterial({ opacity: 0.26 }));
    page.receiveShadow = true;
    scene.add(page);
    const ray = new THREE.Raycaster();

    /* Every figure. The last is in front, and is the one the page reports on and the tools act on. */
    let figures: Figure[] = [];
    let held: { kind: Hold; shape: Figure; fromDock: boolean } | null = null;
    let grip: Point = { x: 0, y: 0 };
    let lastAt: Point = { x: 0, y: 0 };
    let lastMove = 0;
    let dragged = 0;
    /* Where the pointer is, if it is over the page at all. */
    let pointer: Point | null = null;
    let touched = false;
    /* Whether a block has ever been made: the tools are there from then on. */
    let made = false;
    let width = 0;
    let tall = 0;
    let dockEdge = 0;
    let shown = "";
    let last = performance.now();
    let raf = 0;
    let gone = false;
    let physics: Physics | null = null;
    const timers = new Set<number>();

    /* What each dot in the dock will turn out to be: dealt from a shuffled hand, so every shape comes up before any comes twice. */
    let hand: SymbolDef[] = [];
    const deal = (): SymbolDef => {
      if (!hand.length) hand = shuffled(shapes);
      return hand.pop() as SymbolDef;
    };
    const waiting: (SymbolDef | null)[] = places.map(() => deal());

    const shared = new WeakMap<LayerTemplate, { pillow: THREE.BufferAttribute; index: THREE.BufferAttribute }>();
    const parts = (t: LayerTemplate) => {
      let found = shared.get(t);
      if (!found) {
        found = { pillow: new THREE.BufferAttribute(t.pillow, 3), index: new THREE.BufferAttribute(t.index, 1) };
        shared.set(t, found);
      }
      return found;
    };

    const figure = (sym: SymbolDef, x: number, y: number): Figure => {
      const group = new THREE.Group();
      group.matrixAutoUpdate = false;
      group.visible = false;
      const drawn = sym.layers.map((layer): Drawn => {
        const t = layer.template;
        const geometry = new THREE.BufferGeometry();
        const position = new THREE.BufferAttribute(new Float32Array(t.count * 3), 3);
        const normal = new THREE.BufferAttribute(new Float32Array(t.count * 3), 3);
        position.setUsage(THREE.DynamicDrawUsage);
        normal.setUsage(THREE.DynamicDrawUsage);
        geometry.setAttribute("position", position);
        geometry.setAttribute("normal", normal);
        geometry.setAttribute("pillow", parts(t).pillow);
        geometry.setIndex(parts(t).index);
        const mesh = new THREE.Mesh(geometry, skins[0].material(layer.slot, layer.color));
        mesh.castShadow = true;
        mesh.frustumCulled = false;
        group.add(mesh);
        return { layer, mesh, position, normal };
      });
      scene.add(group);
      const s: Figure = {
        sym,
        mid: [x, y, 0],
        /* Pulled straight down and to the right, the symbol is the right way up. */
        dir: { x: Math.SQRT1_2, y: -Math.SQRT1_2 },
        side: 1,
        apart: 0,
        height: 0,
        single: true,
        anchor: "a",
        turned: false,
        homing: false,
        X: [1, 0, 0],
        Y: [0, 1, 0],
        Z: [0, 0, 1],
        third: 0,
        dots: 1,
        away: 0,
        spin: { x: 0, y: 0, rate: 0 },
        goal: null,
        skin: 0,
        weight: false,
        body: null,
        bodyKey: "",
        stood: null,
        pulse: 0,
        a: [x, y, 0],
        b: [x, y, 0],
        c: [x, y, 0],
        box: [x - R, y - R, x + R, y + R],
        group,
        drawn,
        depthShown: NaN,
        skinShown: -1,
      };
      settle(s);
      return s;
    };

    const copyOf = (s: Figure): Figure => {
      const copy = figure(s.sym, s.mid[0], s.mid[1]);
      Object.assign(copy, {
        mid: [...s.mid],
        dir: { ...s.dir },
        side: s.side,
        apart: s.apart,
        height: s.height,
        single: s.single,
        anchor: s.anchor,
        turned: s.turned,
        X: [...s.X],
        Y: [...s.Y],
        Z: [...s.Z],
        third: s.third,
        dots: s.dots,
        skin: s.skin,
        weight: s.weight,
        a: [...s.a],
        b: [...s.b],
        c: [...s.c],
        box: [...s.box],
      });
      return copy;
    };

    /** Take a figure's body away. What was resting on it is woken, to fall. */
    const unbody = (s: Figure) => {
      if (!s.body) return;
      physics?.remove(s.body);
      physics?.wake();
      s.body = null;
      s.bodyKey = "";
    };

    const discard = (s: Figure) => {
      unbody(s);
      scene.remove(s.group);
      s.drawn.forEach((d) => d.mesh.geometry.dispose());
      figures = figures.filter((other) => other !== s);
    };

    const size = () => {
      const box = canvas.getBoundingClientRect();
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      width = box.width;
      tall = box.height;
      renderer.setPixelRatio(ratio);
      renderer.setSize(width, tall, false);
      camera.left = -width / 2;
      camera.right = width / 2;
      camera.top = tall / 2;
      camera.bottom = -tall / 2;
      camera.updateProjectionMatrix();
      over.width = Math.round(width * ratio);
      over.height = Math.round(tall * ratio);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      /* The light comes from up and to the left, in front, and its shadows cover everything that can be seen. */
      const reach = Math.max(width, tall);
      key.position.set(-0.42 * 2600, 0.62 * 2600, 2600);
      key.target.position.set(0, 0, 0);
      const cam = key.shadow.camera;
      cam.left = -reach * 0.75;
      cam.right = reach * 0.75;
      cam.top = reach * 0.75;
      cam.bottom = -reach * 0.75;
      cam.near = 100;
      cam.far = 6000;
      cam.updateProjectionMatrix();
      page.scale.set(width * 3, tall * 3, 1);
      dockEdge = dock.getBoundingClientRect().right - box.left - width / 2;
      physics?.bounds(dockEdge + 10, width / 2, -tall / 2, tall / 2);
    };

    const at = (event: PointerEvent | MouseEvent): Point => {
      const box = canvas.getBoundingClientRect();
      return { x: event.clientX - box.left - width / 2, y: tall / 2 - (event.clientY - box.top) };
    };

    const front = (s: Figure) => {
      figures = figures.filter((other) => other !== s);
      figures.push(s);
    };

    /** Whether the pointer is on the body of a figure, as it is drawn. */
    const onBody = (s: Figure, p: Point) => {
      if (s.single || !s.group.visible) return false;
      if (p.x < s.box[0] || p.x > s.box[2] || p.y < s.box[1] || p.y > s.box[3]) return false;
      ray.setFromCamera(new THREE.Vector2(p.x / (width / 2), p.y / (tall / 2)), camera);
      return ray.intersectObject(s.group, true).length > 0;
    };

    /** What is under the pointer: a dot first, then the body of a figure, from the front back. */
    const under = (p: Point): { shape: Figure; part: Part | "body" } | null => {
      const near = (q: Vec) => Math.hypot(p.x - q[0], p.y - q[1]) <= R + REACH;
      for (let i = figures.length - 1; i >= 0; i -= 1) {
        const s = figures[i];
        if (!s.weight) {
          if (!s.single && s.third > 0.5 && near(s.c)) return { shape: s, part: "c" };
          if (!s.single && near(s.b)) return { shape: s, part: "b" };
          if (near(s.a)) return { shape: s, part: "a" };
        }
        if (onBody(s, p)) return { shape: s, part: "body" };
      }
      return null;
    };

    const hold = (event: PointerEvent, kind: Hold, shape: Figure, p: Point, fromDock = false) => {
      held = { kind, shape, fromDock };
      front(shape);
      shape.goal = null;
      dragged = 0;
      lastAt = p;
      lastMove = event.timeStamp;
      try {
        canvas.setPointerCapture(event.pointerId);
      } catch {
        /* A pointer that has already gone cannot be kept: the drag just ends where the canvas does. */
      }
      canvas.dataset.held = "";
    };

    const down = (event: PointerEvent) => {
      if (held) return;
      const p = at(event);
      pointer = p;
      const hit = under(p);
      touched = true;
      if (!hit) return;
      /* With Option, a copy comes away in the hand. With Shift, the figure itself does. */
      if (event.altKey || event.shiftKey) {
        let s = hit.shape;
        if (event.altKey) {
          s = copyOf(s);
          figures.push(s);
        }
        s.spin.rate = 0;
        s.homing = false;
        hold(event, "move", s, p);
        return;
      }
      const s = hit.shape;
      if (s.weight) {
        /* A block with weight is picked up by wherever it was taken hold of. */
        if (!s.body) return;
        const where = s.body.translation();
        const angle = -s.body.rotation();
        const dx = p.x - where.x;
        const dy = p.y - where.y;
        grip = { x: dx * Math.cos(angle) - dy * Math.sin(angle), y: dx * Math.sin(angle) + dy * Math.cos(angle) };
        hold(event, "grab", s, p);
        return;
      }
      if (hit.part !== "body") {
        if (s.single) {
          /* The one dot comes apart: one of the two stays, the other comes away in the hand. */
          s.single = false;
          s.anchor = "a";
          s.apart = 0;
          grip = { x: p.x - s.mid[0], y: p.y - s.mid[1] };
          hold(event, "b", s, p);
          return;
        }
        const dot = s[hit.part];
        grip = { x: p.x - dot[0], y: p.y - dot[1] };
        if (hit.part !== "c") s.anchor = hit.part === "a" ? "b" : "a";
        hold(event, hit.part, s, p);
        return;
      }
      /* A flat symbol has no side to turn to: a drag moves it. A block is turned. */
      if (!s.turned && floorsOf(s) === 0) {
        hold(event, "move", s, p);
        return;
      }
      s.homing = false;
      s.spin.rate = 0;
      hold(event, "turn", s, p);
    };

    /** Move one of the two dots to where the pointer is, the other holding still. */
    const pull = (s: Figure, part: "a" | "b", to: Point) => {
      const way = part === "b" ? 1 : -1;
      const still = see(s, (-way * s.apart) / 2, 0, 0);
      const rx = to.x - still[0];
      const ry = to.y - still[1];
      if (!s.turned) {
        /* Flat to the screen, the line between them simply follows the pointer. */
        s.apart = Math.hypot(rx, ry);
        if (s.apart > 0.5) s.dir = { x: (way * rx) / s.apart, y: (way * ry) / s.apart };
        settle(s);
      } else {
        const det = s.X[0] * s.Y[1] - s.X[1] * s.Y[0];
        if (Math.abs(det) > EDGE_ON) {
          /* Turned, the dot goes to where the pointer falls on the plane of the symbol. */
          const u = (rx * s.Y[1] - ry * s.Y[0]) / det;
          const v = (s.X[0] * ry - s.X[1] * rx) / det;
          s.apart = Math.hypot(u, v);
          if (s.apart > 0.5) {
            const swing = Math.atan2(way * v, way * u);
            const cos = Math.cos(swing);
            const sin = Math.sin(swing);
            const { X, Y } = s;
            s.X = [X[0] * cos + Y[0] * sin, X[1] * cos + Y[1] * sin, X[2] * cos + Y[2] * sin];
            s.Y = [Y[0] * cos - X[0] * sin, Y[1] * cos - X[1] * sin, Y[2] * cos - X[2] * sin];
          }
        } else {
          /* With the symbol nearly edge-on there is no saying where on it: only nearer or further. */
          const length = s.X[0] * s.X[0] + s.X[1] * s.X[1];
          if (length > EDGE_ON * EDGE_ON) s.apart = Math.max(0, (way * (rx * s.X[0] + ry * s.X[1])) / length);
        }
      }
      const half = (way * s.apart) / 2;
      s.mid = [still[0] + s.X[0] * half, still[1] + s.X[1] * half, still[2] + s.X[2] * half];
    };

    /** Set the depth so the third dot is as near the pointer as its line lets it be. */
    const raise = (s: Figure, to: Point) => {
      const most = TALLEST * CELL;
      const half = s.apart / 2;
      if (s.turned) {
        const length = s.Z[0] * s.Z[0] + s.Z[1] * s.Z[1];
        if (length < EDGE_ON * EDGE_ON) return;
        const base = see(s, 0, half, 0);
        const height = ((to.x - base[0]) * s.Z[0] + (to.y - base[1]) * s.Z[1]) / length;
        s.height = Math.max(-most, Math.min(most, height));
        return;
      }
      /* Not yet turned, the symbol tips as it goes, so the depth is found rather than read off. */
      const along = (to.x - s.mid[0]) * -s.dir.y * s.side + (to.y - s.mid[1]) * s.dir.x * s.side;
      const reach = (height: number) => {
        const tip = tipFor(s, height);
        return half * Math.cos(tip) + height * Math.sin(tip);
      };
      let low = -most;
      let high = most;
      for (let i = 0; i < 36; i += 1) {
        const middle = (low + high) / 2;
        if (reach(middle) < along) low = middle;
        else high = middle;
      }
      s.height = (low + high) / 2;
      settle(s);
    };

    const move = (event: PointerEvent) => {
      const p = at(event);
      pointer = p;
      if (!held) {
        const hit = under(p);
        canvas.style.cursor = !hit ? "" : event.altKey ? "copy" : event.shiftKey ? "move" : "grab";
        return;
      }
      const s = held.shape;
      const dx = p.x - lastAt.x;
      const dy = p.y - lastAt.y;
      const length = Math.hypot(dx, dy);
      dragged += length;
      if (held.kind === "move") {
        s.mid = [s.mid[0] + dx, s.mid[1] + dy, s.mid[2]];
      } else if (held.kind === "turn") {
        if (length > 0 && dragged > CLICK) {
          /* From here on it is as it was left: the symbol no longer tips itself to suit the depth. */
          s.turned = true;
          const angle = length / TURN;
          turn(s, [-dy / length, dx / length, 0], angle);
          s.spin = { x: dx / length, y: dy / length, rate: angle / Math.max(1, event.timeStamp - lastMove) };
        }
      } else if (held.kind === "c") {
        raise(s, { x: p.x - grip.x, y: p.y - grip.y });
      } else if (held.kind === "a" || held.kind === "b") {
        const to = { x: p.x - grip.x, y: p.y - grip.y };
        if (!s.turned) {
          to.x = Math.max(R - width / 2, Math.min(width / 2 - R, to.x));
          to.y = Math.max(R - tall / 2, Math.min(tall / 2 - R, to.y));
        }
        pull(s, held.kind, to);
      }
      lastAt = p;
      if (length > 0) lastMove = event.timeStamp;
    };

    /** Somewhere clear of the other figures, for a dot that was only clicked. */
    const clearing = (s: Figure): Point => {
      let best: Point = { x: 0, y: 0 };
      let room = -1;
      for (let i = 0; i < 28; i += 1) {
        const spot = { x: (Math.random() - 0.5) * width * 0.5, y: (Math.random() - 0.35) * tall * 0.45 };
        let nearest = Infinity;
        for (const other of figures) {
          if (other === s) continue;
          nearest = Math.min(nearest, Math.hypot(spot.x - other.mid[0], spot.y - other.mid[1]) - spanOf(other));
        }
        if (nearest > room) {
          room = nearest;
          best = spot;
        }
      }
      return best;
    };

    const lift = (event: PointerEvent) => {
      if (!held) return;
      const s = held.shape;
      /* A drag let go while still moving glides on. */
      if (held.kind === "turn" && (dragged <= CLICK || event.timeStamp - lastMove > 80 || reduce.matches)) s.spin.rate = 0;
      if (held.fromDock) {
        /* A dot only clicked goes out onto the page by itself. One let go before it has left the dock goes back in. */
        if (dragged <= CLICK) s.goal = clearing(s);
        else if (s.mid[0] < dockEdge + R) discard(s);
      }
      held = null;
      delete canvas.dataset.held;
      if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
      /* A finger lifted has left. */
      if (event.pointerType === "touch") pointer = null;
    };

    const leave = () => {
      if (!held) pointer = null;
    };

    /** Set a turned figure back to how it stood before it was turned. */
    const home = (s: Figure) => {
      if (!s.turned || s.weight) return;
      s.homing = true;
      s.spin.rate = 0;
    };

    const twice = (event: MouseEvent) => {
      const hit = under(at(event));
      if (hit) home(hit.shape);
    };

    const pressed = (event: KeyboardEvent) => {
      if (held) return;
      if (event.key === "Escape") figures.forEach(home);
      if ((event.key === "Backspace" || event.key === "Delete") && figures.length) {
        const s = figures[figures.length - 1];
        if (!s.single || figures.length > 1) discard(s);
      }
    };

    /** A dot is taken out of the dock: it is made under the pointer and comes along in the hand until it is let go. */
    const refill = (place: number) => {
      const timer = window.setTimeout(() => {
        timers.delete(timer);
        waiting[place] = deal();
        delete places[place].dataset.empty;
      }, REFILL);
      timers.add(timer);
    };
    const take = (place: number, event: PointerEvent) => {
      const sym = waiting[place];
      if (held || !sym) return;
      event.preventDefault();
      const p = at(event);
      const s = figure(sym, p.x, p.y);
      figures.push(s);
      waiting[place] = null;
      places[place].dataset.empty = "";
      refill(place);
      touched = true;
      pointer = p;
      hold(event, "move", s, p, true);
    };
    /** From the keyboard there is no dragging: the dot goes out by itself. */
    const send = (place: number) => {
      const sym = waiting[place];
      if (!sym) return;
      const box = places[place].getBoundingClientRect();
      const frame = canvas.getBoundingClientRect();
      const s = figure(sym, box.left + box.width / 2 - frame.left - width / 2, tall / 2 - (box.top + box.height / 2 - frame.top));
      figures.push(s);
      s.goal = clearing(s);
      waiting[place] = null;
      places[place].dataset.empty = "";
      refill(place);
      touched = true;
    };
    const takers = places.map((button, place) => {
      const onDown = (event: PointerEvent) => take(place, event);
      const onClick = (event: MouseEvent) => {
        if (event.detail === 0) send(place);
      };
      button.addEventListener("pointerdown", onDown);
      button.addEventListener("click", onClick);
      return () => {
        button.removeEventListener("pointerdown", onDown);
        button.removeEventListener("click", onClick);
      };
    });

    /** Whether a figure has come to rest on whole cells and a whole notch, with nothing still easing. */
    const still = (s: Figure) => {
      const cells = Math.round(spanOf(s) / CELL);
      return (
        Math.abs(s.apart - cells * CELL * Math.SQRT2) < 0.01 &&
        Math.abs(s.height - floorsOf(s) * CELL) < 0.01 &&
        !s.homing &&
        s.spin.rate === 0 &&
        !s.goal
      );
    };

    /** A figure's outline as it is seen, in convex pieces about the middle of the block. */
    const outline = (s: Figure): Float32Array[] => {
      const [right, up] = upright(s);
      const span = spanOf(s);
      const hx = (s.Z[0] * s.height) / 2;
      const hy = (s.Z[1] * s.height) / 2;
      return s.sym.pieces.map((piece) => {
        const points = new Float32Array(piece.length * 4);
        piece.forEach((v, i) => {
          const x = (right[0] * v.x + up[0] * v.y) * span;
          const y = (right[1] * v.x + up[1] * v.y) * span;
          points.set([x - hx, y - hy, x + hx, y + hy], i * 4);
        });
        return points;
      });
    };

    const embody = (s: Figure, fixed: boolean) => {
      if (!physics) return;
      const middle = see(s, 0, 0, s.height / 2);
      s.body = physics.body(fixed, middle[0], middle[1], outline(s));
      s.stood = { X: [...s.X], Y: [...s.Y], Z: [...s.Z], z: middle[2] };
    };

    /** Give every block the body it should have, move time on, and put the ones with weight where their bodies went. */
    const fall = (dt: number) => {
      if (!physics) return;
      for (const s of figures) {
        const block = !s.single && floorsOf(s) !== 0;
        const mine = held?.shape === s ? held.kind : null;
        if (s.weight) {
          if (!block) s.weight = false;
          else if (mine === "move") unbody(s);
          else if (!s.body) embody(s, false);
          continue;
        }
        /* Without weight it stays where it is put, and is something for the others to land on. */
        if (!block || (mine !== null && mine !== "move") || !still(s)) {
          unbody(s);
          continue;
        }
        const pose = [s.apart, s.height, ...s.X, ...s.Y].map((v) => v.toFixed(3)).join("|");
        if (s.body && s.bodyKey !== pose) unbody(s);
        if (!s.body) {
          embody(s, true);
          s.bodyKey = pose;
        } else {
          const middle = see(s, 0, 0, s.height / 2);
          s.body.setNextKinematicTranslation({ x: middle[0], y: middle[1] });
        }
      }
      const grabbed = held?.kind === "grab" ? held.shape : null;
      physics.step(dt / 1000, () => {
        if (grabbed?.body && pointer) physics?.drag(grabbed.body, grip, pointer);
      });
      for (const s of figures) {
        if (!s.weight || !s.body || !s.stood) continue;
        const where = s.body.translation();
        const angle = s.body.rotation();
        const axis: Vec = [0, 0, 1];
        s.X = about(s.stood.X, axis, angle);
        s.Y = about(s.stood.Y, axis, angle);
        s.Z = about(s.stood.Z, axis, angle);
        const half = s.height / 2;
        s.mid = [where.x - s.Z[0] * half, where.y - s.Z[1] * half, s.stood.z - s.Z[2] * half];
        s.turned = true;
      }
    };

    /** Everything about one figure that moves on its own, for one frame. */
    const step = (s: Figure, dt: number, k: number) => {
      const mine = held?.shape === s ? held.kind : null;
      s.pulse *= Math.exp(-dt / 140);

      if (!s.weight) {
        settle(s);

        if (s.goal && mine === null) {
          s.mid = [s.mid[0] + (s.goal.x - s.mid[0]) * k * 0.6, s.mid[1] + (s.goal.y - s.mid[1]) * k * 0.6, s.mid[2]];
          if (Math.hypot(s.goal.x - s.mid[0], s.goal.y - s.mid[1]) < 0.5) s.goal = null;
        }

        /* Left alone, whoever moved last is drawn to the nearest whole cell, or all the way back in, and a flat symbol to the nearest notch round. */
        if (!s.single && mine !== "a" && mine !== "b") {
          const cells = Math.round(spanOf(s) / CELL);
          const goal = cells < LEAST ? 0 : cells * CELL * Math.SQRT2;
          const next = Math.abs(goal - s.apart) < 0.05 ? goal : s.apart + (goal - s.apart) * k;
          const way = s.anchor === "a" ? 1 : -1;
          const fixed = see(s, (-way * s.apart) / 2, 0, 0);
          s.apart = next;
          if (!s.turned && goal > 0) {
            const angle = Math.atan2(s.dir.y, s.dir.x);
            const notch = Math.round(angle / NOTCH) * NOTCH;
            const to = Math.abs(notch - angle) < 0.0005 ? notch : angle + (notch - angle) * k;
            s.dir = { x: Math.cos(to), y: Math.sin(to) };
            settle(s);
          }
          const half = (way * next) / 2;
          s.mid = [fixed[0] + s.X[0] * half, fixed[1] + s.X[1] * half, fixed[2] + s.X[2] * half];
          if (goal === 0 && next < 0.5) {
            Object.assign(s, { single: true, apart: 0, height: 0, third: 0, turned: false, homing: false, mid: fixed });
            s.spin.rate = 0;
          }
        }

        const wanted = !s.single && spanOf(s) / CELL >= ROOM;
        s.third += ((wanted ? 1 : 0) - s.third) * k;
        if (mine === "c" && !wanted) held = null;
        if (mine !== "c" || !wanted) {
          const goal = wanted ? Math.round(s.height / CELL) * CELL : 0;
          s.height = Math.abs(goal - s.height) < 0.05 ? goal : s.height + (goal - s.height) * k;
        }

        /* The third keeps to the upper corner while the symbol is flat and has not been turned. */
        if (!s.turned && Math.abs(s.height) < 0.5 && mine !== "c" && s.dir.x * s.side < -0.2) s.side = -s.side;

        if (mine !== "turn" && s.spin.rate > 0) {
          turn(s, [-s.spin.y, s.spin.x, 0], s.spin.rate * dt);
          s.spin.rate *= Math.exp(-dt / GLIDE);
          if (s.spin.rate < 0.00004) s.spin.rate = 0;
        }
        if (s.homing) {
          /* The one turn that would put it back, and a share of it. */
          const [X, Y, Z] = rest(s);
          const m = (i: number, j: number) => X[i] * s.X[j] + Y[i] * s.Y[j] + Z[i] * s.Z[j];
          const angle = Math.acos(Math.max(-1, Math.min(1, (m(0, 0) + m(1, 1) + m(2, 2) - 1) / 2)));
          if (angle < 0.004) {
            s.homing = false;
            s.turned = false;
          } else {
            const axis: Vec = [m(2, 1) - m(1, 2), m(0, 2) - m(2, 0), m(1, 0) - m(0, 1)];
            const length = Math.hypot(...axis);
            turn(s, length < 0.00001 ? [0, 1, 0] : [axis[0] / length, axis[1] / length, axis[2] / length], angle * k);
          }
        }
        settle(s);
      }

      const half = s.apart / 2;
      s.a = see(s, -half, 0, 0);
      s.b = see(s, half, 0, 0);
      s.c = see(s, 0, half, s.height);

      /* The room it takes on the screen, dots and all. */
      const corners = [s.a, s.b, s.c, see(s, 0, -half, 0), see(s, 0, half, 0), see(s, -half, 0, s.height)];
      corners.push(see(s, half, 0, s.height), see(s, 0, -half, s.height));
      s.box = [
        Math.min(...corners.map((p) => p[0])) - R,
        Math.min(...corners.map((p) => p[1])) - R,
        Math.max(...corners.map((p) => p[0])) + R,
        Math.max(...corners.map((p) => p[1])) + R,
      ];

      /* A block's dots are only there while the pointer is on it or by it, and never while it has weight. Before there is a block, they always are. */
      const by =
        pointer !== null &&
        pointer.x >= s.box[0] - NEAR &&
        pointer.x <= s.box[2] + NEAR &&
        pointer.y >= s.box[1] - NEAR &&
        pointer.y <= s.box[3] + NEAR;
      if (!s.weight && (floorsOf(s) === 0 || mine !== null || by)) {
        s.away = 0;
        s.dots += (1 - s.dots) * (reduce.matches ? 1 : 1 - Math.exp(-dt / SHOW));
      } else {
        s.away += dt;
        if (s.away > LINGER || s.weight) s.dots += (0 - s.dots) * (reduce.matches ? 1 : 1 - Math.exp(-dt / FADE));
      }
    };

    /** Put a figure's meshes where the figure is. */
    const pose = (s: Figure) => {
      const span = spanOf(s);
      const visible = !s.single && span > 0.5;
      s.group.visible = visible;
      if (!visible) return;
      const depth = s.height / span;
      if (depth !== s.depthShown) {
        s.depthShown = depth;
        for (const d of s.drawn) {
          applyDepth(d.layer.template, d.position.array as Float32Array, d.normal.array as Float32Array, depth, d.layer.tier);
          d.position.needsUpdate = true;
          d.normal.needsUpdate = true;
          d.mesh.geometry.computeBoundingSphere();
          /* A drawing has no shadow. */
          d.mesh.castShadow = depth !== 0;
        }
      }
      if (s.skin !== s.skinShown) {
        s.skinShown = s.skin;
        for (const d of s.drawn) d.mesh.material = skins[s.skin].material(d.layer.slot, d.layer.color);
      }
      const [right, up] = upright(s);
      const k = span * (1 + 0.06 * s.pulse);
      /* However it is turned, its lowest corner is on the page: how far off the page it is changes nothing but its shadow. */
      const lowest = -(Math.abs(right[2]) + Math.abs(up[2])) * (span / 2) + Math.min(0, s.Z[2] * s.height);
      s.group.matrix.set(
        right[0] * k, up[0] * k, s.Z[0] * k, s.mid[0],
        right[1] * k, up[1] * k, s.Z[1] * k, s.mid[1],
        right[2] * k, up[2] * k, s.Z[2] * k, 1.5 - lowest,
        0, 0, 0, 1,
      );
      s.group.matrixWorldNeedsUpdate = true;
    };

    const dot = (p: Vec, radius: number) => {
      ctx.beginPath();
      ctx.arc(width / 2 + p[0], tall / 2 - p[1], radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    };

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(64, now - last);
      last = now;
      const k = reduce.matches ? 1 : 1 - Math.exp(-dt / SETTLE);
      TIME.value = now / 1000;
      /* The room swings slowly from side to side, so a block that is standing still still glints. */
      if (!reduce.matches) scene.environmentRotation.y = Math.sin(now / 5200) * 0.55;

      for (const s of [...figures]) step(s, dt, k);
      fall(dt);
      for (const s of figures) pose(s);
      renderer.render(scene, camera);

      ctx.clearRect(0, 0, width, tall);
      ctx.lineWidth = 1.5;
      for (const s of figures) {
        const alpha = Math.max(0, Math.min(1, s.dots));
        if (alpha < 0.01) continue;
        if (!s.single && floorsOf(s) === 0 && !s.turned && s.apart > 1) {
          /* The square the symbol is drawn in, while it is still only a drawing. */
          const half = s.apart / 2;
          const corners = [s.a, see(s, 0, half, 0), s.b, see(s, 0, -half, 0)];
          ctx.globalAlpha = alpha * 0.22;
          ctx.strokeStyle = INK;
          ctx.lineWidth = 1;
          ctx.beginPath();
          corners.forEach((p, i) => (i ? ctx.lineTo(width / 2 + p[0], tall / 2 - p[1]) : ctx.moveTo(width / 2 + p[0], tall / 2 - p[1])));
          ctx.closePath();
          ctx.stroke();
          ctx.lineWidth = 1.5;
        }
        ctx.globalAlpha = alpha;
        ctx.fillStyle = INK;
        ctx.strokeStyle = GROUND;
        /* Until anything has been touched, the one dot breathes, to say it can be. */
        dot(s.a, touched ? R : R * (1 + 0.08 * Math.sin(now / 520)));
        if (!s.single) dot(s.b, R);
        if (s.third > 0.01) dot(s.c, R * s.third);
      }
      ctx.globalAlpha = 1;

      /* The page reports on the figure in front. */
      const s = figures[figures.length - 1];
      const cells = s ? Math.round(spanOf(s) / CELL) : 0;
      const floors = s ? floorsOf(s) : 0;
      const stage = !s || s.single ? 1 : cells < LEAST ? 2 : floors === 0 ? 3 : s.weight ? 6 : s.turned ? 5 : 4;
      if (figures.some((f) => !f.single && floorsOf(f) !== 0)) made = true;
      const two = (value: number) => (value < 0 ? "-" : "") + String(Math.abs(value)).padStart(2, "0");
      const across = stage >= 3 ? two(cells) : "--";
      const deep = stage >= 3 ? two(floors) : "--";
      const skin = s && !s.single ? skins[s.skin].name : skins[0].name;
      const next = `${stage}|${across}|${deep}|${made}|${skin}|${s?.weight}`;
      if (next !== shown) {
        shown = next;
        root.dataset.stage = String(stage);
        if (made) root.dataset.made = "";
        else delete root.dataset.made;
        if (axes.length >= 3) {
          axes[0].textContent = across;
          axes[1].textContent = across;
          axes[2].textContent = deep;
        }
        skinName.textContent = skin;
        weightName.textContent = s?.weight ? "On" : "Off";
        weightButton.setAttribute("aria-pressed", s?.weight ? "true" : "false");
      }
    };

    /** The tools. Each acts on the figure in front, or with Shift on every one there is. */
    toolRef.current = (tool, all) => {
      const blocks = figures.filter((s) => !s.single && floorsOf(s) !== 0);
      const frontmost = figures[figures.length - 1];
      if (tool === "effects") {
        const target = frontmost && !frontmost.single ? frontmost : blocks[blocks.length - 1];
        if (!target) return;
        const next = (target.skin + 1) % skins.length;
        for (const s of all ? figures.filter((f) => !f.single) : [target]) {
          s.skin = next;
          s.pulse = 1;
        }
        return;
      }
      const target = frontmost && blocks.includes(frontmost) ? frontmost : blocks[blocks.length - 1];
      if (!target || !physics) return;
      const on = !target.weight;
      for (const s of all ? blocks : [target]) {
        if (s.weight === on) continue;
        unbody(s);
        s.weight = on;
        s.homing = false;
        s.spin.rate = 0;
        s.turned = true;
        s.pulse = 1;
      }
      front(target);
    };

    resetRef.current = () => {
      [...figures].forEach(discard);
      figures = [figure(deal(), 0, 0)];
      held = null;
      touched = false;
      made = false;
      delete canvas.dataset.held;
    };

    figures = [figure(deal(), 0, 0)];

    /* For looking the shapes over while working on them: every one laid out as a block, in one skin. */
    if (process.env.NODE_ENV !== "production") {
      (window as unknown as { __symbolbuilder?: unknown }).__symbolbuilder = {
        lay: (skin = 0, deep = 3, cells = 8) => {
          [...figures].forEach(discard);
          const columns = Math.ceil(Math.sqrt((shapes.length * width) / tall));
          const rows = Math.ceil(shapes.length / columns);
          shapes.forEach((sym, i) => {
            const x = ((i % columns) + 0.5) / columns - 0.5;
            const y = 0.5 - (Math.floor(i / columns) + 0.5) / rows;
            const s = figure(sym, x * width * 0.78, y * tall * 0.8);
            Object.assign(s, { single: false, apart: cells * CELL * Math.SQRT2, height: deep * CELL, third: 1, skin: skin < 0 ? i % skins.length : skin });
            figures.push(s);
          });
          touched = true;
        },
        names: () => shapes.map((sym) => `${sym.id}: ${sym.layers.length} layers, ${sym.pieces.length} pieces`),
      };
    }

    Physics.load().then(
      (loaded) => {
        if (gone) {
          loaded.dispose();
          return;
        }
        physics = loaded;
        size();
      },
      () => {
        /* Without it there is no weight; everything else still works. */
      },
    );

    const watcher = new ResizeObserver(size);
    watcher.observe(canvas);
    size();
    canvas.addEventListener("pointerdown", down);
    canvas.addEventListener("pointermove", move);
    canvas.addEventListener("pointerup", lift);
    canvas.addEventListener("pointercancel", lift);
    canvas.addEventListener("pointerleave", leave);
    canvas.addEventListener("dblclick", twice);
    window.addEventListener("keydown", pressed);
    raf = requestAnimationFrame(frame);

    return () => {
      gone = true;
      cancelAnimationFrame(raf);
      watcher.disconnect();
      timers.forEach((timer) => window.clearTimeout(timer));
      takers.forEach((off) => off());
      canvas.removeEventListener("pointerdown", down);
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerup", lift);
      canvas.removeEventListener("pointercancel", lift);
      canvas.removeEventListener("pointerleave", leave);
      canvas.removeEventListener("dblclick", twice);
      window.removeEventListener("keydown", pressed);
      [...figures].forEach(discard);
      physics?.dispose();
      physics = null;
      scene.environment?.dispose();
      renderer.dispose();
    };
  }, []);

  return (
    <main className="sb" data-stage="1" ref={rootRef}>
      <canvas
        className="sb-scene"
        role="img"
        aria-label="A dot that pulls apart into a symbol, which a third dot pulls out into a block."
      />
      <canvas className="sb-dots" aria-hidden="true" />

      <header className="sb-top">
        <div className="sb-lead">
          <h1 className="sb-name">
            <span className="sb-mark" aria-hidden="true" />
            Symbol builder
          </h1>
          <div className="sb-stages" aria-live="polite">
            {STAGES.map((line, index) => (
              <p key={index} className="sb-stage" data-for={index + 1}>
                {line}
              </p>
            ))}
          </div>
        </div>

        <aside className="sb-edge">
          <dl className="sb-axes" aria-label="Size of the figure, in cells">
            {["X", "Y", "Z"].map((axis) => (
              <div key={axis}>
                <dt>{axis}</dt>
                <dd data-axis={axis}>--</dd>
              </div>
            ))}
          </dl>
          <dl className="sb-keys" aria-label="Controls">
            {KEYS.map(([keys, does]) => (
              <div key={does}>
                <dt>{keys}</dt>
                <dd>{does}</dd>
              </div>
            ))}
          </dl>
          <button className="sb-reset" type="button" onClick={() => resetRef.current()}>
            Start over
          </button>
        </aside>
      </header>

      {/* Down the left edge: dots, each a shape nobody has seen yet. */}
      <div className="sb-dock" role="group" aria-label="Dock">
        {Array.from({ length: PLACES }, (_, index) => (
          <button key={index} className="sb-place" type="button" aria-label="Take a dot" />
        ))}
      </div>

      {/* Once there is a block: what it is made of, and whether it falls. */}
      <div className="sb-tools" role="group" aria-label="Block">
        <button className="sb-tool" type="button" data-tool="effects" onClick={(event) => toolRef.current("effects", event.shiftKey)}>
          <span>Effects</span>
          <span className="sb-says" data-says="skin">
            Ink
          </span>
        </button>
        <button
          className="sb-tool"
          type="button"
          data-tool="weight"
          aria-pressed="false"
          onClick={(event) => toolRef.current("weight", event.shiftKey)}
        >
          <span>Weight</span>
          <span className="sb-says" data-says="weight">
            Off
          </span>
        </button>
        <p className="sb-note">Shift + click for every block</p>
      </div>
    </main>
  );
}
