"use client";

import { useEffect, useRef, type ReactNode } from "react";
import * as THREE from "three";
import {
  Buffers,
  ball,
  chipped,
  chords,
  cloud as cloudOf,
  clouds,
  eve,
  fill,
  insideOutlines,
  leaf,
  half,
  men,
  packed,
  peak,
  probes,
  rebar,
  slabs,
  symbols,
  walled,
  wire,
  type SymbolDef,
  type SymbolLayer,
} from "./geometry";
import * as lab from "./labyrinth";
import { act, bars, bitten, bounds, copy, resume, seed, still, type Edge, type Plan } from "./maze";
import { Physics, STEP, type Body } from "./physics";
import { SKETCHES, type Nature as Bent } from "./shapes";
import { SUN, TIME, makeEnvironment, makeSkins } from "./skins";
import "./symbolbuilder.css";

/**
 * A dot is taken from the dock, where each waits as the shape it will be, and
 * pulled apart into two. The square that has the line between them as its
 * diagonal is where the symbol is drawn. A third dot then comes to the
 * square's upper corner and pulls the symbol out into a block, toward the
 * viewer or away. Some symbols do not come out straight: they have a form of
 * their own, and at certain depths it is finished, and the pull settles there.
 *
 * The room between the dots is shaded and ruled, a box of it once there is
 * depth, so that what is being pulled is the room and the symbol is what is in
 * it.
 *
 * A block can be turned in the hand, and stays how it was left. Its dots still
 * work from any angle. Shift and a drag moves a figure, Option and a drag pulls
 * a copy off it. A drag that starts on the empty page draws a band, and what it
 * crosses is picked: picked figures move together, and can be merged into one.
 *
 * Once there is a symbol there are more things to give it. Effects changes
 * what it is made of. Weight lets go of a block: it falls to the bottom of the
 * window and knocks against whatever is in its way, and from then on it is
 * only thrown about, not shaped, until the weight is taken off again. Animate
 * wakes a figure up, and what it does then is in its shape. There are nine
 * shapes, a garden of them, and each has a nature, and what it does it does
 * itself: nothing is drawn beside it to stand for it. The spheres drop out of
 * their pack one by one and bounce, the scribble is a snake that goes on
 * drawing itself across the page, the sprig grows on by its own pairs of
 * leaves and forks, the man's head goes up like a balloon and his body lies
 * at the foot of the page like its anchor, with a thread between them, the
 * rows grow along the lines they lie on, off one edge of the window and on
 * again at the other, and rarely bend, the clouds go up, each in a wind of
 * its own, and the wings fly about in no hurry, near and far, and sit on
 * things until those are moved. Two are from the draft before this one, as
 * they were there: the dart is a ship that flies, flocks and shoots, and the
 * maze's rows are made one wall, whose end is run out across the page and
 * turns. (The arch and the sun are kept, and not
 * shown: what they do is still here.) A row of
 * butterflies or of spheres wakes as so many, each with a will of its own. A
 * figure made of several does all that they do: a tree merged with a
 * butterfly grows as it flies.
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
/** How many cells across a figure is brought down to when it is told to calm down. */
const CALM = 8;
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
/** The most a block deepens, in pixels, for each pixel its third dot is pulled. */
const DEEPEN = 2.2;
/** Left alone, a flat symbol turns to the nearest of these, in radians: upright is one of them. */
const NOTCH = Math.PI / 12;
/** A depth that would rest this near to where a form is finished rests there instead. */
const MAGNET = CELL;
/** How long a place in the dock that has just been emptied takes to fill. */
const REFILL = 650;
/** Set out with all the rest, how much of its square of the page a symbol takes up, how many cells across it may be, and the most its square may be. */
const SHARE = 0.46;
const SET_LEAST = 4;
const SET_MOST = 9;
const SET_PITCH = 260;
/** How many steps back can be taken. */
const MEMORY = 80;
/** The room between the dots is ruled every this many cells. */
const RULE = 2;
/** The space kept between one of a form and the next, as a share of how deep one is: to begin with, and at most. */
const SPACE = 0.5;
const SPACE_MOST = 2;
/** How long the run of the knob that sets it is, how far in from the corner it starts, and how big the knob is, in pixels. */
const RUN = 72;
const RUN_IN = 18;
const KNOB = 5.5;
/** A saw's turning, in radians a second. */
const SAW = 9;
/**
 * What a saw takes at a bite: squares this many pixels a side, or bigger, so
 * that the biggest sketch it is biting is about so many of them across. Then
 * how many it takes at once, how many milliseconds there are between bites,
 * how long a square that has come off takes to go, and how many of those there
 * can be at a time.
 */
const GRAIN = CELL / 2;
const ACROSS = 16;
const BITE = 1;
const CHEW = 70;
const CRUMB = 620;
const CRUMBS = 240;
/** How long a saw that has been at something keeps off before it will settle to another, in milliseconds. */
const AWAY = 1100;
/** Where in a square of that grid to look for something to bite. */
const LOOKS = [-0.34, 0, 0.34];
/**
 * A sprig grows by its own pairs of leaves. How long it is from one pair to
 * the next, in milliseconds; how many pairs a shoot puts out before it rests;
 * how many it is, at the least, between one fork and the next; how many
 * shoots one figure may have; how many pairs one that goes about puts out;
 * and how many parts a figure may come to have.
 */
const SPROUT = 340;
const PAIRS = 30;
const FORK = 5;
const SHOOTS = 6;
const ROVING = 5;
const CROWD = 120;
/**
 * A ship off the page. Above it, it is nearer and so bigger: by this much in the
 * end, and most of that by this height. Behind it, it is further and smaller, by
 * this much when it is this far down, which is all the way. Then how much room
 * it leaves over what it flies above, and how many seconds on it looks for what
 * is in its way.
 */
const LOOM = 0.8;
const LOOM_BY = 300;
const SHRINK = 0.44;
const SINK = 140;
const CLEAR = 24;
const AHEAD = 0.95;
/** However much is piled up under it, a ship goes no further off the page than this. */
const RISE_MOST = 900;

/** Ships keep company with those this near, and no nearer than this to any of them. */
const FLOCK = 360;
const KEEP = 95;
/** A ship's shot: how fast it goes, in pixels a second, how far off a ship will shoot at something, and how long a shot lasts. */
/* How a ship goes: how hard it burns along its nose in a dart and between darts, how fast it comes about, and how hard anything across its nose is stopped. */
const DART = 1750;
const CRUISE = 420;
const TACK = 13;
const KEEL = 9;
/* A ship that is awake is a shard: this much smaller, this much longer along its nose and this much thinner across it, and about this long, in milliseconds, in becoming one. */
const SCOUT = 0.56;
const LEAD = 2.1;
const LEAN = 0.62;
const SHARDS = 320;
/* How far off a scout notices something, how near it gets to it before it breaks away, and how far apart the shots of a burst are, in milliseconds. */
const SIGHT = 900;
const CLOSE = 110;
const RATTLE = 64;
const BOLT = 1100;
const RANGE = 560;
const BOLT_LIFE = 900;
/** A line that is alive: how fast its end goes, in pixels a second, how far that is between one point of the line and the next, how many times the width and height of the page together it gets to be before its other end starts to follow, and how far it goes, in pixels for each radian of the swell, between being as far off the page as it stood and being down on it. */
const SLITHER = 205;
const WIRE_STEP = 5;
const WIRE_LONG = 1.6;
const WIRE_SWELL = 90;
/**
 * What goes down into the page: how much of its square its mouth is, how many
 * milliseconds there are between the times it takes a piece of what lies
 * over it, and how many squares it takes at once. Then how many mouths away
 * it draws things in from and how hard, how long a thing takes to go down
 * it, and how long each of its steps takes to get to the place of the next.
 */
const MOUTH = 0.36;
const GULP = 90;
const GULPS = 3;
const DRAW = 2.6;
const DRAW_IN = 2600;
const SWALLOW = 430;
const STAIR = 1500;
/** A man: how long his other half takes to come round out of him, and their young to come out of the two of them, in milliseconds; how big one of the young is beside them when it leaves; how fast it goes off, in pixels a second; and how many of them all there may be on the page. */
const PAIRING = 1900;
const BEARING = 1600;
const YOUNG = 0.5;
const TODDLE = 70;
const PEOPLE = 14;
/** A territory: how many mountains it comes to, how long it is from one to the next and how long each takes to rise, in milliseconds. One, since the sun was given its orbit: a mountain is no longer joined by others, though how they were is all still here. */
const TERRITORY = 1;
const CLAIM = 1400;
const UPLIFT = 2800;
/** A cloud's pace, in pixels a second, and a butterfly's wingbeat, in milliseconds a radian. */
const DRIFT = 15;
const WINGBEAT = 128;
/** A ball comes off what it hits with this share of its speed. Then how many balls one figure comes apart into at most, and how long there is between one dropping out and the next, in milliseconds. */
const BOUNCE = 0.84;
const BALLS_MOST = 48;
const DROP = 230;
/* A ball that is thrown: how long it is swung back for and how long it hangs there, in milliseconds, how far back it is swung, and how fast it is let go, in pixels a second. A bubble: how far off the page it floats, and how fast it goes up at its fastest. */
const WIND = 480;
const HANG = 110;
const SWING = 72;
const THROW = 1850;
const LIGHT = 46;
const WAFT = 100;

const INK = "#0b0b0b";
const GROUND = "#ffffff";
/** What is picked is lined in this, and so is whatever picks. */
const PICK = "#ff2338";
/** The three dots, told apart by colour: the one that stays, the one that comes away from it, and the one that gives it depth. The readout's X, Y and Z are in the same three. */
const DOT_X = INK;
const DOT_Y = PICK;
const DOT_Z = "#12b55a";
/** What a ship shoots: the colour of its own bright side. */
const SHOT = "#6b6bc7";

/** What each shape does when it is woken: every one has a nature. A figure with none of them only breathes. */
type Nature = Bent | "awake";
const NATURES: Record<string, Bent> = Object.fromEntries(SKETCHES.map((sketch) => [sketch.id, sketch.nature]));
const NATURE_NAMES: Record<Nature, string> = {
  saw: "Saw",
  ship: "Flight",
  ball: "Bounce",
  snake: "Snake",
  void: "Void",
  vine: "Vine",
  maze: "Wall",
  stair: "Stair",
  man: "Balloon",
  cloud: "Cloud",
  peak: "Orbit",
  awake: "Awake",
};
/** A butterfly: how much smaller it is when it is as far off as it goes, how far off it is when it sits on something, how high it flies when it is right here, and how far what it sits on may move under it in a step before it is off. */
const FARTHEST = 0.87;
const PERCHED = 0.7;
const NEARBY = 170;
const STARTLE = 2.4;

/** How long a row of the wall is let get, in times the window is across the way it lies. And how far off the page, in pixels, the furthest length of an awake wall may be for the way the wall leans. */
const RUN_LONG = 0.92;
const LEVEL = 15;
/** A cloud: how fast it goes up, in pixels a second, and how hard its own wind blows it across. A sun: how long it takes to go once round its mountain, in milliseconds, how bright its light is, and how far over itself that light is hung. */
const ASCENT = 10;
const WINDY = 17;
/** A man's head is a balloon and his body its anchor: how hard the one goes up and the other down, in pixels a second, a second, how long the thread between them is, in times the man is across, and how far off the page the balloon floats. */
const BUOYANT = 190;
const HEAVY = 1500;
const THREAD = 3.1;
const ALOFT = 34;
const SUN_ROUND = 16000;
const SUN_POWER = 2600;
const SUN_HUNG = 150;

/**
 * What a wall is being built to. There are two kinds: rows that grow the way they lie (maze.ts), and the one wall
 * of the draft before this, which is run out by its end and turns (labyrinth.ts). Which it is, is in the plan.
 */
type Run = Plan | lab.Plan;
const single = (plan: Run): plan is lab.Plan => "nodes" in plan;

/** The ways there are of getting about. A figure goes by the first of these that any part of it has, and does everything else its parts do besides. */
const GAITS: Bent[] = ["saw", "ship", "ball"];
const EVERY: Bent[] = [...GAITS, "void", "snake", "vine", "maze", "stair", "man", "cloud", "peak"];
/** The ones that fly in no hurry: they do not become shards, and they shoot at nothing. */
const GENTLE = new Set(SKETCHES.filter((sketch) => sketch.calm).map((sketch) => sketch.id));
/** Which way a shape's nose points, in its square, if it goes nose first. */
const NOSES: Record<string, [number, number]> = Object.fromEntries(
  SKETCHES.filter((sketch) => sketch.nose).map((sketch) => [sketch.id, sketch.nose as [number, number]]),
);

/** The room between the dots: its sides, shaded, and ruled a cell apart from the dot that is holding still. */
const CAGE_VERTEX = `
uniform vec2 uZ;
varying vec3 vAt;
varying vec3 vFace;
void main() {
	vAt = vec3( position.xy, mix( uZ.x, uZ.y, position.z + 0.5 ) );
	vFace = normal;
	gl_Position = projectionMatrix * modelViewMatrix * vec4( vAt, 1.0 );
}`;
const CAGE_FRAGMENT = `
uniform vec2 uFrom;
uniform float uPer;
uniform float uAlpha;
uniform float uTint;
uniform float uRule;
uniform vec3 uInk;
varying vec3 vAt;
varying vec3 vFace;
void main() {
	vec3 q = ( vAt - vec3( uFrom, 0.0 ) ) * uPer;
	vec3 w = max( fwidth( q ), vec3( 0.00001 ) );
	vec3 d = abs( fract( q - 0.5 ) - 0.5 ) / w;
	vec3 on = ( 1.0 - smoothstep( 0.4, 1.2, d ) ) * ( 1.0 - smoothstep( 0.22, 0.6, w ) );
	vec3 across = 1.0 - abs( vFace );
	float line = max( on.x * across.x, max( on.y * across.y, on.z * across.z ) );
	gl_FragColor = vec4( uInk, uAlpha * ( uTint + uRule * line ) );
}`;

/* The line round what is picked: wherever on the page is just off the sheet the picked are drawn on, and not on it. */
const RIM_VERTEX = `
varying vec2 vUv;
void main() {
	vUv = uv;
	gl_Position = vec4( position.xy, 0.0, 1.0 );
}`;
const RIM_FRAGMENT = `
uniform sampler2D uSheet;
uniform vec2 uTexel;
uniform float uWide;
uniform vec3 uInk;
varying vec2 vUv;
void main() {
	float inside = texture2D( uSheet, vUv ).r;
	float around = 0.0;
	for ( int i = 0; i < 16; i ++ ) {
		float a = float( i ) * 0.39269908;
		vec2 d = vec2( cos( a ), sin( a ) ) * uTexel * uWide;
		around = max( around, texture2D( uSheet, vUv + d ).r );
		if ( i - ( i / 2 ) * 2 == 0 ) around = max( around, texture2D( uSheet, vUv + d * 0.5 ).r );
	}
	float alpha = around * ( 1.0 - inside );
	if ( alpha < 0.004 ) discard;
	gl_FragColor = vec4( uInk, alpha );
}`;
/** The layer the picked are on, besides the one everything is on. */
const PICKED = 1;
/** How wide the line round them is, in pixels. */
const RIM = 3;

type Point = { x: number; y: number };
type Vec = [number, number, number];
type Dot = "a" | "b" | "c";
type Hold = "a" | "b" | "c" | "turn" | "move" | "grab" | "gap";
type Act = "effects" | "weight" | "animate" | "merge" | "undo" | "reset" | "every" | "trash";

/**
 * One sketch in a figure. A figure fresh from the dock has one, filling its
 * square; a merged one has every part of everything that went into it.
 */
type Part = {
  sym: SymbolDef;
  /** Where its own square is in the figure's: which way its right, its up and its depth go, and where its middle is, in sides of the figure's square. */
  m: number[];
  /** How deep it is, as a share of the figure's depth. */
  deep: number;
  /** How many layers of other parts it lies on. */
  lift: number;
  skin: number;
  /** The space between one of its form and the next, as a share of how deep one is. */
  gap: number;
};

/**
 * A shoot: the growing end of a sprig. `m` is where the last pair of leaves
 * it put out is, placed in the figure's square as a part is. The next comes
 * out of the top of that, as far on as the pairs of the sprig are apart, and
 * turned a little.
 */
type Vine = {
  m: number[];
  /** Where in its winding it began, and how hard it is bearing off from where it last forked. */
  curl: number;
  lean: number;
  /** How long until its next pair, in milliseconds. */
  due: number;
  /** How many pairs it has put out, how many it will have when it next rests, and how many more it is until it forks. */
  made: number;
  most: number;
  fork: number;
  /** Which side its next fork leaves on. */
  side: number;
  /** How slow it is beside the first shoot, and how deep a pair of it is for its size. */
  slow: number;
  deep: number;
  /** How many layers its pairs lie on: one of them on that many, the next on one more, and so by turns. */
  lift: number;
};

/** A part still opening: the part, where and how deep it will be when it has, and how far it has got. One with a `from` grows out of that place, and the rest from their own middles. */
type Opening = { part: Part; m: number[]; deep: number; t: number; from?: Vec };

/** A square a saw has taken off something, on its way to nothing. One that is not falling is going down a hole. */
type Crumb = {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  size: number;
  thick: number;
  born: number;
  life: number;
  axis: THREE.Vector3;
  rate: number;
  falls: boolean;
};

/**
 * A line that is alive, as whoever is moving it has it. The line, how far
 * off its plane each point of it is and where pieces have been taken out of
 * it are the very ones it is drawn from, and the last point is the end that
 * leads. Then which way that end is heading
 * in the line's own square, where in its winding it began, how far it has
 * gone in pixels, how long it is and how long the piece between its last two
 * points is in sides of its square, how much of a loop it still has to turn
 * and how far on it turns the next, somewhere on the page it is making for
 * if it has strayed, whether any of it is off its plane, how far off it
 * the highest of it stood and where in its swell its end began, and how far
 * it had gone when what there is of it to knock against was last worked out
 * and when its figure's square was last made to fit it.
 */
type Wire = {
  path: Point[];
  rise: number[];
  breaks: boolean[];
  heading: number;
  curl: number;
  gone: number;
  long: number;
  seg: number;
  loop: number;
  loopAt: number;
  to: Point | null;
  up: boolean;
  high: number;
  swell: number;
  told: number;
  fitted: number;
  verve: number;
  /** What it is doodling, if it is: the places on the page its end has still to go to, in turn. Then how far it has to have gone before it next begins one, how many it has done, and how much longer than it would be it is being let get, in pixels, so that what it drew is there to be seen. */
  pen: Point[];
  doodleAt: number;
  drew: number;
  spare: number;
};
/** A ship's shot, on its way. */
type Bolt = { x: number; y: number; vx: number; vy: number; born: number; from: Figure };
/** Something going off: a ring that opens and is gone. */
type Blast = { x: number; y: number; born: number; size: number };

/** A breath of the smoke that goes up from an orb: where it left it and when, how fast it goes up and across, how long it lasts, how big it gets, and where in its swaying it began. */
type Puff = { x: number; y: number; vx: number; vy: number; born: number; life: number; size: number; sway: number };
/** How many breaths of smoke there are at once at the most, and how far the orb has left the last one behind, in pixels, when it gives off the next. */
const PUFFS = 640;
const CENSE = 3.4;

/** How a ship gets past what is in its way. */
type Dodge = "round" | "over" | "under";

/**
 * What something that steers itself has in mind: where its nose was when its
 * body was made, where it is making for and until when, and where it has been.
 * A ship also has how far off the page it is (up towards the viewer, or below
 * nought down behind the page), how it is getting past whatever is in its way
 * and on which side, what it did the last time, and where in its drifting
 * nearer and further off it began. Each has a pace of its own, so that no two
 * go about alike, and a saw has when it last took a bite, how long it is
 * `keen` to stay at what it is biting, and what it is after. Then when it
 * next shoots, if it does. A ball is one of three things, and has what is at
 * the end of the type to say which.
 */
type Mind = {
  nose: number;
  aim: number;
  until: number;
  /** Until when a ship is in a dart. */
  dash: number;
  /**
   * What a ship in the air is doing: looking about, or at something it has
   * noticed. What that is, and what it was at last, so that it does not go
   * straight back to it; when it will have had enough; what it is up to
   * meanwhile, and until when; and how many shots of a burst it has left.
   */
  mood: "scout" | "hunt";
  mark: Figure | null;
  seen: Figure | null;
  bored: number;
  act: "stare" | "run" | "peel" | "stand";
  pass: number;
  burst: number;
  /** How many shots it has fired in all. */
  shots: number;
  way: number;
  stuck: number;
  trail: (Point & { k: number })[];
  rise: number;
  dodge: Dodge | null;
  side: number;
  last: Dodge;
  swell: number;
  verve: number;
  /**
   * For a butterfly: how far off it is, from right here to as far as it goes, which is how small it is; how far off
   * it is making for, and until when. Where on what it has noticed it means to sit: how far along that thing's depth,
   * and how far from the middle of it. Whether it is sitting there, and where that place was the last time it looked.
   */
  far: number;
  farTo: number;
  farAt: number;
  perch: { u: number; x: number; y: number } | null;
  sat: boolean;
  was: Point | null;
  bit: number;
  keen: number;
  prey: Figure | null;
  shot: number;
  /**
   * What a ball is being: a bouncy ball, heavy; a bouncy ball that someone has
   * hold of and is swinging back to throw; or a bubble, going up. Which of the
   * other two it is next, when it is ready to be, and when it stops waiting for
   * a hand that has not come. For one being thrown:
   * since when, where it was picked up, where it is swung back to, and how
   * fast it is let go.
   */
  bob: "heavy" | "wind" | "bubble";
  next: "throw" | "bubble";
  turn: number;
  tired: number;
  since: number;
  from: Point;
  back: Point;
  fling: Point;
};

/**
 * Something a ship has to keep clear of, as it is seen: a line down the middle
 * of its depth and how far out from that it reaches, how fast it is going, and
 * how far off the page its underside and its top are.
 */
type Thing = { s: Figure; ax: number; ay: number; bx: number; by: number; r: number; vx: number; vy: number; floor: number; roof: number; flies: boolean };

type Drawn = {
  part: Part;
  layer: SymbolLayer;
  mesh: THREE.Mesh;
  /** For an arch: its outline, unseen, drawn to mark where its stair may show. And whether it is a stair just now. */
  mask: THREE.Mesh | null;
  sunk: boolean;
  buffers: Buffers;
  /** The arrays the mesh was last made on: when the buffers outgrow them, it is made again. */
  position: Float32Array | null;
  index: Uint32Array | null;
  depth: number;
  skin: number;
  gap: number;
  /** How far along its steps were when it was last drawn, if it is a stair. */
  flow: number;
};

type Cage = { group: THREE.Group; back: THREE.ShaderMaterial; front: THREE.ShaderMaterial };

/**
 * One figure, measured from the middle of the window with y going up. The two
 * dots are on its X, half of `apart` either side of `mid`; the square's other
 * corners are on its Y; its depth is along its Z. Until it has been turned by
 * hand those three are worked out from `dir` and the depth, which tips the
 * symbol back as it deepens. Once it has, they are simply kept.
 */
type Figure = {
  parts: Part[];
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
  /** Told to calm down: how far apart its dots are to come in to, and how deep it is to be then. */
  calm: { apart: number; height: number; grow?: boolean } | null;
  X: Vec;
  Y: Vec;
  Z: Vec;
  third: number;
  dots: number;
  away: number;
  spin: { x: number; y: number; rate: number };
  /** Where it is making its own way to, after a click in the dock. */
  goal: Point | null;
  weight: boolean;
  /** Picked: the tools act on it, and it moves with whatever else is. */
  picked: boolean;
  /** How lit its room is for being picked, and how much of it shows for the pointer being on it. */
  glow: number;
  room: number;
  /** How far a ship has got in becoming a shard, and which way on the page its nose is. */
  shard: number;
  lead: number;
  /** Woken: it does whatever is in its nature. */
  alive: boolean;
  /** One that came of another: its dots keep out of sight until the pointer is on it. */
  quiet: boolean;
  /** Until when it stays just where it is, if it is one of several that are let go one after another. */
  wait: number;
  /** An arch has it: where it is going down, and how far gone it is. */
  gulp: { x: number; y: number; t: number } | null;
  mind: Mind | null;
  /** Its growing ends, if it is a sprig, and whatever of it is still opening. */
  vines: Vine[];
  opening: Opening[];
  /** The speed it is sent off with when its body is next made. */
  kick: Point | null;
  /** Come to rest, with nothing still easing. */
  eased: boolean;
  /** What its form is, if it is just as deep as makes it one. */
  done: string | null;
  body: Body | null;
  bodyKey: string;
  /** Counts up whenever what it is made of changes, so that a body made of how it was is made again. */
  rev: number;
  /** How it stood when its body was made: the body only ever turns it about the line of sight from there. */
  stood: { X: Vec; Y: Vec; Z: Vec; z: number } | null;
  pulse: number;
  a: Vec;
  b: Vec;
  c: Vec;
  box: [number, number, number, number];
  /** What the sketch calls right and up, and how far along its depth its room runs, in sides of its square. */
  right: Vec;
  up: Vec;
  low: number;
  high: number;
  /** How far off the page its underside and its top are. */
  floor: number;
  roof: number;
  group: THREE.Group;
  cage: Cage;
  drawn: Drawn[];
  /** The group each part's meshes are in, which places it. */
  holders: Map<Part, THREE.Group>;
};

/** Everything about a figure that is worth keeping, to put it back as it was. */
type Kept = {
  parts: Part[];
  mid: Vec;
  dir: Point;
  side: number;
  apart: number;
  height: number;
  single: boolean;
  anchor: "a" | "b";
  turned: boolean;
  X: Vec;
  Y: Vec;
  Z: Vec;
  third: number;
  weight: boolean;
  picked: boolean;
  alive: boolean;
  quiet: boolean;
  vines: Vine[];
};

const vec = (v: Vec): Vec => [v[0], v[1], v[2]];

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

/** A part that fills its figure's square. */
const WHOLE = [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0];

/** Where a point of a part is in its figure's square. */
const within = (m: number[], x: number, y: number, z: number): Vec => [
  m[0] * x + m[3] * y + m[6] * z + m[9],
  m[1] * x + m[4] * y + m[7] * z + m[10],
  m[2] * x + m[5] * y + m[8] * z + m[11],
];

/** How big a part's square is, in sides of its figure's. */
const scaleOf = (m: number[]) => Math.hypot(m[0], m[1], m[2]);

/** One placing after another: a part's in its figure, and then that figure's in a larger one. */
function compose(outer: number[], inner: number[]): number[] {
  const out: number[] = [];
  for (let i = 0; i < 12; i += 3) {
    const x = inner[i];
    const y = inner[i + 1];
    const z = inner[i + 2];
    out.push(
      outer[0] * x + outer[3] * y + outer[6] * z + (i === 9 ? outer[9] : 0),
      outer[1] * x + outer[4] * y + outer[7] * z + (i === 9 ? outer[10] : 0),
      outer[2] * x + outer[5] * y + outer[8] * z + (i === 9 ? outer[11] : 0),
    );
  }
  return out;
}

const spanOf = (s: Figure) => s.apart / Math.SQRT2;
const floorsOf = (s: Figure) => Math.round(s.height / CELL);
/** How far back the symbol is tipped when the block is this deep. */
const tipFor = (s: Figure, height: number) => {
  const span = spanOf(s);
  return span > 0 ? TIP * Math.min(1, Math.abs(height) / span) : 0;
};

/** How deep one of a figure's parts is, in sides of the part's own square. */
const depthOf = (s: Figure, part: Part) => {
  const span = spanOf(s) * scaleOf(part.m);
  return span > 0 ? (part.deep * s.height) / span : 0;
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

/** What the sketch calls right and up, from the line between the two dots and the way the depth goes: the dots are its top left and bottom right. */
function uprightOf(X: Vec, Z: Vec): [Vec, Vec] {
  const p: Vec = [Z[1] * X[2] - Z[2] * X[1], Z[2] * X[0] - Z[0] * X[2], Z[0] * X[1] - Z[1] * X[0]];
  const k = Math.SQRT1_2;
  return [
    [(X[0] + p[0]) * k, (X[1] + p[1]) * k, (X[2] + p[2]) * k],
    [(p[0] - X[0]) * k, (p[1] - X[1]) * k, (p[2] - X[2]) * k],
  ];
}

/** How much room one of a figure's parts takes along its depth, in sides of its own square: what goes down into the page takes none. */
const standOf = (s: Figure, part: Part) => (part.sym.sunk ? 0 : depthOf(s, part));

/** Whether a figure is a block: something with depth that stands on the page. */
const blockOf = (s: Figure) => !s.single && floorsOf(s) !== 0 && s.parts.some((part) => !part.sym.sunk);

/**
 * The room a figure's parts take along its depth, in sides of its square, and
 * how far its lowest and its highest corners are below and above the middle of
 * its square, in pixels.
 */
function extent(s: Figure, right: Vec, up: Vec) {
  const span = spanOf(s);
  let low = 0;
  let high = 0;
  let lowest = Infinity;
  let highest = -Infinity;
  for (const part of s.parts) {
    const depth = standOf(s, part);
    for (let i = 0; i < 8; i += 1) {
      const p = within(part.m, i & 1 ? 0.5 : -0.5, i & 2 ? 0.5 : -0.5, i & 4 ? depth : 0);
      low = Math.min(low, p[2]);
      high = Math.max(high, p[2]);
      const z = (right[2] * p[0] + up[2] * p[1] + s.Z[2] * p[2]) * span;
      lowest = Math.min(lowest, z);
      highest = Math.max(highest, z);
    }
  }
  return { low, high, lowest: Number.isFinite(lowest) ? lowest : 0, highest: Number.isFinite(highest) ? highest : 0 };
}

/** How deep one of a part's form is, in pixels of its figure's depth: nought if it has none. */
function unitOf(s: Figure, part: Part) {
  if (!part.sym.form || part.deep === 0 || !part.sym.finishes.length) return 0;
  return Math.abs((part.sym.finishes[0].step * scaleOf(part.m) * spanOf(s)) / part.deep);
}

/** The depth nearest to `height` at which one of a figure's parts is finished, with however many of its form that takes, and what it is called then. */
function finish(s: Figure, height: number): { at: number; name: string } | null {
  let best: { at: number; name: string } | null = null;
  for (const part of s.parts) {
    const unit = unitOf(s, part);
    if (unit < CELL * 0.75) continue;
    /* So many of them, and the spaces between. */
    const count = Math.max(1, Math.round((Math.abs(height) / unit + part.gap) / (1 + part.gap)));
    const at = (height < 0 ? -1 : 1) * unit * (count * (1 + part.gap) - part.gap);
    if (Math.abs(at) > TALLEST * CELL) continue;
    if (!best || Math.abs(at - height) < Math.abs(best.at - height)) {
      best = { at, name: count > 1 ? `${part.sym.form} \u00d7 ${count}` : (part.sym.form as string) };
    }
  }
  return best;
}

/** Where in its row a figure's depth has got to: so many whole ones and their spaces, then so much of one, then so much of the space after it. */
type Phase = { unit: number; way: number; whole: number; part: number; between: number };
function phaseOf(s: Figure): Phase | null {
  const lead = s.parts.find((part) => unitOf(s, part) > 0);
  if (!lead) return null;
  const unit = unitOf(s, lead);
  const reach = Math.abs(s.height) / unit;
  const pitch = 1 + lead.gap;
  const way = s.height < 0 ? -1 : 1;
  const whole = Math.floor(reach / pitch + 1e-6);
  const over = Math.max(0, reach - whole * pitch);
  /* Just past a whole one and its space is the same as all of the one before, and all of the space after it. */
  if (whole > 0 && over < 1e-6) return { unit, way, whole: whole - 1, part: 1, between: lead.gap > 0 ? 1 : 0 };
  return { unit, way, whole, part: Math.min(over, 1), between: lead.gap > 0 && over > 1 ? Math.min(1, (over - 1) / lead.gap) : 0 };
}

/** What a part does when its figure is woken. */
const naturedOf = (part: Part): Bent | undefined => NATURES[part.sym.id.split("/")[0]];

/** Whether any of a figure's parts has a nature. A figure does everything its parts do. */
const has = (s: Figure, nature: Bent) => s.parts.some((part) => naturedOf(part) === nature);

/** Everything a figure does when it is woken. */
function naturesOf(s: Figure): Nature[] {
  const all = EVERY.filter((nature) => has(s, nature));
  return all.length ? all : ["awake"];
}

/** How a figure gets about when it is woken, if it does. */
const gaitOf = (s: Figure): Bent | null => GAITS.find((gait) => has(s, gait)) ?? null;

/** Whether a figure leaves the page when it is woken. A ship does, unless it is a saw as well, which has to meet things, or has weight. */
const soars = (s: Figure) => !s.weight && has(s, "ship") && !has(s, "saw");

/** Whether what flies in a figure is all of the kind that is in no hurry. */
const gentleOf = (s: Figure) => {
  let any = false;
  for (const part of s.parts) {
    if (naturedOf(part) !== "ship") continue;
    if (!GENTLE.has(part.sym.id.split("/")[0])) return false;
    any = true;
  }
  return any;
};

const wrap = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));

/** How much bigger or smaller a ship is drawn for being so far off the page. */
const loom = (rise: number) => (rise >= 0 ? 1 + LOOM * (1 - Math.exp(-rise / LOOM_BY)) : 1 - SHRINK * Math.min(1, -rise / SINK));

/** How big a figure is drawn: for being a ship off the page, and for being a ship that is awake. */
/**
 * What a line that is drawing itself gets distracted into, by turns. For a while it goes only along and up and
 * down, in runs, at right angles: a stair, a battlement, a square going round on itself, or a way through
 * streets. Or it goes round and round one place, further out each time. Or it draws something: a sun, a
 * dinosaur, a whirlwind from the top of the page to the bottom.
 */
type Doodle = "rigid" | "orbit" | "sun" | "dino" | "tornado";
const DOODLES: Doodle[] = ["rigid", "sun", "orbit", "dino", "rigid", "tornado", "orbit"];
/** How much longer a line may get, in pixels, for the sake of what it has doodled, and how much faster it goes while it is at it. */
const SPARE = 4200;
const DOODLING = 1.4;
type Box = { left: number; right: number; bottom: number; top: number };

/** A dinosaur, from the tip of its tail round to the tip of its tail, in a square: its back, its neck and head, its throat, a leg, its belly, a leg. */
const DINO: number[][] = [
  [0, 0.34], [0.1, 0.38], [0.2, 0.45], [0.3, 0.55], [0.4, 0.62], [0.5, 0.63], [0.58, 0.6],
  [0.64, 0.66], [0.69, 0.78], [0.73, 0.9], [0.78, 0.98],
  [0.84, 1], [0.92, 0.99], [0.98, 0.95], [0.97, 0.91], [0.9, 0.9], [0.84, 0.91],
  [0.8, 0.84], [0.77, 0.72], [0.74, 0.58], [0.71, 0.46], [0.7, 0.38],
  [0.7, 0.12], [0.73, 0.08], [0.62, 0.08], [0.62, 0.32],
  [0.52, 0.3], [0.44, 0.3],
  [0.44, 0.12], [0.47, 0.08], [0.36, 0.08], [0.35, 0.33],
  [0.26, 0.36], [0.14, 0.33], [0, 0.34],
];

/** Where a line's end has to go, place after place on the page, to draw one of them, beginning from where it is and the way it is going. All of it is on the page: moved over, if it would not have been. */
function doodle(kind: Doodle, at: Point, heading: number, box: Box): Point[] {
  const out: Point[] = [];
  const hand = Math.random() < 0.5 ? 1 : -1;
  if (kind === "rigid") {
    /* Only ever along one of four ways, the first being the nearest of them to the way it was going. */
    const g = 20 + Math.random() * 16;
    let way = Math.round(heading / (Math.PI / 2));
    let x = at.x;
    let y = at.y;
    const run = (n: number) => {
      x += Math.cos((way * Math.PI) / 2) * g * n;
      y += Math.sin((way * Math.PI) / 2) * g * n;
      out.push({ x, y });
    };
    const sort = Math.floor(Math.random() * 4);
    if (sort === 0) {
      /* A stair. */
      const n = 7 + Math.floor(Math.random() * 6);
      for (let i = 0; i < n; i += 1) {
        run(1.4);
        way += hand;
        run(1.4);
        way -= hand;
      }
    } else if (sort === 1) {
      /* A battlement. */
      const n = 5 + Math.floor(Math.random() * 4);
      for (let i = 0; i < n; i += 1) {
        run(1);
        way += hand;
        run(1.7);
        way -= hand;
        run(1);
        way -= hand;
        run(1.7);
        way += hand;
      }
    } else if (sort === 2) {
      /* A square, round and round and further out. */
      const n = 10 + Math.floor(Math.random() * 6);
      for (let i = 1; i <= n; i += 1) {
        run(Math.ceil(i / 2) * 0.9);
        way += hand;
      }
    } else {
      /* A way through streets. */
      const n = 16 + Math.floor(Math.random() * 12);
      for (let i = 0; i < n; i += 1) {
        run(1 + Math.floor(Math.random() * 3));
        way += Math.random() < 0.5 ? 1 : -1;
      }
    }
  } else if (kind === "orbit") {
    /* Round a place just to one side of it, and further out each time round. */
    const turns = 3.2 + Math.random() * 2.4;
    const near = 12;
    const far = 56 + Math.random() * 64;
    const side = heading + (hand * Math.PI) / 2;
    const cx = Math.max(box.left + far, Math.min(box.right - far, at.x + Math.cos(side) * near));
    const cy = Math.max(box.bottom + far, Math.min(box.top - far, at.y + Math.sin(side) * near));
    const from = Math.atan2(at.y - cy, at.x - cx);
    for (let a = 0; a < turns * Math.PI * 2; ) {
      const r = near + (far - near) * (a / (turns * Math.PI * 2));
      out.push({ x: cx + Math.cos(from + hand * a) * r, y: cy + Math.sin(from + hand * a) * r * 0.86 });
      a += 7 / Math.max(near, r);
    }
    /* And once more round the outside of it. */
    for (let a = 0; a < Math.PI * 2.1; a += 7 / far) {
      const round = from + hand * (turns * Math.PI * 2 + a);
      out.push({ x: cx + Math.cos(round) * far, y: cy + Math.sin(round) * far * 0.86 });
    }
  } else if (kind === "sun") {
    /* Its round, and then round it again with a ray out and back at every so far. */
    const r = 40 + Math.random() * 34;
    const rays = 10 + Math.floor(Math.random() * 5);
    const cx = at.x + Math.cos(heading) * r * 2.3;
    const cy = at.y + Math.sin(heading) * r * 2.3;
    const from = Math.atan2(at.y - cy, at.x - cx);
    const arc = (a: number, b: number) => {
      for (let t = a; t < b; t += 7 / r) out.push({ x: cx + Math.cos(from + hand * t) * r, y: cy + Math.sin(from + hand * t) * r });
    };
    arc(0, Math.PI * 2);
    for (let i = 0; i < rays; i += 1) {
      const a = (i / rays) * Math.PI * 2;
      arc(a, a + (Math.PI * 2) / rays);
      const round = from + hand * (a + (Math.PI * 2) / rays);
      const long = r * (i % 2 ? 1.5 : 1.95);
      out.push({ x: cx + Math.cos(round) * r, y: cy + Math.sin(round) * r });
      out.push({ x: cx + Math.cos(round) * long, y: cy + Math.sin(round) * long });
      out.push({ x: cx + Math.cos(round) * r, y: cy + Math.sin(round) * r });
    }
  } else if (kind === "dino") {
    /* From the tip of its tail, which is where the line is, facing whichever way. */
    const wide = 240 + Math.random() * 110;
    let points = DINO.map(([x, y]) => ({ x: at.x + hand * x * wide, y: at.y + (y - DINO[0][1]) * wide * 0.84 }));
    /* Its corners taken off, once. */
    const soft: Point[] = [points[0]];
    for (let i = 0; i + 1 < points.length; i += 1) {
      const a = points[i];
      const b = points[i + 1];
      soft.push({ x: a.x * 0.75 + b.x * 0.25, y: a.y * 0.75 + b.y * 0.25 }, { x: a.x * 0.25 + b.x * 0.75, y: a.y * 0.25 + b.y * 0.75 });
    }
    soft.push(points[points.length - 1]);
    points = soft;
    out.push(...points);
  } else {
    /* A whirlwind: from the top of the page to the bottom, round and round, wide at the top and coming to nothing. */
    const loops = 8 + Math.floor(Math.random() * 3);
    const wide = Math.min(150 + Math.random() * 80, (box.right - box.left) / 3);
    const cx = Math.max(box.left + wide + 60, Math.min(box.right - wide - 60, at.x + (Math.random() - 0.5) * 320));
    const lean = (Math.random() - 0.5) * 150;
    const high = box.top - wide * 0.3;
    const low = box.bottom + 8;
    for (let t = 0; t <= 1; ) {
      const r = 9 + wide * Math.pow(1 - t, 1.35);
      const a = hand * t * loops * Math.PI * 2;
      out.push({ x: cx + lean * t * t + Math.cos(a) * r, y: high - (high - low) * t + Math.sin(a) * r * 0.27 });
      t += 8 / (r * loops * Math.PI * 2);
    }
  }
  /* Onto the page, if any of it is off it. */
  let x0 = Infinity;
  let x1 = -Infinity;
  let y0 = Infinity;
  let y1 = -Infinity;
  for (const p of out) {
    x0 = Math.min(x0, p.x);
    x1 = Math.max(x1, p.x);
    y0 = Math.min(y0, p.y);
    y1 = Math.max(y1, p.y);
  }
  const over = (low: number, high: number, least: number, most: number) =>
    high - low > most - least ? (least + most) / 2 - (low + high) / 2 : low < least ? least - low : high > most ? most - high : 0;
  const dx = over(x0, x1, box.left, box.right);
  const dy = over(y0, y1, box.bottom, box.top);
  return dx || dy ? out.map((p) => ({ x: p.x + dx, y: p.y + dy })) : out;
}

const sized = (s: Figure) => loom(s.mind?.rise ?? 0) * (1 - (1 - SCOUT) * s.shard) * (1 - FARTHEST * (s.mind?.far ?? 0));

/** How long a ship takes to rise or sink by so much, in seconds, at the pace it does it at. */
const climbs = (far: number) => {
  const d = Math.abs(far);
  if (d <= 23) return d / 150;
  if (d <= 169) return 23 / 150 + Math.log(d / 23) / 6.5;
  return 23 / 150 + Math.log(169 / 23) / 6.5 + (d - 169) / 1100;
};

/** Where a depth comes to rest: on a whole cell, or where its form is finished if that is near. */
function rested(s: Figure) {
  const whole = Math.round(s.height / CELL) * CELL;
  if (Math.abs(s.height) <= CELL / 2) return whole;
  const done = finish(s, s.height);
  return done && Math.abs(done.at - whole) <= MAGNET ? done.at : whole;
}

/** Whether two parts of one flat figure lie on one another. */
function overlap(p: Part, q: Part) {
  const share = (a: Part, b: Part) => {
    const det = b.m[0] * b.m[4] - b.m[3] * b.m[1];
    if (Math.abs(det) < 1e-9) return 0;
    let all = 0;
    let hit = 0;
    for (const layer of a.sym.layers) {
      for (const point of probes(layer.outlines)) {
        const x = a.m[0] * point.x + a.m[3] * point.y + a.m[9] - b.m[9];
        const y = a.m[1] * point.x + a.m[4] * point.y + a.m[10] - b.m[10];
        const local = { x: (x * b.m[4] - y * b.m[3]) / det, y: (y * b.m[0] - x * b.m[1]) / det };
        all += 1;
        if (b.sym.layers.some((under) => insideOutlines(local, under.outlines))) hit += 1;
      }
    }
    return all ? hit / all : 0;
  };
  return share(p, q) > 0.08 || share(q, p) > 0.08;
}

const tiersOf = (part: Part) => part.sym.layers.reduce((most, layer) => Math.max(most, layer.tier), 0);

/** The line a sketch is drawn from, if it is one that is alive. */
const living = (sym: SymbolDef) => {
  const form = sym.layers[0]?.form;
  return form && form.kind === "line" && form.live ? form : null;
};

/** A line that is alive has a line of its own, which it adds to as it goes: a copy of it has a copy of that. */
const clone = (part: Part): Part => {
  const line = living(part.sym);
  const sym = line ? wire(part.sym, line.path.map((p) => ({ ...p })), [...(line.rise ?? [])], line.half, [...(line.breaks ?? [])]) : part.sym;
  return { ...part, sym, m: [...part.m] };
};
const cloneVine = (vine: Vine): Vine => ({ ...vine, m: [...vine.m] });

function shuffled<T>(list: T[]): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export default function SymbolBuilder({ children }: { children?: ReactNode }) {
  const rootRef = useRef<HTMLElement>(null);
  const actRef = useRef<(what: Act, all: boolean) => void>(() => {});

  useEffect(() => {
    const root = rootRef.current;
    const canvas = root?.querySelector<HTMLCanvasElement>(".sb-scene");
    const over = root?.querySelector<HTMLCanvasElement>(".sb-dots");
    const dock = root?.querySelector<HTMLElement>(".sb-dock");
    const places = root ? Array.from(root.querySelectorAll<HTMLButtonElement>(".sb-place")) : [];
    const skinName = root?.querySelector<HTMLElement>("[data-says='skin']");
    const weightName = root?.querySelector<HTMLElement>("[data-says='weight']");
    const mergeName = root?.querySelector<HTMLElement>("[data-says='merge']");
    const formName = root?.querySelector<HTMLElement>("[data-says='form']");
    const below = root?.querySelector<HTMLCanvasElement>(".sb-under");
    const btx = below?.getContext("2d");
    const animateName = root?.querySelector<HTMLElement>("[data-says='animate']");
    const animateButton = root?.querySelector<HTMLButtonElement>("[data-tool='animate']");
    const weightButton = root?.querySelector<HTMLButtonElement>("[data-tool='weight']");
    const mergeButton = root?.querySelector<HTMLButtonElement>("[data-tool='merge']");
    const undoButton = root?.querySelector<HTMLButtonElement>("[data-tool='undo']");
    const axes = root ? Array.from(root.querySelectorAll<HTMLElement>("[data-axis]")) : [];
    const ctx = over?.getContext("2d");
    if (!root || !canvas || !over || !dock || !ctx || !skinName || !weightName || !mergeName || !formName) return;
    if (!weightButton || !mergeButton || !undoButton || !below || !btx || !animateName || !animateButton) return;
    /* Set here and not in the markup: a button React was told is disabled never hears its clicks, whatever becomes of it since. */
    mergeButton.disabled = true;
    undoButton.disabled = true;

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    const shapes = symbols();
    const skins = makeSkins();

    /* The scene: looked at square on, a pixel to the unit. The page is at nought and everything lies on it, so a shadow starts where its block does. */
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, stencil: true });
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
    const sky = new THREE.HemisphereLight(0xffffff, 0x8f8c86, 0.5);
    scene.add(sky);
    /* And a lamp for a sun that is awake: there from the first, with none of its light until there is one, so that nothing has to be worked out again when it comes on. */
    const sunLamp = new THREE.PointLight(0xffc98a, 0, 0, 1.1);
    scene.add(sunLamp);
    sunLamp.layers.enable(PICKED);
    /* The lamps are on for the picked drawn by themselves too, though nothing there is lit: so that the lighting is the same from one drawing to the next, and nothing has to be worked out again. */
    key.layers.enable(PICKED);
    sky.layers.enable(PICKED);
    /* What is picked has a line round it, and nothing of what is inside it: a silhouette. The picked are drawn by themselves, flat, on a sheet the size of the page, and the line is put on the page from that. */
    const sheet = new THREE.WebGLRenderTarget(1, 1, { samples: 4, depthBuffer: false });
    const flatLook = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide, depthTest: false, depthWrite: false, toneMapped: false });
    const pick = new THREE.Color(PICK);
    const rim = new THREE.ShaderMaterial({
      uniforms: {
        uSheet: { value: sheet.texture },
        uTexel: { value: new THREE.Vector2(1, 1) },
        uWide: { value: RIM },
        /* As it is written, and not as the lamps would have it. */
        uInk: { value: new THREE.Vector3(...pick.clone().convertLinearToSRGB().toArray()) },
      },
      vertexShader: RIM_VERTEX,
      fragmentShader: RIM_FRAGMENT,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    });
    const rimScene = new THREE.Scene();
    const rimSheet = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), rim);
    rimSheet.frustumCulled = false;
    rimScene.add(rimSheet);
    const rimCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const page = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShadowMaterial({ opacity: 0.26 }));
    page.receiveShadow = true;
    scene.add(page);
    const ray = new THREE.Raycaster();
    const boxShape = new THREE.BoxGeometry(1, 1, 1);

    /* Every figure. The last is in front, and is the one the page reports on and the tools act on if nothing is picked. */
    let figures: Figure[] = [];
    let held: { kind: Hold; shape: Figure; fromDock: boolean; group: Figure[]; plain: boolean } | null = null;
    /* The band being drawn across the page, to pick what it crosses. */
    let band: { from: Point; to: Point; add: boolean } | null = null;
    let grip: Point = { x: 0, y: 0 };
    /* Which way the depth in the hand went when it was taken: brought back, it stops at flat, and does not go on out the other side. */
    let bank = 0;
    /* How deep the block was, and where its third dot was, when that dot was taken. */
    let lifted = { height: 0, x: 0, y: 0 };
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
    /* How high up the page the top of the dock is: the bottom of the page, to anything on it. */
    let dockTop = 0;
    let shown = "";
    let last = performance.now();
    let clock = last;
    let raf = 0;
    let gone = false;
    let physics: Physics | null = null;
    const timers = new Set<number>();
    /* How things stood before each change, and before each one that was taken back. */
    let past: Kept[][] = [];
    let future: Kept[][] = [];
    let pending: Kept[] | null = null;
    /* The knob in the hand: where its run was when it was taken, and where in its row the figure had got to. */
    let slide: { from: Point; dir: Point; length: number; grip: number; phase: Phase | null } | null = null;
    /* Whose body is whose. */
    const owners = new Map<number, Figure>();
    /* Everything there is to keep clear of, as it stood before this step, and how often a ship has failed to. */
    let things: Thing[] = [];
    let clashes = 0;
    /* The squares a saw has taken off things, on their way to nothing. */
    let crumbs: Crumb[] = [];
    /* The shots in the air, and what is going off. None of it is kept: it is weather. */
    let bolts: Bolt[] = [];
    /* When a ball is next picked up and thrown. */
    let pitch = 0;
    let blasts: Blast[] = [];
    /* What an orb stands in: how much of its light each has, the smoke that is in the air, when each last gave some off, and one breath of smoke, soft at its edge. */
    const auras = new WeakMap<Figure, number>();
    const censed = new WeakMap<Figure, number>();
    let smoke: Puff[] = [];
    const breath = document.createElement("canvas");
    breath.width = 64;
    breath.height = 64;
    const brx = breath.getContext("2d");
    if (brx) {
      const soft = brx.createRadialGradient(32, 32, 0, 32, 32, 32);
      soft.addColorStop(0, "rgba(64, 60, 82, 1)");
      soft.addColorStop(0.45, "rgba(64, 60, 82, 0.42)");
      soft.addColorStop(1, "rgba(64, 60, 82, 0)");
      brx.fillStyle = soft;
      brx.fillRect(0, 0, 64, 64);
    }
    /* When each thing that goes down into the page last took something. Then the line each scribble that has been woken is, and the plan each maze is being built to. */
    const fed = new WeakMap<Figure, number>();
    const wires = new WeakMap<Part, Wire>();
    const plans = new WeakMap<Part, Run>();

    /*
     * An arch pulled out is looked into through its own outline and nowhere
     * else. The outline is drawn first, unseen, only to mark where it is; its
     * stair is then drawn where that mark is and not outside it.
     */
    let pits = 0;
    type Pit = { mask: THREE.Material; stair: THREE.Material; line: THREE.Material };
    /** The further down, the darker: each step of a stair less lit than the one above it, down to none. */
    const sinking = <M extends THREE.Material>(look: M, rate: number): M => {
      look.onBeforeCompile = (shader) => {
        shader.vertexShader = shader.vertexShader
          .replace("#include <common>", "#include <common>\nvarying float vSunk;")
          .replace("#include <begin_vertex>", "#include <begin_vertex>\nvSunk = position.z;");
        shader.fragmentShader = shader.fragmentShader
          .replace("#include <common>", "#include <common>\nvarying float vSunk;")
          .replace("#include <dithering_fragment>", `#include <dithering_fragment>\ngl_FragColor.rgb *= exp(min(vSunk, 0.0) * ${rate.toFixed(2)});`);
      };
      look.customProgramCacheKey = () => `sinking ${rate}`;
      return look;
    };
    const pitOf = new WeakMap<Part, Pit>();
    const pitLooks: THREE.Material[] = [];
    const pitFor = (part: Part): Pit => {
      let made = pitOf.get(part);
      if (!made) {
        pits = (pits % 250) + 1;
        const marked = { stencilWrite: true, stencilRef: pits, stencilFunc: THREE.EqualStencilFunc, side: THREE.DoubleSide };
        made = {
          mask: new THREE.MeshBasicMaterial({
            colorWrite: false,
            depthWrite: false,
            side: THREE.DoubleSide,
            stencilWrite: true,
            stencilRef: pits,
            stencilFunc: THREE.AlwaysStencilFunc,
            stencilZPass: THREE.ReplaceStencilOp,
          }),
          stair: sinking(new THREE.MeshLambertMaterial({ color: 0x4a4a4a, ...marked }), 4.2),
          line: sinking(new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false, ...marked }), 2.6),
        };
        pitLooks.push(made.mask, made.stair, made.line);
        pitOf.set(part, made);
      }
      return made;
    };
    const noRay = () => {};
    /** What one layer of a part is drawn in, as things stand. */
    const lookOf = (d: Drawn): THREE.Material => {
      if (d.sunk && d.layer.form.kind === "pit") return d.layer.form.lines ? pitFor(d.part).line : pitFor(d.part).stair;
      const look = skins[d.part.skin].material(d.layer.slot, d.layer.color);
      /* Its shadow is of both its sides, so that a drawing off the page has one. */
      look.shadowSide = THREE.DoubleSide;
      return look;
    };

    /* What the one dot on the page to begin with will turn out to be: dealt from a shuffled hand, so every shape comes up before any comes twice. */
    let hand: SymbolDef[] = [];
    const deal = (): SymbolDef => {
      if (!hand.length) hand = shuffled(shapes);
      return hand.pop() as SymbolDef;
    };
    /* Each place in the dock is one of the shapes, and waits there as its plainest mark. Taken, it is empty for a moment and then the same again. */
    const docked: (SymbolDef | null)[] = places.map((_, place) => shapes.find((sym) => sym.id === SKETCHES[place]?.id) ?? null);
    const waiting: (SymbolDef | null)[] = [...docked];
    places.forEach((button, place) => {
      button.hidden = !docked[place];
    });
    /* Every shape starts in a skin of its own, which its sketch names. */
    const starts = new Map(SKETCHES.map((sketch) => [sketch.id, Math.max(0, skins.findIndex((skin) => skin.id === sketch.skin))]));
    const first = (sym: SymbolDef) => starts.get(sym.id.split("/")[0]) ?? 0;
    const fresh = (sym: SymbolDef, skin = first(sym)): Part[] => [{ sym, m: [...WHOLE], deep: 1, lift: 0, skin, gap: SPACE }];

    const cageLook = (side: THREE.Side, tint: number, rule: number) =>
      new THREE.ShaderMaterial({
        uniforms: {
          uZ: { value: new THREE.Vector2() },
          uFrom: { value: new THREE.Vector2() },
          uPer: { value: 1 },
          uAlpha: { value: 0 },
          uTint: { value: tint },
          uRule: { value: rule },
          uInk: { value: new THREE.Vector3(0.043, 0.043, 0.043) },
        },
        vertexShader: CAGE_VERTEX,
        fragmentShader: CAGE_FRAGMENT,
        transparent: true,
        depthWrite: false,
        toneMapped: false,
        side,
      });

    /** Put a group where a square is placed in its figure's. */
    const seat = (holder: THREE.Group, m: number[]) => {
      holder.matrix.set(m[0], m[3], m[6], m[9], m[1], m[4], m[7], m[10], m[2], m[5], m[8], m[11], 0, 0, 0, 1);
    };
    /** A group in a figure's, for one part's meshes. */
    const house = (group: THREE.Group, m: number[]) => {
      const holder = new THREE.Group();
      holder.matrixAutoUpdate = false;
      seat(holder, m);
      group.add(holder);
      return holder;
    };
    /** The meshes of one part, a layer each. */
    const dress = (part: Part, holder: THREE.Group): Drawn[] =>
      part.sym.layers.map((layer) => {
        const mesh = new THREE.Mesh(new THREE.BufferGeometry(), skins[part.skin].material(layer.slot, layer.color));
        /* Its shadow is of both its sides, so that a drawing off the page has one. */
        (mesh.material as THREE.Material).shadowSide = THREE.DoubleSide;
        mesh.castShadow = true;
        mesh.frustumCulled = false;
        holder.add(mesh);
        let mask: THREE.Mesh | null = null;
        if (layer.form.kind === "pit" && !layer.form.lines) {
          /* The arch as drawn, flat, for marking where its stair may be seen and for the pointer to find. */
          const flat = new Buffers();
          fill(layer, 0, 0, flat);
          const shape = new THREE.BufferGeometry();
          shape.setAttribute("position", new THREE.BufferAttribute(flat.position.slice(0, flat.verts * 3), 3));
          shape.setIndex(new THREE.BufferAttribute(flat.index.slice(0, flat.count), 1));
          mask = new THREE.Mesh(shape, pitFor(part).mask);
          mask.frustumCulled = false;
          mask.renderOrder = 1;
          mask.visible = false;
          holder.add(mask);
        }
        return { part, layer, mesh, mask, sunk: false, buffers: new Buffers(), position: null, index: null, depth: NaN, skin: part.skin, gap: part.gap, flow: 0 };
      });

    const figure = (parts: Part[], x: number, y: number): Figure => {
      const group = new THREE.Group();
      group.matrixAutoUpdate = false;
      group.visible = false;
      const drawn: Drawn[] = [];
      const holders = new Map<Part, THREE.Group>();
      for (const part of parts) {
        const holder = house(group, part.m);
        holders.set(part, holder);
        drawn.push(...dress(part, holder));
      }
      /* The room between its dots: the sides that face away are drawn behind what is in it, and the ones that face the viewer over it. */
      const cage: Cage = {
        group: new THREE.Group(),
        back: cageLook(THREE.BackSide, 0.06, 0.15),
        front: cageLook(THREE.FrontSide, 0.03, 0.07),
      };
      cage.group.matrixAutoUpdate = false;
      cage.group.visible = false;
      [cage.back, cage.front].forEach((look, at) => {
        const side = new THREE.Mesh(boxShape, look);
        side.frustumCulled = false;
        side.renderOrder = at + 1;
        cage.group.add(side);
      });
      scene.add(group, cage.group);
      const s: Figure = {
        parts,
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
        calm: null,
        X: [1, 0, 0],
        Y: [0, 1, 0],
        Z: [0, 0, 1],
        third: 0,
        dots: 1,
        away: 0,
        spin: { x: 0, y: 0, rate: 0 },
        goal: null,
        weight: false,
        picked: false,
        glow: 0,
        room: 0,
        shard: 0,
        lead: 0,
        alive: false,
        quiet: false,
        wait: 0,
        gulp: null,
        mind: null,
        vines: [],
        opening: [],
        kick: null,
        eased: false,
        done: null,
        body: null,
        bodyKey: "",
        rev: 0,
        stood: null,
        pulse: 0,
        a: [x, y, 0],
        b: [x, y, 0],
        c: [x, y, 0],
        box: [x - R, y - R, x + R, y + R],
        right: [1, 0, 0],
        up: [0, 1, 0],
        low: 0,
        high: 0,
        floor: 0,
        roof: 0,
        group,
        cage,
        drawn,
        holders,
      };
      settle(s);
      return s;
    };

    /** A figure's parts, with a flower that is still opening as it will be when it has. */
    const settled = (s: Figure): Part[] =>
      s.parts.map((part) => {
        const o = s.opening.find((each) => each.part === part);
        return o ? { ...part, m: [...o.m], deep: o.deep } : clone(part);
      });

    const keep = (s: Figure): Kept => ({
      parts: settled(s),
      mid: vec(s.mid),
      dir: { ...s.dir },
      side: s.side,
      apart: s.apart,
      height: s.height,
      single: s.single,
      anchor: s.anchor,
      turned: s.turned,
      X: vec(s.X),
      Y: vec(s.Y),
      Z: vec(s.Z),
      third: s.third,
      weight: s.weight,
      picked: s.picked,
      alive: s.alive,
      quiet: s.quiet,
      vines: s.vines.map(cloneVine),
    });

    const revive = (kept: Kept): Figure => {
      const s = figure(kept.parts.map(clone), kept.mid[0], kept.mid[1]);
      Object.assign(s, {
        ...kept,
        parts: s.parts,
        mid: vec(kept.mid),
        dir: { ...kept.dir },
        X: vec(kept.X),
        Y: vec(kept.Y),
        Z: vec(kept.Z),
        vines: kept.vines.map(cloneVine),
      });
      return s;
    };

    const copyOf = (s: Figure): Figure => {
      const copy = revive(keep(s));
      Object.assign(copy, { dots: s.dots, a: vec(s.a), b: vec(s.b), c: vec(s.c), box: [...s.box], quiet: false });
      return copy;
    };

    /** Take a figure's body away. What was resting on it is woken, to fall. */
    const unbody = (s: Figure) => {
      if (!s.body) return;
      owners.delete(s.body.handle);
      physics?.remove(s.body);
      physics?.wake();
      s.body = null;
      s.bodyKey = "";
      s.mind = null;
    };

    const discard = (s: Figure) => {
      unbody(s);
      scene.remove(s.group, s.cage.group);
      s.drawn.forEach((d) => {
        d.mesh.geometry.dispose();
        d.mask?.geometry.dispose();
      });
      s.cage.back.dispose();
      s.cage.front.dispose();
      figures = figures.filter((other) => other !== s);
    };

    /** One more part for a figure that is already there. */
    const attach = (s: Figure, part: Part) => {
      const holder = house(s.group, part.m);
      s.parts.push(part);
      s.holders.set(part, holder);
      s.drawn.push(...dress(part, holder));
    };
    /** Take the meshes of one of a figure's parts away. */
    const undress = (s: Figure, part: Part) => {
      s.drawn = s.drawn.filter((d) => {
        if (d.part !== part) return true;
        d.mesh.parent?.remove(d.mesh);
        d.mesh.geometry.dispose();
        if (d.mask) {
          d.mask.parent?.remove(d.mask);
          d.mask.geometry.dispose();
        }
        return false;
      });
    };
    /** A part's sketch has changed: it is drawn again from the new one. */
    const redress = (s: Figure, part: Part, sym: SymbolDef) => {
      const holder = s.holders.get(part);
      if (!holder) return;
      undress(s, part);
      part.sym = sym;
      s.drawn.push(...dress(part, holder));
    };
    /** There is nothing left of one of a figure's parts. */
    const detach = (s: Figure, part: Part) => {
      undress(s, part);
      const holder = s.holders.get(part);
      if (holder) s.group.remove(holder);
      s.holders.delete(part);
      const at = s.parts.indexOf(part);
      if (at >= 0) s.parts.splice(at, 1);
      s.opening = s.opening.filter((o) => o.part !== part);
    };

    /* Undoing. Before anything is changed, how things stand is noted; taking a step back puts that back and notes what it replaced. */
    const snapshot = () => figures.map(keep);
    const note = (was: Kept[]) => {
      past.push(was);
      if (past.length > MEMORY) past.shift();
      future = [];
    };
    const mark = () => note(snapshot());
    /** A drag is only worth noting once it has gone somewhere. */
    const commit = () => {
      if (!pending) return;
      note(pending);
      pending = null;
    };
    const restore = (kept: Kept[]) => {
      [...figures].forEach(discard);
      figures = kept.map(revive);
      held = null;
      band = null;
      pending = null;
      delete canvas.dataset.held;
    };
    const undo = () => {
      const was = past.pop();
      if (!was) return;
      future.push(snapshot());
      restore(was);
    };
    const redo = () => {
      const next = future.pop();
      if (!next) return;
      past.push(snapshot());
      restore(next);
    };

    const size = () => {
      const box = canvas.getBoundingClientRect();
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      width = box.width;
      tall = box.height;
      renderer.setPixelRatio(ratio);
      renderer.setSize(width, tall, false);
      sheet.setSize(Math.max(1, Math.round(width * ratio)), Math.max(1, Math.round(tall * ratio)));
      rim.uniforms.uTexel.value.set(1 / Math.max(1, width * ratio), 1 / Math.max(1, tall * ratio));
      rim.uniforms.uWide.value = RIM * ratio;
      camera.left = -width / 2;
      camera.right = width / 2;
      camera.top = tall / 2;
      camera.bottom = -tall / 2;
      camera.updateProjectionMatrix();
      over.width = Math.round(width * ratio);
      over.height = Math.round(tall * ratio);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      below.width = over.width;
      below.height = over.height;
      btx.setTransform(ratio, 0, 0, ratio, 0, 0);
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
      dockTop = tall / 2 - (dock.getBoundingClientRect().top - box.top);
      physics?.bounds(-width / 2, width / 2, dockTop + 6, tall / 2);
    };

    const at = (event: PointerEvent | MouseEvent): Point => {
      const box = canvas.getBoundingClientRect();
      return { x: event.clientX - box.left - width / 2, y: tall / 2 - (event.clientY - box.top) };
    };

    const front = (s: Figure) => {
      figures = figures.filter((other) => other !== s);
      figures.push(s);
    };

    const mineOf = (s: Figure): Hold | null => (held && held.group.includes(s) ? held.kind : null);
    const pickedOnes = () => figures.filter((s) => s.picked);
    const unpick = () => figures.forEach((s) => (s.picked = false));

    /** Whether a figure goes about by itself. One that does has a body, as one with weight has, and is wherever its body is. */
    const roams = (s: Figure) => s.alive && !s.single && physics !== null && gaitOf(s) !== null;
    const bound = (s: Figure) => s.weight || roams(s);
    /** Whether a figure is nothing but a line that is alive. One that has gone off across the page is the line, and not the square it has been through. */
    const wiry = (s: Figure) => s.parts.length === 1 && living(s.parts[0].sym) !== null;
    /** Whether a figure is nothing but what goes down into the page: a hole in it, which nothing knocks against and nothing has to go round. */
    const hollow = (s: Figure) => s.parts.every((part) => part.sym.sunk);

    /** Whether a figure's depth is a row of something, and the space it keeps between one and the next. */
    const repeats = (s: Figure) =>
      !s.single &&
      s.parts.some((part) => {
        const unit = unitOf(s, part);
        return unit > 0 && Math.abs(s.height) > unit * 1.02;
      });
    const gapOf = (s: Figure) => s.parts.find((part) => part.sym.form !== null)?.gap ?? 0;

    /**
     * Where the knob that sets that space runs: along an edge of the figure's
     * room that goes the way its depth does, the one clear of every dot if it
     * can be seen, and failing any of those along the bottom of the nearer side.
     */
    const track = (s: Figure): { from: Point; dir: Point; length: number } | null => {
      if (!repeats(s)) return null;
      const span = spanOf(s);
      const at = (x: number, y: number, z: number): Point => ({
        x: s.mid[0] + (s.right[0] * x + s.up[0] * y + s.Z[0] * z) * span,
        y: s.mid[1] + (s.right[1] * x + s.up[1] * y + s.Z[1] * z) * span,
      });
      const run = (a: Point, b: Point) => {
        const reach = Math.hypot(b.x - a.x, b.y - a.y);
        if (reach < RUN_IN * 2 + 24) return null;
        const dir = { x: (b.x - a.x) / reach, y: (b.y - a.y) / reach };
        return { from: { x: a.x + dir.x * RUN_IN, y: a.y + dir.y * RUN_IN }, dir, length: Math.min(RUN, reach - RUN_IN * 2) };
      };
      const [start, end] = s.height >= 0 ? [s.low, s.high] : [s.high, s.low];
      const k = 0.5 * s.side;
      for (const [x, y] of [
        [-k, -k],
        [-0.5, 0.5],
        [0.5, -0.5],
        [k, k],
      ]) {
        const seen = (x > 0 ? s.right[2] : -s.right[2]) > 0.0001 || (y > 0 ? s.up[2] : -s.up[2]) > 0.0001;
        const found = seen ? run(at(x, y, start), at(x, y, end)) : null;
        if (found) return found;
      }
      const z = s.Z[2] >= 0 ? s.high : s.low;
      return run(at(-k, -k, z), at(k, -k, z));
    };

    /** Set the space between the ones in a figure's row, and make it as deep as keeps the same ones in it. */
    const space = (s: Figure, gap: number, phase: Phase | null) => {
      s.parts.forEach((part) => (part.gap = gap));
      if (!phase) return;
      const most = TALLEST * CELL;
      const reach = phase.whole * (1 + gap) + phase.part + phase.between * gap;
      s.height = Math.max(-most, Math.min(most, phase.way * phase.unit * reach));
      settle(s);
    };

    /** Whether the band crosses a figure. */
    const crossed = (s: Figure) => {
      if (!band) return false;
      const left = Math.min(band.from.x, band.to.x);
      const right = Math.max(band.from.x, band.to.x);
      const bottom = Math.min(band.from.y, band.to.y);
      const top = Math.max(band.from.y, band.to.y);
      const inset = s.single ? 0 : R;
      if (wiry(s)) {
        /* A line is crossed where the line is. */
        const line = living(s.parts[0].sym);
        return (
          line !== null &&
          line.path.some((p) => {
            const q = onPage(s, s.parts[0].m, p.x, p.y);
            return q.x >= left && q.x <= right && q.y >= bottom && q.y <= top;
          })
        );
      }
      return s.box[0] + inset <= right && s.box[2] - inset >= left && s.box[1] + inset <= top && s.box[3] - inset >= bottom;
    };

    /** Whether the pointer is on the body of a figure, as it is drawn. */
    const onBody = (s: Figure, p: Point) => {
      if (s.single || !s.group.visible) return false;
      if (p.x < s.box[0] || p.x > s.box[2] || p.y < s.box[1] || p.y > s.box[3]) return false;
      ray.setFromCamera(new THREE.Vector2(p.x / (width / 2), p.y / (tall / 2)), camera);
      return ray.intersectObject(s.group, true).length > 0;
    };

    /**
     * What is under the pointer. The dots and the knob are drawn over
     * everything, so one that can be seen is taken first, whoever's it is and
     * whatever lies in front of it; then, from the front back, a dot that is
     * not showing yet, or the body of a figure.
     */
    const under = (p: Point): { shape: Figure; part: Dot | "body" | "gap" } | null => {
      /* Whichever of its dots the pointer is nearest, if it is on any. */
      const dotOf = (s: Figure): Dot | null => {
        /* The dots of a line that has gone off are wherever its square has got to: they are not there to be taken until they are there to be seen. */
        if (bound(s) || (wiry(s) && s.dots < 0.3)) return null;
        let best: Dot | null = null;
        let least = R + REACH;
        const dots: [Dot, Vec, boolean][] = [
          ["c", s.c, !s.single && s.third > 0.5],
          ["b", s.b, !s.single],
          ["a", s.a, true],
        ];
        for (const [dot, q, there] of dots) {
          const far = Math.hypot(p.x - q[0], p.y - q[1]);
          if (there && far <= least && (best === null || far < least - 0.01)) {
            best = dot;
            least = far;
          }
        }
        return best;
      };
      for (let i = figures.length - 1; i >= 0; i -= 1) {
        const s = figures[i];
        /* What an arch has is not there to be taken. */
        if (s.gulp) continue;
        if (s.picked) {
          const run = track(s);
          const reach = run ? (gapOf(s) / SPACE_MOST) * run.length : 0;
          if (run && Math.hypot(p.x - run.from.x - run.dir.x * reach, p.y - run.from.y - run.dir.y * reach) <= KNOB + 7) {
            return { shape: s, part: "gap" };
          }
        }
        if (s.dots > 0.3) {
          const dot = dotOf(s);
          if (dot) return { shape: s, part: dot };
        }
      }
      for (let i = figures.length - 1; i >= 0; i -= 1) {
        const s = figures[i];
        if (s.gulp) continue;
        const dot = dotOf(s);
        if (dot) return { shape: s, part: dot };
        if (onBody(s, p)) return { shape: s, part: "body" };
      }
      return null;
    };

    const capture = (event: PointerEvent) => {
      try {
        canvas.setPointerCapture(event.pointerId);
      } catch {
        /* A pointer that has already gone cannot be kept: the drag just ends where the canvas does. */
      }
    };

    const hold = (event: PointerEvent, kind: Hold, shape: Figure, p: Point, fromDock = false, group: Figure[] = [shape]) => {
      held = { kind, shape, fromDock, group, plain: !event.altKey && !event.shiftKey };
      for (const s of group) {
        front(s);
        s.goal = null;
        /* Once it has been handled it is like any other. */
        s.quiet = false;
      }
      front(shape);
      dragged = 0;
      lastAt = p;
      lastMove = event.timeStamp;
      capture(event);
      canvas.dataset.held = "";
    };

    const down = (event: PointerEvent) => {
      if (held || band || event.button !== 0) return;
      const p = at(event);
      pointer = p;
      const hit = under(p);
      touched = true;
      pending = snapshot();
      const more = event.metaKey || event.ctrlKey;
      if (!hit) {
        /* On the empty page, a drag draws a band. */
        band = { from: p, to: p, add: more || event.shiftKey };
        dragged = 0;
        lastAt = p;
        capture(event);
        return;
      }
      const s = hit.shape;
      if (more) {
        /* One more picked, or one fewer. */
        s.picked = !s.picked;
        front(s);
        return;
      }
      if (hit.part === "gap") {
        const run = track(s);
        if (!run) return;
        const reach = (gapOf(s) / SPACE_MOST) * run.length;
        slide = { ...run, grip: (p.x - run.from.x) * run.dir.x + (p.y - run.from.y) * run.dir.y - reach, phase: phaseOf(s) };
        hold(event, "gap", s, p);
        return;
      }
      /* Anything done to a figure that is not picked is done to it alone. */
      if (!s.picked) unpick();
      const group = s.picked ? pickedOnes() : [s];
      /* With Option, a copy comes away in the hand. With Shift, the figure itself does. Either way, whatever else is picked comes too. */
      if (event.altKey || event.shiftKey) {
        let moving = group;
        if (event.altKey) {
          moving = group.map(copyOf);
          group.forEach((other) => (other.picked = false));
          figures.push(...moving);
          commit();
        }
        for (const other of moving) {
          other.spin.rate = 0;
          other.homing = false;
        }
        hold(event, "move", moving[group.indexOf(s)], p, false, moving);
        return;
      }
      /* Several picked, and one of them taken by its body: they all move. */
      if (hit.part === "body" && group.length > 1) {
        for (const other of group) {
          other.spin.rate = 0;
          other.homing = false;
        }
        hold(event, "move", s, p, false, group);
        return;
      }
      if (bound(s)) {
        /* A block with weight, or one that goes about by itself, is picked up by wherever it was taken hold of. */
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
        /* A block still turning from the last push holds still once one of its dots is in the hand. */
        s.spin.rate = 0;
        if (hit.part === "c") {
          bank = Math.abs(s.height) > CELL / 2 ? Math.sign(s.height) : 0;
          lifted = { height: s.height, x: dot[0], y: dot[1] };
        }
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

    /**
     * Set the depth from how far the hand has taken the third dot along its
     * line since it took hold of it. Taking hold of it changes nothing, and
     * the depth never goes faster than DEEPEN times the hand: where the dot
     * hardly moves on the page for a good deal of depth, the hand goes on
     * ahead of it.
     */
    const raise = (s: Figure, to: Point) => {
      const most = TALLEST * CELL;
      const half = s.apart / 2;
      /* A block that is being pushed back in is flat when it is all the way in, however much further the hand goes. */
      const floor = bank > 0 ? 0 : -most;
      const roof = bank < 0 ? 0 : most;
      if (s.turned) {
        /* Seen nearly end on, its depth hardly goes any way on the page: the hand is then taken to have gone further than it has, and the depth still follows it, in or out. */
        const seen = Math.hypot(s.Z[0], s.Z[1]);
        const ux = seen > 0.02 ? s.Z[0] / seen : -s.dir.y * s.side;
        const uy = seen > 0.02 ? s.Z[1] / seen : s.dir.x * s.side;
        const gone = (to.x - lifted.x) * ux + (to.y - lifted.y) * uy;
        s.height = Math.max(floor, Math.min(roof, lifted.height + gone / Math.max(seen, 1 / DEEPEN)));
        return;
      }
      /* Not yet turned, the symbol tips as it goes, so the depth is found rather than read off. */
      const gone = (to.x - lifted.x) * -s.dir.y * s.side + (to.y - lifted.y) * s.dir.x * s.side;
      /* How far the hand goes for a depth: as far as the dot does, and never less than its share of the depth. Near flat the dot hardly moves at all for the first few cells. */
      const hand = (height: number) => {
        const tip = tipFor(s, height);
        const dot = half * (Math.cos(tip) - 1) + height * Math.sin(tip);
        return height >= 0 ? Math.max(dot, height / DEEPEN) : Math.min(dot, height / DEEPEN);
      };
      const want = hand(lifted.height) + gone;
      let low = floor;
      let high = roof;
      for (let i = 0; i < 36; i += 1) {
        const middle = (low + high) / 2;
        if (hand(middle) < want) low = middle;
        else high = middle;
      }
      s.height = Math.abs(low + high) < 0.02 ? 0 : (low + high) / 2;
      settle(s);
    };

    const move = (event: PointerEvent) => {
      const p = at(event);
      pointer = p;
      const dx = p.x - lastAt.x;
      const dy = p.y - lastAt.y;
      const length = Math.hypot(dx, dy);
      if (band) {
        band.to = p;
        dragged += length;
        lastAt = p;
        return;
      }
      if (!held) {
        const hit = under(p);
        canvas.style.cursor = !hit ? "" : hit.part === "gap" ? "pointer" : event.altKey ? "copy" : event.shiftKey ? "move" : "grab";
        return;
      }
      const s = held.shape;
      dragged += length;
      if (dragged > CLICK) commit();
      if (held.kind === "move") {
        for (const other of held.group) other.mid = [other.mid[0] + dx, other.mid[1] + dy, other.mid[2]];
      } else if (held.kind === "turn") {
        if (length > 0 && dragged > CLICK) {
          /* From here on it is as it was left: the symbol no longer tips itself to suit the depth. */
          s.turned = true;
          const angle = length / TURN;
          turn(s, [-dy / length, dx / length, 0], angle);
          s.spin = { x: dx / length, y: dy / length, rate: angle / Math.max(1, event.timeStamp - lastMove) };
        }
      } else if (held.kind === "gap") {
        if (slide) {
          const reach = ((p.x - slide.from.x) * slide.dir.x + (p.y - slide.from.y) * slide.dir.y - slide.grip) / slide.length;
          space(s, Math.max(0, Math.min(1, reach)) * SPACE_MOST, slide.phase);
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

    const release = (event: PointerEvent) => {
      if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
      pending = null;
      /* A finger lifted has left. */
      if (event.pointerType === "touch") pointer = null;
    };

    const lift = (event: PointerEvent) => {
      if (band) {
        /* What the band crossed is picked. A click on the empty page lets everything go. */
        if (dragged > CLICK) {
          for (const s of figures) s.picked = crossed(s) || (band.add && s.picked);
        } else if (!band.add) {
          unpick();
        }
        band = null;
        release(event);
        return;
      }
      if (!held) {
        pending = null;
        return;
      }
      const s = held.shape;
      /* A drag let go while still moving glides on. */
      if (held.kind === "turn" && (dragged <= CLICK || event.timeStamp - lastMove > 80 || reduce.matches)) s.spin.rate = 0;
      if (held.fromDock) {
        /* A dot only clicked goes out onto the page by itself. One let go before it has left the dock goes back in. */
        if (dragged <= CLICK) s.goal = clearing(s);
        else if (s.mid[1] < dockTop + R) discard(s);
      }
      /* A figure that was only clicked is picked, and nothing else is. */
      if (!held.fromDock && held.plain && held.kind !== "gap" && dragged <= CLICK && figures.includes(s)) {
        unpick();
        s.picked = true;
      }
      /* A block that was turned and has been pushed flat lies down on the page, to be looked at. */
      if (held.kind === "c" && dragged > CLICK && Math.abs(s.height) < CELL / 2 && s.turned) home(s);
      if ((held.kind === "move" || held.kind === "grab") && dragged > CLICK) {
        /* Let go over the mouth of an arch that is awake, what was in the hand goes down it. */
        const p = at(event);
        const group = held.group;
        const maw = maws().find((each) => !group.includes(each.pit) && Math.hypot(p.x - each.at.x, p.y - each.at.y) < each.r);
        if (maw) for (const other of group) if (figures.includes(other) && !other.single && !has(other, "void")) swallow(other, maw.down.x, maw.down.y);
      }
      held = null;
      slide = null;
      delete canvas.dataset.held;
      release(event);
    };

    const leave = () => {
      if (!held && !band) pointer = null;
    };

    /** Set a turned figure back to how it stood before it was turned. */
    const home = (s: Figure) => {
      if (!s.turned || bound(s)) return;
      s.homing = true;
      s.spin.rate = 0;
    };

    /**
     * Twice on a figure, and it calms down: it stops whatever it was doing,
     * comes down to a size that can be picked up, and stands as it stood
     * before it was turned.
     */
    const twice = (event: MouseEvent) => {
      const hit = under(at(event));
      if (!hit || hit.part !== "body") return;
      const s = hit.shape;
      if (s.single || s.gulp) return;
      const big = spanOf(s) / CELL > CALM + 0.5;
      if (!s.alive && !big && (!s.turned || bound(s))) return;
      mark();
      if (s.alive) {
        unbody(s);
        s.alive = false;
        s.spin.rate = 0;
        s.goal = null;
        /* A line that stops is something to knock against just as it lies. */
        for (const part of s.parts) {
          const w = wires.get(part);
          if (w) tell(part, w);
        }
        s.rev += 1;
      }
      s.pulse = 1;
      if (big) {
        /* As deep for its size as it was, to the cell. */
        const k = (CALM * CELL) / spanOf(s);
        const deep = Math.round((s.height * k) / CELL) * CELL;
        s.calm = { apart: CALM * CELL * Math.SQRT2, height: deep === 0 && Math.abs(s.height) > CELL / 2 ? Math.sign(s.height) * CELL : deep };
      }
      home(s);
    };

    /**
     * Make one figure of the picked ones. If none of them has been turned they
     * are laid flat in one square, each as deep as it was beside the deepest,
     * and what lies on another stands proud of it. Otherwise they are kept
     * exactly as they stand, and the new figure is a turned one.
     */
    const merge = () => {
      const members = figures.filter((s) => s.picked && !s.single && spanOf(s) > 0.5);
      if (members.length < 2 || held || band) return;
      mark();
      const flat = members.every((s) => !s.turned && !bound(s));
      const frames = members.map((s) => {
        const span = spanOf(s);
        if (flat) {
          const out: Vec = [0, 0, 1];
          const [right, up] = uprightOf([s.dir.x, s.dir.y, 0], out);
          return { s, span, right, up, out, at: [s.mid[0], s.mid[1], 0] as Vec, depth: 0 };
        }
        const [right, up] = uprightOf(s.X, s.Z);
        return { s, span, right, up, out: s.Z, at: [s.mid[0], s.mid[1], 1.5 - extent(s, right, up).lowest] as Vec, depth: s.height };
      });
      /* The square that holds them all, a whole number of cells a side. */
      let left = Infinity;
      let right = -Infinity;
      let bottom = Infinity;
      let top = -Infinity;
      for (const f of frames) {
        for (let i = 0; i < 8; i += 1) {
          const x = (i & 1 ? 0.5 : -0.5) * f.span;
          const y = (i & 2 ? 0.5 : -0.5) * f.span;
          const z = i & 4 ? f.depth : 0;
          const px = f.at[0] + f.right[0] * x + f.up[0] * y + f.out[0] * z;
          const py = f.at[1] + f.right[1] * x + f.up[1] * y + f.out[1] * z;
          left = Math.min(left, px);
          right = Math.max(right, px);
          bottom = Math.min(bottom, py);
          top = Math.max(top, py);
        }
      }
      const side = Math.max(LEAST, Math.ceil(Math.max(right - left, top - bottom) / CELL - 0.001)) * CELL;
      const cx = (left + right) / 2;
      const cy = (bottom + top) / 2;
      const tallest = members.reduce((most, s) => (Math.abs(s.height) > Math.abs(most) ? s.height : most), 0);
      const flatOne = (s: Figure) => Math.abs(s.height) < 0.5;
      const parts: Part[] = [];
      const vines: Vine[] = [];
      for (const f of frames) {
        const k = f.span / side;
        const placing = [
          f.right[0] * k,
          f.right[1] * k,
          f.right[2] * k,
          f.up[0] * k,
          f.up[1] * k,
          f.up[2] * k,
          f.out[0] * k,
          f.out[1] * k,
          f.out[2] * k,
          (f.at[0] - cx) / side,
          (f.at[1] - cy) / side,
          f.at[2] / side,
        ];
        /* A drawing merged into a block goes right through it, like a layer of its own sketch would. */
        const share = Math.abs(tallest) < 0.5 ? 1 : flatOne(f.s) ? (flat ? 1 : 0) : f.s.height / tallest;
        const mine = settled(f.s).map((part): Part => ({ ...part, m: compose(placing, part.m), deep: part.deep * share }));
        /* What has grown from it comes too, stem and all. */
        for (const vine of f.s.vines) vines.push({ ...cloneVine(vine), m: compose(placing, vine.m) });
        if (flat) {
          let bump = 0;
          for (const part of mine) {
            for (const below of parts) {
              if (!overlap(part, below)) continue;
              bump = Math.max(bump, below.lift + tiersOf(below) + 1 - part.lift);
              /* What lies on something deeper goes as deep, or it would be lost inside it. */
              if (Math.abs(part.deep) < Math.abs(below.deep)) part.deep = below.deep;
            }
          }
          mine.forEach((part) => (part.lift += bump));
        }
        parts.push(...mine);
      }
      const whole = figure(parts, cx, cy);
      Object.assign(whole, {
        single: false,
        apart: side * Math.SQRT2,
        height: tallest,
        third: 1,
        picked: true,
        pulse: 1,
        weight: members.some((s) => s.weight),
        alive: members.some((s) => s.alive),
        vines,
      });
      if (!flat) {
        Object.assign(whole, {
          turned: true,
          X: [Math.SQRT1_2, -Math.SQRT1_2, 0],
          Y: [Math.SQRT1_2, Math.SQRT1_2, 0],
          Z: [0, 0, 1],
        });
      }
      settle(whole);
      members.forEach(discard);
      figures.push(whole);
    };

    const pressed = (event: KeyboardEvent) => {
      if (held || band) return;
      const command = event.metaKey || event.ctrlKey;
      const letter = event.key.toLowerCase();
      if (command && letter === "z") {
        event.preventDefault();
        if (event.shiftKey) redo();
        else undo();
        return;
      }
      if (command && letter === "y") {
        event.preventDefault();
        redo();
        return;
      }
      if (command && letter === "a") {
        event.preventDefault();
        figures.forEach((s) => (s.picked = !s.single));
        return;
      }
      if ((command && letter === "g") || (!command && !event.altKey && letter === "m")) {
        if (command) event.preventDefault();
        merge();
        return;
      }
      if (command) return;
      if (event.key === "Escape") {
        /* First whatever is picked is let go; with nothing picked, everything turned is set back. */
        if (pickedOnes().length) unpick();
        else if (figures.some((s) => s.turned && !bound(s))) {
          mark();
          figures.forEach(home);
        }
      }
      if ((event.key === "Backspace" || event.key === "Delete") && figures.length) {
        const chosen = pickedOnes();
        const going = chosen.length ? chosen : [figures[figures.length - 1]];
        if (going.length === 1 && going[0].single && figures.length === 1) return;
        mark();
        going.forEach(discard);
      }
    };

    /** A dot is taken out of the dock: it is made under the pointer and comes along in the hand until it is let go. */
    const refill = (place: number) => {
      const timer = window.setTimeout(() => {
        timers.delete(timer);
        waiting[place] = docked[place];
        delete places[place].dataset.empty;
      }, REFILL);
      timers.add(timer);
    };
    const take = (place: number, event: PointerEvent) => {
      const sym = waiting[place];
      if (held || band || !sym) return;
      event.preventDefault();
      mark();
      unpick();
      const p = at(event);
      const s = figure(fresh(sym), p.x, p.y);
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
      mark();
      const box = places[place].getBoundingClientRect();
      const frame = canvas.getBoundingClientRect();
      const s = figure(fresh(sym), box.left + box.width / 2 - frame.left - width / 2, tall / 2 - (box.top + box.height / 2 - frame.top));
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

    /**
     * A figure's outline as it is seen, in convex pieces about the middle of the
     * block. A part with a form of its own is cut across its depth, so that a
     * sphere is something like round to whatever lands on it.
     */
    const outline = (s: Figure): Float32Array[] => {
      const [right, up] = uprightOf(s.X, s.Z);
      const span = spanOf(s);
      const hx = (s.Z[0] * s.height) / 2;
      const hy = (s.Z[1] * s.height) / 2;
      const hulls: Float32Array[] = [];
      for (const part of s.parts) {
        const depth = standOf(s, part);
        const way = depth < 0 ? -1 : 1;
        for (const layer of part.sym.layers) {
          if (!layer.pieces.length) continue;
          const cuts = slabs(layer, depth, part.gap);
          for (const piece of layer.pieces) {
            for (let k = 0; k < cuts.length - 1; k += 1) {
              if (cuts[k + 1].apart || (cuts[k].s < 0.001 && cuts[k + 1].s < 0.001)) continue;
              const hull = new Float32Array(piece.points.length * 4);
              let i = 0;
              for (const cut of [cuts[k], cuts[k + 1]]) {
                const cos = Math.cos(cut.turn) * cut.s;
                const sin = Math.sin(cut.turn) * cut.s;
                for (const q of piece.points) {
                  const x = q.x - piece.centre.x;
                  const y = q.y - piece.centre.y;
                  const p = within(part.m, piece.centre.x + x * cos - y * sin, piece.centre.y + x * sin + y * cos, way * cut.z);
                  hull[i] = (right[0] * p[0] + up[0] * p[1] + s.Z[0] * p[2]) * span - hx;
                  hull[i + 1] = (right[1] * p[0] + up[1] * p[1] + s.Z[1] * p[2]) * span - hy;
                  i += 2;
                }
              }
              hulls.push(hull);
            }
          }
        }
      }
      return hulls;
    };

    /** Which way a ship's nose is pointing on the page, as it stands. */
    const noseOf = (s: Figure) => {
      const [right, up] = uprightOf(s.X, s.Z);
      for (const part of s.parts) {
        const nose = NOSES[part.sym.id.split("/")[0]];
        if (!nose) continue;
        const m = part.m;
        const x = m[0] * nose[0] + m[3] * nose[1];
        const y = m[1] * nose[0] + m[4] * nose[1];
        const z = m[2] * nose[0] + m[5] * nose[1];
        const px = right[0] * x + up[0] * y + s.Z[0] * z;
        const py = right[1] * x + up[1] * y + s.Z[1] * z;
        if (Math.hypot(px, py) > 0.001) return Math.atan2(py, px);
      }
      return Math.PI / 2;
    };

    const embody = (s: Figure, fixed: boolean) => {
      if (!physics) return;
      const middle = see(s, 0, 0, s.height / 2);
      const gait = !fixed && roams(s) ? gaitOf(s) : null;
      /* A ship is stopped by nothing but the edges of the page. */
      const flies = gait !== null && !s.weight && soars(s);
      /* A saw in the air is a round with no grip, or its turning would roll it off what it is at, and its teeth knock it away. */
      const slick = gait === "saw" && !s.weight;
      /* Without weight, one that moves itself floats. Not a ball: a ball that does not fall is nothing. */
      const floats = !fixed && !s.weight && gait !== "ball";
      const body = physics.body(fixed, middle[0], middle[1], outline(s), floats, flies, slick, gait === "ball" ? BOUNCE : 0);
      s.body = body;
      owners.set(body.handle, s);
      s.stood = { X: vec(s.X), Y: vec(s.Y), Z: vec(s.Z), z: middle[2] };
      if (!fixed && roams(s)) {
        const nose = noseOf(s);
        s.mind = {
          nose,
          aim: nose,
          until: 0,
          dash: 0,
          mood: "scout",
          mark: null,
          seen: null,
          bored: clock + 1300 + Math.random() * 1500,
          act: "run",
          pass: 0,
          burst: 0,
          shots: 0,
          way: Math.random() < 0.5 ? -1 : 1,
          stuck: 0,
          trail: [],
          rise: 0,
          dodge: null,
          side: 0,
          last: "round",
          swell: Math.random() * Math.PI * 2,
          verve: 0.78 + Math.random() * 0.34,
          far: 0,
          farTo: 0,
          farAt: 0,
          perch: null,
          sat: false,
          was: null,
          bit: 0,
          keen: 0,
          prey: null,
          shot: clock + 500 + Math.random() * 1500,
          bob: "heavy",
          next: Math.random() < 0.5 ? "throw" : "bubble",
          turn: clock + 1800 + Math.random() * 3600,
          tired: clock + 12000 + Math.random() * 9000,
          since: 0,
          from: { x: 0, y: 0 },
          back: { x: 0, y: 0 },
          fling: { x: 0, y: 0 },
        };
      }
      if (!fixed && s.kick) body.setLinvel(s.kick, true);
      s.kick = null;
    };

    /** A figure's outline has changed: its body is made again, going as it was and with the same things in mind. */
    const rebody = (s: Figure) => {
      const body = s.body;
      if (!body) return;
      if (!bound(s)) {
        /* One that only stands there gets another on the next frame. */
        unbody(s);
        return;
      }
      const mind = s.mind;
      const going = body.linvel();
      const speed = { x: going.x, y: going.y };
      const turning = body.angvel();
      unbody(s);
      embody(s, false);
      const made = s.body as Body | null;
      if (!made) return;
      made.setLinvel(speed, true);
      made.setAngvel(turning, true);
      /* Its nose is wherever it has turned to, and the new body starts from there. */
      if (mind && s.mind) s.mind = { ...mind, nose: s.mind.nose };
    };

    /** Note where everything is, for the ships to keep clear of. */
    const survey = () => {
      things = [];
      for (const s of figures) {
        const span = spanOf(s);
        /* A line on the page is nothing to keep clear of, and nor is a hole in it. */
        if (s.single || span <= 0.5 || wiry(s) || hollow(s)) continue;
        const grown = sized(s);
        const half = s.height / 2;
        const speed = s.body && bound(s) ? s.body.linvel() : null;
        const vx = speed?.x ?? 0;
        const vy = speed?.y ?? 0;
        const flies = s.mind !== null && soars(s);
        if (s.parts.length > 1 && !flies) {
          /* Something of several parts that stands on the page is as many things to keep clear of, so that there is a way between them. */
          for (const part of s.parts) {
            const from = within(part.m, 0, 0, 0);
            const to = within(part.m, 0, 0, standOf(s, part));
            things.push({
              s,
              ax: s.mid[0] + (s.right[0] * from[0] + s.up[0] * from[1] + s.Z[0] * from[2]) * span,
              ay: s.mid[1] + (s.right[1] * from[0] + s.up[1] * from[1] + s.Z[1] * from[2]) * span,
              bx: s.mid[0] + (s.right[0] * to[0] + s.up[0] * to[1] + s.Z[0] * to[2]) * span,
              by: s.mid[1] + (s.right[1] * to[0] + s.up[1] * to[1] + s.Z[1] * to[2]) * span,
              r: span * scaleOf(part.m) * 0.6,
              vx,
              vy,
              floor: s.floor,
              roof: s.roof,
              flies: false,
            });
          }
          continue;
        }
        const mx = s.mid[0] + s.Z[0] * half;
        const my = s.mid[1] + s.Z[1] * half;
        /* Its room runs from `low` to `high` along its depth, about the middle of the block. */
        const from = (s.low * span - half) * grown;
        const to = (s.high * span - half) * grown;
        things.push({
          s,
          ax: mx + s.Z[0] * from,
          ay: my + s.Z[1] * from,
          bx: mx + s.Z[0] * to,
          by: my + s.Z[1] * to,
          r: span * 0.6 * grown,
          vx,
          vy,
          floor: s.floor,
          roof: s.roof,
          flies,
        });
      }
    };

    /* The point of a thing's line that is nearest to somewhere, left in `nearX` and `nearY`, and how far off it is. */
    let nearX = 0;
    let nearY = 0;
    const nearest = (x: number, y: number, thing: Thing) => {
      const dx = thing.bx - thing.ax;
      const dy = thing.by - thing.ay;
      const length = dx * dx + dy * dy;
      const along = length > 1e-6 ? Math.max(0, Math.min(1, ((x - thing.ax) * dx + (y - thing.ay) * dy) / length)) : 0;
      nearX = thing.ax + dx * along;
      nearY = thing.ay + dy * along;
      return Math.hypot(x - nearX, y - nearY);
    };

    /**
     * How a ship keeps clear of everything else. It looks along the way it is
     * going for whatever it would meet. What it is already well above or behind
     * it simply stays above or behind until it is past. Anything else it gets
     * past in one of three ways: round it, steering; up over it, nearer the
     * viewer and so bigger; or down behind it and the page, further off and
     * smaller. Of two ships the higher keeps above the lower, and the lower
     * takes no notice. It comes back with how far off the page to make for,
     * whether to ease off while it gets there, and how much of a hurry it is in.
     */
    const clearOf = (s: Figure, mind: Mind, at: Point, speed: Point, heading: number, now: number, cornered: boolean, inHand: boolean, facing: Figure | null) => {
      const me = things.find((thing) => thing.s === s);
      const reach = me ? me.r + Math.hypot(me.bx - me.ax, me.by - me.ay) / 2 : spanOf(s) * 0.6 * loom(mind.rise);
      const stands = Math.max(0, s.roof - s.floor);
      const fast = Math.hypot(speed.x, speed.y);
      /* Hardly moving, it looks where its nose is pointing. */
      const vx = fast > 30 || inHand ? speed.x : Math.cos(heading) * 120;
      const vy = fast > 30 || inHand ? speed.y : Math.sin(heading) * 120;
      type Met = { thing: Thing; when: number; near: number; least: number; x: number; y: number; overAt: number; underAt: number; above: boolean; below: boolean };
      const met: Met[] = [];
      /* No higher than this while a ship is passing overhead, if there is nothing to make it. */
      let cap = Infinity;
      for (const thing of things) {
        /* What it has stopped to look at is not in its way. */
        if (thing.s === s || thing.s === facing) continue;
        const wx = vx - thing.vx;
        const wy = vy - thing.vy;
        const room = reach + thing.r + 8;
        let when = -1;
        let least = Infinity;
        let near = 0;
        let x = 0;
        let y = 0;
        for (let i = 0; i <= 8; i += 1) {
          const t = (i / 8) * AHEAD;
          const d = nearest(at.x + wx * t, at.y + wy * t, thing);
          if (i === 0) {
            near = d;
            x = nearX;
            y = nearY;
          }
          least = Math.min(least, d);
          if (when < 0 && d < room) when = t;
        }
        if (when < 0) continue;
        if (thing.flies) {
          const theirs = thing.s.mind?.rise ?? 0;
          const higher = mind.rise !== theirs ? mind.rise > theirs : figures.indexOf(s) > figures.indexOf(thing.s);
          if (!higher) {
            cap = Math.min(cap, thing.floor - CLEAR - stands);
            continue;
          }
        }
        const overAt = thing.roof + CLEAR;
        met.push({ thing, when, near, least, x, y, overAt, underAt: -SINK, above: mind.rise >= overAt - 6, below: !thing.flies && s.roof <= thing.floor - 2 });
      }
      /* What is in its way and stands on the page is what it has to choose a way past. */
      const threats = met.filter((m) => !m.above && !m.below).sort((a, b) => a.when - b.when);
      const standing = threats.filter((m) => !m.thing.flies);
      const first = standing[0];
      if (!first) {
        if (mind.dodge) mind.last = mind.dodge;
        mind.dodge = null;
        mind.side = 0;
      } else if (inHand) {
        /* In the hand it goes wherever it is taken, and is lifted over whatever that is across. */
        mind.dodge = "over";
      } else if (!mind.dodge) {
        const size = first.thing.r + Math.hypot(first.thing.bx - first.thing.ax, first.thing.by - first.thing.ay) / 2;
        let how: Dodge;
        if (!cornered && first.least > (reach + first.thing.r) * 0.6) {
          /* It would only clip it: a little to one side is enough. */
          how = "round";
        } else if (first.overAt - mind.rise <= 40) {
          /* Nearly high enough as it is. */
          how = "over";
        } else if (mind.rise < -40 || first.thing.roof > 340) {
          /* Already low, or it is too tall to be worth the climb. */
          how = "under";
        } else {
          /* Otherwise each way in turn. */
          const turns: Dodge[] = ["under", "over", "round"];
          how = turns[(turns.indexOf(mind.last) + 1) % turns.length];
          if (how === "round" && (cornered || size > 130)) how = "under";
        }
        mind.dodge = how;
      }
      let hurry = 1;
      for (const m of threats) {
        if (m.near >= (reach + m.thing.r) * 0.8) continue;
        /* Already in among it, however that came about: out by whichever way is quicker. */
        hurry = 2.4;
        if (process.env.NODE_ENV !== "production" && m.near < (reach + m.thing.r) * 0.6) clashes += 1;
        if (!m.thing.flies && mind.dodge === "round") mind.dodge = climbs(m.overAt - mind.rise) <= climbs(mind.rise + SINK) ? "over" : "under";
      }

      /* How far off the page it may be: no lower than clears what it is over, no higher than is behind what it is under. */
      let lo = -SINK;
      let hi = Infinity;
      for (const m of met) {
        if (m.above || m.thing.flies) lo = Math.max(lo, m.overAt);
        else if (m.below) hi = -SINK;
        else if (mind.dodge === "over") lo = Math.max(lo, m.overAt);
        else if (mind.dodge === "under") hi = -SINK;
      }
      /* Left to itself it drifts nearer and further off. It cannot be over one thing and behind another at once: behind wins, since everything can be got behind. */
      const drift = inHand ? 0 : 110 * Math.sin(now / 3100 + mind.swell);
      const goal = hi < lo ? hi : Math.min(hi, Math.max(lo, Math.min(drift, cap)));

      /* What that does not get it past, or not in time, it goes round as well, easing off. */
      let brake = false;
      let round: Met | null = null;
      for (const m of threats) {
        const far = goal >= m.overAt - 6 ? m.overAt - 6 - mind.rise : !m.thing.flies && goal <= -SINK ? mind.rise + SINK * 0.93 : Infinity;
        if (far === Infinity) {
          round = round ?? m;
          if (mind.dodge !== "round" || m.thing.flies || m.when < 0.25) brake = true;
        } else if (m.when < climbs(far) / hurry) {
          round = round ?? m;
          brake = true;
        }
      }
      if (round && !inHand) {
        if (!mind.side) {
          const cross = vx * (round.y - at.y) - vy * (round.x - at.x);
          mind.side = Math.abs(cross) < 0.001 ? mind.way : cross > 0 ? -1 : 1;
        }
        const open = round.near - reach - round.thing.r;
        /* Close to, it goes along the side of it and a little away. Further off, it only bears away from it. */
        /* And so does one that has stopped: it has no way it is going to bear away from, and its nose it would only chase. */
        mind.aim = wrap(
          open < 60 || fast <= 30
            ? Math.atan2(round.y - at.y, round.x - at.x) + mind.side * (Math.PI / 2 + 0.7 * Math.max(0, Math.min(1, 1 - open / 60)))
            : Math.atan2(vy, vx) + mind.side * (0.45 + 0.9 * (1 - round.when / AHEAD)),
        );
        mind.until = Math.max(mind.until, now + 380);
      } else if (!round) {
        mind.side = 0;
      }
      return { goal, brake, hurry };
    };

    /** A ship shoots, if there is anything on the page ahead of it and near enough to shoot at. */
    const shoot = (s: Figure, x: number, y: number, heading: number) => {
      if (bolts.length >= 48) return false;
      let aimed = false;
      for (const thing of things) {
        if (thing.s === s || thing.flies) continue;
        const far = nearest(x, y, thing);
        if (far > RANGE || far < thing.r) continue;
        if (Math.abs(wrap(Math.atan2(nearY - y, nearX - x) - heading)) < 0.5) {
          aimed = true;
          break;
        }
      }
      if (!aimed) return false;
      const cos = Math.cos(heading);
      const sin = Math.sin(heading);
      bolts.push({ x: x + cos * 18, y: y + sin * 18, vx: cos * BOLT, vy: sin * BOLT, born: clock, from: s });
      return true;
    };

    /**
     * Someone picks one of the balls that are lying about, swings it back and
     * throws it at a side of the page as hard as they can, to see how far it
     * will bounce. One at a time, and not straight after the last.
     */
    const pitcher = (now: number) => {
      if (now < pitch || !physics) return;
      const ready = reduce.matches
        ? []
        : figures.filter((s) => {
            const mind = s.mind;
            return mind !== null && s.body !== null && s.alive && gaitOf(s) === "ball" && mind.bob === "heavy" && mind.next === "throw" && now > mind.turn && mind.stuck >= 8 && mineOf(s) === null;
          });
      const s = ready[Math.floor(Math.random() * ready.length)];
      const mind = s?.mind;
      if (!s || !mind || !s.body) {
        pitch = now + 200;
        return;
      }
      const at = s.body.translation();
      /* More often than not at the side that is further off, and a little up from level. */
      const further = at.x < 0 ? 1 : -1;
      const side = Math.random() < 0.72 ? further : -further;
      const tilt = 0.06 + Math.random() * 0.34;
      const pace = THROW + Math.random() * 900;
      const r = spanOf(s) / 2;
      const swing = SWING + r * 0.5 + Math.random() * 46;
      mind.fling = { x: side * Math.cos(tilt) * pace, y: Math.sin(tilt) * pace };
      mind.from = { x: at.x, y: at.y };
      /* Back, and up: far enough up to go over the heads of the ones still lying there. */
      mind.back = {
        x: Math.max(-width / 2 + r, Math.min(width / 2 - r, at.x - side * swing)),
        y: Math.min(tall / 2 - r, at.y + r * 2.1 + 16 + Math.random() * 36),
      };
      mind.since = now;
      mind.bob = "wind";
      pitch = now + WIND + HANG + 500 + (Math.random() * 1500) / (1 + ready.length / 8);
    };

    /** One step of whatever a figure that moves itself has in mind. */
    const drive = (s: Figure, now: number, inHand: boolean) => {
      const body = s.body;
      const mind = s.mind;
      if (!body || !mind || !physics) return;
      const at = body.translation();
      const speed = body.linvel();
      /* Near an edge of the page it makes for the middle. */
      const edge = 120;
      const fx = at.x < -width / 2 + edge ? 1 : at.x > width / 2 - edge ? -1 : 0;
      const fy = at.y < dockTop + edge ? 1 : at.y > tall / 2 - edge ? -1 : 0;
      const gait = gaitOf(s);
      /* A butterfly is a ship that is in no hurry: it does not dart, or become a shard, or shoot. What it notices it goes to and stays by. */
      const gentle = gentleOf(s);
      /* However it gets about, a ship in it shoots. */
      if (!inHand && !gentle && has(s, "ship") && !soars(s) && now > mind.shot) {
        const fired = shoot(s, at.x, at.y, mind.nose + body.rotation());
        mind.shot = now + (fired ? (Math.random() < 0.55 ? 150 : 900 + Math.random() * 1700) : 220);
      }
      if (gait === "ball") {
        /*
         * A ball is a bouncy ball: it falls, and comes off whatever it hits with nearly all its speed, until it has
         * none left, and lies there. Now and then it is a bubble instead, and goes up as if a breath of air had
         * it, until all at once it is heavy again. And now and then it is the one that is picked: swung back, and
         * thrown. It does not get itself up off the ground.
         */
        const fast = Math.hypot(speed.x, speed.y);
        mind.stuck = fast < 50 ? mind.stuck + 1 : 0;
        const weigh = (g: number) => {
          if (body.gravityScale() !== g) body.setGravityScale(g, true);
        };
        if (inHand || reduce.matches) {
          /* In the hand it is only a ball. */
          if (mind.bob !== "heavy") {
            mind.bob = "heavy";
            mind.turn = now + 1500 + Math.random() * 2500;
          }
          weigh(1);
          mind.rise += (0 - mind.rise) * 0.2;
          return;
        }
        if (mind.bob === "wind") {
          /* Back it goes, slowing, and a little up; it hangs there a moment; and it is let fly, spinning. */
          weigh(0);
          mind.rise += (LIGHT / 2 - mind.rise) * 0.12;
          const t = Math.min(1, (now - mind.since) / WIND);
          /* A swing: back first, and then up. */
          const gx = mind.from.x + (mind.back.x - mind.from.x) * (1 - (1 - t) * (1 - t));
          const gy = mind.from.y + (mind.back.y - mind.from.y) * t * t * (3 - 2 * t);
          const way = mind.fling.x < 0 ? -1 : 1;
          if (now - mind.since < WIND + HANG) {
            body.setLinvel({ x: (gx - at.x) * 16, y: (gy - at.y) * 16 }, true);
            body.setAngvel(way * 4 * (1 - t), true);
            return;
          }
          weigh(1);
          body.setLinvel(mind.fling, true);
          body.setAngvel(-way * (9 + Math.random() * 9), true);
          mind.bob = "heavy";
          mind.next = "bubble";
          mind.turn = now + 3800 + Math.random() * 4200;
          mind.stuck = 0;
          s.pulse = Math.max(s.pulse, 0.5);
          return;
        }
        if (mind.bob === "heavy") {
          weigh(1);
          mind.rise += (0 - mind.rise) * 0.22;
          /* What it comes down on, or goes into, at any speed, flinches. */
          if (fast > 900) {
            physics.touching(body, (other) => {
              const whose = owners.get(other.handle);
              if (whose && whose !== s) whose.pulse = Math.max(whose.pulse, 0.35);
            });
          }
          /* A breath of air has it: its turn has come, or it has lain there long enough waiting to be picked. */
          if (now > (mind.next === "bubble" ? mind.turn : mind.tired) && fast < 320) {
            mind.bob = "bubble";
            mind.turn = now + 2600 + Math.random() * 4600;
          }
          return;
        }
        /* A bubble: up, not fast and never quite straight, and no weight to it at all. */
        weigh(0);
        mind.rise += (LIGHT - mind.rise) * 0.05;
        const up = (0.56 + 0.44 * Math.sin(now / 2300 + mind.swell * 1.7)) * WAFT * mind.verve;
        const across = 54 * Math.sin(now / 1500 + mind.swell) + 26 * Math.sin(now / 610 + mind.swell * 2.3);
        physics.push(body, (across - speed.x) * 2.4, (up - speed.y) * 2.4);
        if (now > mind.turn) {
          /* And all at once it is heavy again. */
          mind.bob = "heavy";
          mind.next = "throw";
          mind.turn = now + 1800 + Math.random() * 2600;
          mind.tired = mind.turn + 9000 + Math.random() * 9000;
          mind.stuck = 0;
          weigh(1);
        }
        return;
      }
      if (gait === "saw") {
        /* Whatever else it is, a saw spins, so it has no nose to steer by: it is simply pushed the way it means to go. */
        const ship = has(s, "ship");
        body.setAngvel(mind.way * SAW, true);
        if (inHand) return;
        if (s.weight) {
          /* On the ground it runs along like a wheel, and turns back when it is getting nowhere. */
          mind.stuck = Math.hypot(speed.x, speed.y) < 14 ? mind.stuck + 1 : 0;
          if (mind.stuck > 45) {
            mind.way = -mind.way;
            mind.stuck = 0;
          }
          return;
        }
        if (now < mind.keen && now - mind.bit > 350) {
          /* It has slipped off what it was at, and looks about again. */
          mind.keen = 0;
          mind.until = 0;
        }
        if (now > mind.until) {
          /* More often than not it makes for something it could be at. */
          const prey = figures.filter((other) => other !== s && !other.single && mineOf(other) === null && !wiry(other) && !(other.alive && (has(other, "saw") || soars(other))));
          mind.prey = prey.length && Math.random() < 0.65 ? prey[Math.floor(Math.random() * prey.length)] : null;
          if (!mind.prey) mind.aim = Math.random() * Math.PI * 2;
          mind.until = now + (1200 + Math.random() * 2400) / (ship ? 1.6 * mind.verve : 1);
        }
        if (mind.prey && now >= mind.keen) {
          /* It keeps on at what it is after, wherever it is carried meanwhile. */
          if (figures.includes(mind.prey)) mind.aim = Math.atan2(mind.prey.mid[1] - at.y, mind.prey.mid[0] - at.x);
          else mind.prey = null;
        }
        if (fx || fy) mind.aim = Math.atan2(fy || Math.sin(mind.aim), fx || Math.cos(mind.aim));
        /* One that is a ship as well gets about as fast as a ship does, and one that is at something bears down on it. */
        const burn = ship ? 560 * mind.verve : now < mind.keen ? 560 : 300;
        const drag = ship ? 1.6 : 1.1;
        physics.push(body, Math.cos(mind.aim) * burn - speed.x * drag, Math.sin(mind.aim) * burn - speed.y * drag);
        return;
      }
      /*
       * A ship in the air is a scout. It looks about. It notices something, and comes round to face it. It goes at it,
       * shooting, run after run, or stands off and lets it have everything. Then it has had enough, and is off looking
       * about again, for something else.
       */
      let hold = false;
      /* What a butterfly is on, or on its way to. */
      let perch: Thing | null = null;
      if (!inHand && soars(s)) {
        const facing = mind.nose + body.rotation();
        if (gentle) {
          /* It is nearer and further off by turns, and takes its time about it. */
          if (mind.mood === "scout" && now > mind.farAt) {
            mind.farTo = Math.pow(Math.random(), 0.7);
            mind.farAt = now + 2200 + Math.random() * 4200;
          }
          mind.far += (mind.farTo - mind.far) * (1 - Math.exp(-STEP / 1.2));
        }
        if (gentle && mind.mood === "hunt") {
          /*
           * A butterfly that has noticed something goes and sits on it, and opens and shuts its wings there. It goes
           * where that goes, if it goes gently. It is off again when it has sat long enough, and at once if what it is
           * on is taken up, or moves under it.
           */
          const mark = mind.mark;
          const thing = mark && figures.includes(mark) && mineOf(mark) === null ? (things.find((each) => each.s === mark && !each.flies) ?? null) : null;
          const spot =
            thing && mind.perch
              ? { x: thing.ax + (thing.bx - thing.ax) * mind.perch.u + mind.perch.x, y: thing.ay + (thing.by - thing.ay) * mind.perch.u + mind.perch.y }
              : null;
          const shaken = spot !== null && mind.sat && mind.was !== null && Math.hypot(spot.x - mind.was.x, spot.y - mind.was.y) > STARTLE;
          if (!spot || !thing || shaken || now > mind.bored) {
            const startled = mind.sat && (shaken || !spot);
            mind.mood = "scout";
            mind.seen = mark;
            mind.mark = null;
            mind.perch = null;
            mind.sat = false;
            mind.was = null;
            mind.bored = now + (startled ? 2600 : 1200) + Math.random() * 2600;
            mind.aim = startled ? Math.random() * Math.PI * 2 : wrap(facing + (Math.random() - 0.5) * 2.4);
            mind.dash = now + (startled ? 900 : 320);
            mind.until = mind.dash + 300 + Math.random() * 500;
            mind.farTo = startled ? 0 : Math.random();
            mind.farAt = now + 1500 + Math.random() * 2500;
          } else {
            const dx = spot.x - at.x;
            const dy = spot.y - at.y;
            const d = Math.hypot(dx, dy);
            mind.was = spot;
            mind.farTo = PERCHED;
            if (!mind.sat && d < 10 && Math.abs(mind.far - PERCHED) < 0.2) {
              mind.sat = true;
              mind.bored = now + 3400 + Math.random() * 7600;
            }
            if (mind.sat) {
              /* Where it sits, it stays: on that place, wherever that is carried. */
              hold = true;
              body.setLinvel({ x: dx * 12, y: dy * 12 }, true);
            } else {
              mind.aim = Math.atan2(dy, dx);
              /* Close by, it comes in slowly. */
              if (d < 70) mind.dash = 0;
              if (d < 16) {
                hold = true;
                body.setLinvel({ x: dx * 5, y: dy * 5 }, true);
              }
            }
            mind.until = now + 200;
            perch = thing;
          }
        } else if (mind.mood === "hunt") {
          let far = Infinity;
          let mx = 0;
          let my = 0;
          let round = 0;
          if (mind.mark && figures.includes(mind.mark) && mineOf(mind.mark) === null) {
            for (const thing of things) {
              if (thing.s !== mind.mark || thing.flies) continue;
              const d = nearest(at.x, at.y, thing);
              if (d < far) {
                far = d;
                mx = nearX;
                my = nearY;
                round = thing.r;
              }
            }
          }
          if (far === Infinity || now > mind.bored) {
            /* Enough of that, or it has gone: it is off, as likely as not the way it came. */
            mind.mood = "scout";
            mind.seen = mind.mark;
            mind.mark = null;
            mind.bored = now + (700 + Math.random() * 2100) / mind.verve;
            mind.aim = wrap(facing + (Math.random() < 0.5 ? -1 : 1) * (1.1 + Math.random() * 1.8));
            mind.dash = now + 260 + Math.random() * 300;
            mind.until = mind.dash + 120 + Math.random() * 380;
          } else {
            const bearing = Math.atan2(my - at.y, mx - at.x);
            /* It darts to somewhere else about it: off to one side, and away if it is too near. */
            const away = () => {
              mind.act = "peel";
              mind.way = Math.random() < 0.7 ? -mind.way : mind.way;
              mind.aim = wrap(bearing + mind.way * (far < round + CLOSE ? 2.2 + Math.random() * 0.7 : 1.1 + Math.random() * 0.9));
              mind.pass = now + 420 + Math.random() * 380;
              mind.dash = mind.pass;
            };
            if (mind.act === "peel") {
              if (now > mind.pass) {
                if (far < round + CLOSE * 0.6) away();
                else {
                  mind.act = "stare";
                  mind.pass = now + 130 + Math.random() * 120;
                }
              }
            } else {
              mind.aim = bearing;
              if (mind.act === "stare" && now > mind.pass) {
                /* Facing it. From here, if it is near enough, and otherwise it closes in first. */
                mind.act = far < round + CLOSE * 0.6 ? "peel" : far < RANGE * 0.8 ? "stand" : "run";
                if (mind.act === "peel") away();
                mind.pass = mind.act === "peel" ? mind.pass : now + 450 + Math.random() * 850;
              } else if (mind.act === "stand" && now > mind.pass) away();
              else if (mind.act === "run" && far < RANGE * 0.7) {
                mind.act = "stand";
                mind.pass = now + 450 + Math.random() * 850;
              }
              if (mind.act === "run") mind.dash = now + 120;
              else if (mind.act !== "peel") hold = true;
              /* Whenever its nose is on it, it shoots: a burst, a breath, another. */
              if (!gentle && mind.act !== "peel" && mind.act !== "stare" && now > mind.shot && far < RANGE && Math.abs(wrap(bearing - facing)) < 0.24 && bolts.length < 120) {
                const tip = Math.max(12, spanOf(s) * sized(s) * (1 + (LEAD - 1) * s.shard) * 0.5);
                const stray = facing + (Math.random() - 0.5) * 0.09;
                bolts.push({
                  x: at.x + Math.cos(facing) * tip,
                  y: at.y + Math.sin(facing) * tip,
                  vx: Math.cos(stray) * BOLT,
                  vy: Math.sin(stray) * BOLT,
                  born: clock,
                  from: s,
                });
                mind.shots += 1;
                mind.burst -= 1;
                if (mind.burst <= 0) {
                  mind.burst = 4 + Math.floor(Math.random() * 7);
                  mind.shot = now + 150 + Math.random() * 230;
                } else mind.shot = now + RATTLE + Math.random() * 26;
              }
            }
            mind.until = now + 200;
          }
        } else if (now > mind.bored && (gentle || s.shard > 0.85)) {
          /* It notices something: the nearest, more or less, and not what it has only just left. */
          let found: Thing | null = null;
          let best = Infinity;
          for (const thing of things) {
            if (thing.s === s || thing.flies || thing.s === mind.seen || mineOf(thing.s) !== null) continue;
            /* A butterfly sits on nothing that is on its way somewhere, or is too big to be one thing, or is a ball: there is nowhere on a ball to sit. */
            if (gentle && (Math.hypot(thing.vx, thing.vy) > 70 || thing.r > 260 || has(thing.s, "ball"))) continue;
            const d = nearest(at.x, at.y, thing);
            if (d > SIGHT) continue;
            const odds = (320 + d) * (0.3 + Math.random());
            if (odds < best) {
              best = odds;
              found = thing;
            }
          }
          if (found) {
            mind.mood = "hunt";
            mind.mark = found.s;
            mind.act = "stare";
            mind.pass = now + 240 + Math.random() * 200;
            mind.bored = now + 1700 + Math.random() * 3300;
            mind.burst = 4 + Math.floor(Math.random() * 6);
            mind.shot = mind.pass;
            mind.until = now + 200;
            if (gentle) {
              /* Somewhere on the top of it, and so long to get there. */
              mind.perch = { u: 0.72 + 0.28 * Math.random(), x: (Math.random() - 0.5) * found.r * 0.55, y: (Math.random() - 0.5) * found.r * 0.55 };
              mind.sat = false;
              mind.was = null;
              mind.bored = now + 9000;
            } else hold = true;
          } else {
            /* Nothing new: it may go back to what it was at. */
            mind.seen = null;
            mind.bored = now + 500 + Math.random() * 900;
          }
        }
        /* Just woken, it becomes a shard where it is, and then is off. */
        if (!gentle && s.shard < 0.45) hold = true;
      }
      /* A ship has a front, and goes where that points and no other way. It darts: it comes about, sharply as often as not, burns hard along its nose, lets that run out, and comes about again. */
      if (!inHand && now > mind.until) {
        const sharp = Math.random() < 0.4;
        mind.aim = wrap(mind.aim + (Math.random() < 0.5 ? -1 : 1) * (sharp ? 1.5 + Math.random() * 1.2 : 0.3 + Math.random() * 0.9));
        mind.dash = now + 200 + Math.random() * 300;
        mind.until = mind.dash + (120 + Math.random() * 560) / mind.verve;
      }
      if (!inHand && !mind.dodge && soars(s) && mind.mood === "scout") {
        /* Ships keep company: each bears toward where the ones about it are heading and where they are, and off any that is too near. */
        let tx = 0;
        let ty = 0;
        let near = 0;
        for (const other of figures) {
          if (other === s || !other.mind || !other.body || !other.alive || !soars(other)) continue;
          const there = other.body.translation();
          const dx = there.x - at.x;
          const dy = there.y - at.y;
          const far = Math.hypot(dx, dy);
          if (far > FLOCK || far < 1) continue;
          const theirs = other.mind.nose + other.body.rotation();
          const off = far < KEEP ? 2.2 * (1 - far / KEEP) : 0;
          tx += Math.cos(theirs) + (dx / far) * (0.55 - off);
          ty += Math.sin(theirs) + (dy / far) * (0.55 - off);
          near += 1;
        }
        if (near) mind.aim = wrap(mind.aim + Math.max(-0.045, Math.min(0.045, wrap(Math.atan2(ty, tx) - mind.aim))));
      }
      const heading = mind.nose + body.rotation();
      /* It hits nothing: it goes round what is in its way, or up over it, or down behind it. With weight it is on the ground like anything else. */
      const course = soars(s) ? clearOf(s, mind, at, speed, heading, now, fx !== 0 || fy !== 0, inHand, (hold || gentle) && mind.mood === "hunt" ? mind.mark : null) : { goal: 0, brake: false, hurry: 1 };
      /* A butterfly is as high as it is near: right here it is well up off the page. And one that is sitting is on the top of what it sits on. */
      if (gentle && !inHand) course.goal = perch && (mind.sat || nearest(at.x, at.y, perch) < perch.r * 0.5) ? perch.roof + 2 : Math.max(course.goal, (1 - mind.far) * NEARBY);
      const gap = Math.max(-SINK, course.goal) - mind.rise;
      const pace = Math.min(1100, Math.max(150, Math.abs(gap) * 6.5)) * course.hurry;
      mind.rise = Math.min(RISE_MOST, mind.rise + Math.sign(gap) * Math.min(Math.abs(gap), pace * STEP));
      if (inHand) return;
      if (fx || fy) mind.aim = Math.atan2(fy || Math.sin(mind.aim) * 0.4, fx || Math.cos(mind.aim) * 0.4);
      /* Up against something and getting nowhere, it turns about. */
      mind.stuck = !hold && Math.hypot(speed.x, speed.y) < 24 ? mind.stuck + 1 : 0;
      if (mind.stuck > 26) {
        mind.aim = wrap(heading + Math.PI + (Math.random() - 0.5) * 1.2);
        mind.until = now + 900;
        mind.stuck = 0;
      }
      /* A butterfly never goes quite straight. */
      const off = wrap(mind.aim + (gentle && !mind.sat ? 0.55 * Math.sin(now / 340 + mind.swell) + 0.25 * Math.sin(now / 130 + mind.swell * 2) : 0) - heading);
      if (!soars(s)) {
        /* With weight it is a thing on the ground that pushes itself along. */
        body.setAngvel(Math.max(-6, Math.min(6, off * 7)), true);
        const shove = (course.brake ? 150 : Math.cos(off) > 0.3 ? 580 : 180) * mind.verve;
        physics.push(body, Math.cos(heading) * shove - speed.x * 1.6, Math.sin(heading) * shove - speed.y * 1.6);
        return;
      }
      const tack = gentle ? TACK * 0.4 : TACK;
      body.setAngvel(Math.max(-tack, Math.min(tack, off * (gentle ? 6 : 16))), true);
      const nx = Math.cos(heading);
      const ny = Math.sin(heading);
      const along = speed.x * nx + speed.y * ny;
      const across = speed.y * nx - speed.x * ny;
      /* It only burns once its nose is where it means to go. */
      const set = Math.cos(off) > (gentle ? 0.55 : 0.9);
      /* And the further off a butterfly is, the less ground it seems to cover. */
      const burn = hold ? 0 : (course.brake ? 150 : !set ? 0 : gentle ? (now < mind.dash ? 360 : 165) * (0.42 + 0.58 * (1 - FARTHEST * mind.far)) : now < mind.dash ? DART : CRUISE) * mind.verve;
      /* Nearly all that slows it is across it: sideways it has no way of going, and backwards hardly any. Holding where it is, it stops. */
      const drag = hold ? 6 : along > 0 ? 2.2 : 7;
      physics.push(body, nx * (burn - along * drag) + ny * across * KEEL, ny * (burn - along * drag) - nx * across * KEEL);
    };

    /** A square comes off something a saw is at, and is flung the way the saw is turning. */
    const crumble = (x: number, y: number, z: number, size: number, thick: number, look: THREE.Material, from: Point, way: number, into: Point | null = null) => {
      if (crumbs.length >= CRUMBS || reduce.matches) return;
      const mesh = new THREE.Mesh(boxShape, look);
      mesh.castShadow = true;
      mesh.position.set(x, y, z);
      mesh.scale.set(size, size, thick);
      mesh.rotation.z = Math.random() * Math.PI;
      scene.add(mesh);
      let dx = x - from.x;
      let dy = y - from.y;
      const far = Math.hypot(dx, dy) || 1;
      dx /= far;
      dy /= far;
      const flung = 170 + Math.random() * 170;
      const out = 40 + Math.random() * 110;
      /* Down a hole, it goes to the middle of the hole in the time it has, and does not fall. */
      const life = into ? 380 + Math.random() * 140 : CRUMB * (0.7 + Math.random() * 0.6);
      crumbs.push({
        mesh,
        vx: into ? ((into.x - x) / life) * 1000 : -dy * way * flung + dx * out,
        vy: into ? ((into.y - y) / life) * 1000 : dx * way * flung + dy * out,
        size,
        thick,
        born: clock,
        life,
        axis: new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize(),
        rate: (Math.random() < 0.5 ? -1 : 1) * (6 + Math.random() * 10),
        falls: !into,
      });
    };
    const sweep = () => {
      crumbs.forEach((crumb) => scene.remove(crumb.mesh));
      crumbs = [];
      smoke = [];
      bolts = [];
      blasts = [];
    };

    /**
     * A saw takes a bite out of what it is up against: the few squares of the
     * figure's grid that are nearest to where the two touch and have anything
     * in them. They are taken out of the figure's own sketches, so what is
     * left is still a sketch pulled out to a depth, and each comes away as a
     * crumb. It is the same figure afterwards, only with less of it. What
     * goes down into the page takes what is over its mouth the same way, a
     * few squares at a time, and those go down it: `into` is where.
     */
    const bite = (target: Figure, points: Point[], saw: Figure | null, into: Point | null = null): boolean => {
      if (saw && (!saw.body || !saw.mind)) return false;
      const { right, up } = target;
      const det = right[0] * up[1] - right[1] * up[0];
      /* Seen edge-on there is no saying where on the sketch the saw is. */
      if (Math.abs(det) < 0.2) return false;
      const span = spanOf(target);
      const biggest = target.parts.reduce((most, part) => Math.max(most, scaleOf(part.m)), 0);
      if (span <= 0.5 || biggest <= 0) return false;
      const grain = GRAIN * Math.max(1, Math.round((span * biggest) / (GRAIN * ACROSS)));
      const step = grain / span;
      const half = target.height / 2;
      const ox = target.mid[0] + target.Z[0] * half;
      const oy = target.mid[1] + target.Z[1] * half;
      const line = (i: number) => -0.5 + i * step;
      type Found = { part: Part; layer: SymbolLayer };
      /* Which layer of which part is at a place in the figure's square: the one on top, if there are several. */
      const found = (x: number, y: number): Found | null => {
        for (let i = target.parts.length - 1; i >= 0; i -= 1) {
          const part = target.parts[i];
          const m = part.m;
          const turn = m[0] * m[4] - m[3] * m[1];
          /* A hole in the page is not there to be bitten. */
          if (Math.abs(turn) < 1e-9 || part.sym.sunk) continue;
          const lx = x - m[9];
          const ly = y - m[10];
          const p = { x: (lx * m[4] - ly * m[3]) / turn, y: (ly * m[0] - lx * m[1]) / turn };
          if (Math.abs(p.x) > 0.75 || Math.abs(p.y) > 0.75) continue;
          for (let j = part.sym.layers.length - 1; j >= 0; j -= 1) {
            if (insideOutlines(p, part.sym.layers[j].outlines)) return { part, layer: part.sym.layers[j] };
          }
        }
        return null;
      };
      type Square = { i: number; j: number; far: number; of: Found };
      const squares = new Map<string, Square>();
      /* Whether a square of the grid has anything in it, noting it if so. */
      const look = (i: number, j: number, far: number): boolean => {
        const id = `${i}|${j}`;
        const known = squares.get(id);
        if (known) {
          known.far = Math.min(known.far, far);
          return true;
        }
        for (const dx of LOOKS) {
          for (const dy of LOOKS) {
            const of = found(line(i + 0.5 + dx), line(j + 0.5 + dy));
            if (!of) continue;
            squares.set(id, { i, j, far, of });
            return true;
          }
        }
        return false;
      };
      const across = Math.ceil(1 / step);
      for (const point of points) {
        /* Where the two touch, in the figure's square. */
        const qx = point.x - ox;
        const qy = point.y - oy;
        const ax = (qx * up[1] - qy * up[0]) / det / span;
        const ay = (right[0] * qy - right[1] * qx) / det / span;
        const ci = Math.floor((ax + 0.5) / step);
        const cj = Math.floor((ay + 0.5) / step);
        let any = false;
        for (let i = ci - 2; i <= ci + 2; i += 1) {
          for (let j = cj - 2; j <= cj + 2; j += 1) {
            const far = Math.hypot(line(i + 0.5) - ax, line(j + 0.5) - ay) / step;
            if (far <= 2.3 && look(i, j, far)) any = true;
          }
        }
        if (any || !saw) continue;
        /* Nothing that near: a form can stand out past its sketch. The nearest square with anything in it, then. */
        let best: [number, number, number] | null = null;
        for (let i = 0; i < across; i += 1) {
          for (let j = 0; j < across; j += 1) {
            const far = Math.hypot(line(i + 0.5) - ax, line(j + 0.5) - ay) / step;
            if ((!best || far < best[2]) && found(line(i + 0.5), line(j + 0.5))) best = [i, j, far];
          }
        }
        if (best) look(best[0], best[1], best[2]);
      }
      const going = [...squares.values()].sort((one, other) => one.far - other.far).slice(0, saw ? BITE : GULPS);
      if (!going.length) return false;
      const boxes = going.map((square) => ({ x0: line(square.i), y0: line(square.j), x1: line(square.i + 1), y1: line(square.j + 1) }));
      let took = false;
      for (const part of [...target.parts]) {
        const m = part.m;
        const k = scaleOf(m);
        const turn = m[0] * m[4] - m[3] * m[1];
        /* A part that is edge-on to the figure's square has no place on its grid. */
        if (k <= 0 || Math.abs(turn) < 0.2 * k * k || part.sym.sunk) continue;
        const plan = naturedOf(part) === "maze" ? planOf(part, clock) : null;
        if (plan) {
          /* A maze loses whole squares of its own walls, and has them back up after a while. */
          const { frame } = plan;
          let any = false;
          for (const box of boxes) {
            let gx0 = Infinity;
            let gx1 = -Infinity;
            let gy0 = Infinity;
            let gy1 = -Infinity;
            for (const [bx, by] of [
              [box.x0, box.y0],
              [box.x1, box.y0],
              [box.x0, box.y1],
              [box.x1, box.y1],
            ]) {
              const lx = bx - m[9];
              const ly = by - m[10];
              const gx = ((lx * m[4] - ly * m[3]) / turn) * frame.size + frame.cx;
              const gy = ((ly * m[0] - lx * m[1]) / turn) * frame.size + frame.cy;
              gx0 = Math.min(gx0, gx);
              gx1 = Math.max(gx1, gx);
              gy0 = Math.min(gy0, gy);
              gy1 = Math.max(gy1, gy);
            }
            /* Every square of the maze's that a fair bit of the bite is over. */
            const over = (from: number, to: number) => {
              const a = Math.floor(from + 0.15);
              const b = Math.floor(to - 0.15);
              return b >= a ? [a, b] : [Math.floor((from + to) / 2), Math.floor((from + to) / 2)];
            };
            const [xa, xb] = over(gx0, gx1);
            const [ya, yb] = over(gy0, gy1);
            for (let x = xa; x <= xb; x += 1) {
              for (let y = ya; y <= yb; y += 1) {
                if (single(plan) ? lab.bitten(plan, x, y, clock) : bitten(plan, x, y, clock)) any = true;
              }
            }
          }
          if (any) {
            took = true;
            rewall(target, part, plan);
          }
          continue;
        }
        const same = m[0] === 1 && m[1] === 0 && m[3] === 0 && m[4] === 1 && m[9] === 0 && m[10] === 0;
        let left: ReturnType<typeof chipped>;
        try {
          left = chipped(part.sym, same ? null : [m[0], m[1], m[3], m[4], m[9], m[10]], boxes, step * step * 0.3, step / k);
        } catch {
          continue;
        }
        if (!left.took) continue;
        took = true;
        if (left.sym) redress(target, part, left.sym);
        else detach(target, part);
      }
      if (!took) return false;
      const from = saw?.body ? saw.body.translation() : (into ?? { x: ox, y: oy });
      const thick = Math.max(2, Math.min(grain, Math.abs(target.height)));
      for (const square of going) {
        const cx = line(square.i + 0.5);
        const cy = line(square.j + 0.5);
        crumble(
          ox + (right[0] * cx + up[0] * cy) * span,
          oy + (right[1] * cx + up[1] * cy) * span,
          target.roof + thick / 2 + 2,
          grain,
          thick,
          skins[square.of.part.skin].material(square.of.layer.slot, square.of.layer.color),
          from,
          saw?.mind?.way ?? 1,
          into,
        );
      }
      target.pulse = Math.max(target.pulse, 0.12);
      target.rev += 1;
      if (!target.parts.length) discard(target);
      else rebody(target);
      return true;
    };

    /** Whatever a saw is up against, it wears away. */
    const saws = (now: number) => {
      if (!physics) return;
      for (const saw of [...figures]) {
        const mind = saw.mind;
        if (!saw.body || !mind || !roams(saw) || !has(saw, "saw") || now - mind.bit < CHEW) continue;
        /* A line on the page does not stop it: it goes straight through, and the line is cut where it went. */
        const here = saw.body.translation();
        const teeth = spanOf(saw) * 0.3;
        for (const target of figures) {
          if (target === saw || !wiry(target) || mineOf(target) !== null) continue;
          if (here.x < target.box[0] - teeth || here.x > target.box[2] + teeth || here.y < target.box[1] - teeth || here.y > target.box[3] + teeth) continue;
          trim(target, [{ x: here.x, y: here.y }], teeth, null);
        }
        const met = new Map<Figure, Point[]>();
        physics.touching(saw.body, (other, x, y) => {
          const whose = owners.get(other.handle);
          if (!whose || whose === saw) return;
          const points = met.get(whose);
          if (points) points.push({ x, y });
          else met.set(whose, [{ x, y }]);
        });
        for (const [target, points] of met) {
          if (!figures.includes(target) || mineOf(target) !== null) continue;
          /* One saw does not wear another away. */
          if (target.alive && has(target, "saw")) continue;
          if (!bite(target, points, saw)) continue;
          /* Having only just got to this, it stays at it a while, and then is off for a while. */
          if (now - mind.bit > 400 && now > mind.keen + AWAY) {
            mind.keen = now + 1500 + Math.random() * 1700;
            mind.until = mind.keen;
          }
          const at = saw.body.translation();
          const cx = points.reduce((sum, point) => sum + point.x, 0) / points.length;
          const cy = points.reduce((sum, point) => sum + point.y, 0) / points.length;
          const toward = Math.atan2(cy - at.y, cx - at.x);
          if (now < mind.keen) {
            /* It leans into the place it is biting, wherever that has got to. */
            mind.aim = toward;
          } else if (mind.keen > 0 && now < mind.keen + AWAY && mind.until !== mind.keen + AWAY) {
            /* It has been at this long enough for now, and backs off. */
            mind.aim = wrap(toward + Math.PI + (Math.random() - 0.5) * 1.6);
            mind.until = mind.keen + AWAY;
            mind.prey = null;
          }
          mind.bit = now;
        }
      }
    };

    /** An arch takes a figure whole: from here on it is on its way down, and nothing else has to do with it. */
    const swallow = (s: Figure, x: number, y: number) => {
      if (s.gulp) return;
      unbody(s);
      s.gulp = { x, y, t: 0 };
      s.alive = false;
      s.weight = false;
      s.picked = false;
      s.homing = false;
      s.goal = null;
      s.wait = 0;
      s.spin.rate = 0;
    };

    /** One part of a figure, as a figure by itself: where it was, turned as it was, as big and as deep. A shoot that ended in it ends there. */
    const sever = (s: Figure, part: Part): Figure => {
      const m = part.m;
      const k = scaleOf(m) || 1;
      const span = spanOf(s);
      const axis = (at: number): Vec => [
        (s.right[0] * m[at] + s.up[0] * m[at + 1] + s.Z[0] * m[at + 2]) / k,
        (s.right[1] * m[at] + s.up[1] * m[at + 1] + s.Z[1] * m[at + 2]) / k,
        (s.right[2] * m[at] + s.up[2] * m[at + 1] + s.Z[2] * m[at + 2]) / k,
      ];
      const right = axis(0);
      const up = axis(3);
      const mid: Vec = [
        s.mid[0] + (s.right[0] * m[9] + s.up[0] * m[10] + s.Z[0] * m[11]) * span,
        s.mid[1] + (s.right[1] * m[9] + s.up[1] * m[10] + s.Z[1] * m[11]) * span,
        s.mid[2] + (s.right[2] * m[9] + s.up[2] * m[10] + s.Z[2] * m[11]) * span,
      ];
      const one = figure([{ ...clone(part), m: [...WHOLE], deep: 1 }], mid[0], mid[1]);
      const h = Math.SQRT1_2;
      Object.assign(one, {
        mid,
        dir: { ...s.dir },
        side: s.side,
        anchor: s.anchor,
        single: false,
        apart: span * k * Math.SQRT2,
        height: part.deep * s.height,
        third: 1,
        turned: true,
        X: [(right[0] - up[0]) * h, (right[1] - up[1]) * h, (right[2] - up[2]) * h],
        Y: [(right[0] + up[0]) * h, (right[1] + up[1]) * h, (right[2] + up[2]) * h],
        Z: axis(6),
        quiet: true,
        dots: 0,
      });
      for (const vine of s.vines) {
        if (Math.hypot(vine.m[9] - m[9], vine.m[10] - m[10], vine.m[11] - m[11]) < 1e-6) vine.most = 0;
      }
      detach(s, part);
      figures.push(one);
      return one;
    };

    /** The mouths that are open: every arch in a figure that is awake, where on the page it is, how wide, and where its steps make for. */
    const maws = () => {
      const open: { pit: Figure; at: Point; r: number; down: Point; rise: number }[] = [];
      for (const pit of figures) {
        if (!pit.alive || pit.single || pit.gulp || !has(pit, "void") || mineOf(pit) !== null) continue;
        const rise = pit.mind?.rise ?? 0;
        const span = spanOf(pit) * loom(rise);
        for (const part of pit.parts) {
          if (naturedOf(part) !== "void") continue;
          const form = part.sym.layers[0]?.form;
          const at = onPage(pit, part.m, 0, 0);
          const down = form && form.kind === "pit" ? onPage(pit, part.m, form.focus.x, form.focus.y) : at;
          open.push({ pit, at, r: span * scaleOf(part.m) * MOUTH, down, rise });
        }
      }
      return open;
    };

    /**
     * An arch that is awake is a mouth. Whatever comes to be over it goes
     * down it and is gone: a figure whose middle is there, whole; of one made
     * of several, each of them whose middle is there, whole, one after
     * another; of one too big for that, whatever of it lies over the mouth,
     * a few squares at a time; and of a line that is alive, the piece that
     * lies over it. What is going about close by is drawn in.
     */
    const voids = (now: number) => {
      for (const maw of maws()) {
        const { pit, at, r, down } = maw;
        if (!figures.includes(pit)) continue;
        const due = now - (fed.get(pit) ?? 0) >= GULP;
        if (due) fed.set(pit, now);
        const reach = Math.max(r * DRAW, r + 60);
        for (const target of [...figures]) {
          if (target === pit || target.single || target.gulp || mineOf(target) !== null || has(target, "void")) continue;
          if (at.x < target.box[0] - reach || at.x > target.box[2] + reach || at.y < target.box[1] - reach || at.y > target.box[3] + reach) continue;
          if (wiry(target)) {
            if (due) trim(target, [at], r, at);
            continue;
          }
          /* One that is off the page is over the mouth, or behind it, and not at it. */
          if (Math.abs((target.mind?.rise ?? 0) - maw.rise) > 30) continue;
          const body = bound(target) ? target.body : null;
          const where = body ? body.translation() : null;
          const middle = see(target, 0, 0, target.height / 2);
          const mx = where ? where.x : middle[0];
          const my = where ? where.y : middle[1];
          const far = Math.hypot(mx - at.x, my - at.y);
          /* The middle of one made of several, and sat where it is, says nothing of where they are: those go one by one. */
          if (far < r && (body || target.parts.length === 1)) {
            swallow(target, down.x, down.y);
            pit.pulse = Math.max(pit.pulse, 0.3);
            continue;
          }
          if (body) {
            if (far < reach && physics) {
              const pull = DRAW_IN * (1 - far / reach);
              physics.push(body, ((at.x - mx) / far) * pull, ((at.y - my) / far) * pull);
            }
            continue;
          }
          if (!due) continue;
          if (target.parts.length > 1) {
            /* The nearest of its parts that is over the mouth, and is not still opening. */
            let near: Part | null = null;
            let least = r;
            for (const part of target.parts) {
              if (part.sym.sunk || target.opening.some((o) => o.part === part)) continue;
              const c = onPage(target, part.m, 0, 0);
              const gone = Math.hypot(c.x - at.x, c.y - at.y);
              if (gone < least) {
                least = gone;
                near = part;
              }
            }
            if (near) {
              swallow(sever(target, near), down.x, down.y);
              pit.pulse = Math.max(pit.pulse, 0.18);
              target.rev += 1;
              if (!target.parts.length) discard(target);
              else rebody(target);
              continue;
            }
            /* What has grown is taken a pair at a time or not at all. */
            if (target.parts.some((part) => part.sym.id.startsWith("bloom/"))) continue;
          }
          const points: Point[] = [at];
          for (let i = 0; i < 6; i += 1) points.push({ x: at.x + Math.cos(i * 1.047) * r * 0.6, y: at.y + Math.sin(i * 1.047) * r * 0.6 });
          bite(target, points, null, at);
        }
      }
    };

    /** What an arch has taken goes down it: smaller and smaller, toward the place its steps make for, and then there is none of it. */
    const gulps = (dt: number) => {
      for (const s of [...figures]) {
        const gulp = s.gulp;
        if (!gulp) continue;
        gulp.t = reduce.matches ? 1 : Math.min(1, gulp.t + dt / SWALLOW);
        const k = 1 - Math.exp(-dt / 80);
        const middle = see(s, 0, 0, s.height / 2);
        s.mid = [s.mid[0] + (gulp.x - middle[0]) * k, s.mid[1] + (gulp.y - middle[1]) * k, s.mid[2]];
        if (gulp.t >= 1) discard(s);
      }
    };

    /** Give every figure the body it should have, move time on, and put the ones whose bodies move where their bodies went. */
    const fall = (dt: number, now: number) => {
      if (!physics) return;
      const sawing = figures.some((s) => roams(s) && has(s, "saw"));
      for (const s of figures) {
        const block = blockOf(s);
        const mine = mineOf(s);
        if (s.gulp) {
          unbody(s);
          continue;
        }
        if (s.weight && !block) s.weight = false;
        if (bound(s)) {
          /* One that is waiting its turn to drop stays where it is, and there is nothing of it to knock against. */
          if (mine === "move" || mine === "gap" || now < s.wait) unbody(s);
          else if (!s.body) embody(s, false);
          continue;
        }
        /* Without weight it stays where it is put, and is something for the others to land on. With a saw about, so is a drawing, but not a line that is alive, which a saw goes through. */
        const stands = block || (sawing && !s.single && !wiry(s) && !hollow(s));
        if (!stands || (mine !== null && mine !== "move") || !s.eased) {
          unbody(s);
          continue;
        }
        const pose = [s.apart, s.height, gapOf(s), s.rev, ...s.X, ...s.Y].map((v) => v.toFixed(3)).join("|");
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
      survey();
      pitcher(now);
      physics.step(dt / 1000, () => {
        if (grabbed?.body && pointer) physics?.drag(grabbed.body, grip, pointer);
        for (const s of figures) if (s.mind) drive(s, now, s === grabbed);
      });
      for (const s of figures) {
        if (!bound(s) || !s.body || !s.stood) continue;
        const where = s.body.translation();
        const angle = s.body.rotation();
        const axis: Vec = [0, 0, 1];
        s.X = about(s.stood.X, axis, angle);
        s.Y = about(s.stood.Y, axis, angle);
        s.Z = about(s.stood.Z, axis, angle);
        const half = s.height / 2;
        s.mid = [where.x - s.Z[0] * half, where.y - s.Z[1] * half, s.stood.z - s.Z[2] * half];
        s.turned = true;
        /* A ship leaves a line where it has been. */
        if (s.mind && has(s, "ship") && !gentleOf(s)) {
          s.mind.trail.push({ x: where.x, y: where.y, k: sized(s) });
          if (s.mind.trail.length > 34) s.mind.trail.shift();
        }
      }
      saws(now);
      voids(now);
    };

    /** Where a point of a square that is placed in a figure's is on the page. */
    const onPage = (s: Figure, m: number[], x: number, y: number): Point => {
      const p = within(m, x, y, 0);
      const span = spanOf(s);
      return {
        x: s.mid[0] + (s.right[0] * p[0] + s.up[0] * p[1] + s.Z[0] * p[2]) * span,
        y: s.mid[1] + (s.right[1] * p[0] + s.up[1] * p[1] + s.Z[1] * p[2]) * span,
      };
    };

    /** Set a part that is opening to as far as it has got: so big, and so deep for its size, about its middle or out of where it grows from. */
    const unfold = (o: Opening) => {
      const from = o.from;
      o.part.m = o.m.map((v, i) => (i < 9 ? v * o.t : from ? from[i - 9] + (v - from[i - 9]) * o.t : v));
      o.part.deep = o.deep * o.t;
    };

    /**
     * Make a figure's square big enough for all that is in it now, and for
     * anywhere else it is told of, and put everything in it where it was. A
     * block that has not been turned is from then on as it stands, or it would
     * tip as its square grew. It says whether the square had to change.
     * Asked to be `exact`, the square is made no bigger than what is in it
     * either: a line that has moved on leaves no room behind it.
     */
    const refit = (s: Figure, also: Vec[], exact = false) => {
      const span = spanOf(s);
      if (span <= 0.5) return false;
      let left = exact ? Infinity : -0.5;
      let right = exact ? -Infinity : 0.5;
      let bottom = exact ? Infinity : -0.5;
      let top = exact ? -Infinity : 0.5;
      const take = (p: Vec) => {
        left = Math.min(left, p[0]);
        right = Math.max(right, p[0]);
        bottom = Math.min(bottom, p[1]);
        top = Math.max(top, p[1]);
      };
      for (const part of s.parts) {
        const o = s.opening.find((each) => each.part === part);
        const m = o ? o.m : part.m;
        const line = living(part.sym);
        if (line) {
          /* A line that is alive is wherever it has got to, which is not where its square is. */
          let x0 = Infinity;
          let x1 = -Infinity;
          let y0 = Infinity;
          let y1 = -Infinity;
          for (const p of line.path) {
            x0 = Math.min(x0, p.x);
            x1 = Math.max(x1, p.x);
            y0 = Math.min(y0, p.y);
            y1 = Math.max(y1, p.y);
          }
          if (Number.isFinite(x0)) {
            const r = line.half;
            take(within(m, x0 - r, y0 - r, 0));
            take(within(m, x1 + r, y0 - r, 0));
            take(within(m, x0 - r, y1 + r, 0));
            take(within(m, x1 + r, y1 + r, 0));
          }
          continue;
        }
        const depth = standOf(s, part);
        for (let i = 0; i < 8; i += 1) take(within(m, i & 1 ? 0.5 : -0.5, i & 2 ? 0.5 : -0.5, i & 4 ? depth : 0));
      }
      also.forEach(take);
      if (!Number.isFinite(left)) return false;
      const slack = 1e-6;
      if (!exact && left >= -0.5 - slack && right <= 0.5 + slack && bottom >= -0.5 - slack && top <= 0.5 + slack) return false;
      const side = Math.max(LEAST, Math.ceil((Math.max(right - left, top - bottom) * span) / CELL - 0.001)) * CELL;
      const cx = (left + right) / 2;
      const cy = (bottom + top) / 2;
      /* Asked for only the room it takes, and it has near enough that. */
      if (exact && Math.abs(side - span) < 0.5 && Math.abs(cx) * span < CELL && Math.abs(cy) * span < CELL) return false;
      const k = span / side;
      const placing = [k, 0, 0, 0, k, 0, 0, 0, k, -cx * k, -cy * k, 0];
      if (!s.turned && Math.abs(s.height) > 0.5) s.turned = true;
      const [across, upward] = uprightOf(s.X, s.Z);
      s.mid = [
        s.mid[0] + (across[0] * cx + upward[0] * cy) * span,
        s.mid[1] + (across[1] * cx + upward[1] * cy) * span,
        s.mid[2] + (across[2] * cx + upward[2] * cy) * span,
      ];
      for (const part of s.parts) part.m = compose(placing, part.m);
      for (const o of s.opening) {
        o.m = compose(placing, o.m);
        if (o.from) o.from = within(placing, o.from[0], o.from[1], o.from[2]);
      }
      for (const vine of s.vines) vine.m = compose(placing, vine.m);
      s.apart = side * Math.SQRT2;
      return true;
    };

    /** How far below the middle of its square a part's lowest corner is, measured along `n`: the part placed by `m`, and so deep in its own sides. */
    const footOf = (m: number[], depth: number, n: Vec) => {
      let least = Infinity;
      for (let i = 0; i < 8; i += 1) {
        const x = i & 1 ? 0.5 : -0.5;
        const y = i & 2 ? 0.5 : -0.5;
        const z = i & 4 ? depth : 0;
        least = Math.min(
          least,
          (m[0] * x + m[3] * y + m[6] * z) * n[0] + (m[1] * x + m[4] * y + m[7] * z) * n[1] + (m[2] * x + m[5] * y + m[8] * z) * n[2],
        );
      }
      return least;
    };

    /**
     * A sprig grows by what it is made of. It is drawn as two pairs of
     * leaves, one above the other on the one stem, and woken it goes on the
     * same way: another pair out of the top of the last, as far on again, and
     * another out of that, winding as it goes and keeping clear of the edges
     * of the page. Every so often it forks: a new shoot leaves to one side,
     * smaller, and the old one bears off to the other. Pulled out, every pair
     * is a bloom, and it goes on along the page as a row of them. Nothing is
     * added to it that it was not made of already. All of it is the one
     * figure: each pair is another part of it, and its square grows to hold
     * them, so it is picked up, turned and pulled out as one thing.
     */
    const grow = (s: Figure, dt: number) => {
      const span = spanOf(s);
      if (span <= 0.5) return;
      const { unit, k, top, pitch, foot } = leaf();
      const opens = (part: Part) => s.opening.find((each) => each.part === part);
      if (!s.vines.length) {
        /* A shoot from the top of every sprig in it that is still whole. */
        for (const part of s.parts) {
          if (part.sym.id !== "bloom") continue;
          const o = opens(part);
          const m = o ? o.m : part.m;
          s.vines.push({
            m: compose(m, [k, 0, 0, 0, k, 0, 0, 0, k, top.x, top.y, 0]),
            curl: Math.random() * Math.PI * 2,
            lean: 0,
            due: SPROUT * 0.5,
            made: 0,
            most: PAIRS,
            fork: FORK + Math.floor(Math.random() * FORK),
            side: Math.random() < 0.5 ? -1 : 1,
            slow: 1,
            deep: (o ? o.deep : part.deep) / (scaleOf(m) * k),
            lift: part.lift + 1,
          });
        }
        if (!s.vines.length) return;
        /* A block is from now on as it stands: tipping it any further would lift what grows from it off the page. */
        if (!s.turned && Math.abs(s.height) > 0.5) s.turned = true;
      }
      /* One that goes about takes what it has grown with it, and keeps it short, so that it stays something that can get about. */
      const roaming = bound(s);
      const left = -width / 2 + 80;
      const right = width / 2 - 80;
      const bottom = dockTop + 70;
      const top0 = tall / 2 - 70;
      /* The page, as the figure has it: which way is out of it, in the figure's own directions. */
      const [across, upward] = uprightOf(s.X, s.Z);
      const out: Vec = [across[2], upward[2], s.Z[2]];
      /* A way of turning things about a line, by so much, and making them so much bigger or smaller as it does. */
      const turner = (axis: Vec, angle: number, by = 1) => {
        const cos = Math.cos(angle);
        const sin = Math.sin(angle);
        return (x: number, y: number, z: number): Vec => {
          const d = (axis[0] * x + axis[1] * y + axis[2] * z) * (1 - cos);
          return [
            (x * cos + (axis[1] * z - axis[2] * y) * sin + axis[0] * d) * by,
            (y * cos + (axis[2] * x - axis[0] * z) * sin + axis[1] * d) * by,
            (z * cos + (axis[0] * y - axis[1] * x) * sin + axis[2] * d) * by,
          ];
        };
      };
      const ahead: Vec[] = [];
      let changed = false;
      for (const vine of [...s.vines]) {
        if (vine.made >= (roaming ? Math.min(vine.most, ROVING) : vine.most) || s.parts.length >= CROWD) continue;
        vine.due -= dt;
        if (vine.due > 0) continue;
        vine.due = SPROUT * vine.slow * (0.8 + Math.random() * 0.4);
        /* The next pair is like the last there is: made of the same, and as deep for its size. */
        const whole = [...s.parts].reverse().find((part) => part.sym === unit || part.sym.id === "bloom");
        const like = whole ?? [...s.parts].reverse().find((part) => naturedOf(part) === "vine");
        if (!like) continue;
        if (whole) {
          const o = opens(whole);
          vine.deep = (o ? o.deep : whole.deep) / (scaleOf(o ? o.m : whole.m) * (whole.sym === unit ? 1 : k));
        }
        const m = vine.m;
        const scale = scaleOf(m);
        if (scale * span < 2) continue;
        /* Which way it is going: its own way up, as nearly as that lies along the page. One standing on end has no way along the page, and goes on up its own stem. */
        let axis = out;
        let hx = m[3];
        let hy = m[4];
        let hz = m[5];
        const off = hx * out[0] + hy * out[1] + hz * out[2];
        hx -= off * out[0];
        hy -= off * out[1];
        hz -= off * out[2];
        let long = Math.hypot(hx, hy, hz);
        if (long < 0.3 * scale) {
          axis = [m[6] / scale, m[7] / scale, m[8] / scale];
          hx = m[3];
          hy = m[4];
          hz = m[5];
          long = Math.hypot(hx, hy, hz);
        }
        hx /= long;
        hy /= long;
        hz /= long;
        /* It winds, one way and then the other. Since it last forked it bears off from the fork. Near an edge of the page it turns for the middle. */
        let bend = 0.16 * Math.sin(vine.made * 0.55 + vine.curl) + vine.lean;
        vine.lean *= 0.85;
        if (!roaming) {
          const here = onPage(s, m, 0, 0);
          const on = onPage(s, m, 0, pitch * 3.5);
          if (on.x < left || on.x > right || on.y < bottom || on.y > top0) {
            const back = wrap(Math.atan2((bottom + top0) / 2 - here.y, (left + right) / 2 - here.x) - Math.atan2(on.y - here.y, on.x - here.x));
            bend = Math.max(-0.45, Math.min(0.45, back));
          }
        }
        const turn = turner(axis, bend);
        const way = turn(hx, hy, hz);
        const reach = pitch * scale;
        const next = [
          ...turn(m[0], m[1], m[2]),
          ...turn(m[3], m[4], m[5]),
          ...turn(m[6], m[7], m[8]),
          m[9] + way[0] * reach,
          m[10] + way[1] * reach,
          m[11] + way[2] * reach,
        ];
        const deep = vine.deep * scale;
        const part: Part = { sym: unit, m: next, deep, lift: vine.lift + (vine.made % 2), skin: like.skin, gap: like.gap };
        /* It comes out of the pair before, from its own foot. */
        const o: Opening = { part, m: next, deep, t: reduce.matches ? 1 : 0.06, from: within(next, 0, foot, 0) };
        unfold(o);
        attach(s, part);
        s.opening.push(o);
        vine.m = next;
        vine.made += 1;
        vine.fork -= 1;
        changed = true;
        /* Out past the edge of the figure's square: the square will have to grow, and a little further than it has got. */
        for (let i = 0; i < 4; i += 1) {
          const corner = within(next, i & 1 ? 0.5 : -0.5, i & 2 ? 0.5 : -0.5, 0);
          if (Math.abs(corner[0]) <= 0.5 && Math.abs(corner[1]) <= 0.5) continue;
          ahead.push(within(next, 0, pitch * 5, 0));
          break;
        }
        if (vine.fork > 0) continue;
        vine.fork = FORK + Math.floor(Math.random() * FORK);
        if (roaming || s.vines.length >= SHOOTS) continue;
        /* It forks: a new shoot leaves to one side, smaller, and this one bears off to the other. */
        const side = vine.side;
        vine.side = -side;
        const spun = turner(axis, side * (0.75 + Math.random() * 0.3), 0.86);
        s.vines.push({
          m: [...spun(next[0], next[1], next[2]), ...spun(next[3], next[4], next[5]), ...spun(next[6], next[7], next[8]), next[9], next[10], next[11]],
          curl: Math.random() * Math.PI * 2,
          lean: side * 0.06,
          due: SPROUT * 1.4,
          made: 0,
          most: 7 + Math.floor(Math.random() * 8),
          fork: FORK * 2,
          side,
          slow: 1.35,
          deep: vine.deep,
          lift: vine.lift,
        });
        vine.lean = -side * 0.2;
      }
      if (!changed) return;
      refit(s, ahead);
      s.rev += 1;
      rebody(s);
    };

    /* What each man that has been woken has got to, and each territory. */
    type Kin = {
      /** The one the rest are placed by. */
      root: Part;
      /** Whether it has its other half. That half, while it is still on its way round, and how far round it is. */
      paired: boolean;
      mate: Part | null;
      turn: number;
      /** Their young, while it is still coming out of them: one, or a pair already. How far out it is, which side it is on, and how big it gets before it leaves. */
      young: Part[];
      grown: number;
      side: number;
      small: number;
      /** When the next thing happens. Then where on the page it is making for, if it has just left. */
      due: number;
      to: Point | null;
    };
    const kins = new WeakMap<Figure, Kin>();
    const ease = (t: number) => t * t * (3 - 2 * t);
    /** Where a man's square is when it has been turned so far about his hips, and is so big: in his own square. */
    const hipped = (angle: number, k: number) => {
      const cos = Math.cos(angle) * k;
      const sin = Math.sin(angle) * k;
      return [cos, sin, 0, -sin, cos, 0, 0, 0, k, -0.5 * sin, -0.5 + 0.5 * cos, 0];
    };
    /**
     * A man is half of something. Woken, he turns his other half out of
     * himself: the same figure in the other colour, which comes round about
     * his hips, growing, until it stands head down under him and the two are
     * joined there, each the other's way up. In a while the two of them have
     * young: a small one of either colour comes out sideways from where they
     * are joined, sometimes two of them joined already, and goes off, and
     * grows up, and does the same. Nothing is drawn that is not the man.
     *
     * (That was his nature, and is all still here, but nothing calls it: now
     * his head is a balloon and his body its anchor. See `loose` and `tug`.)
     */
    const breed = (s: Figure, dt: number, awake: boolean) => {
      let kin = kins.get(s);
      if (kin && !s.parts.includes(kin.root)) {
        kins.delete(s);
        kin = undefined;
      }
      if (!kin) {
        if (!awake) return;
        const men = s.parts.filter((part) => naturedOf(part) === "man");
        if (!men.length) return;
        kin = { root: men[0], paired: men.length > 1, mate: null, turn: 0, young: [], grown: 0, side: Math.random() < 0.5 ? -1 : 1, small: YOUNG, due: clock + 1500 + Math.random() * 2200, to: null };
        kins.set(s, kin);
      }
      if (!awake) return;
      const root = kin.root;
      const place = (part: Part, angle: number, k: number) => {
        part.m = compose(root.m, hipped(angle, k));
        part.deep = root.deep * k;
      };
      if (kin.to) {
        /* One that has just left goes a little way off, to have room. */
        const dx = kin.to.x - s.mid[0];
        const dy = kin.to.y - s.mid[1];
        const far = Math.hypot(dx, dy);
        const step = (TODDLE * dt) / 1000;
        if (far <= step) kin.to = null;
        else s.mid = [s.mid[0] + (dx / far) * step, s.mid[1] + (dy / far) * step, s.mid[2]];
      }
      if (kin.mate) {
        kin.turn = reduce.matches ? 1 : Math.min(1, kin.turn + dt / PAIRING);
        place(kin.mate, Math.PI * ease(kin.turn), 0.3 + 0.7 * ease(kin.turn));
        if (kin.turn >= 1) {
          kin.mate = null;
          kin.due = clock + 2600 + Math.random() * 2600;
          s.pulse = Math.max(s.pulse, 0.5);
          refit(s, []);
          s.rev += 1;
          rebody(s);
        }
        return;
      }
      if (kin.young.length) {
        kin.grown = reduce.matches ? 1 : Math.min(1, kin.grown + dt / BEARING);
        const out = ease(kin.grown);
        kin.young.forEach((part, i) => place(part, kin.side * (Math.PI / 2) * out + i * Math.PI, Math.max(0.03, kin.small * out)));
        if (kin.grown < 1) return;
        /* It leaves: a figure of its own, as it stands, which then gets up, grows up, and goes a little way off. */
        const [a, b] = kin.young;
        kin.young = [];
        kin.side = -kin.side;
        kin.due = clock + 7000 + Math.random() * 6000;
        const adult = spanOf(s) * scaleOf(root.m);
        const high = root.deep * s.height;
        const child = sever(s, a);
        if (b) {
          detach(s, b);
          attach(child, { sym: b.sym, m: hipped(Math.PI, 1), deep: 1, lift: 1, skin: b.skin, gap: b.gap });
          refit(child, []);
        }
        /* Just behind what it came out of, so that the page still reports on what it did. */
        figures = figures.filter((other) => other !== child);
        figures.splice(Math.max(0, figures.indexOf(s)), 0, child);
        const grow = adult / (spanOf(child) / (b ? 2 : 1));
        child.alive = true;
        child.homing = true;
        child.calm = { apart: child.apart * grow, height: high, grow: true };
        /* Off to the side it came out on, or wherever near there is most room. */
        const [right] = uprightOf(s.X, s.Z);
        const from = { x: child.mid[0], y: child.mid[1] };
        let best = from;
        let room = -Infinity;
        for (let i = 0; i < 28; i += 1) {
          /* The first few near by on its own side, and then further and anywhere, in case there is no room there. */
          const angle = Math.atan2(right[1], right[0]) + (kin.side < 0 ? 0 : Math.PI) + (Math.random() - 0.5) * (i < 10 ? 2.4 : Math.PI * 2);
          const far = adult * (1.7 + Math.random() * (i < 10 ? 1.6 : 5));
          const spot = {
            x: Math.max(-width / 2 + adult, Math.min(width / 2 - adult, from.x + Math.cos(angle) * far)),
            y: Math.max(dockTop + adult * 1.5, Math.min(tall / 2 - adult * 1.5, from.y + Math.sin(angle) * far)),
          };
          let nearest = Infinity;
          for (const other of figures) {
            if (other === child) continue;
            /* Where each of the others is, or is on its way to. */
            const there = kins.get(other)?.to ?? { x: other.mid[0], y: other.mid[1] };
            nearest = Math.min(nearest, Math.hypot(spot.x - there.x, spot.y - there.y) - spanOf(other));
          }
          /* Room enough is enough: no further than it needs to go. */
          const score = Math.min(nearest, adult * 1.6) - far * 0.02;
          if (score > room) {
            room = score;
            best = spot;
          }
        }
        kins.set(child, {
          root: child.parts[0],
          paired: Boolean(b),
          mate: null,
          turn: 0,
          young: [],
          grown: 0,
          side: Math.random() < 0.5 ? -1 : 1,
          small: YOUNG,
          due: clock + 5200 + Math.random() * 5000,
          to: best,
        });
        s.rev += 1;
        rebody(s);
        return;
      }
      if (clock < kin.due || s.calm || s.homing) return;
      const other = (part: Part) => (part.sym.id === "man" ? eve() : (shapes.find((sym) => sym.id === "man") ?? part.sym));
      if (!kin.paired) {
        /* His other half: out of him, about his hips. */
        const mate: Part = { sym: other(root), m: [...root.m], deep: root.deep, lift: root.lift + 1, skin: root.skin, gap: root.gap };
        place(mate, 0, 0.3);
        attach(s, mate);
        kin.mate = mate;
        kin.turn = 0;
        kin.paired = true;
        if (!s.turned && Math.abs(s.height) > 0.5) s.turned = true;
        return;
      }
      if (figures.filter((each) => has(each, "man")).length >= PEOPLE || s.parts.length >= CROWD) {
        kin.due = clock + 3000;
        return;
      }
      /* Their young: one of either colour, and one time in three a pair of them already joined. Never so small that it could not stand by itself. */
      const unit = spanOf(s) * scaleOf(root.m);
      kin.small = Math.min(1, Math.max(YOUNG, ((LEAST + 1) * CELL) / Math.max(1, unit)));
      const one = Math.random() < 0.5 ? root.sym : other(root);
      const first: Part = { sym: one, m: [...root.m], deep: root.deep, lift: root.lift + 2, skin: root.skin, gap: root.gap };
      kin.young = [first];
      if (Math.random() < 0.34) kin.young.push({ ...first, sym: other(first), m: [...root.m] });
      kin.grown = 0;
      kin.young.forEach((part, i) => {
        place(part, i * Math.PI, 0.03);
        attach(s, part);
      });
    };

    /**
     * A man that is awake comes apart at the neck. His head is full of
     * something lighter than air and goes up; his body is heavy, and goes
     * down to the foot of the page and lies there. Between them is a thread,
     * which is all that keeps the one from the other: loose while they are
     * near, and then taut, so that the head rides at the end of it like a
     * balloon over its anchor and goes about in whatever wind there is. Take
     * either in the hand and the other comes after it on the thread.
     */
    type Tether = { head: Figure; body: Figure; long: number; round: number; stands: number; hv: Point; bv: Point; a: number; b: number };
    let tethers: Tether[] = [];
    const tie = (head: Figure, body: Figure) => {
      const whole = half(1);
      const round = spanOf(head) * scaleOf(head.parts[0].m);
      const across = spanOf(body) * scaleOf(body.parts[0].m);
      /* The man they were was this much across. */
      const man = whole ? across / whole.size : across;
      tethers.push({
        head,
        body,
        long: Math.max(130, THREAD * man),
        round,
        stands: (whole?.high ?? 0.66) * across,
        hv: { x: 0, y: 0 },
        bv: { x: 0, y: 0 },
        a: Math.random() * 7,
        b: Math.random() * 7,
      });
    };
    /**
     * Where a thread is tied, on the page: under the head, at the foot of it as he stood, and at the top of the body,
     * the point his neck came to. Both are on the line each is round about, so they are found by how it is turned, and
     * are where they should be however it lies (13 December 2026: "the string should be anchored to the point of the
     * neck at the apex").
     */
    const knots = (t: Tether) => {
      const ho = see(t.head, 0, 0, t.head.height / 2);
      const bo = see(t.body, 0, 0, t.body.height / 2);
      const hup = uprightOf(t.head.X, t.head.Z)[1];
      const bup = uprightOf(t.body.X, t.body.Z)[1];
      return {
        head: [ho[0] - (hup[0] * t.round) / 2, ho[1] - (hup[1] * t.round) / 2],
        body: [bo[0] + (bup[0] * t.stands) / 2, bo[1] + (bup[1] * t.stands) / 2],
        /* Whether each is on the side of it that is seen: if not, the thread goes round behind to it. */
        headSeen: hup[2] < -0.05,
        bodySeen: bup[2] > 0.05,
      };
    };
    const tug = (dt: number) => {
      tethers = tethers.filter((t) => figures.includes(t.head) && figures.includes(t.body) && !t.head.single && !t.body.single);
      /* A head that has lost its thread, as one has that was put back by Undo, is tied again to the nearest body that has none. */
      for (const head of figures) {
        if (head.single || head.parts.length !== 1 || head.parts[0].sym.id !== "man/head" || tethers.some((t) => t.head === head)) continue;
        let best: Figure | null = null;
        let near = Infinity;
        for (const body of figures) {
          if (body.single || body.parts.length !== 1 || body.parts[0].sym.id !== "man/body" || tethers.some((t) => t.body === body)) continue;
          const d = Math.hypot(body.mid[0] - head.mid[0], body.mid[1] - head.mid[1]);
          if (d < near) {
            near = d;
            best = body;
          }
        }
        if (best) tie(head, best);
      }
      const h = Math.min(dt, 40) / 1000;
      if (h <= 0) return;
      const free = (s: Figure) => s.alive && mineOf(s) === null && !bound(s) && !s.gulp && !s.calm && !reduce.matches;
      for (const t of tethers) {
        const { head, body, hv, bv } = t;
        const hf = free(head);
        const bf = free(body);
        let hx = head.mid[0];
        let hy = head.mid[1];
        let bx = body.mid[0];
        let by = body.mid[1];
        /* Where each is, counted from the middle of it: its mid is the near end of it, which is off to one side when it leans. */
        const ho = see(head, 0, 0, head.height / 2);
        const bo = see(body, 0, 0, body.height / 2);
        const hox = ho[0] - hx;
        const hoy = ho[1] - hy;
        const box = bo[0] - bx;
        const boy = bo[1] - by;
        if (bf) {
          /* The body falls, and lands, and lies there. */
          bv.y -= HEAVY * h;
          bv.x *= Math.exp(-3 * h);
          bx += bv.x * h;
          by += bv.y * h;
          const floor = dockTop + 6 + t.stands / 2 - boy;
          if (by < floor) {
            by = floor;
            if (bv.y < -320) body.pulse = Math.max(body.pulse, 0.6);
            bv.y = bv.y < -160 ? -bv.y * 0.2 : 0;
            bv.x *= Math.exp(-14 * h);
          }
          const side = width / 2 - t.stands / 2;
          bx = Math.max(-side - box, Math.min(side - box, bx));
          /* And it is down on the page, however far off it the row it was in had it. */
          body.mid[2] += (0 - body.mid[2]) * Math.min(1, 5 * h);
        } else {
          bv.x = 0;
          bv.y = 0;
        }
        if (hf) {
          /* The head goes up, in a wind that is never the same for long, and is slowed by the air. */
          hv.x += (46 * Math.sin(clock / 2600 + t.a) + 22 * Math.sin(clock / 1100 + t.b)) * h;
          hv.y += BUOYANT * h;
          const slow = Math.exp(-1.3 * h);
          hv.x *= slow;
          hv.y *= slow;
          hx += hv.x * h;
          hy += hv.y * h;
          const top = tall / 2 - t.round / 2 - 6 - hoy;
          if (hy > top) {
            hy = top;
            hv.y = Math.min(0, hv.y);
          }
          const side = width / 2 - t.round / 2;
          hx = Math.max(-side - hox, Math.min(side - hox, hx));
          /* And it is off the page, as a balloon is. */
          head.mid[2] += (ALOFT - head.mid[2]) * Math.min(1, 2 * h);
        } else {
          hv.x = 0;
          hv.y = 0;
        }
        /*
         * The thread is long enough for the head to get to the top of the window with the body at the foot of it, and a
         * little over, so that nothing pulls it down on its way up (13 December 2026: "long enough to reach the top
         * without the weights pulling them down first").
         */
        t.long = Math.max(130, 1.04 * (tall / 2 - 6 - t.round - (dockTop + 6 + t.stands)));
        /* From under the head to the top of the body, and no longer than it is. Whichever of them is free gives way; and of the two, the head. */
        const tied = knots(t);
        const dx = tied.head[0] - head.mid[0] + hx - (tied.body[0] - body.mid[0] + bx);
        const dy = tied.head[1] - head.mid[1] + hy - (tied.body[1] - body.mid[1] + by);
        const far = Math.hypot(dx, dy);
        if (far > t.long && far > 1e-6 && (hf || bf)) {
          const nx = dx / far;
          const ny = dy / far;
          const over = far - t.long;
          if (hf) {
            hx -= nx * over;
            hy -= ny * over;
            const out = hv.x * nx + hv.y * ny;
            if (out > 0) {
              hv.x -= out * nx;
              hv.y -= out * ny;
            }
            /* What the body is doing, the head is made to do with it. */
            if (bf) {
              const drag = bv.x * nx + bv.y * ny;
              if (drag < 0) {
                hv.x += drag * nx * 0.5;
                hv.y += drag * ny * 0.5;
              }
            }
          } else {
            bx += nx * over;
            by += ny * over;
            const out = bv.x * nx + bv.y * ny;
            if (out < 0) {
              bv.x -= out * nx;
              bv.y -= out * ny;
            }
            bv.x *= Math.exp(-1.2 * h);
          }
        }
        head.mid = [hx, hy, head.mid[2]];
        body.mid = [bx, by, body.mid[2]];
      }
    };

    /** The wind each cloud is in: which way it blows it and how hard, how fast it lets it up, and where in its gusts it began. */
    const winds = new WeakMap<Figure, { across: number; up: number; a: number; b: number }>();
    /** How far round its mountain each sun has got. */
    const orbits = new WeakMap<Part, number>();
    /** Where the sun that is giving light is, in the room, and how much of its light there is just now. */
    const sunAt = new THREE.Vector3();
    /** Where each sun was drawn the last time, in its own square, and how big. */
    const sunPlaces = new WeakMap<Drawn, number[]>();
    let sunlit = 0;

    type Land = { root: Part; cells: Set<string>; due: number; rising: { part: Part; deep: number; t: number }[] };
    const lands = new WeakMap<Figure, Land>();
    /**
     * A mountain that is awake is the first of a territory. Diamonds fit
     * together along their sides, so the next one is laid against a side of
     * one that is there, flat, turned whichever way, and then rises to a
     * height of its own; and so on outwards, slowly, until there is a range
     * of them under the one sun. All of it is the one figure.
     */
    const claim = (s: Figure, dt: number) => {
      const mountain = peak();
      if (!mountain || spanOf(s) <= 0.5) return;
      let land = lands.get(s);
      if (land && !s.parts.includes(land.root)) {
        lands.delete(s);
        land = undefined;
      }
      if (!land) {
        const root = s.parts.find((part) => part.sym.id === "sun");
        if (!root) return;
        land = { root, cells: new Set(["0|0"]), due: clock + 700, rising: [] };
        /* Whatever it had already, from before. */
        const k = scaleOf(root.m) || 1;
        for (const part of s.parts) {
          if (part.sym !== mountain) continue;
          const x = (part.m[9] - root.m[9]) / k;
          const y = (part.m[10] - root.m[10]) / k;
          land.cells.add(`${Math.round(x + y)}|${Math.round(x - y)}`);
        }
        lands.set(s, land);
        if (!s.turned && Math.abs(s.height) > 0.5) s.turned = true;
      }
      for (const each of land.rising) {
        if (s.opening.some((o) => o.part === each.part)) continue;
        each.t = reduce.matches ? 1 : Math.min(1, each.t + dt / UPLIFT);
        each.part.deep = each.deep * ease(each.t);
      }
      land.rising = land.rising.filter((each) => each.t < 1);
      if (clock < land.due || land.cells.size >= TERRITORY || s.parts.length >= CROWD) return;
      land.due = clock + CLAIM * (0.7 + Math.random() * 0.8);
      /* A place beside one that is taken: the nearer the first of them, the likelier. */
      const free = new Map<string, [number, number]>();
      for (const key of land.cells) {
        const [i, j] = key.split("|").map(Number);
        for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const next = `${i + di}|${j + dj}`;
          if (!land.cells.has(next)) free.set(next, [i + di, j + dj]);
        }
      }
      let chosen: [number, number] | null = null;
      let best = -1;
      for (const cell of free.values()) {
        const odds = Math.random() / (1 + cell[0] * cell[0] + cell[1] * cell[1]);
        if (odds > best) {
          best = odds;
          chosen = cell;
        }
      }
      if (!chosen) return;
      land.cells.add(`${chosen[0]}|${chosen[1]}`);
      const quarter = (Math.floor(Math.random() * 4) * Math.PI) / 2;
      const cos = Math.round(Math.cos(quarter));
      const sin = Math.round(Math.sin(quarter));
      const x = (chosen[0] + chosen[1]) / 2;
      const y = (chosen[0] - chosen[1]) / 2;
      const m = compose(land.root.m, [cos, sin, 0, -sin, cos, 0, 0, 0, 1, x, y, 0]);
      const part: Part = { sym: mountain, m, deep: 0, lift: land.root.lift, skin: land.root.skin, gap: land.root.gap };
      const o: Opening = { part, m, deep: 0, t: reduce.matches ? 1 : 0.06 };
      unfold(o);
      attach(s, part);
      s.opening.push(o);
      land.rising.push({ part, deep: land.root.deep * (0.7 + 0.65 * Math.random()), t: 0 });
      const ahead: Vec[] = [];
      for (let i = 0; i < 4; i += 1) ahead.push(within(m, i & 1 ? 0.5 : -0.5, i & 2 ? 0.5 : -0.5, 0));
      refit(s, ahead);
      s.rev += 1;
      rebody(s);
    };

    /** How long a line is, in sides of its square: all the lengths it is in, and none of where pieces have been taken out of it. */
    const lengthOf = (path: Point[], breaks: boolean[]) => {
      let sum = 0;
      for (let i = 1; i < path.length; i += 1) if (!breaks[i - 1]) sum += Math.hypot(path[i].x - path[i - 1].x, path[i].y - path[i - 1].y);
      return sum;
    };

    /**
     * The line a part is, if it is one that is alive. What whoever moves it
     * needs to know of it is worked out from how it lies the first time it
     * is asked for, so one that is put back as it was goes on from there.
     */
    const wireOf = (part: Part): Wire | null => {
      const line = living(part.sym);
      if (!line || line.path.length < 2) return null;
      const known = wires.get(part);
      if (known && known.path === line.path) return known;
      const { path } = line;
      const rise = line.rise ?? [];
      const breaks = line.breaks ?? [];
      line.rise = rise;
      line.breaks = breaks;
      while (rise.length < path.length) rise.push(0);
      while (breaks.length < path.length) breaks.push(false);
      const end = path[path.length - 1];
      const before = path[path.length - 2];
      const high = rise.reduce((most, z) => Math.max(most, z), 0);
      const made: Wire = {
        path,
        rise,
        breaks,
        heading: Math.atan2(end.y - before.y, end.x - before.x),
        curl: Math.random() * Math.PI * 2,
        gone: 0,
        long: lengthOf(path, breaks),
        seg: Math.hypot(end.x - before.x, end.y - before.y),
        loop: 0,
        loopAt: 240 + Math.random() * 420,
        to: null,
        up: high > 0,
        high,
        /* So that the swell begins just where its end is. */
        swell: high > 0 ? Math.asin(Math.max(-1, Math.min(1, (2 * (rise[rise.length - 1] ?? 0)) / high - 1))) : 0,
        told: 0,
        fitted: 0,
        verve: 0.85 + Math.random() * 0.3,
        pen: [],
        doodleAt: 260 + Math.random() * 460,
        drew: Math.floor(Math.random() * DOODLES.length),
        spare: 0,
      };
      wires.set(part, made);
      return made;
    };

    /** What there is of a line to knock against, and how far from the middle of its square it has got, worked out again. */
    const tell = (part: Part, w: Wire) => {
      const layer = part.sym.layers[0];
      const line = living(part.sym);
      if (!layer || !line) return;
      layer.pieces = chords(w.path, line.half, w.breaks);
      let far = 0;
      for (let i = 0; i < w.path.length; i += 1) far = Math.max(far, Math.hypot(w.path[i].x, w.path[i].y, w.rise[i] ?? 0));
      line.far = far + line.half;
      w.told = w.gone;
    };

    /**
     * A scribble that is woken is its own line from then on: the wire it is
     * drawn as, with nothing left of the drawing, so that it can go on from
     * its end. By itself it is first laid on the page where it stands, each
     * point of it where it was seen and as far off the page as it was, and
     * it stays that far off it. In a figure of several it stays in its own
     * square, as high over that as it stood.
     */
    const uncoil = (s: Figure, part: Part): Wire | null => {
      const form = part.sym.layers[0]?.form;
      if (!form || form.kind !== "line" || form.live || form.path.length < 2) return null;
      const span = spanOf(s);
      const r = form.half;
      const depth = depthOf(s, part);
      const way = depth < 0 ? -1 : 1;
      const deep = Math.abs(depth);
      /* As it is drawn: flat on its plane at one end, and at the full depth at the other. */
      const flat = Math.min(r, deep / 2);
      const climb = Math.max(0, deep - 2 * flat);
      /* One that is alive is never quite flat, and what it rises by is counted from there. */
      const low = Math.max(flat, r * 0.2);
      const n = form.path.length;
      const alone = s.parts.length === 1 && !s.vines.length;
      let path: Point[] = [];
      let rise: number[] = [];
      if (alone && span > 0.5 && (s.turned || Math.abs(s.height) > 0.5)) {
        const [right, up] = uprightOf(s.X, s.Z);
        const { lowest } = extent(s, right, up);
        /* The page, as the figure will have it from now on: its own right as nearly as that lies on the page, and up from that. */
        let rx = right[0];
        let ry = right[1];
        const lies = Math.hypot(rx, ry);
        if (lies < 0.05) {
          rx = 1;
          ry = 0;
        } else {
          rx /= lies;
          ry /= lies;
        }
        const ux = -ry;
        const uy = rx;
        /* Where a place in the figure's square is on that page, and how far off it, in sides of the square. */
        const place = (q: Vec): Vec => {
          const wx = right[0] * q[0] + up[0] * q[1] + s.Z[0] * q[2];
          const wy = right[1] * q[0] + up[1] * q[1] + s.Z[1] * q[2];
          const wz = right[2] * q[0] + up[2] * q[1] + s.Z[2] * q[2] - lowest / span;
          return [wx * rx + wy * ry, wx * ux + wy * uy, wz];
        };
        const m = part.m;
        const k = scaleOf(m);
        const c = place(within(m, 0, 0, 0));
        form.path.forEach((p, i) => {
          const q = place(within(m, p.x, p.y, way * (flat + climb * (i / (n - 1)))));
          path.push({ x: (q[0] - c[0]) / k, y: (q[1] - c[1]) / k });
          rise.push(Math.max(0, q[2] / k - r * 0.2));
        });
        /* Whichever side its third dot was on, it still is. */
        const sign =
          s.Y[0] * (s.Z[1] * s.X[2] - s.Z[2] * s.X[1]) + s.Y[1] * (s.Z[2] * s.X[0] - s.Z[0] * s.X[2]) + s.Y[2] * (s.Z[0] * s.X[1] - s.Z[1] * s.X[0]) < 0
            ? -1
            : 1;
        const X: Vec = [(rx - ux) * Math.SQRT1_2, (ry - uy) * Math.SQRT1_2, 0];
        s.X = X;
        s.Z = [0, 0, 1];
        s.Y = [-X[1] * sign, X[0] * sign, 0];
        s.right = [rx, ry, 0];
        s.up = [ux, uy, 0];
        s.dir = { x: X[0], y: X[1] };
        s.side = sign;
        s.turned = true;
        s.homing = false;
        s.spin.rate = 0;
        s.height = 0;
        s.mid = [s.mid[0], s.mid[1], 0];
        part.m = [k, 0, 0, 0, k, 0, 0, 0, k, c[0], c[1], 0];
      } else {
        path = form.path.map((p) => ({ x: p.x, y: p.y }));
        rise = form.path.map((_, i) => Math.max(0, flat + climb * (i / (n - 1)) - low));
      }
      redress(s, part, wire(part.sym, path, rise, r));
      const w = wireOf(part);
      if (w) tell(part, w);
      if (alone) {
        /* It is let go of, and is only the line from now on. */
        s.quiet = true;
        s.picked = false;
        refit(s, [], true);
      }
      s.rev += 1;
      rebody(s);
      return w;
    };

    /**
     * A line that is alive goes on from its end. It is the line, so wherever
     * its end goes there is more of it: it winds over and back as a hand does
     * that is not writing anything, and every so often turns right round on
     * itself. By itself on the page it has the page, keeps off the edges, and
     * once it is long enough its other end comes along after it. In a figure
     * that goes about, or one of several parts, it keeps short and close.
     * One that stood up off its plane stays up: what there was of it keeps
     * its height, and its end goes on in a long swell between as high as it
     * stood and down on the page, so it is never a flat thing. And by itself
     * on the page it doodles: every so often it is distracted into one thing
     * (see `doodle`), does that and nothing else until it is done, and is let
     * get as much longer as that took, so that what it drew stays to be seen
     * before its other end comes for it.
     */
    const slither = (s: Figure, dt: number) => {
      if (spanOf(s) <= 0.5) return;
      const roaming = bound(s);
      const alone = !roaming && s.parts.length === 1;
      const left = -width / 2 + 56;
      const right = width / 2 - 56;
      const bottom = dockTop + 48;
      const top = tall / 2 - 48;
      const ahead: Vec[] = [];
      let fit = false;
      let told = false;
      for (const part of [...s.parts]) {
        if (naturedOf(part) !== "snake") continue;
        const w = wireOf(part) ?? uncoil(s, part);
        const line = living(part.sym);
        if (!w || !line) continue;
        const m = part.m;
        const scale = scaleOf(m);
        const u = spanOf(s) * scale;
        if (u < 1) continue;
        const { path, rise, breaks } = w;
        /* Which way in its own square each way across the page is. */
        const xx = s.right[0] * m[0] + s.up[0] * m[1] + s.Z[0] * m[2];
        const xy = s.right[1] * m[0] + s.up[1] * m[1] + s.Z[1] * m[2];
        const yx = s.right[0] * m[3] + s.up[0] * m[4] + s.Z[0] * m[5];
        const yy = s.right[1] * m[3] + s.up[1] * m[4] + s.Z[1] * m[5];
        const det = xx * yy - xy * yx;
        /* A bigger line turns wider. */
        const grain = Math.max(0.6, Math.min(2.2, u / 150));
        const tight = (bend: number, most: number) => Math.max(-most, Math.min(most, bend));
        let reach = (SLITHER / 1000) * dt * w.verve * (w.pen.length ? DOODLING : 1);
        while (reach > 0.01) {
          let d = Math.min(reach, WIRE_STEP);
          const head = path[path.length - 1];
          let bend = 0;
          let corner = false;
          const turns = Math.abs(det) > 0.05 * scale * scale;
          if (alone && turns && !w.pen.length && !w.to && w.gone > w.doodleAt && !reduce.matches) {
            /* It gets distracted: from where it is, and the way it is going, as those are on the page. */
            const cos = Math.cos(w.heading);
            const sin = Math.sin(w.heading);
            w.pen = doodle(DOODLES[w.drew % DOODLES.length], onPage(s, m, head.x, head.y), Math.atan2(xy * cos + yy * sin, xx * cos + yx * sin), { left, right, bottom, top });
            w.drew += 1;
            w.loop = 0;
          }
          if (w.pen.length && turns) {
            /* Doodling, it goes straight to wherever is next, and no further than that. */
            const here = onPage(s, m, head.x, head.y);
            const wx = w.pen[0].x - here.x;
            const wy = w.pen[0].y - here.y;
            const far = Math.hypot(wx, wy);
            if (far > 1e-4) w.heading = Math.atan2((xx * wy - xy * wx) / det, (wx * yy - wy * yx) / det);
            if (far <= d) {
              d = far;
              const from = w.pen.shift() as Point;
              const next = w.pen[0];
              /* A place where it turns sharply is a point of the line, just there. */
              corner = !next || Math.abs(wrap(Math.atan2(next.y - from.y, next.x - from.x) - Math.atan2(wy, wx))) > 0.4;
              if (!next) {
                /* Done: it is itself again for a while. */
                w.doodleAt = w.gone + 520 + Math.random() * 980;
                w.loopAt = w.gone + (240 + Math.random() * 400) * grain;
              }
            }
            w.spare = Math.min(SPARE, w.spare + d);
          } else {
            w.pen = [];
            if (w.spare > 0) w.spare = Math.max(0, w.spare - 0.7 * d);
            bend = ((0.019 * Math.sin(w.gone / (44 * grain) + w.curl) + 0.007 * Math.sin(w.gone / (163 * grain) + 2 * w.curl)) * d) / grain;
            if (w.loop !== 0) {
              /* Right round on itself, once or twice. */
              bend = Math.sign(w.loop) * Math.min(Math.abs(w.loop), (0.05 * d) / grain);
              w.loop -= bend;
              if (Math.abs(w.loop) < 0.0001) w.loop = 0;
            } else if (w.gone > w.loopAt) {
              w.loop = (Math.random() < 0.5 ? -1 : 1) * Math.PI * 2 * (Math.random() < 0.25 ? 2 : 1);
              w.loopAt = w.gone + (300 + Math.random() * 620) * grain;
            }
            if (alone) {
              const here = onPage(s, m, head.x, head.y);
              if (here.x < left || here.x > right || here.y < bottom || here.y > top) {
                /* Off toward an edge: it makes for somewhere well inside. */
                if (!w.to) {
                  w.to = {
                    x: (left + right) / 2 + (Math.random() - 0.5) * (right - left) * 0.5,
                    y: (bottom + top) / 2 + (Math.random() - 0.5) * (top - bottom) * 0.5,
                  };
                }
              } else if (w.to && ((here.x > left + 80 && here.x < right - 80 && here.y > bottom + 70 && here.y < top - 70) || Math.hypot(w.to.x - here.x, w.to.y - here.y) < 60)) {
                w.to = null;
              }
              if (w.to && turns) {
                const wx = w.to.x - here.x;
                const wy = w.to.y - here.y;
                bend = tight(wrap(Math.atan2((xx * wy - xy * wx) / det, (wx * yy - wy * yx) / det) - w.heading), (0.04 * d) / grain);
                w.loop = 0;
              }
            } else if (Math.hypot(head.x, head.y) > 0.85) {
              /* Far enough from where it began: back round toward that. */
              bend = tight(wrap(Math.atan2(-head.y, -head.x) - w.heading), (0.05 * d) / grain);
              w.loop = 0;
            }
          }
          /* Never quite nothing, so that it always gets somewhere. */
          reach -= Math.max(d, 0.02);
          w.heading = wrap(w.heading + bend);
          if (w.seg * u >= WIRE_STEP) {
            /* The end it had is a point of the line now, and there is a new end. */
            path.push({ x: head.x, y: head.y });
            rise.push(rise[rise.length - 1] ?? 0);
            breaks.push(false);
            w.seg = 0;
          }
          const tip = path[path.length - 1];
          tip.x += (Math.cos(w.heading) * d) / u;
          tip.y += (Math.sin(w.heading) * d) / u;
          w.seg += d / u;
          w.long += d / u;
          w.gone += d;
          /* Its end is as far off the page as the swell has it. */
          if (w.high > 0) rise[rise.length - 1] = w.high * (0.5 + 0.5 * Math.sin(w.gone / WIRE_SWELL + w.swell));
          /* Where it turned sharply, the next of it begins a new piece. */
          if (corner && w.seg * u > 0.5) w.seg = WIRE_STEP / u;
        }
        /* Long enough, and its other end comes along after it. */
        const most = (alone ? (WIRE_LONG * (width + tall)) / u : 5) + w.spare / u;
        while (w.long > most && path.length > 2) {
          const a = path[0];
          const b = path[1];
          const first = breaks[0] ? 0 : Math.hypot(b.x - a.x, b.y - a.y);
          const over = w.long - most;
          if (first <= over) {
            path.shift();
            rise.shift();
            breaks.shift();
            w.long -= first;
          } else {
            a.x += ((b.x - a.x) * over) / first;
            a.y += ((b.y - a.y) * over) / first;
            w.long -= over;
            break;
          }
        }
        /* A point left by itself at the far end is nothing. */
        while (path.length > 2 && breaks[0]) {
          path.shift();
          rise.shift();
          breaks.shift();
        }
        const tip = path[path.length - 1];
        line.far = Math.max(line.far ?? 0, Math.hypot(tip.x, tip.y, rise[rise.length - 1] ?? 0) + line.half);
        /* It is drawn again from how it lies now. */
        for (const d of s.drawn) if (d.part === part) d.depth = NaN;
        if (w.gone - w.told > (roaming ? 240 : 90)) {
          tell(part, w);
          told = true;
        }
        /* Out past the edge of the figure's square: the square will have to grow, and a little further than it has got. */
        const at = within(m, tip.x, tip.y, 0);
        const pad = line.half * scale;
        if (Math.abs(at[0]) > 0.5 - pad || Math.abs(at[1]) > 0.5 - pad) {
          ahead.push(within(m, tip.x + (Math.cos(w.heading) * 64) / u, tip.y + (Math.sin(w.heading) * 64) / u, 0));
        }
        if (alone && w.gone - w.fitted > 700) {
          w.fitted = w.gone;
          fit = true;
        }
      }
      let moved = false;
      if (fit) moved = refit(s, ahead, true);
      else if (ahead.length) moved = refit(s, ahead);
      if (moved || told) {
        s.rev += 1;
        rebody(s);
      }
    };

    /**
     * A line that is alive has a piece taken out of it where something has
     * got at it: so much of it as is within `r` of there is gone, and what
     * is left either side stays where it lies. The end that leads is never
     * taken, so there is always some of it to go on.
     */
    const trim = (target: Figure, points: Point[], r: number, into: Point | null): boolean => {
      let any = false;
      for (const part of target.parts) {
        const w = wireOf(part);
        const layer = part.sym.layers[0];
        if (!w || !layer) continue;
        const { path, rise, breaks } = w;
        const n = path.length;
        const taken: boolean[] = [];
        const shed: Point[] = [];
        for (let i = 0; i < n; i += 1) {
          let gone = false;
          if (i < n - 2) {
            const p = onPage(target, part.m, path[i].x, path[i].y);
            gone = points.some((q) => Math.hypot(p.x - q.x, p.y - q.y) < r);
            if (gone && shed.length < 4 && i % 3 === 0) shed.push(p);
          }
          taken.push(gone);
        }
        if (!taken.some(Boolean)) continue;
        /* A few squares of it come away. */
        const look = skins[part.skin].material(layer.slot, layer.color);
        for (const p of shed) crumble(p.x, p.y, target.roof + 4, 5, 3, look, into ?? points[0], 1, into);
        /* What is left, in the lengths it is left in. A length of one point is nothing. */
        const keptPath: Point[] = [];
        const keptRise: number[] = [];
        const keptBreaks: boolean[] = [];
        let from = 0;
        while (from < n) {
          if (taken[from]) {
            from += 1;
            continue;
          }
          let to = from;
          while (to + 1 < n && !taken[to + 1] && !breaks[to]) to += 1;
          if (to > from) {
            for (let i = from; i <= to; i += 1) {
              keptPath.push(path[i]);
              keptRise.push(rise[i] ?? 0);
              keptBreaks.push(i === to);
            }
          }
          from = to + 1;
        }
        if (keptBreaks.length) keptBreaks[keptBreaks.length - 1] = false;
        path.length = 0;
        rise.length = 0;
        breaks.length = 0;
        for (let i = 0; i < keptPath.length; i += 1) {
          path.push(keptPath[i]);
          rise.push(keptRise[i]);
          breaks.push(keptBreaks[i]);
        }
        w.long = lengthOf(path, breaks);
        tell(part, w);
        for (const d of target.drawn) if (d.part === part) d.depth = NaN;
        any = true;
      }
      if (!any) return false;
      target.pulse = Math.max(target.pulse, 0.12);
      if (wiry(target)) refit(target, [], true);
      target.rev += 1;
      rebody(target);
      return true;
    };

    /** The rows as they come from the dock, for what their walls are drawn in if one has had every wall taken. */
    const mazeSym = shapes.find((sym) => sym.id === "maze") ?? null;

    /**
     * The plan a wall is run out to. One fresh from the dock has the symbol's
     * own rows, and one that has been at it before takes up where it left
     * off.
     */
    const planOf = (part: Part, now: number): Run | null => {
      const known = plans.get(part);
      if (known) return known;
      const kept = part.sym.plan as Run | undefined;
      const rows = Math.round(((part.sym.grid ?? 15) + 1) / 2);
      const plan: Run | null = kept
        ? single(kept)
          ? lab.resume(kept, now, Math.random)
          : resume(kept, now)
        : part.sym.id === "maze"
          ? seed(rows, now)
          : part.sym.id === "labyrinth"
            ? lab.seed(rows, now, Math.random)
            : null;
      if (plan) plans.set(part, plan);
      return plan;
    };

    /**
     * The walls are put up again from their plan. If what they all lie
     * within has changed, the part's square is moved and made bigger or
     * smaller with it, so every wall that has not changed stays just where
     * it was and as high. It says whether the square did move.
     */
    const rewall = (s: Figure, part: Part, plan: Run): boolean => {
      const from = part.sym.layers.length ? part.sym : mazeSym;
      if (!from || !from.layers.length) return false;
      const was = plan.frame;
      const b = single(plan) ? lab.bounds(plan) : bounds(plan);
      const next = { cx: (b.x0 + b.x1) / 2, cy: (b.y0 + b.y1) / 2, size: Math.max(b.x1 - b.x0, b.y1 - b.y0) };
      const moved = next.cx !== was.cx || next.cy !== was.cy || next.size !== was.size;
      if (moved) {
        const m = part.m;
        const to = within(m, (next.cx - was.cx) / was.size, (next.cy - was.cy) / was.size, 0);
        const k = next.size / was.size;
        for (let i = 0; i < 9; i += 1) m[i] *= k;
        m[9] = to[0];
        m[10] = to[1];
        m[11] = to[2];
        plan.frame = next;
      }
      redress(s, part, single(plan) ? walled(from, lab.lots(plan, clock), plan.frame, lab.copy(plan), lab.bars(plan)) : walled(from, [], plan.frame, copy(plan), bars(plan)));
      return moved;
    };

    /**
     * Rows that are awake grow, each from where it began and along the line
     * it lies on, every other one the other way. One that comes to the edge
     * of the window comes on again at the edge opposite, where it would be
     * had the page gone round, and runs on from there. Rarely, one turns a
     * corner (see maze.ts). A row that is on its way
     * is drawn again each frame as far as it has got; all of them are only
     * put up again when one begins a new length, or the room they take has
     * changed.
     *
     * The maze does as it did in the draft before this: its rows are made one
     * wall, and the end of that wall is run out across the page in straight
     * lengths, turning only at right angles, round what there is of it and off
     * into open ground, and never into itself. All of it keeps to the page.
     */
    const civilize = (s: Figure, now: number) => {
      if (spanOf(s) <= 0.5) return;
      const free = !bound(s);
      const left = -width / 2 - 14;
      const right = width / 2 + 14;
      const bottom = -tall / 2 - 14;
      const top = tall / 2 + 14;
      let moved = false;
      let outer = false;
      for (const part of s.parts) {
        if (naturedOf(part) !== "maze" || s.opening.some((o) => o.part === part)) continue;
        const plan = planOf(part, now);
        if (!plan) continue;
        const m = part.m;
        const { frame } = plan;
        let changed: number;
        if (single(plan)) {
          const outside = (rect: { x0: number; y0: number; x1: number; y1: number }) => {
            /* One that goes about, or has weight, keeps to a size it can get about at. */
            if (!free) return rect.x1 - rect.x0 < 24 && rect.y1 - rect.y0 < 24;
            for (const [x, y] of [
              [rect.x0, rect.y0],
              [rect.x1 + 1, rect.y0],
              [rect.x0, rect.y1 + 1],
              [rect.x1 + 1, rect.y1 + 1],
            ]) {
              const p = onPage(s, m, (x - frame.cx) / frame.size, (y - frame.cy) / frame.size);
              if (p.x < -width / 2 + 12 || p.x > width / 2 - 12 || p.y < dockTop + 18 || p.y > tall / 2 - 12) return false;
            }
            return true;
          };
          /* One that goes about, or has weight, is never let get long: its other end is taken back as this one is run out. */
          changed = lab.act(plan, now, Math.random, outside, free ? undefined : 84);
        } else {
          /* One that goes about, or has weight, keeps its rows as they are: there is no running on for something that is being carried. */
          if (!free) continue;
          {
          /*
           * Rows that are to run right across the page have to lie level on it: tipped the way a shape rests, a row
           * would be under the page at one side of the window and well above it at the other. So the wall is turned,
           * a little each frame, until its rows are level, and square to the page if they were all but that. And it
           * leans no further over than keeps every length there is of it within a little of the page.
           */
          const p0 = within(m, 0, 0, 0);
          const p1 = within(m, 1, 0, 0);
          const v = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]];
          const d: Vec = [
            s.right[0] * v[0] + s.up[0] * v[1] + s.Z[0] * v[2],
            s.right[1] * v[0] + s.up[1] * v[1] + s.Z[1] * v[2],
            s.right[2] * v[0] + s.up[2] * v[1] + s.Z[2] * v[2],
          ];
          const long = Math.hypot(d[0], d[1], d[2]);
          const flat = Math.hypot(d[0], d[1]);
          if (long > 1e-9 && flat / long > 0.3) {
            let tx = d[0] / flat;
            let ty = d[1] / flat;
            if (Math.abs(ty) < 0.035) {
              tx = tx < 0 ? -1 : 1;
              ty = 0;
            } else if (Math.abs(tx) < 0.035) {
              ty = ty < 0 ? -1 : 1;
              tx = 0;
            }
            const ux = d[0] / long;
            const uy = d[1] / long;
            const uz = d[2] / long;
            const axis: Vec = [-uz * ty, uz * tx, ux * ty - uy * tx];
            const sin = Math.hypot(axis[0], axis[1], axis[2]);
            const angle = Math.atan2(sin, ux * tx + uy * ty);
            if (angle > 2e-4 && sin > 1e-9) {
              turn(s, [axis[0] / sin, axis[1] / sin, axis[2] / sin], Math.min(angle, 0.014));
              s.turned = true;
            } else {
              /* How far over it leans, about its rows. */
              let reach = 0;
              for (const bar of bars(plan)) reach = Math.max(reach, Math.abs(bar.y0 - frame.cy), Math.abs(bar.y1 - frame.cy));
              const most = Math.min(1, LEVEL / Math.max(1, (reach * spanOf(s) * scaleOf(m)) / frame.size));
              const lean = Math.atan2(-s.Z[0] * ty + s.Z[1] * tx, s.Z[2]);
              if (Math.abs(lean) < 0.6 && Math.abs(lean) > most + 1e-3) {
                turn(s, [tx, ty, 0], Math.sign(lean) * Math.min(Math.abs(lean) - most, 0.014));
                s.turned = true;
              }
            }
          }
        }
        /* Where the grid is on the page: its middle, and a square along it and a square up it. */
        const o = onPage(s, m, 0, 0);
        const px = onPage(s, m, 1 / frame.size, 0);
        const py = onPage(s, m, 0, 1 / frame.size);
        const ex = { x: px.x - o.x, y: px.y - o.y };
        const ey = { x: py.x - o.x, y: py.y - o.y };
        const det = ex.x * ey.y - ex.y * ey.x;
        const square = Math.hypot(ex.x, ex.y);
        if (Math.abs(det) < 1e-9 || square < 0.05) continue;
        const edge: Edge = (gx, gy, wx, wy) => {
          const x = o.x + (gx - frame.cx) * ex.x + (gy - frame.cy) * ey.x;
          const y = o.y + (gx - frame.cx) * ex.y + (gy - frame.cy) * ey.y;
          const dx = ex.x * wx + ey.x * wy;
          const dy = ex.y * wx + ey.y * wy;
          /* Whichever edge it comes to first, and how far that puts it back. */
          let far = Infinity;
          let sx = 0;
          let sy = 0;
          const meet = (t: number, bx: number, by: number) => {
            if (t < far) {
              far = t;
              sx = bx;
              sy = by;
            }
          };
          if (dx > 1e-9) meet((right - x) / dx, left - right, 0);
          if (dx < -1e-9) meet((left - x) / dx, right - left, 0);
          if (dy > 1e-9) meet((top - y) / dy, 0, bottom - top);
          if (dy < -1e-9) meet((bottom - y) / dy, 0, top - bottom);
          if (!Number.isFinite(far)) return null;
          far = Math.max(0, far);
          const qx = x + dx * far + sx - o.x;
          const qy = y + dy * far + sy - o.y;
          return { far, x: frame.cx + (qx * ey.y - qy * ey.x) / det, y: frame.cy + (qy * ex.x - qx * ex.y) / det };
        };
        /* How long a row is let get: nearly all the way across the window, the way it lies. Until then it only grows, from where it began; after that the end it began at is taken up as fast as the other runs on. */
        const over = Math.min((right - left) / Math.max(Math.abs(ex.x) / square, 1e-6), (top - bottom) / Math.max(Math.abs(ex.y) / square, 1e-6));
          changed = act(plan, now, edge, (RUN_LONG * over) / square);
        }
        if (changed >= 0) {
          if (rewall(s, part, plan)) moved = true;
          /* All of it is what things knock against. */
          outer = true;
          continue;
        }
        /* Whichever ends are on their way are so much further on. */
        const going = single(plan) ? lab.bars(plan) : bars(plan);
        for (const d of s.drawn) {
          if (d.part !== part || !d.layer.tag) continue;
          const bar = going.find((each) => each.tag === d.layer.tag);
          if (bar && rebar(d.layer, bar, plan.frame)) d.depth = NaN;
        }
      }
      if (moved) {
        /* Its dots are far apart now, and off by themselves. And its square is only as big as what is in it. */
        s.quiet = true;
        refit(s, [], true);
      }
      if (moved || outer) {
        s.rev += 1;
        rebody(s);
      }
    };

    /** A wall put to sleep with an end on its way has it stop at the nearest square it could turn on: nothing is left part way. */
    const settleWalls = (s: Figure) => {
      let any = false;
      for (const part of s.parts) {
        const plan = plans.get(part);
        if (!plan || !(single(plan) ? lab.still(plan) : still(plan))) continue;
        rewall(s, part, plan);
        any = true;
      }
      if (!any) return;
      s.rev += 1;
      rebody(s);
    };

    /** Everything about one figure that moves on its own, for one frame. */
    const step = (s: Figure, dt: number, k: number) => {
      const mine = mineOf(s);
      s.pulse *= Math.exp(-dt / 140);
      if (s.calm) {
        /* It comes down to size about its middle, as deep for its size all the way as it was. */
        if (mine !== null || s.single || (s.calm.grow ? s.apart >= s.calm.apart : s.apart <= s.calm.apart)) s.calm = null;
        else {
          /* One that is growing up takes its time over it. */
          const next = Math.abs(s.apart - s.calm.apart) < 0.5 ? s.calm.apart : s.apart + (s.calm.apart - s.apart) * k * (s.calm.grow ? 0.07 : 0.5);
          const middle = see(s, 0, 0, s.height / 2);
          s.height = next === s.calm.apart ? s.calm.height : s.height * (next / s.apart);
          s.apart = next;
          settle(s);
          s.mid = [middle[0] - (s.Z[0] * s.height) / 2, middle[1] - (s.Z[1] * s.height) / 2, s.mid[2]];
          if (next === s.calm.apart) s.calm = null;
        }
      }

      if (!bound(s)) {
        settle(s);

        if (s.goal && mine === null) {
          s.mid = [s.mid[0] + (s.goal.x - s.mid[0]) * k * 0.6, s.mid[1] + (s.goal.y - s.mid[1]) * k * 0.6, s.mid[2]];
          if (Math.hypot(s.goal.x - s.mid[0], s.goal.y - s.mid[1]) < 0.5) s.goal = null;
        }

        /* Left alone, whoever moved last is drawn to the nearest whole cell, or all the way back in, and a flat symbol to the nearest notch round. */
        if (!s.single && mine !== "a" && mine !== "b" && !s.calm) {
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
        /* While its depth or the spacing of its row is in the hand, the depth is whatever the hand makes it. */
        if (((mine !== "c" && mine !== "gap") || !wanted) && !s.calm) {
          const goal = wanted ? rested(s) : 0;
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

      if (s.alive && !s.single && mine === null && has(s, "vine")) grow(s, dt);
      if (s.alive && !s.single && mine === null && has(s, "maze")) civilize(s, clock);
      else if (!s.alive && has(s, "maze")) settleWalls(s);
      if (s.alive && !s.single && mine === null && has(s, "snake")) slither(s, dt);
      if (s.alive && !s.single && mine === null && has(s, "peak")) claim(s, dt);
      if (s.alive && !s.single && mine === null && has(s, "cloud") && !bound(s) && !reduce.matches) {
        /*
         * A cloud goes up, and across in a wind of its own: no two are blown alike, so clouds that began together
         * come apart. One that has gone off the top of the window comes up again at the foot of it, and one gone off a
         * side comes on at the other.
         */
        let wind = winds.get(s);
        if (!wind) {
          wind = { across: (Math.random() < 0.5 ? -1 : 1) * (0.25 + 0.75 * Math.random()), up: 0.7 + 0.9 * Math.random(), a: Math.random() * 7, b: Math.random() * 7 };
          winds.set(s, wind);
        }
        const half = spanOf(s) * 0.75;
        const vx = WINDY * (wind.across + 0.55 * Math.sin(clock / 3700 + wind.a) + 0.3 * Math.sin(clock / 1300 + wind.b));
        const vy = ASCENT * wind.up * (1 + 0.3 * Math.sin(clock / 2900 + wind.b));
        let x = s.mid[0] + (vx * dt) / 1000;
        let y = s.mid[1] + (vy * dt) / 1000;
        if (x - half > width / 2) x = -width / 2 - half;
        else if (x + half < -width / 2) x = width / 2 + half;
        if (y - half > tall / 2) y = -tall / 2 - half;
        s.mid = [x, y, s.mid[2]];
      }
      if (s.alive && !s.single && mine === null && has(s, "peak") && !reduce.matches) {
        /* And a sun goes round its mountain. */
        for (const part of s.parts) if (part.sym.id === "sun") orbits.set(part, (orbits.get(part) ?? 0) + (dt / SUN_ROUND) * Math.PI * 2);
      }
      if (s.opening.length) {
        /* Its new leaves open, out to their size and their depth. */
        const open = reduce.matches ? 1 : k * 0.3;
        for (const o of s.opening) {
          o.t += (1 - o.t) * open;
          if (o.t > 0.996) o.t = 1;
          unfold(o);
        }
        if (s.opening.some((o) => o.t === 1)) {
          /* One that has opened is something to knock against, at its full size. */
          s.opening = s.opening.filter((o) => o.t < 1);
          s.rev += 1;
          rebody(s);
        }
      }

      /* Whether it has come to rest, and whether where it rests is where its form is finished. */
      const cells = Math.round(spanOf(s) / CELL);
      s.eased =
        !s.single &&
        Math.abs(s.apart - cells * CELL * Math.SQRT2) < 0.01 &&
        Math.abs(s.height - rested(s)) < 0.01 &&
        !s.homing &&
        s.spin.rate === 0 &&
        !s.goal;
      const form = s.single || Math.abs(s.height) <= CELL / 2 ? null : finish(s, s.height);
      const done = form && Math.abs(form.at - s.height) < 0.75 ? form.name : null;
      if (done && !s.done && mine === null) s.pulse = 1;
      s.done = done;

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
      /* A ship off the page is bigger or smaller about its middle, and so is the room it takes. */
      const rise = s.mind?.rise ?? 0;
      if (rise !== 0 || s.shard > 0) {
        /* A shard is longer one way than its size says. */
        const grown = sized(s) * (1 + (LEAD - 1) * s.shard);
        const middle = see(s, 0, 0, s.height / 2);
        s.box = [
          middle[0] + (s.box[0] - middle[0]) * grown,
          middle[1] + (s.box[1] - middle[1]) * grown,
          middle[0] + (s.box[2] - middle[0]) * grown,
          middle[1] + (s.box[3] - middle[1]) * grown,
        ];
      }

      /* A block's dots are only there while the pointer is on it or by it, or it is picked, and never while its body is what moves it. Before there is a block, they always are, unless it came of another, or has grown: then they are far apart, and off by themselves. */
      const around = (margin: number) =>
        pointer !== null &&
        !band &&
        pointer.x >= s.box[0] - margin &&
        pointer.x <= s.box[2] + margin &&
        pointer.y >= s.box[1] - margin &&
        pointer.y <= s.box[3] + margin;
      /* A line that has gone off across the page has a square as big as everywhere it is. To the pointer it is only the line. */
      const lone = wiry(s);
      const by = (margin: number) => (lone ? pointer !== null && !band && onBody(s, pointer) : around(margin));
      const rate = (over: number) => (reduce.matches ? 1 : 1 - Math.exp(-dt / over));
      if (!bound(s) && ((floorsOf(s) === 0 && !((s.quiet || s.vines.length > 0) && !s.single)) || mine !== null || s.picked || by(NEAR))) {
        s.away = 0;
        s.dots += (1 - s.dots) * rate(SHOW);
      } else {
        s.away += dt;
        if (s.away > LINGER || bound(s)) s.dots += (0 - s.dots) * rate(FADE);
      }
      /* Its room is not there at all until the pointer is on it, or it is in the hand, and never while it is off the page. */
      const shown = !s.single && (mine !== null || by(0)) && Math.abs(rise) < 1;
      s.room += ((shown ? 1 : 0) - s.room) * rate(shown ? SHOW : FADE);
      /* And stays lit for as long as it is picked, or the band is on it. */
      const lit = s.picked || (band !== null && dragged > CLICK && crossed(s));
      s.glow += ((lit ? 1 : 0) - s.glow) * rate(SHOW);
      /* A ship that is awake and in the air is a shard, and anything else is as it was drawn. */
      const sharp = s.alive && s.mind !== null && soars(s) && !s.gulp && !gentleOf(s);
      if (s.mind && s.body) s.lead = s.mind.nose + s.body.rotation();
      s.shard += ((sharp ? 1 : 0) - s.shard) * rate(sharp ? SHARDS : SHARDS / 2);
      if (s.shard < 0.002) s.shard = 0;
      if (s.gulp) {
        s.dots = 0;
        s.room = 0;
        s.glow = 0;
      }
    };

    /** Fill one layer of one part in again, at a new depth. */
    const redraw = (d: Drawn, depth: number) => {
      fill(d.layer, depth, d.part.lift, d.buffers, d.part.gap);
      const b = d.buffers;
      let geometry = d.mesh.geometry;
      if (b.position !== d.position || b.index !== d.index) {
        geometry.dispose();
        geometry = new THREE.BufferGeometry();
        for (const name of ["position", "normal", "pillow"] as const) {
          const attribute = new THREE.BufferAttribute(b[name], 3);
          attribute.setUsage(THREE.DynamicDrawUsage);
          geometry.setAttribute(name, attribute);
        }
        const marks = new THREE.BufferAttribute(b.mark, 4);
        marks.setUsage(THREE.DynamicDrawUsage);
        geometry.setAttribute("mark", marks);
        const index = new THREE.BufferAttribute(b.index, 1);
        index.setUsage(THREE.DynamicDrawUsage);
        geometry.setIndex(index);
        d.mesh.geometry = geometry;
        d.position = b.position;
        d.index = b.index;
      } else {
        geometry.attributes.position.needsUpdate = true;
        geometry.attributes.normal.needsUpdate = true;
        geometry.attributes.pillow.needsUpdate = true;
        geometry.attributes.mark.needsUpdate = true;
        if (geometry.index) geometry.index.needsUpdate = true;
      }
      geometry.setDrawRange(0, b.count);
      /* Only for finding what the pointer is on: generous, since a form can swell past its sketch. */
      if (!geometry.boundingSphere) geometry.boundingSphere = new THREE.Sphere();
      geometry.boundingSphere.center.set(0, 0, depth / 2);
      /* A line that is alive may be anywhere. */
      const made = d.layer.form;
      const far =
        made.kind === "line" && made.live
          ? (made.far ?? 0) + 0.5
          : made.kind === "stair"
            ? /* An arch's ladder goes on up out of its square, and a sun stands over its mountain. */
              Math.hypot(1, 1 + 0.4 * Math.abs(depth), Math.abs(depth) / 2)
            : made.kind === "sun"
              ? Math.abs(depth) / 2 + 0.8
              : 0;
      geometry.boundingSphere.radius = Math.max(far, Math.hypot(1, Math.abs(depth) / 2 + 0.2));
      /* An arch with any depth is its stair, seen through its outline: drawn after everything else, and not there for the pointer, which finds the outline. */
      const sunk = d.layer.form.kind === "pit" && depth !== 0;
      if (sunk !== d.sunk) {
        d.sunk = sunk;
        d.mesh.material = lookOf(d);
        d.mesh.renderOrder = sunk ? 2 : 0;
        d.mesh.raycast = sunk ? noRay : THREE.Mesh.prototype.raycast;
      }
      if (d.mask) d.mask.visible = sunk;
      /* A drawing has no shadow, and nor has a hole. */
      d.mesh.castShadow = depth !== 0 && !sunk;
    };

    /** Put a figure's meshes where the figure is. */
    /** Something of a figure's that goes so far across the page and so far up it, as it is drawn: a shard's is longer along its nose and less across it. */
    const drawn = (s: Figure, x: number, y: number): [number, number] => {
      if (s.shard <= 0) return [x, y];
      const nx = Math.cos(s.lead);
      const ny = Math.sin(s.lead);
      const along = (x * nx + y * ny) * (1 + (LEAD - 1) * s.shard);
      const across = (y * nx - x * ny) * (1 - (1 - LEAN) * s.shard);
      return [nx * along - ny * across, ny * along + nx * across];
    };

    const pose = (s: Figure) => {
      const span = spanOf(s);
      const [right, up] = uprightOf(s.X, s.Z);
      s.right = right;
      s.up = up;
      const visible = !s.single && span > 0.5;
      s.group.visible = visible;
      if (!visible) {
        s.cage.group.visible = false;
        return;
      }
      /* A part is wherever it has got to: a leaf opens, and a square that grows moves everything in it. */
      for (const [part, holder] of s.holders) seat(holder, part.m);
      for (const d of s.drawn) {
        const depth = depthOf(s, d.part);
        const form = d.layer.form;
        /* What a form does while it is awake: a stair runs, every step on its way to the place of the next; a wing beats; a cloud's balls swell and sink. */
        let flow = 0;
        if (s.alive && depth !== 0 && !reduce.matches) {
          if (form.kind === "pit" || form.kind === "stair") flow = (clock / STAIR) % 1;
          else if (form.kind === "wings" && s.mind) {
            /* Flying, its wings beat. Sitting, they open and shut slowly, and now and then stay up a while. */
            flow = s.mind.sat
              ? 0.3 + 1.3 * Math.min(1, Math.max(0, 0.5 + 0.85 * Math.sin(clock / 430 + s.mind.swell)))
              : 0.1 + 1.7 * (0.5 + 0.5 * Math.sin(clock / WINGBEAT + s.mind.swell * 3));
          }
          else if (form.kind === "puffs") flow = clock;
        }
        /* A sun is as far round as it has got, awake or not: put to sleep, it stays where it stopped. */
        if (form.kind === "sun") flow = orbits.get(d.part) ?? 0;
        /* Not for a difference that is only the arithmetic's. */
        if (!(Math.abs(depth - d.depth) < 1e-9) || d.part.gap !== d.gap || flow !== d.flow) {
          d.depth = depth;
          d.gap = d.part.gap;
          d.flow = flow;
          if (form.kind === "pit") {
            /* A step for every cell it is deep. */
            form.per = (span * scaleOf(d.part.m)) / CELL;
            form.flow = flow;
          } else if (form.kind === "stair") {
            /* And so has an arch's stair, each way. */
            form.per = (span * scaleOf(d.part.m)) / CELL;
            form.flow = flow;
          } else if (form.kind === "wings") form.beat = flow > 0 ? flow : undefined;
          else if (form.kind === "puffs") form.time = flow > 0 ? flow : undefined;
          else if (form.kind === "sun") form.turn = flow;
          redraw(d, depth);
          if (form.kind === "sun" && form.at) sunPlaces.set(d, [...form.at]);
        }
        if (d.part.skin !== d.skin) {
          d.skin = d.part.skin;
          d.mesh.material = lookOf(d);
        }
        /* Picked, it is drawn by itself as well, for the line round it. Round an arch's mouth, and not round its stair. */
        const rimmed = s.glow > 0.5;
        d.mesh.layers.mask = rimmed && !d.sunk ? 3 : 1;
        if (d.mask) d.mask.layers.mask = rimmed && d.sunk ? 3 : 1;
      }
      const room = extent(s, right, up);
      s.low = room.low;
      s.high = room.high;
      /* A ship off the page is nearer or further: bigger or smaller, about its middle. */
      const rise = s.mind?.rise ?? 0;
      /* And one that an arch has is less and less, about its middle, until there is none of it. */
      const grown = sized(s) * (s.gulp ? Math.max(0.02, 1 - s.gulp.t * s.gulp.t) : 1);
      const stands = (room.highest - room.lowest) * grown;
      /* Above, it is as far off the page as it has risen. Behind, all of it is under the page by the time it is all the way down. */
      const off = rise >= 0 ? rise : (Math.max(rise, -SINK) / SINK) * (stands + 8);
      s.floor = off;
      s.roof = off + stands;
      /* A drawing has no shadow until it leaves the page. */
      for (const d of s.drawn) d.mesh.castShadow = (d.depth !== 0 || rise > 2 || wires.get(d.part)?.up === true) && !d.sunk;
      /* However it is turned, its lowest corner is on the page unless it has left it: how far off the page its middle is changes nothing but its shadow. */
      const z = 1.5 - room.lowest * grown + off;
      const slip = (s.height / 2) * (1 - grown);
      /* A shard is long along its nose and thin across it, about its middle. */
      const cx = s.mid[0] + s.Z[0] * (s.height / 2);
      const cy = s.mid[1] + s.Z[1] * (s.height / 2);
      const place = (group: THREE.Group, k: number) => {
        const r = drawn(s, right[0] * k, right[1] * k);
        const u = drawn(s, up[0] * k, up[1] * k);
        const d = drawn(s, s.Z[0] * k, s.Z[1] * k);
        const t = drawn(s, s.mid[0] + s.Z[0] * slip - cx, s.mid[1] + s.Z[1] * slip - cy);
        group.matrix.set(
          r[0], u[0], d[0], cx + t[0],
          r[1], u[1], d[1], cy + t[1],
          right[2] * k, up[2] * k, s.Z[2] * k, z,
          0, 0, 0, 1,
        );
        group.matrixWorldNeedsUpdate = true;
      };
      /* One that is awake and has nowhere to go breathes, unless it is busy with itself: a line or a wall that swelled would not be where it is. */
      const busy = s.parts.some((part) => wires.has(part) || plans.has(part) || (part.sym.sunk && Math.abs(s.height) > 0.5));
      const breath = s.alive && !roams(s) && !busy && !reduce.matches ? 0.028 * Math.sin(clock / 430 + s.mid[0] * 0.02) : 0;
      /* And a bubble is never quite the one size. */
      const wobble = s.mind && s.mind.bob === "bubble" && !reduce.matches ? 0.035 * Math.sin(clock / 330 + s.mind.swell) * Math.min(1, Math.max(0, s.mind.rise) / LIGHT) : 0;
      place(s.group, span * grown * (1 + (busy ? 0.012 : 0.06) * s.pulse + breath + wobble));

      /* Its room is there under the pointer, and for as long as it is picked: then it is ruled in red, and more heavily, and the line round the shape is there as well. */
      const alpha = Math.max(Math.min(1, s.room), s.glow);
      s.cage.group.visible = alpha > 0.01;
      if (alpha <= 0.01) return;
      place(s.cage.group, span * grown);
      /* Just clear of the symbol at both ends, so a flat one lies on its shading. The near side only comes in as there gets to be depth. */
      const pad = 0.75 / span;
      const thick = Math.min(1, ((room.high - room.low) * span) / 10);
      for (const look of [s.cage.back, s.cage.front]) {
        look.uniforms.uZ.value.set(room.low - pad, room.high + pad);
        look.uniforms.uFrom.value.set(s.anchor === "a" ? -0.5 : 0.5, s.anchor === "a" ? 0.5 : -0.5);
        look.uniforms.uPer.value = span / (CELL * RULE);
        look.uniforms.uAlpha.value = look === s.cage.front ? alpha * thick : alpha;
        look.uniforms.uInk.value.set(0.043 + (1 - 0.043) * s.glow, 0.043 + (0.137 - 0.043) * s.glow, 0.043 + (0.22 - 0.043) * s.glow);
        look.uniforms.uRule.value = (look === s.cage.front ? 0.07 : 0.15) * (1 + 1.7 * s.glow);
      }
    };

    const dot = (p: Vec, radius: number) => {
      ctx.beginPath();
      ctx.arc(width / 2 + p[0], tall / 2 - p[1], radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    };

    /** The edges of a figure's room, as a marquee: the ones behind it fainter. */
    const edges = (s: Figure, alpha: number, offset: number, picked: boolean) => {
      /* As big as it is drawn, if it is a ship off the page. */
      const grown = sized(s);
      const span = spanOf(s) * grown;
      const slip = (s.height / 2) * (1 - grown);
      const corner = (i: number): Point => {
        const x = i & 1 ? 0.5 : -0.5;
        const y = i & 2 ? 0.5 : -0.5;
        const z = i & 4 ? s.high : s.low;
        const half = s.height / 2;
        const [px, py] = drawn(
          s,
          s.Z[0] * (slip - half) + (s.right[0] * x + s.up[0] * y + s.Z[0] * z) * span,
          s.Z[1] * (slip - half) + (s.right[1] * x + s.up[1] * y + s.Z[1] * z) * span,
        );
        return {
          x: width / 2 + s.mid[0] + s.Z[0] * half + px,
          y: tall / 2 - (s.mid[1] + s.Z[1] * half + py),
        };
      };
      const flat = (s.high - s.low) * span < 0.5;
      /* Which of its six sides face the viewer. */
      const toward = [s.right[2], s.up[2], s.Z[2]];
      const faces = (axis: number, far: boolean) => (far ? toward[axis] : -toward[axis]) > 0.0001;
      ctx.setLineDash([5, 4]);
      ctx.lineDashOffset = offset;
      ctx.lineWidth = 1;
      ctx.strokeStyle = picked ? PICK : INK;
      for (let i = 0; i < 8; i += 1) {
        for (let axis = 0; axis < 3; axis += 1) {
          const bit = 1 << axis;
          if (i & bit) continue;
          if (flat && (axis === 2 || i & 4)) continue;
          const seen = flat || [0, 1, 2].some((other) => other !== axis && faces(other, (i & (1 << other)) !== 0));
          const p = corner(i);
          const q = corner(i | bit);
          ctx.globalAlpha = alpha * (picked ? (seen ? 0.85 : 0.32) : seen ? 0.5 : 0.16);
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(q.x, q.y);
          ctx.stroke();
        }
      }
      ctx.setLineDash([]);
    };

    /* How far on the page's own time is from the browser's: only ever anything while it is being looked over (see `rush`, below). */
    let skew = 0;
    const frame = (stamp: number) => {
      raf = requestAnimationFrame(frame);
      const now = stamp + skew;
      /* Never backwards: a frame the browser stamps from before the last one was drawn is no time at all. */
      const dt = Math.max(0, Math.min(64, now - last));
      last = now;
      const k = reduce.matches ? 1 : 1 - Math.exp(-dt / SETTLE);
      TIME.value = now / 1000;
      /* The room swings slowly from side to side, so a block that is standing still still glints. */
      if (!reduce.matches) scene.environmentRotation.y = Math.sin(now / 5200) * 0.55;

      clock = now;
      for (const s of [...figures]) step(s, dt, k);
      tug(dt);
      gulps(dt);
      fall(dt, now);
      for (const s of figures) pose(s);
      /* A sun that is awake gives light, the first of them there is. Its lamp is hung over it, so that what lies flat on the page is lit as well as what stands. */
      let shining: Drawn | null = null;
      for (const s of figures) {
        if (!s.alive || s.single || !s.group.visible || Math.abs(s.height) < 0.5) continue;
        shining = s.drawn.find((d) => d.layer.form.kind === "sun" && sunPlaces.has(d)) ?? null;
        if (shining) break;
      }
      sunlit += ((shining ? 1 : 0) - sunlit) * (reduce.matches ? 1 : Math.min(1, dt / 600));
      if (shining) {
        const at = sunPlaces.get(shining) as number[];
        shining.mesh.updateWorldMatrix(true, false);
        sunAt.set(at[0], at[1], at[2]).applyMatrix4(shining.mesh.matrixWorld);
      }
      sunLamp.position.set(sunAt.x, sunAt.y, sunAt.z + SUN_HUNG);
      sunLamp.intensity = SUN_POWER * sunlit;
      SUN.value.set(sunAt.x, sunAt.y, sunAt.z + SUN_HUNG, 0.85 * sunlit);
      if (crumbs.length) {
        /* What a saw has taken off falls away, turning, and is gone. */
        const seconds = dt / 1000;
        crumbs = crumbs.filter((crumb) => {
          const age = now - crumb.born;
          if (age >= crumb.life) {
            scene.remove(crumb.mesh);
            return false;
          }
          if (crumb.falls) crumb.vy -= 1500 * seconds;
          crumb.mesh.position.x += crumb.vx * seconds;
          crumb.mesh.position.y += crumb.vy * seconds;
          crumb.mesh.rotateOnAxis(crumb.axis, crumb.rate * seconds);
          const left = Math.min(1, (crumb.life - age) / (crumb.life * 0.45));
          crumb.mesh.scale.set(crumb.size * left, crumb.size * left, crumb.thick * left);
          return true;
        });
      }
      if (bolts.length) {
        /* A shot goes straight until it gets to something on the page, which flinches. Nothing breaks. */
        const seconds = dt / 1000;
        bolts = bolts.filter((bolt) => {
          bolt.x += bolt.vx * seconds;
          bolt.y += bolt.vy * seconds;
          if (now - bolt.born > BOLT_LIFE || Math.abs(bolt.x) > width / 2 + 40 || Math.abs(bolt.y) > tall / 2 + 40) return false;
          for (const thing of things) {
            if (thing.s === bolt.from || thing.flies || !figures.includes(thing.s)) continue;
            if (nearest(bolt.x, bolt.y, thing) > thing.r * 0.7) continue;
            thing.s.pulse = Math.max(thing.s.pulse, 0.5);
            blasts.push({ x: bolt.x, y: bolt.y, born: now, size: 14 });
            return false;
          }
          return true;
        });
      }
      renderer.render(scene, camera);
      /* The line round what is picked, over everything. */
      const rimmed = figures.filter((s) => s.glow > 0.5 && s.group.visible);
      if (rimmed.length) {
        const shadows = renderer.shadowMap.autoUpdate;
        renderer.shadowMap.autoUpdate = false;
        renderer.setRenderTarget(sheet);
        renderer.clear();
        camera.layers.set(PICKED);
        scene.overrideMaterial = flatLook;
        renderer.render(scene, camera);
        scene.overrideMaterial = null;
        camera.layers.set(0);
        renderer.setRenderTarget(null);
        renderer.shadowMap.autoUpdate = shadows;
        /* Only where they are, and a little round that. */
        const pad = 90;
        const x0 = Math.max(0, width / 2 + Math.min(...rimmed.map((s) => s.box[0])) - pad);
        const y0 = Math.max(0, tall / 2 + Math.min(...rimmed.map((s) => s.box[1])) - pad);
        const x1 = Math.min(width, width / 2 + Math.max(...rimmed.map((s) => s.box[2])) + pad);
        const y1 = Math.min(tall, tall / 2 + Math.max(...rimmed.map((s) => s.box[3])) + pad);
        if (x1 > x0 && y1 > y0) {
          renderer.autoClear = false;
          renderer.setScissor(x0, y0, x1 - x0, y1 - y0);
          renderer.setScissorTest(true);
          renderer.render(rimScene, rimCamera);
          renderer.setScissorTest(false);
          renderer.autoClear = true;
        }
      }

      /* Under everything: where the ships have been. */
      btx.clearRect(0, 0, width, tall);
      btx.lineCap = "round";
      btx.lineJoin = "round";
      btx.strokeStyle = INK;
      for (const s of figures) {
        const trail = s.mind?.trail;
        if (trail && trail.length > 1) {
          for (let i = 1; i < trail.length; i += 1) {
            const along = i / trail.length;
            /* Thicker where it was nearer, and fainter where it was behind the page. */
            btx.globalAlpha = 0.45 * along * along * Math.min(1, trail[i].k);
            btx.lineWidth = (1 + 2.5 * along) * trail[i].k;
            btx.beginPath();
            btx.moveTo(width / 2 + trail[i - 1].x, tall / 2 - trail[i - 1].y);
            btx.lineTo(width / 2 + trail[i].x, tall / 2 - trail[i].y);
            btx.stroke();
          }
        }
      }
      btx.globalAlpha = 1;
      /* The thread between a balloon and its anchor, a dashed line: taut it is straight, and loose it hangs. */
      const thread = (t: Tether, tied: ReturnType<typeof knots>, on: CanvasRenderingContext2D) => {
        const ax = width / 2 + tied.head[0];
        const ay = tall / 2 - tied.head[1];
        const bx = width / 2 + tied.body[0];
        const by = tall / 2 - tied.body[1];
        const far = Math.hypot(bx - ax, by - ay);
        const hang = Math.min(0.45 * Math.sqrt(Math.max(0, t.long * t.long - far * far)), Math.max(0, tall - 8 - Math.max(ay, by)));
        on.lineWidth = 1.3;
        on.strokeStyle = INK;
        on.setLineDash([6, 5]);
        on.beginPath();
        on.moveTo(ax, ay);
        on.quadraticCurveTo((ax + bx) / 2 + 0.12 * hang * Math.sin(clock / 1700 + t.a), (ay + by) / 2 + hang, bx, by);
        on.stroke();
        on.setLineDash([]);
      };
      /* It is under them both. */
      for (const t of tethers) thread(t, knots(t), btx);
      if (sunlit > 0.01) {
        /* The light of a sun that is awake, on the page round it. */
        const cx = width / 2 + sunAt.x;
        const cy = tall / 2 - sunAt.y;
        const far = 460;
        const glow = btx.createRadialGradient(cx, cy, 0, cx, cy, far);
        glow.addColorStop(0, `rgba(255, 196, 96, ${0.46 * sunlit})`);
        glow.addColorStop(0.3, `rgba(255, 190, 120, ${0.17 * sunlit})`);
        glow.addColorStop(1, "rgba(255, 200, 140, 0)");
        btx.fillStyle = glow;
        btx.beginPath();
        btx.arc(cx, cy, far, 0, Math.PI * 2);
        btx.fill();
      }
      /*
       * And under an orb, what it stands in. One that has been pulled out has a light about it, and the rays of
       * that light. Awake, the light is stronger, the rays turn, and smoke goes up from it as from a censer.
       */
      for (const s of figures) {
        const orb = !s.single && Math.abs(s.height) > 0.5 && s.parts.some((part) => part.sym.id.split("/")[0] === "star") && !s.gulp;
        const had = auras.get(s) ?? 0;
        const want = orb ? (s.alive ? 1 : 0.42) : 0;
        const k = had + (want - had) * 0.06;
        if (k < 0.01) {
          if (had) auras.delete(s);
          continue;
        }
        auras.set(s, k);
        const middle = see(s, 0, 0, s.height / 2);
        const cx = width / 2 + middle[0];
        const cy = tall / 2 - middle[1];
        const r = Math.max(18, (spanOf(s) / 2) * sized(s));
        const still = reduce.matches;
        const beat = still ? 1 : 0.86 + 0.14 * Math.sin(clock / 900 + s.mid[0] * 0.01);
        const light = btx.createRadialGradient(cx, cy, r * 0.15, cx, cy, r * 2.9);
        light.addColorStop(0, `rgba(255, 208, 110, ${0.5 * k * beat})`);
        light.addColorStop(0.4, `rgba(255, 178, 150, ${0.2 * k * beat})`);
        light.addColorStop(1, "rgba(184, 168, 255, 0)");
        btx.fillStyle = light;
        btx.beginPath();
        btx.arc(cx, cy, r * 2.9, 0, Math.PI * 2);
        btx.fill();
        /* The rays: long and short by turns, thin, to a point. A second lot, paler and longer, go round the other way. */
        const turned = still || !s.alive ? 0.2 : clock / 7000;
        for (const [rays, from, long, short, wide, tint, round] of [
          [24, 1.06, 2.5, 1.7, 0.03, `rgba(255, 170, 46, ${0.3 * k})`, turned],
          [16, 1.2, 3.4, 2.2, 0.022, `rgba(150, 128, 232, ${0.16 * k})`, -turned * 0.6 + 0.13],
        ] as [number, number, number, number, number, string, number][]) {
          btx.fillStyle = tint;
          btx.beginPath();
          for (let i = 0; i < rays; i += 1) {
            const a = round + (i / rays) * Math.PI * 2;
            const far = r * (i % 2 ? short : long) * (0.9 + 0.1 * beat);
            const ax = Math.cos(a);
            const ay = Math.sin(a);
            const w = r * wide;
            btx.moveTo(cx + ax * r * from - ay * w, cy + ay * r * from + ax * w);
            btx.lineTo(cx + ax * far, cy + ay * far);
            btx.lineTo(cx + ax * r * from + ay * w, cy + ay * r * from - ax * w);
            btx.closePath();
          }
          btx.fill();
        }
        /* Smoke, from two places on it by turns, a breath at a time: the oftener the faster it is leaving its smoke behind, so that a line of it is as thick whether the orb is going or not. */
        const going = s.body?.linvel();
        const leaving = Math.max(24, Math.hypot(going?.x ?? 0, (going?.y ?? 0) - 38));
        if (s.alive && !still && smoke.length < PUFFS && now - (censed.get(s) ?? 0) > (1000 * CENSE) / leaving) {
          censed.set(s, now);
          const side = smoke.length % 2 ? 1 : -1;
          smoke.push({
            x: middle[0] + side * r * 0.34,
            y: middle[1] + r * 0.3,
            vx: side * 3,
            vy: 38,
            born: now,
            life: 2800 + Math.random() * 1600,
            size: r * (0.28 + Math.random() * 0.1),
            sway: side * 1.3,
          });
        }
      }

      ctx.clearRect(0, 0, width, tall);
      for (const t of tethers) {
        /* Where a thread is tied on a side of one of them that is seen, that end of it is drawn over that one as well, as far as its edge. */
        const tied = knots(t);
        const upon = (seen: boolean, s: Figure, r: number) => {
          if (!seen) return;
          const o = see(s, 0, 0, s.height / 2);
          ctx.save();
          ctx.beginPath();
          ctx.arc(width / 2 + o[0], tall / 2 - o[1], r, 0, Math.PI * 2);
          ctx.clip();
          thread(t, tied, ctx);
          ctx.restore();
        };
        upon(tied.headSeen, t.head, t.round / 2);
        upon(tied.bodySeen, t.body, 0.62 * Math.max(t.stands, spanOf(t.body) * scaleOf(t.body.parts[0].m)));
      }
      /* Over everything: the smoke going up, each breath of it wider and fainter and further off its line as it goes. */
      if (smoke.length) {
        smoke = smoke.filter((puff) => {
          const age = now - puff.born;
          const t = age / puff.life;
          if (t >= 1) return false;
          const swing = (8 + 34 * t) * Math.sin(age / 560 - puff.born / 410 + puff.sway);
          const x = width / 2 + puff.x + (puff.vx * age) / 1000 + swing;
          const y = tall / 2 - (puff.y + (puff.vy * age) / 1000);
          const size = puff.size * (0.3 + 0.7 * t);
          ctx.globalAlpha = 0.15 * Math.min(1, t * 9) * (1 - t) * (1 - t);
          ctx.drawImage(breath, x - size, y - size, size * 2, size * 2);
          return true;
        });
        ctx.globalAlpha = 1;
      }
      /* The shots in the air, and what is going off. */
      if (bolts.length) {
        ctx.globalAlpha = 1;
        ctx.strokeStyle = SHOT;
        ctx.lineWidth = 2.5;
        ctx.lineCap = "round";
        ctx.beginPath();
        for (const bolt of bolts) {
          ctx.moveTo(width / 2 + bolt.x, tall / 2 - bolt.y);
          ctx.lineTo(width / 2 + bolt.x - bolt.vx * 0.014, tall / 2 - (bolt.y - bolt.vy * 0.014));
        }
        ctx.stroke();
        ctx.lineCap = "butt";
      }
      if (blasts.length) {
        blasts = blasts.filter((blast) => {
          const life = blast.size > 40 ? 460 : 240;
          const t = Math.max(0, (now - blast.born) / life);
          if (t >= 1) return false;
          const out = 1 - (1 - t) * (1 - t);
          ctx.globalAlpha = (1 - t) * 0.9;
          ctx.strokeStyle = INK;
          ctx.lineWidth = blast.size > 40 ? 1 + 5 * (1 - t) : 1.5;
          ctx.beginPath();
          ctx.arc(width / 2 + blast.x, tall / 2 - blast.y, blast.size * (0.15 + 0.85 * out), 0, Math.PI * 2);
          ctx.stroke();
          return true;
        });
      }
      /* What is picked or in the hand has its edges on the march. */
      const march = reduce.matches ? 0 : -((now / 42) % 9);
      for (const s of figures) {
        const alpha = Math.max(0, Math.min(1, s.dots));
        if (!s.single && s.apart > 1) {
          const room = Math.max(Math.min(1, s.room), s.glow);
          const lit = s.glow > 0.5;
          if (room > 0.01) edges(s, room, mineOf(s) !== null || lit ? march : 0, lit);
        } else if (s.glow > 0.01) {
          /* A picked dot has a ring. */
          ctx.globalAlpha = s.glow * 0.85;
          ctx.strokeStyle = PICK;
          ctx.lineWidth = 1;
          ctx.setLineDash([4, 3]);
          ctx.lineDashOffset = march;
          ctx.beginPath();
          ctx.arc(width / 2 + s.a[0], tall / 2 - s.a[1], R + 6, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
        }
        if (alpha < 0.01) continue;
        ctx.globalAlpha = alpha;
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = GROUND;
        /* Which is which is said by colour. Until anything has been touched, the one dot breathes, to say it can be. */
        ctx.fillStyle = DOT_X;
        dot(s.a, touched ? R : R * (1 + 0.08 * Math.sin(now / 520)));
        if (!s.single) {
          ctx.fillStyle = DOT_Y;
          dot(s.b, R);
        }
        if (s.third > 0.01) {
          ctx.fillStyle = DOT_Z;
          dot(s.c, R * s.third);
        }
      }
      /* The knob that spaces a picked figure's row out, on an edge of its room. */
      for (const s of figures) {
        if (s.glow < 0.01 || s.single) continue;
        const run = held?.kind === "gap" && held.shape === s && slide ? slide : track(s);
        if (!run) continue;
        const x = width / 2 + run.from.x;
        const y = tall / 2 - run.from.y;
        const ux = run.dir.x;
        const uy = -run.dir.y;
        const reach = (gapOf(s) / SPACE_MOST) * run.length;
        ctx.globalAlpha = s.glow;
        ctx.strokeStyle = PICK;
        ctx.lineWidth = 2;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + ux * run.length, y + uy * run.length);
        for (const end of [0, run.length]) {
          ctx.moveTo(x + ux * end - uy * 4, y + uy * end + ux * 4);
          ctx.lineTo(x + ux * end + uy * 4, y + uy * end - ux * 4);
        }
        ctx.stroke();
        ctx.lineCap = "butt";
        ctx.fillStyle = PICK;
        ctx.strokeStyle = GROUND;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(x + ux * reach, y + uy * reach, KNOB, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      if (band && dragged > CLICK) {
        const x = width / 2 + Math.min(band.from.x, band.to.x);
        const y = tall / 2 - Math.max(band.from.y, band.to.y);
        const w = Math.abs(band.to.x - band.from.x);
        const h = Math.abs(band.to.y - band.from.y);
        ctx.globalAlpha = 0.07;
        ctx.fillStyle = PICK;
        ctx.fillRect(x, y, w, h);
        ctx.globalAlpha = 0.85;
        ctx.strokeStyle = PICK;
        ctx.lineWidth = 1;
        ctx.setLineDash([5, 4]);
        ctx.lineDashOffset = march;
        ctx.strokeRect(Math.round(x) + 0.5, Math.round(y) + 0.5, Math.round(w), Math.round(h));
        ctx.setLineDash([]);
      }
      ctx.globalAlpha = 1;

      /* The page reports on the figure in front. */
      const s = figures[figures.length - 1];
      const cells = s ? Math.round(spanOf(s) / CELL) : 0;
      const floors = s ? floorsOf(s) : 0;
      const chosen = pickedOnes();
      const mergeable = chosen.filter((f) => !f.single).length;
      const one = !s || s.single ? 1 : cells < LEAST ? 2 : s.alive ? 9 : floors === 0 ? 3 : s.weight ? 6 : s.turned ? 5 : 4;
      const only = chosen.length === 1 ? chosen[0] : null;
      const stage = chosen.length > 1 ? 7 : only && !only.single && only.alive ? 9 : only && repeats(only) ? 8 : one;
      /* The tools come in with the first symbol. */
      if (mergeable > 1 || figures.some((f) => !f.single && spanOf(f) / CELL >= LEAST)) made = true;
      /* What Animate would act on, and what that is being. With nothing picked that is everything, and it only counts as awake if all of it is. */
      const drawn = figures.filter((f) => !f.single && spanOf(f) / CELL >= LEAST);
      const mine = chosen.filter((f) => drawn.includes(f));
      const subject = mine.length ? mine[mine.length - 1] : s && drawn.includes(s) ? s : drawn[drawn.length - 1];
      const awake = mine.length ? subject.alive : drawn.length > 0 && drawn.every((f) => f.alive);
      /* The two walls are one nature, and are named apart. */
      const mazy = !!subject && subject.parts.some((part) => part.sym.id.split("/")[0] === "labyrinth");
      const nature = subject && awake ? naturesOf(subject).map((each) => (each === "maze" && mazy ? "Maze" : NATURE_NAMES[each])).join(" + ") : "";
      const two = (value: number) => (value < 0 ? "-" : "") + String(Math.abs(value)).padStart(2, "0");
      const across = one >= 3 ? two(cells) : "--";
      const deep = one >= 3 ? two(floors) : "--";
      const skin = s && !s.single ? skins[s.parts[0].skin].name : skins[0].name;
      const form = s?.done ?? "";
      const next = [stage, across, deep, made, skin, s?.weight, form, mergeable, past.length > 0, nature].join("|");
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
        animateName.textContent = nature || "Off";
        animateButton.setAttribute("aria-pressed", nature ? "true" : "false");
        formName.textContent = form;
        mergeName.textContent = mergeable > 1 ? String(mergeable) : "Select 2";
        mergeButton.disabled = mergeable < 2;
        undoButton.disabled = past.length === 0;
      }
    };

    /**
     * A row of ships is as many ships, and a row of stars as many stars.
     * Woken, each is the one of the row it was, where it stood, and from then
     * on goes its own way: ships leave in a fan and stars every way, and no
     * two have the same pace.
     */
    const deploy = (s: Figure): Figure[] | null => {
      const part = s.parts[0];
      const kind = naturedOf(part);
      if (s.parts.length !== 1 || (kind !== "ship" && kind !== "saw") || !repeats(s)) return null;
      const phase = phaseOf(s);
      if (!phase) return null;
      /* One that is not yet half there is not one. */
      const count = phase.whole + (phase.part >= 0.5 ? 1 : 0);
      if (count < 2) return null;
      const pitch = phase.unit * (1 + part.gap);
      const nose = noseOf(s);
      const ships: Figure[] = [];
      for (let i = 0; i < count; i += 1) {
        const mid = see(s, 0, 0, phase.way * i * pitch);
        const ship = figure([clone(part)], mid[0], mid[1]);
        const fan = kind === "ship" ? nose + (i / (count - 1) - 0.5) * 1.5 : nose + (i / count) * Math.PI * 2;
        const pace = kind === "ship" ? 240 : 190;
        Object.assign(ship, {
          mid,
          dir: { ...s.dir },
          side: s.side,
          anchor: s.anchor,
          single: false,
          apart: s.apart,
          height: phase.way * phase.unit,
          third: 1,
          turned: true,
          X: vec(s.X),
          Y: vec(s.Y),
          Z: vec(s.Z),
          weight: s.weight,
          alive: true,
          quiet: true,
          dots: 0,
          pulse: 1,
          kick: s.weight ? null : { x: Math.cos(fan) * pace, y: Math.sin(fan) * pace },
        });
        ships.push(ship);
      }
      return ships;
    };

    /**
     * The balls are as many balls. Woken, each is the one it was, where it
     * was, and they drop out of the square they were in one after another,
     * the lowest first. Pulled out into rows of balls, it is every ball of
     * every row. From then on each bounces by itself.
     */
    const scatter = (s: Figure): Figure[] | null => {
      const part = s.parts[0];
      if (s.parts.length !== 1 || part.sym.id !== "apple" || !physics) return null;
      if (part.m.some((v, i) => Math.abs(v - WHOLE[i]) > 1e-6)) return null;
      const form = part.sym.layers[0]?.form;
      const one = ball();
      const whole = one.finishes[0]?.step ?? 0;
      const span = spanOf(s);
      if (!form || form.kind !== "pack" || form.spots.length < 2 || whole <= 0 || span <= 0.5) return null;
      /* How they lie along the depth, as they are drawn: four, and one between, and four. One that is still coming and not half there is not one. */
      const depth = depthOf(s, part);
      const way = depth < 0 ? -1 : 1;
      const all = packed(form, Math.abs(depth), part.gap).filter((each) => each.r > form.r * 0.5);
      if (all.length > BALLS_MOST) return null;
      /* How many pixels across a ball is, and the square it gets: its own, a whole number of cells, and never so small that it could not keep its depth once it is put back to sleep. */
      const across = form.period * span;
      const side = Math.max(Math.ceil(ROOM), Math.round(across / CELL)) * CELL;
      const k = across / (whole * side);
      const [right, up] = uprightOf(s.X, s.Z);
      const made: Figure[] = [];
      for (const each of all) {
        /* A figure is where the near end of it is. */
        const through = Math.min(each.through, form.r);
        const z = way * (each.z - through);
        const mid: Vec = [
          s.mid[0] + (right[0] * each.x + up[0] * each.y + s.Z[0] * z) * span,
          s.mid[1] + (right[1] * each.x + up[1] * each.y + s.Z[1] * z) * span,
          s.mid[2] + (right[2] * each.x + up[2] * each.y + s.Z[2] * z) * span,
        ];
        /* The sweet it was, it still is. */
        const one1: Part = { sym: ball((each.tint - 1) % 6), m: [k, 0, 0, 0, k, 0, 0, 0, k, 0, 0, 0], deep: 1, lift: part.lift, skin: part.skin, gap: 0 };
        const made1 = figure([one1], mid[0], mid[1]);
        Object.assign(made1, {
          mid,
          dir: { ...s.dir },
          side: s.side,
          anchor: s.anchor,
          single: false,
          apart: side * Math.SQRT2,
          height: way * 2 * through * span,
          third: 1,
          turned: true,
          X: vec(s.X),
          Y: vec(s.Y),
          Z: vec(s.Z),
          weight: s.weight,
          alive: true,
          quiet: true,
          dots: 0,
          pulse: 0.6,
          kick: { x: (Math.random() - 0.5) * 170, y: 0 },
        });
        made.push(made1);
      }
      /* The lowest on the page goes first, and the rest after it one at a time. */
      const order = [...made].sort((a, b) => a.mid[1] + (a.Z[1] * a.height) / 2 - (b.mid[1] + (b.Z[1] * b.height) / 2));
      const between = Math.min(DROP, 1800 / order.length);
      order.forEach((each, i) => (each.wait = clock + 140 + i * between * (0.75 + Math.random() * 0.5)));
      return made;
    };

    /**
     * Clouds one behind another are as many clouds. Woken, each is the one
     * it was, where it was, and from then on goes up by itself in a wind of
     * its own.
     */
    const disperse = (s: Figure): Figure[] | null => {
      const part = s.parts[0];
      if (s.parts.length !== 1 || part.sym.id !== "cloud" || bound(s)) return null;
      if (part.m.some((v, i) => Math.abs(v - WHOLE[i]) > 1e-6)) return null;
      const form = part.sym.layers[0]?.form;
      const span = spanOf(s);
      if (!form || form.kind !== "puffs" || span <= 0.5) return null;
      const depth = depthOf(s, part);
      const way = depth < 0 ? -1 : 1;
      const all = clouds(form, Math.abs(depth), part.gap);
      if (all.length < 2) return null;
      const [right, up] = uprightOf(s.X, s.Z);
      const made: Figure[] = [];
      for (const each of all) {
        const one = cloudOf(each.which);
        const own = one?.sym.layers[0]?.form;
        if (!one || !own || own.kind !== "puffs") continue;
        /* How many pixels across its own square is, the square it gets, and how deep it is. */
        const across = one.size * span;
        const side = Math.max(Math.ceil(ROOM), Math.round(across / CELL)) * CELL;
        const k = across / side;
        const through = own.period * across;
        const z = way * (each.z * span - through / 2);
        const mid: Vec = [
          s.mid[0] + (right[0] * one.mid.x + up[0] * one.mid.y) * span + s.Z[0] * z,
          s.mid[1] + (right[1] * one.mid.x + up[1] * one.mid.y) * span + s.Z[1] * z,
          s.mid[2] + (right[2] * one.mid.x + up[2] * one.mid.y) * span + s.Z[2] * z,
        ];
        const one1: Part = { sym: one.sym, m: [k, 0, 0, 0, k, 0, 0, 0, k, 0, 0, 0], deep: 1, lift: part.lift, skin: part.skin, gap: 0 };
        const made1 = figure([one1], mid[0], mid[1]);
        Object.assign(made1, {
          mid,
          dir: { ...s.dir },
          side: s.side,
          anchor: s.anchor,
          single: false,
          apart: side * Math.SQRT2,
          height: way * through,
          third: 1,
          turned: true,
          X: vec(s.X),
          Y: vec(s.Y),
          Z: vec(s.Z),
          weight: s.weight,
          alive: true,
          quiet: true,
          dots: 0,
          pulse: 0.4,
          kick: null,
        });
        made.push(made1);
      }
      return made.length > 1 ? made : null;
    };

    /**
     * A man woken is his head and his body, each by itself where it was, and
     * a thread between them. Pulled out into a row of men, it is every one of
     * the row.
     */
    const loose = (s: Figure): Figure[] | null => {
      const part = s.parts[0];
      if (s.parts.length !== 1 || part.sym.id !== "man" || bound(s)) return null;
      if (part.m.some((v, i) => Math.abs(v - WHOLE[i]) > 1e-6)) return null;
      const form = part.sym.layers[0]?.form;
      const span = spanOf(s);
      const top = half(0);
      const foot = half(1);
      if (!form || form.kind !== "lathe" || !top || !foot || span <= 0.5) return null;
      const depth = depthOf(s, part);
      const way = depth < 0 ? -1 : 1;
      const [right, up] = uprightOf(s.X, s.Z);
      const made: Figure[] = [];
      for (const each of men(form, Math.abs(depth), part.gap)) {
        const pair = [foot, top].map((one) => {
          const own = one.sym.layers[0]?.form;
          /* How many pixels across its own square is, the square it gets, and how deep it is: as deep for its width as the man was for his. */
          const across = one.size * span;
          const side = Math.max(Math.ceil(ROOM), Math.round(across / CELL)) * CELL;
          const k = across / side;
          const through = (own && own.kind === "lathe" ? own.period : 1) * across * (each.each / form.period);
          const z = way * (each.z * span - through / 2);
          const mid: Vec = [
            s.mid[0] + (right[0] * one.mid.x + up[0] * one.mid.y) * span + s.Z[0] * z,
            s.mid[1] + (right[1] * one.mid.x + up[1] * one.mid.y) * span + s.Z[1] * z,
            s.mid[2] + (right[2] * one.mid.x + up[2] * one.mid.y) * span + s.Z[2] * z,
          ];
          const one1: Part = { sym: one.sym, m: [k, 0, 0, 0, k, 0, 0, 0, k, 0, 0, 0], deep: 1, lift: part.lift, skin: part.skin, gap: 0 };
          const made1 = figure([one1], mid[0], mid[1]);
          Object.assign(made1, {
            mid,
            dir: { ...s.dir },
            side: s.side,
            anchor: s.anchor,
            single: false,
            apart: side * Math.SQRT2,
            height: way * through,
            third: 1,
            turned: true,
            X: vec(s.X),
            Y: vec(s.Y),
            Z: vec(s.Z),
            weight: false,
            alive: true,
            quiet: true,
            dots: 0,
            pulse: 0.5,
            kick: null,
          });
          return made1;
        });
        tie(pair[1], pair[0]);
        made.push(...pair);
      }
      return made.length ? made : null;
    };

    /**
     * Every shape there is, set out on the open part of the page in rows, each
     * a block about half as deep as it is wide, or as deep as finishes its
     * form, with more room round it than it takes up itself. They leave the
     * dock from their own places.
     */
    const setOut = () => {
      const frame = canvas.getBoundingClientRect();
      const rectOf = (which: string) => root.querySelector<HTMLElement>(which)?.getBoundingClientRect();
      const panel = rectOf(".sl-panel");
      const head = rectOf(".sl-head");
      const edge = rectOf(".sb-edge");
      const tools = rectOf(".sb-tools");
      /* Clear of the corner's text, the tools, what is said along the top, and the dock. */
      let left = (panel ? panel.right - frame.left : 0) + 48;
      let right = (tools ? tools.left - frame.left : width) - 48;
      if (right - left < 360) {
        left = 24;
        right = width - 24;
      }
      const top = Math.max(head ? head.bottom - frame.top : 0, edge ? edge.bottom - frame.top : 0) + 36;
      const bottom = tall / 2 - dockTop - 36;
      const w = Math.max(120, right - left);
      const h = Math.max(120, bottom - top);
      const count = shapes.length;
      /* As many across as leaves each the biggest square, and rather a full last row than not. */
      let columns = 1;
      let best = 0;
      for (let c = 1; c <= count; c += 1) {
        const rows = Math.ceil(count / c);
        const cell = Math.min(w / c, h / rows) * (count % c === 0 ? 1.12 : 1);
        if (cell > best) {
          best = cell;
          columns = c;
        }
      }
      const rows = Math.ceil(count / columns);
      const pitch = Math.min(w / columns, h / rows, SET_PITCH);
      const cells = Math.max(SET_LEAST, Math.min(SET_MOST, Math.round((pitch * SHARE) / CELL)));
      const cx = (left + right) / 2 - width / 2;
      const cy = tall / 2 - (top + bottom) / 2;
      mark();
      unpick();
      /* A dot that was never pulled apart is nothing yet, and would only be under them. */
      figures.filter((s) => s.single).forEach(discard);
      shapes.forEach((sym, i) => {
        /* Down each column in turn, so that each goes more or less straight up from where it was in the dock. */
        const column = Math.floor(i / rows);
        const row = i % rows;
        const inColumn = column === columns - 1 ? count - column * rows : rows;
        const spot = { x: cx + (column - (columns - 1) / 2) * pitch, y: cy - (row - (inColumn - 1) / 2) * pitch };
        const place = docked.indexOf(sym);
        const from = places[place]?.getBoundingClientRect();
        const start = from && !reduce.matches ? { x: from.left + from.width / 2 - frame.left - width / 2, y: tall / 2 - (from.top + from.height / 2 - frame.top) } : spot;
        const s = figure(fresh(sym), start.x, start.y);
        Object.assign(s, { single: false, apart: cells * CELL * Math.SQRT2, third: 1, quiet: true, dots: 0, pulse: 1 });
        const deep = Math.max(1, Math.round(cells / 2)) * CELL;
        s.height = finish(s, deep)?.at ?? deep;
        settle(s);
        /* It is the middle of the block that is put on the spot, not the middle of its back. */
        const to = { x: spot.x - (s.Z[0] * s.height) / 2, y: spot.y - (s.Z[1] * s.height) / 2 };
        if (start === spot) s.mid = [to.x, to.y, 0];
        else s.goal = to;
        figures.push(s);
        if (place >= 0 && waiting[place]) {
          waiting[place] = null;
          places[place].dataset.empty = "";
          refill(place);
        }
      });
      touched = true;
    };

    /** The buttons. Effects and Weight act on whatever is picked, or on the figure in front, or with Shift on every one there is. Animate acts on whatever is picked, or on every one. Effects and Animate each have an All inside them, which is the same as Shift. */
    actRef.current = (what, all) => {
      if (held || band) return;
      if (what === "undo") {
        undo();
        return;
      }
      if (what === "merge") {
        merge();
        return;
      }
      if (what === "every") {
        setOut();
        return;
      }
      if (what === "trash") {
        /* Everything goes, and nothing comes in its place: the page is empty until something is put on it. */
        if (!figures.length) return;
        mark();
        [...figures].forEach(discard);
        sweep();
        return;
      }
      if (what === "reset") {
        mark();
        [...figures].forEach(discard);
        sweep();
        figures = [figure(fresh(deal()), 0, 0)];
        touched = false;
        made = false;
        return;
      }
      const chosen = pickedOnes();
      const blocks = figures.filter(blockOf);
      const frontmost = figures[figures.length - 1];
      if (what === "effects") {
        const drawn = figures.filter((s) => !s.single);
        const mine = chosen.filter((s) => !s.single);
        const target = mine[mine.length - 1] ?? (frontmost && !frontmost.single ? frontmost : blocks[blocks.length - 1]);
        if (!target) return;
        mark();
        const next = (target.parts[0].skin + 1) % skins.length;
        for (const s of all ? drawn : mine.length ? mine : [target]) {
          s.parts.forEach((part) => (part.skin = next));
          s.pulse = 1;
        }
        return;
      }
      if (what === "animate") {
        /* Each does what is in its nature, and every shape has one. One made of several does all of it. */
        const drawn = figures.filter((s) => !s.single && spanOf(s) / CELL >= LEAST);
        const mine = chosen.filter((s) => drawn.includes(s));
        const target = mine[mine.length - 1] ?? (frontmost && drawn.includes(frontmost) ? frontmost : drawn[drawn.length - 1]);
        if (!target) return;
        mark();
        /* With nothing picked it is everything on the page: all of it is woken, unless all of it already is. Asked for all of it, it is the other way about: if anything is awake everything stops, so that the whole page can be stopped at once. */
        const every = all || !mine.length;
        const on = all ? !drawn.some((s) => s.alive) : every ? drawn.some((s) => !s.alive) : !target.alive;
        let lead: Figure = target;
        for (const s of every ? drawn : mine) {
          if (s.alive === on) continue;
          unbody(s);
          /* A row of ships or of stars wakes as so many of them, the balls each by itself, and so do clouds; and a man as his head and his body. */
          const ships = on ? (deploy(s) ?? scatter(s) ?? disperse(s) ?? loose(s)) : null;
          if (ships) {
            const place = figures.indexOf(s);
            discard(s);
            figures.splice(Math.max(0, place), 0, ...ships);
            if (s === target) lead = ships[ships.length - 1];
            continue;
          }
          s.alive = on;
          s.homing = false;
          s.spin.rate = 0;
          s.goal = null;
          s.pulse = 1;
          /* A shoot that has grown all it was going to grows on. */
          if (on) for (const vine of s.vines) if (vine.most > 0 && vine.made >= vine.most) vine.most = vine.made + Math.ceil(PAIRS / 3);
          if (!on) {
            /* A line that stops is something to knock against just as it lies. */
            for (const part of s.parts) {
              const w = wires.get(part);
              if (w) tell(part, w);
            }
            s.rev += 1;
          }
          /* One that is off about the page is let go of, so its room does not go round with it, and so is one whose square is about to grow: it has to be caught to be picked again. */
          if (on && (roams(s) || has(s, "maze") || has(s, "snake"))) s.picked = false;
        }
        front(lead);
        return;
      }
      const mine = chosen.filter((s) => blocks.includes(s));
      const target = mine[mine.length - 1] ?? (frontmost && blocks.includes(frontmost) ? frontmost : blocks[blocks.length - 1]);
      if (!target || !physics) return;
      mark();
      const on = !target.weight;
      for (const s of all ? blocks : mine.length ? mine : [target]) {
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

    figures = [figure(fresh(deal()), 0, 0)];

    /* For looking the shapes over while working on them: every one laid out as a block, in one skin, as deep as asked or as its form wants. */
    if (process.env.NODE_ENV !== "production") {
      (window as unknown as { __symbolbuilder?: unknown }).__symbolbuilder = {
        lay: (skin = 0, deep: number | "finish" = 3, cells = 8, only?: string[]) => {
          [...figures].forEach(discard);
          const chosen = only ? shapes.filter((sym) => only.includes(sym.id)) : shapes;
          const columns = Math.ceil(Math.sqrt((chosen.length * width) / tall));
          const rows = Math.ceil(chosen.length / columns);
          chosen.forEach((sym, i) => {
            const x = ((i % columns) + 0.5) / columns - 0.5;
            const y = 0.5 - (Math.floor(i / columns) + 0.5) / rows;
            const s = figure(fresh(sym, skin < -1 ? first(sym) : skin < 0 ? i % skins.length : skin), x * width * 0.78, y * tall * 0.8);
            Object.assign(s, { single: false, apart: cells * CELL * Math.SQRT2, third: 1 });
            s.height = deep === "finish" ? (finish(s, CELL * 3)?.at ?? CELL * 3) : deep * CELL;
            figures.push(s);
          });
          touched = true;
        },
        /* Every one of that name is woken, or put to sleep, as if it had been picked and Animate pressed. And one of that name is moved by so much. */
        wake: (id: string) => {
          const before = pickedOnes();
          for (const s of figures) s.picked = s.parts.some((part) => part.sym.id.split("/")[0] === id);
          actRef.current("animate", false);
          for (const s of figures) s.picked = before.includes(s);
        },
        shove: (id: string, dx: number, dy: number) => {
          const s = figures.find((each) => each.parts.some((part) => part.sym.id.split("/")[0] === id));
          if (s) s.mid = [s.mid[0] + dx, s.mid[1] + dy, s.mid[2]];
        },
        /* Every one tipped over by so much, about an axis, to see its depth. */
        tip: (axis: Vec = [1, 0, 0], angle = -0.9) => {
          for (const s of figures) {
            turn(s, axis, angle);
            s.turned = true;
          }
        },
        names: () => shapes.map((sym) => `${sym.id}: ${sym.layers.length} layers, ${sym.form ?? "prism"}, ${JSON.stringify(sym.finishes)}`),
        /* Every line that is awake begins the doodle of that number now, or says what it is at. */
        doodle: (which?: number) =>
          figures.flatMap((s) =>
            s.parts.flatMap((part) => {
              const w = wires.get(part);
              if (!w) return [];
              if (which !== undefined) {
                w.drew = which;
                w.doodleAt = 0;
                w.pen = [];
                w.to = null;
              }
              /* And how far off the page it stood, and its highest and lowest points are now, in sides of its square. */
              const off = w.rise.length ? [Math.min(...w.rise), Math.max(...w.rise)] : [0, 0];
              return [{ next: DOODLES[w.drew % DOODLES.length], left: w.pen.length, spare: Math.round(w.spare), points: w.path.length, high: w.high, off }];
            }),
          ),
        state: () =>
          figures.map((s) => ({
            parts: s.parts.map((part) => part.sym.id),
            skins: s.parts.map((part) => part.skin),
            cells: Math.round(spanOf(s) / CELL),
            height: Math.round(s.height * 100) / 100,
            single: s.single,
            turned: s.turned,
            weight: s.weight,
            picked: s.picked,
            alive: s.alive,
            nature: naturesOf(s).join("+"),
            quiet: s.quiet,
            gap: gapOf(s),
            room: Math.round(s.room * 100) / 100,
            floor: Math.round(s.floor),
            roof: Math.round(s.roof),
            flowers: s.vines.map((vine) => vine.made),
            rings: s.parts.map((part) => part.sym.layers.reduce((sum, layer) => sum + layer.outlines.length, 0)),
            done: s.done,
            mid: [Math.round(s.mid[0]), Math.round(s.mid[1])],
            dots: { a: s.a.slice(0, 2), b: s.b.slice(0, 2), c: s.c.slice(0, 2) },
          })),
        history: () => [past.length, future.length],
        /* So many milliseconds of the page's time gone by at once, a frame at a time: for looking at what something comes to without waiting for it. */
        rush: (ms = 1000) => {
          for (let gone = 0; gone < ms; gone += 16) {
            skew += 16;
            frame(performance.now());
            cancelAnimationFrame(raf);
          }
          raf = requestAnimationFrame(frame);
        },
        /* What a press at a place on the page would take hold of. */
        under: (x: number, y: number) => {
          const hit = under({ x, y });
          return hit ? { id: hit.shape.parts[0].sym.id, part: hit.part } : null;
        },
        moving: () =>
          figures
            .filter((s) => s.body && s.mind)
            .map((s) => {
              const v = (s.body as Body).linvel();
              return {
                id: s.parts[0].sym.id,
                speed: Math.round(Math.hypot(v.x, v.y)),
                going: Math.atan2(v.y, v.x),
                mass: Math.round((s.body as Body).mass()),
                aim: s.mind?.aim,
                nose: s.mind?.nose,
                turn: (s.body as Body).rotation(),
                rise: Math.round(s.mind?.rise ?? 0),
                grown: Math.round(sized(s) * 100) / 100,
                dodge: s.mind?.dodge ?? null,
                bob: s.mind?.bob,
                next: s.mind?.next,
                mood: s.mind?.mood,
                act: s.mind?.act,
                mark: s.mind?.mark?.parts[0]?.sym.id ?? null,
                shard: Math.round(s.shard * 100) / 100,
                far: Math.round((s.mind?.far ?? 0) * 100) / 100,
                sat: s.mind?.sat ?? false,
                shots: s.mind?.shots,
                at: [Math.round((s.body as Body).translation().x), Math.round((s.body as Body).translation().y)],
              };
            }),
        layers: () =>
          figures.map((s) =>
            s.parts.map((part) => ({
              plan: ((plan) =>
                plan &&
                (single(plan) ? { rows: plan.rows, joined: plan.joined, corners: plan.nodes.length, live: plan.live, box: plan.box } : {
                  rows: plan.rows,
                  lengths: plan.lines.map((line) => line.segs.length),
                  long: plan.lines.map((line) => Math.round(line.long)),
                  live: plan.live,
                  box: plan.box,
                }))(plans.get(part)),
              layers: part.sym.layers.map((layer) => [layer.reach ?? 1, layer.tag ?? "", ...layer.outlines.map((o) => `${o.outer.length}+${o.holes.length}`)]),
            })),
          ),
        clashes: () => clashes,
        crumbs: () => crumbs.length,
        placed: () =>
          figures.map((s) => ({
            span: spanOf(s),
            height: s.height,
            mid: s.mid,
            right: s.right,
            up: s.up,
            Z: s.Z,
            parts: s.parts.map((part) => ({ m: part.m, deep: part.deep, lift: part.lift })),
            vines: s.vines.map((vine) => ({ m: vine.m, made: vine.made, most: vine.most })),
            box: s.box,
            opening: s.opening.length,
          })),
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
      sweep();
      pitLooks.forEach((look) => look.dispose());
      past = [];
      future = [];
      boxShape.dispose();
      physics?.dispose();
      physics = null;
      scene.environment?.dispose();
      sheet.dispose();
      flatLook.dispose();
      rim.dispose();
      rimSheet.geometry.dispose();
      renderer.dispose();
    };
  }, []);

  return (
    <main className="sb" data-stage="1" ref={rootRef}>
      <canvas className="sb-under" aria-hidden="true" />
      <canvas
        className="sb-scene"
        role="img"
        aria-label="A dot that pulls apart into a symbol, which a third dot pulls out into a block."
      />
      <canvas className="sb-dots" aria-hidden="true" />

      <header className="sb-top">
        <aside className="sb-edge">
          <dl className="sb-axes" aria-label="Size of the figure, in cells">
            {["X", "Y", "Z"].map((axis) => (
              <div key={axis}>
                <dt>{axis}</dt>
                <dd data-axis={axis}>--</dd>
              </div>
            ))}
          </dl>
          {/* What the figure in front has become, when it is just as deep as makes it something. */}
          <p className="sb-form" data-says="form" aria-live="polite" />
          <div className="sb-steps">
            <button className="sb-reset" type="button" data-tool="undo" onClick={() => actRef.current("undo", false)}>
              Undo
            </button>
            <button className="sb-reset" type="button" onClick={() => actRef.current("reset", false)}>
              Start over
            </button>
          </div>
        </aside>
      </header>

      {/* Along the bottom: every shape, each as its plainest mark in one ink. */}
      <div className="sb-dock" role="group" aria-label="Dock">
        {SKETCHES.map((sketch) => (
          <button
            key={sketch.id}
            className="sb-place"
            type="button"
            aria-label={`${sketch.name}: ${sketch.words.join(", ")}`}
            title={sketch.words.join(", ")}
          >
            <svg className="sb-hint" viewBox="-0.5 -0.5 1 1" aria-hidden="true">
              {sketch.dock.map((mark) =>
                mark.stroke ? <path key={mark.d} className="sb-line" d={mark.d} strokeWidth={mark.stroke} /> : <path key={mark.d} d={mark.d} />,
              )}
            </svg>
          </button>
        ))}
      </div>

      {/* Once there is a symbol: what it is made of, whether it is awake, whether it falls, and whether it is one thing or several. */}
      <div className="sb-tools" role="group" aria-label="Block">
        <div className="sb-kit">
        {/* Effects and Animate each have a small button inside them, which does the same to every symbol on the page. */}
        <div className="sb-pair">
          <button className="sb-tool" type="button" data-tool="effects" onClick={(event) => actRef.current("effects", event.shiftKey)}>
            <span>Effects</span>
            <span className="sb-says" data-says="skin">
              Ink
            </span>
          </button>
          <button className="sb-every" type="button" aria-label="Effects, for every symbol" onClick={() => actRef.current("effects", true)}>
            All
          </button>
        </div>
        <div className="sb-pair">
          <button
            className="sb-tool"
            type="button"
            data-tool="animate"
            aria-pressed="false"
            onClick={(event) => actRef.current("animate", event.shiftKey)}
          >
            <span>Animate</span>
            <span className="sb-says" data-says="animate">
              Off
            </span>
          </button>
          <button className="sb-every" type="button" aria-label="Animate, for every symbol" onClick={() => actRef.current("animate", true)}>
            All
          </button>
        </div>
        <button
          className="sb-tool"
          type="button"
          data-tool="weight"
          aria-pressed="false"
          onClick={(event) => actRef.current("weight", event.shiftKey)}
        >
          <span>Weight</span>
          <span className="sb-says" data-says="weight">
            Off
          </span>
        </button>
        <button className="sb-tool" type="button" data-tool="merge" onClick={() => actRef.current("merge", false)}>
          <span>Merge</span>
          <span className="sb-says" data-says="merge">
            Select 2
          </span>
        </button>
        <p className="sb-note">Shift + click for every one</p>
        </div>
        {/* Under them, small and out of the way: every shape set out on the page at once, and the page cleared. */}
        <div className="sb-alls">
          <button className="sb-reset sb-all" type="button" onClick={() => actRef.current("every", false)}>
            Add all
          </button>
          <button className="sb-reset sb-all" type="button" onClick={() => actRef.current("trash", false)}>
            Trash all
          </button>
        </div>
      </div>

      {/* The site's corner, over the top left. The line in it for the stage reached is shown by this page's data-stage. */}
      {children}
    </main>
  );
}
