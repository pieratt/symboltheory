"use client";

import { Fragment, memo, useCallback, useEffect, useId, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { BRANDS, LOOKS, apart, light, look, markOf, mix, over, rgb, toHex, type Brand, type Face, type Look, type Part, type Rhythm, type Token, type Wear } from "./brands";
import { MARKS } from "./marks";
import "./brandmaker.css";

/**
 * The Brandmaker, fourth draft: a box for each thing, the boxes fitted
 * together to fill the window, and one box that is the brands themselves,
 * six across and four down. The pointer on an icon is enough to put it on.
 *
 * There are twelve brands and each has two states, so each has two icons,
 * side by side: its symbol, then its name. Going from one to the other
 * changes only some of the boxes. The rest stay exactly as they are.
 *
 * Nothing is coloured where it is drawn. A brand is a palette, and each thing
 * says which two of its colours it wears; so a colour changed in the palette
 * changes on everything that wears it, and a thing changes colour only by
 * pointing at another.
 */

/* ── Type ─────────────────────────────────────────────────────────────── */

const SANS = '"Helvetica Neue", Helvetica, Arial, sans-serif';

/** The four ways a brand sets its name: `lead` is line to line and `cap` the height of a capital, both in ems. */
const FACES: Record<Face, { family: string; weight: number; track: number; upper: boolean; lead: number; cap: number }> = {
  grotesk: { family: SANS, weight: 700, track: -0.035, upper: false, lead: 0.94, cap: 0.72 },
  caps: { family: SANS, weight: 700, track: -0.03, upper: true, lead: 0.9, cap: 0.72 },
  roman: { family: 'Optima, "Trajan Pro", Cinzel, "Times New Roman", Times, serif', weight: 400, track: 0.26, upper: true, lead: 1.34, cap: 0.68 },
  mono: { family: 'var(--sl-mono), ui-monospace, "SF Mono", Menlo, monospace', weight: 400, track: 0.04, upper: true, lead: 1.2, cap: 0.7 },
};

/** How wide each letter of the bold grotesque is, in thousandths of an em, so a name can be sized to its box before it is drawn. */
const WIDE: Record<string, number> = { " ": 278, "!": 333, ".": 278, ",": 278, "-": 333, _: 556, "@": 975, "’": 278, "'": 278, "·": 278 };
"A722 B722 C722 D722 E667 F611 G778 H722 I278 J556 K722 L611 M833 N722 O778 P667 Q778 R722 S667 T611 U722 V667 W944 X667 Y667 Z611 a556 b611 c556 d611 e556 f333 g611 h611 i278 j278 k556 l278 m889 n611 o611 p611 q611 r389 s556 t333 u611 v556 w778 x556 y556 z500 0556 1556 2556 3556 4556 5556 6556 7556 8556 9556"
  .split(" ")
  .forEach((pair) => {
    WIDE[pair[0]] = Number(pair.slice(1));
  });

/** The width of a line in ems, near enough to fit it. */
function ems(text: string, face: Face) {
  const f = FACES[face];
  let w = 0;
  for (const ch of text) {
    if (face === "mono") w += 600;
    else if (face === "roman") w += " ·IJ.".includes(ch) ? 340 : "MW".includes(ch) ? 900 : 700;
    else w += WIDE[ch] ?? 600;
  }
  return w / 1000 + f.track * text.length;
}

/** A name as its face sets it: in capitals or not, and how wide and tall the lines come to, in ems. */
function setting(brand: Brand, lines: readonly string[]) {
  const f = FACES[brand.face];
  const set = lines.map((line) => (f.upper ? line.toUpperCase() : line));
  return { f, set, wide: Math.max(...set.map((line) => ems(line, brand.face))), tall: (set.length - 1) * f.lead + f.cap };
}

/** A name in a drawing, a line at a time, as large as its box allows and set on the middle of it. */
function Name({
  brand,
  lines,
  x,
  y,
  w,
  h,
  max,
  fill,
}: {
  brand: Brand;
  lines: readonly string[];
  /** The middle of the box. */
  x: number;
  y: number;
  w: number;
  h: number;
  max: number;
  fill: string;
}) {
  const { f, set, wide, tall } = setting(brand, lines);
  const size = Math.min(max, (w * 0.95) / wide, h / tall);
  const top = y - tall * size * 0.5;
  return (
    <text
      textAnchor="middle"
      fill={fill}
      style={{ fontFamily: f.family, fontWeight: brand.weight ?? f.weight, fontSize: size, letterSpacing: `${f.track}em` }}
    >
      {set.map((line, i) => (
        // Tracking is added after every letter, the last one too, so the line is nudged back onto its middle.
        <tspan key={i} x={x + (f.track * size) / 2} y={top + (f.cap + i * f.lead) * size}>
          {line}
        </tspan>
      ))}
    </text>
  );
}

/* ── Colour ───────────────────────────────────────────────────────────── */

/** What the things that are objects stand on, and the page's one ink. */
const FLOOR = "#f1f1ef";

const hexAt = (brand: Brand, n: number) => brand.palette[n]?.hex ?? "#000000";

/** The colour under a mark: what shows through a hole in the ink. */
const under = (brand: Brand, wear: Wear) => hexAt(brand, typeof wear.ground === "number" ? wear.ground : wear.ground[0]);

/** A ground as a box of the page has it: one colour, or two running down. */
const sheet = (brand: Brand, ground: Wear["ground"]) =>
  typeof ground === "number" ? hexAt(brand, ground) : `linear-gradient(${hexAt(brand, ground[0])}, ${hexAt(brand, ground[1])})`;

/** The same, inside a drawing. */
function Blend({ id, brand, ground }: { id: string; brand: Brand; ground: Wear["ground"] }) {
  if (typeof ground === "number") return null;
  return (
    <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stopColor={hexAt(brand, ground[0])} />
      <stop offset="1" stopColor={hexAt(brand, ground[1])} />
    </linearGradient>
  );
}

const paint = (brand: Brand, ground: Wear["ground"], id: string) => (typeof ground === "number" ? hexAt(brand, ground) : `url(#${id})`);

/** Something pale on a pale floor needs an edge to be seen at all. */
const edge = (hex: string) =>
  light(hex) > 0.8 ? ({ stroke: "rgba(11, 11, 11, 0.22)", strokeWidth: 1, vectorEffect: "non-scaling-stroke" } as const) : {};

type Hsb = { h: number; s: number; b: number };

function toHsb(hex: string): Hsb {
  const [r, g, b] = rgb(hex).map((v) => v / 255);
  const [top, low] = [Math.max(r, g, b), Math.min(r, g, b)];
  const d = top - low;
  let h = 0;
  if (d) h = top === r ? ((g - b) / d) % 6 : top === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: Math.round((h * 60 + 360) % 360), s: Math.round(top ? (d / top) * 100 : 0), b: Math.round(top * 100) };
}

function fromHsb({ h, s, b }: Hsb) {
  const [sat, val] = [s / 100, b / 100];
  const part = (n: number) => {
    const k = (n + h / 60) % 6;
    return (val - val * sat * Math.max(0, Math.min(k, 4 - k, 1))) * 255;
  };
  return toHex([part(5), part(3), part(1)]);
}

/* ── Marks ────────────────────────────────────────────────────────────── */

/** An icon is drawn in a square this wide. */
const SIDE = 1000;

/**
 * One corner of an app icon as Apple turns it: the side eases into the
 * corner and out of it again, where a plain rounded square meets a quarter
 * circle all at once. Twelve points, in radii: how far back along the side
 * it comes in on, and how far along the side it leaves by.
 */
const TURN: readonly (readonly [number, number])[] = [
  [1.52866483, 0],
  [1.08849323, 0],
  [0.86840689, 0],
  [0.66993427, 0.06549569],
  [0.63149399, 0.074911],
  [0.37282392, 0.16905899],
  [0.16905899, 0.37282392],
  [0.074911, 0.63149399],
  [0.06549569, 0.66993427],
  [0, 0.86840689],
  [0, 1.08849323],
  [0, 1.52866483],
];

/** An icon's outline: a square with each corner turned at that radius, going round from the top right. */
function outline(side: number, r: number) {
  const corners: readonly ((p: number, q: number) => readonly [number, number])[] = [
    (p, q) => [side - p * r, q * r],
    (p, q) => [side - q * r, side - p * r],
    (p, q) => [p * r, side - q * r],
    (p, q) => [q * r, p * r],
  ];
  return (
    corners
      .map((at, n) => {
        const [a, b, c, d, e, f, g, h, i, j, k, l] = TURN.map(([p, q]) =>
          at(p, q)
            .map((v) => Number(v.toFixed(2)))
            .join(" ")
        );
        return `${n ? "L" : "M"} ${a} C ${b} ${c} ${d} L ${e} C ${f} ${g} ${h} L ${i} C ${j} ${k} ${l}`;
      })
      .join(" ") + " Z"
  );
}

/** The radius is the one measured off an icon of Apple's own: a little over a quarter of the side. */
const APP = outline(SIDE, 258);

/** How much of an icon's width its mark takes; and a wide mark, which is to say a name, takes more. */
const FILL = 0.6;
const FILL_WIDE = 0.78;

/** How many times as wide as it is tall a mark is. */
const shape = (mark: string) => MARKS[mark].box[2] / MARKS[mark].box[3];

/** Whether a mark is wide: more than twice as wide as it is tall, as a name is and a symbol is not. */
const wide = (brand: Brand, wear: Wear) => shape(markOf(brand, wear)) > 2;

/** The icon's own shape, made larger or smaller about its middle. */
const about = (scale: number) => `translate(${SIDE / 2} ${SIDE / 2}) scale(${scale}) translate(${-SIDE / 2} ${-SIDE / 2})`;

/**
 * How much light an icon's edge has at each height, from its top (0) to its
 * foot (1), measured off the same icon. The line of light is whole along the
 * top, nearly so along the foot, goes as each corner turns, and is not there
 * down the sides; the light that gets into the glass goes the same way, more
 * gently, and so does the paler band outside the line, which holds on round
 * the corners; and the sides, turned away from it all, are in shade.
 */
type Stops = readonly (readonly [number, number])[];
const LIP: Stops = [[0, 1], [0.008, 0.95], [0.02, 0.6], [0.035, 0.55], [0.05, 0.45], [0.07, 0.38], [0.09, 0.3], [0.116, 0.2], [0.145, 0.14], [0.18, 0.1], [0.23, 0.08], [0.255, 0.03], [0.3, 0], [0.86, 0], [0.9, 0.05], [0.95, 0.12], [0.975, 0.45], [0.985, 0.6], [0.992, 0.85], [1, 0.9]]; // prettier-ignore
const GLOW: Stops = [[0, 1], [0.03, 0.95], [0.09, 0.7], [0.12, 0.5], [0.18, 0.45], [0.23, 0.35], [0.27, 0.28], [0.33, 0.12], [0.4, 0], [0.6, 0], [0.67, 0.05], [0.745, 0.1], [0.8, 0.14], [0.855, 0.17], [0.91, 0.22], [0.95, 0.3], [0.98, 0.33], [0.992, 0.5], [1, 0.55]]; // prettier-ignore
const BAND: Stops = [[0, 0.08], [0.01, 0.2], [0.03, 0.25], [0.05, 0.3], [0.13, 0.3], [0.19, 0.12], [0.26, 0], [0.74, 0], [0.8, 0.12], [0.875, 0.3], [0.95, 0.48], [0.97, 0.44], [1, 0.29]]; // prettier-ignore
const SHADE: Stops = [[0.27, 0], [0.36, 0.6], [0.46, 1], [0.56, 1], [0.66, 0.55], [0.76, 0]]; // prettier-ignore

/** One colour from top to foot, and only more or less of it. */
function Fade({ id, colour, stops }: { id: string; colour: string; stops: Stops }) {
  return (
    <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
      {stops.map(([at, much]) => (
        <stop key={at} offset={at} stopColor={colour} stopOpacity={much} />
      ))}
    </linearGradient>
  );
}

/**
 * Every mark, once, off the page: the things only point at them. With them,
 * what the icons share: the light along an edge, the light inside it, the
 * shade down its sides, and the two blurs those are softened by.
 */
function Sprite() {
  return (
    <svg className="bm-sprite" aria-hidden="true" focusable="false">
      <defs>
        <Fade id="bm-lip" colour="#fff" stops={LIP} />
        <Fade id="bm-glow" colour="#fff" stops={GLOW} />
        <Fade id="bm-band" colour="#fff" stops={BAND} />
        <Fade id="bm-shade" colour="#000" stops={SHADE} />
        <clipPath id="bm-app">
          <path d={APP} />
        </clipPath>
        <filter id="bm-soft-1" x="-10%" y="-10%" width="120%" height="120%">
          <feGaussianBlur stdDeviation="4.5" />
        </filter>
        <filter id="bm-soft-2" x="-10%" y="-10%" width="120%" height="120%">
          <feGaussianBlur stdDeviation="11" />
        </filter>
      </defs>
      {Object.entries(MARKS).map(([id, mark]) => (
        <Fragment key={id}>
          <symbol id={`bm-a-${id}`} viewBox={mark.box.join(" ")} dangerouslySetInnerHTML={{ __html: mark.art }} />
          <symbol id={`bm-i-${id}`} viewBox={mark.box.join(" ")} dangerouslySetInnerHTML={{ __html: mark.ink }} />
        </Fragment>
      ))}
    </svg>
  );
}

/** The mark a thing wears, fitted in a box, as the thing wants it: as drawn, or in that thing's one ink. */
function Mark({ brand, wear, x, y, w, h = w }: { brand: Brand; wear: Wear; x: number; y: number; w: number; h?: number }) {
  return (
    <use
      href={`#bm-${wear.draw === "art" ? "a" : "i"}-${markOf(brand, wear)}`}
      x={x}
      y={y}
      width={w}
      height={h}
      style={{ color: hexAt(brand, wear.on), "--bm-under": under(brand, wear) } as CSSProperties}
    />
  );
}

/** An id of this thing's own, for what it defines and points back at. */
function useKey() {
  return "bm" + useId().replace(/[^a-zA-Z0-9]/g, "");
}

/* ── Controls ─────────────────────────────────────────────────────────── */

/** A slice each of a few colours, for the choice that is all of them at once. */
const pie = (colours: readonly string[]) =>
  `conic-gradient(${colours.map((c, i) => `${c} ${(i / colours.length) * 100}% ${((i + 1) / colours.length) * 100}%`).join(", ")})`;

/** The palette as a row of dots: a thing's colour is chosen from it, never made up on the spot. */
function Dots({
  label,
  brand,
  on,
  pick,
  drawn,
}: {
  label: string;
  brand: Brand;
  on: readonly number[];
  pick: (n: number) => void;
  /** The one more choice a mark of several colours has: to go on as it was drawn, which is in these colours. */
  drawn?: { on: boolean; pick: () => void; of: readonly string[] };
}) {
  return (
    <>
      <span className="bm-ctl-l">{label}</span>
      <span className="bm-dots">
        {brand.palette.map((token, n) => (
          <button
            key={n}
            type="button"
            className="bm-dot"
            aria-pressed={on.includes(n)}
            aria-label={`${label}: ${token.name ?? token.hex}`}
            title={token.name ?? token.hex.toUpperCase()}
            style={{ background: token.hex }}
            onClick={() => pick(n)}
          />
        ))}
        {drawn ? (
          <button
            type="button"
            className="bm-dot"
            aria-pressed={drawn.on}
            aria-label={`${label}: as drawn`}
            title="As drawn"
            style={{ background: pie(drawn.of) }}
            onClick={drawn.pick}
          />
        ) : null}
      </span>
    </>
  );
}

function Slide({ label, min, max, step, value, set }: { label: string; min: number; max: number; step: number; value: number; set: (to: number) => void }) {
  return (
    <>
      <span className="bm-ctl-l">{label}</span>
      <input className="bm-slide" type="range" aria-label={label} min={min} max={max} step={step} value={value} onChange={(event) => set(Number(event.target.value))} />
    </>
  );
}

/** What a thing wears, as two rows of the palette: what it is filled with, and what it is marked in. */
function Picks({ brand, part, wear }: { brand: Brand; part: Part; wear: (part: Part, to: Partial<Wear>) => void }) {
  const now = brand.wear[part];
  // A cover that sets the name has no mark on it to draw one way or the other.
  const several = MARKS[markOf(brand, now)].slots.length > 1 && !(part === "cover" && brand.lines);
  const own = brand.binds[now.mark - 1].slice(0, 3).map((n) => hexAt(brand, n));
  return (
    <>
      <Dots label="Ground" brand={brand} on={typeof now.ground === "number" ? [now.ground] : now.ground} pick={(n) => wear(part, { ground: n })} />
      <Dots
        label="Mark"
        brand={brand}
        on={now.draw === "ink" || !several ? [now.on] : []}
        pick={(n) => wear(part, { on: n, draw: "ink" })}
        drawn={several ? { on: now.draw === "art", pick: () => wear(part, { draw: "art" }), of: own } : undefined}
      />
    </>
  );
}

/** One box of the page: a thing, on its own ground, with its controls laid over a corner of it. */
function Box({
  at,
  label,
  ground,
  fill,
  controls,
  children,
}: {
  at: string;
  label: string;
  /** The colour the controls are read against. */
  ground: string;
  /** What the box is filled with, where that is more than the one colour. */
  fill?: string;
  controls?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section
      className="bm-box"
      data-box={at}
      data-pale={light(ground) > 0.93 ? "" : undefined}
      aria-label={label}
      style={{ "--bm-box": ground, "--bm-on": over(ground), ...(fill && fill !== ground ? { "--bm-bg": fill } : null) } as CSSProperties}
    >
      {children}
      {controls ? <div className="bm-ctl">{controls}</div> : null}
    </section>
  );
}

/* ── The pattern ──────────────────────────────────────────────────────── */

/**
 * The mark, over and over, in rows, every other row moved along by half.
 * Each of the two sets of rows is a tile with one whole mark in it, so no
 * mark is ever cut at a tile's edge, however they are sized, spaced or turned.
 */
function Repeat({ brand, label }: { brand: Brand; label?: string }) {
  const key = useKey();
  const wear = brand.wear.pattern;
  const { size, gap, angle } = brand.rhythm;
  const across = size * (1 + gap);
  const down = across * 0.866;
  const turn = `translate(500 500) rotate(${angle})`;
  const tile = { patternUnits: "userSpaceOnUse", width: across, height: 2 * down } as const;
  return (
    <svg className="bm-full" viewBox="0 0 1000 1000" preserveAspectRatio="xMidYMid slice" role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      <defs>
        <Blend id={key + "g"} brand={brand} ground={wear.ground} />
        <pattern id={key + "a"} {...tile} patternTransform={`${turn} translate(${-size / 2} ${-size / 2})`}>
          <Mark brand={brand} wear={wear} x={0} y={0} w={size} />
        </pattern>
        <pattern id={key + "b"} {...tile} patternTransform={`${turn} translate(${across / 2 - size / 2} ${down - size / 2})`}>
          <Mark brand={brand} wear={wear} x={0} y={0} w={size} />
        </pattern>
      </defs>
      <rect width={1000} height={1000} fill={paint(brand, wear.ground, key + "g")} />
      <rect width={1000} height={1000} fill={`url(#${key}a)`} />
      <rect width={1000} height={1000} fill={`url(#${key}b)`} />
    </svg>
  );
}

/* ── The icon ─────────────────────────────────────────────────────────── */

/** How far in from the edge the line of light lies: the outline, made this much smaller. */
const INSET = 0.9843;

/**
 * An app icon as a piece of glass: its ground flat, its mark flat on that,
 * and all of the rendering in its edge. The edge catches a line of light
 * along the top and the foot, a little of that light gets into the glass,
 * and the sides are in shade. It casts no shadow; it is the edge that
 * lifts it off what it is on.
 *
 * Large, it is drawn as measured. Small, the same three things are drawn
 * wide enough to be seen.
 */
function Glass({ brand, fine }: { brand: Brand; fine?: boolean }) {
  const key = useKey();
  const wear = brand.wear.icon;
  const m = SIDE * (wide(brand, wear) ? FILL_WIDE : FILL);
  // The light was measured on a pale icon. On a dark one the same light would be glare, so there is less of it.
  const shine = Math.min(1, 0.68 + 0.4 * light(under(brand, wear)) ** (1 / 2.2));
  return (
    <>
      <defs>
        <Blend id={key} brand={brand} ground={wear.ground} />
      </defs>
      <path d={APP} fill={paint(brand, wear.ground, key)} />
      <Mark brand={brand} wear={wear} x={(SIDE - m) / 2} y={(SIDE - m) / 2} w={m} />
      {fine ? (
        <g clipPath="url(#bm-app)" fill="none">
          <path d={APP} stroke="url(#bm-shade)" strokeWidth={10} opacity={0.125} filter="url(#bm-soft-1)" />
          <g opacity={shine}>
            <path d={APP} transform={about(INSET)} stroke="url(#bm-glow)" strokeWidth={10} filter="url(#bm-soft-2)" />
            <path d={APP} stroke="url(#bm-band)" strokeWidth={10} />
            <path d={APP} transform={about(INSET)} stroke="url(#bm-lip)" strokeWidth={5.6} />
          </g>
        </g>
      ) : (
        <g clipPath="url(#bm-app)" fill="none">
          <path d={APP} stroke="url(#bm-shade)" strokeWidth={36} opacity={0.11} filter="url(#bm-soft-2)" />
          <g opacity={shine}>
            <path d={APP} stroke="url(#bm-glow)" strokeWidth={44} opacity={0.6} filter="url(#bm-soft-2)" />
            <path d={APP} stroke="url(#bm-band)" strokeWidth={30} />
            <path d={APP} stroke="url(#bm-lip)" strokeWidth={30} />
          </g>
        </g>
      )}
    </>
  );
}

/** Room round the icon in its box. */
const AIR = 200;

/** The icon, large: the one thing here that is more than flat. */
function Hero({ brand }: { brand: Brand }) {
  return (
    <svg className="bm-art" viewBox={`${-AIR} ${-AIR} ${SIDE + 2 * AIR} ${SIDE + 2 * AIR}`} role="img" aria-label={`Icon, ${brand.name}`}>
      <Glass brand={brand} fine />
    </svg>
  );
}

/**
 * What an icon is shown against: its own colour gone grey and darker, and
 * lighter above than below, so the icon is the lightest and the fullest
 * thing there. The two ends of it.
 */
function behind(hex: string): readonly [string, string] {
  const { h, s } = toHsb(hex);
  const mid = 26 + 42 * light(hex) ** (1 / 2.2);
  const sat = Math.min(s * 1.3, 16);
  return [fromHsb({ h, s: sat, b: mid + 10 }), fromHsb({ h, s: sat, b: mid - 10 })];
}

/** Room round a small icon in its square of the grid, some of it to grow into. */
const ROOM = 170;

/** How much larger the brand that is on stands than the rest. */
const GROW = 1.16;

/** How long the pointer is still on a brand before the brand is kept, in thousandths of a second. */
const REST = 120;

/** The dot on a brand that is for sale: how large it is, and how far in from the icon's top right corner its middle lies, which is on the turn of the corner. */
const DOT = { r: 112, in: 66 };

/**
 * One of the twenty-four: a brand's icon in one of its two states, small, as
 * on a home screen. The pointer coming onto it is enough to show that state
 * on everything, and the one that is showing stands larger than the rest, as
 * in a dock. To get off the grid the pointer has to cross other icons, so
 * one is only kept once the pointer has come to rest on it, or it is
 * pressed; crossed in passing, it is let go.
 *
 * One that is for sale has a dot at its top right corner, as an app with
 * something new to say has, in the blue of the box that says For Sale.
 */
const Tile = memo(function Tile({
  brand,
  on,
  kept,
  show,
  keep,
}: {
  brand: Look;
  /** Whether this is what is on everything now. */
  on: boolean;
  /** Whether it is the one that stays when the pointer leaves the grid. */
  kept: boolean;
  show: (id: string) => void;
  keep: (id: string) => void;
}) {
  const rest = useRef(0);
  const wait = () => {
    window.clearTimeout(rest.current);
    rest.current = window.setTimeout(() => keep(brand.key), REST);
  };
  useEffect(() => () => window.clearTimeout(rest.current), []);
  return (
    <button
      type="button"
      className="bm-tile"
      data-brand={brand.key}
      data-on={on ? "" : undefined}
      aria-pressed={kept}
      // One stop for the keyboard, on the icon that is kept: the arrow keys go from there.
      tabIndex={kept ? 0 : -1}
      aria-label={[brand.name, brand.state === 2 ? "second state" : null, brand.sale ? "for sale" : null].filter(Boolean).join(", ")}
      title={brand.name}
      onPointerEnter={(event) => {
        if (event.pointerType !== "mouse") return;
        show(brand.key);
        wait();
      }}
      onPointerMove={(event) => {
        if (event.pointerType === "mouse") wait();
      }}
      onPointerLeave={() => window.clearTimeout(rest.current)}
      onFocus={() => keep(brand.key)}
      onClick={() => keep(brand.key)}
    >
      <svg viewBox={`${-ROOM} ${-ROOM} ${SIDE + 2 * ROOM} ${SIDE + 2 * ROOM}`} aria-hidden="true" focusable="false">
        <path className="bm-plate" d={APP} transform={about(1.27)} />
        <g transform={on ? about(GROW) : undefined}>
          <Glass brand={brand} />
          {brand.sale ? <circle className="bm-sale-dot" cx={SIDE - DOT.in} cy={DOT.in} r={DOT.r} /> : null}
        </g>
      </svg>
    </button>
  );
});

/* ── The shirt ────────────────────────────────────────────────────────── */

/** The store's own shirt: a body with a neck cut into it and two square sleeves, as one outline. */
const TEE =
  "M 29.71 0 C 28.87 0.68 27.16 1.15 25.2 1.15 C 23.23 1.15 21.52 0.68 20.68 0 L 0 0 L 0 11.54 L 12.63 13.88 L 12.63 38.11 L 37.76 38.11 L 37.76 13.88 L 50.38 11.54 L 50.38 0 Z";
const TEE_AT = "translate(40 103) scale(10.32)";

function Shirt({ brand }: { brand: Brand }) {
  const key = useKey();
  const wear = brand.wear.shirt;
  return (
    <svg className="bm-art" viewBox="32 95 536 410" role="img" aria-label={`Shirt, ${brand.name}`}>
      <defs>
        <Blend id={key} brand={brand} ground={wear.ground} />
      </defs>
      <path d={TEE} transform={TEE_AT} fill={paint(brand, wear.ground, key)} {...edge(under(brand, wear))} />
      {brand.lines ? (
        <>
          <Mark brand={brand} wear={wear} x={242} y={150} w={116} />
          <Name brand={brand} lines={brand.lines} x={300} y={326} w={204} h={80} max={42} fill={hexAt(brand, wear.on)} />
        </>
      ) : wide(brand, wear) ? (
        // A name goes across the chest.
        <Mark brand={brand} wear={wear} x={198} y={190} w={204} h={120} />
      ) : (
        <Mark brand={brand} wear={wear} x={216} y={166} w={168} />
      )}
    </svg>
  );
}

/* ── The phone ────────────────────────────────────────────────────────── */

function Phone({ brand }: { brand: Brand }) {
  const key = useKey();
  const wear = brand.wear.phone;
  const on = hexAt(brand, wear.on);
  return (
    <svg className="bm-art" viewBox="170 32 260 536" role="img" aria-label={`Phone, ${brand.name}`}>
      <defs>
        <Blend id={key} brand={brand} ground={wear.ground} />
      </defs>
      <rect x={178} y={40} width={244} height={520} rx={46} fill="#0b0b0b" />
      <rect x={189} y={51} width={222} height={498} rx={36} fill={paint(brand, wear.ground, key)} />
      <Mark brand={brand} wear={wear} x={222} y={186} w={156} />
      <Name brand={brand} lines={[brand.line ?? brand.lines?.join(" ") ?? brand.name]} x={300} y={486} w={176} h={20} max={15} fill={on} />
      <rect x={264} y={529} width={72} height={5} rx={2.5} fill={on} opacity={0.45} />
    </svg>
  );
}

/* ── The deck ─────────────────────────────────────────────────────────── */

/** The first slide: the name, as large as the slide allows, or the mark where a brand has no name to set. */
function Cover({ brand }: { brand: Brand }) {
  const wear = brand.wear.cover;
  const name = brand.lines ? setting(brand, brand.lines) : null;
  // The mark in a box of its own shape: as tall as the slide allows, and a name as wide.
  const across = shape(markOf(brand, wear));
  return (
    <div className="bm-sheet" style={{ color: hexAt(brand, wear.on) }}>
      <div className="bm-mid">
        {name ? (
          <p
            className="bm-name"
            style={{
              fontFamily: name.f.family,
              fontWeight: brand.weight ?? name.f.weight,
              fontSize: `min(${(74 / name.wide).toFixed(2)}cqw, ${Math.min(50 / name.tall, 31).toFixed(2)}cqh)`,
              letterSpacing: `${name.f.track}em`,
              lineHeight: name.f.lead,
            }}
          >
            {name.set.map((line, i) => (
              // Tracking is added after every letter, the last one too, so the line is nudged back onto its middle.
              <span key={i} style={{ left: `${name.f.track / 2}em` }}>
                {line}
              </span>
            ))}
          </p>
        ) : (
          <svg
            className="bm-mid-mark"
            viewBox={`0 0 100 ${(100 / across).toFixed(2)}`}
            style={{ width: `min(${across > 2 ? 62 : 42}cqw, ${(54 * across).toFixed(1)}cqh)`, aspectRatio: across }}
            aria-hidden="true"
          >
            <Mark brand={brand} wear={wear} x={0} y={0} w={100} h={100 / across} />
          </svg>
        )}
      </div>
      <p className="bm-fine" data-at="bl">
        Quarterly Update
      </p>
      <p className="bm-fine" data-at="br">
        2026
      </p>
    </div>
  );
}

/** Three quarters, two bars each, and how tall each bar is against the tallest. */
const BARS: readonly (readonly [number, number])[] = [
  [46, 26],
  [104, 52],
  [122, 84],
];

function Chart({ brand }: { brand: Brand }) {
  const ground = hexAt(brand, brand.chart.ground);
  return (
    <>
      <p className="bm-chart-h">Revenue</p>
      <div className="bm-bars">
        {BARS.map((pair, i) => (
          <div key={i} className="bm-pair">
            {pair.map((tall, n) => {
              const hex = hexAt(brand, brand.chart.bars[n]);
              // A bar the colour of its slide would not be there at all without a line round it.
              return <i key={n} style={{ height: `${(tall / 122) * 100}%`, background: hex, boxShadow: apart(hex, ground) < 40 ? "inset 0 0 0 1px rgba(128, 128, 128, 0.55)" : undefined }} />;
            })}
            <span>Q{i + 1}</span>
          </div>
        ))}
      </div>
      <p className="bm-fine" data-at="br">
        Deck 2026
      </p>
    </>
  );
}

/* ── The profile ──────────────────────────────────────────────────────── */

/** The brand's face wherever it is one of many: its icon, round. */
function FaceOf({ brand }: { brand: Brand }) {
  const key = useKey();
  const wear = brand.wear.icon;
  return (
    <svg className="bm-face" viewBox="0 0 100 100" aria-hidden="true">
      <defs>
        <Blend id={key} brand={brand} ground={wear.ground} />
      </defs>
      <circle cx={50} cy={50} r={50} fill={paint(brand, wear.ground, key)} />
      <circle cx={50} cy={50} r={49.5} fill="none" {...edge(under(brand, wear))} />
      <Mark brand={brand} wear={wear} x={22} y={22} w={56} />
    </svg>
  );
}

/** A profile has nothing of its own: its banner is the pattern and its face is the icon. */
function Profile({ brand }: { brand: Brand }) {
  return (
    <>
      <div className="bm-banner">
        <Repeat brand={brand} />
      </div>
      <div className="bm-who">
        <FaceOf brand={brand} />
        <span className="bm-follow" />
        <p className="bm-who-name">{brand.name}</p>
        {brand.by ? <p className="bm-who-by">{brand.by}</p> : null}
        <p className="bm-who-count">
          333 Following<span>3,333 Followers</span>
        </p>
        <ol className="bm-posts">
          {[0, 1, 2, 3, 4].map((n) => (
            <li key={n} className="bm-post">
              <FaceOf brand={brand} />
              <p className="bm-post-by">
                <b>{brand.name}</b> <span>{brand.handle}</span>
              </p>
              {n === 0 && brand.says ? (
                <p className="bm-post-says">{brand.says}</p>
              ) : (
                <p className="bm-post-bars">
                  <i />
                  <i />
                </p>
              )}
            </li>
          ))}
        </ol>
      </div>
    </>
  );
}

/* ── The palette ──────────────────────────────────────────────────────── */

/** The first two colours get a row each; the rest share one, or two where there are many. */
function rows<T>(list: readonly T[]): T[][] {
  if (list.length <= 3) return list.map((item) => [item]);
  const rest = list.slice(2);
  if (rest.length <= 4) return [[list[0]], [list[1]], rest];
  const half = Math.ceil(rest.length / 2);
  return [[list[0]], [list[1]], rest.slice(0, half), rest.slice(half)];
}

/** A colour, opened: its hue, how much of it there is and how bright, and its number to type over. */
function Tuner({ hex, set }: { hex: string; set: (hex: string) => void }) {
  // Kept as it is being turned, because a grey has no hue to read back and a black has neither.
  const [hsb, setHsb] = useState(() => toHsb(hex));
  const [typed, setTyped] = useState<string | null>(null);
  const turn = (to: Partial<Hsb>) => {
    const next = { ...hsb, ...to };
    setHsb(next);
    set(fromHsb(next));
  };
  return (
    <div className="bm-tune">
      <Slide label="H" min={0} max={360} step={1} value={hsb.h} set={(h) => turn({ h })} />
      <Slide label="S" min={0} max={100} step={1} value={hsb.s} set={(s) => turn({ s })} />
      <Slide label="B" min={0} max={100} step={1} value={hsb.b} set={(b) => turn({ b })} />
      <span className="bm-ctl-l">#</span>
      <input
        className="bm-hex"
        type="text"
        aria-label="Hex"
        spellCheck={false}
        autoComplete="off"
        maxLength={7}
        value={typed ?? hex.slice(1).toUpperCase()}
        onChange={(event) => {
          const said = event.target.value.trim();
          setTyped(said);
          const whole = /^#?([0-9a-f]{6})$/i.exec(said);
          if (!whole) return;
          const to = `#${whole[1].toLowerCase()}`;
          setHsb(toHsb(to));
          set(to);
        }}
        onBlur={() => setTyped(null)}
      />
    </div>
  );
}

/**
 * The palette, which is where a colour is changed. A swatch is pressed and
 * opens; what is done to it there is done to everything that wears it.
 */
function Palette({ brand, tint, reset }: { brand: Brand; tint: (n: number, hex: string) => void; reset?: () => void }) {
  const [open, setOpen] = useState<number | null>(null);
  const box = useRef<HTMLElement>(null);

  // Open, a swatch shuts again on Escape, or when anything else on the page is pressed.
  useEffect(() => {
    if (open === null) return;
    const out = (event: PointerEvent) => {
      if (event.target instanceof Node && !box.current?.contains(event.target)) setOpen(null);
    };
    const esc = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(null);
    };
    document.addEventListener("pointerdown", out);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", out);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  const set = rows(brand.palette.map((token, n) => [token, n] as const));
  const last = brand.palette[brand.palette.length - 1];
  return (
    <section ref={box} className="bm-box bm-pal" data-box="pal" aria-label={`Palette, ${brand.name}`}>
      {set.map((row, r) => (
        <div key={r} className="bm-pal-row" data-open={row.some(([, n]) => n === open) ? "" : undefined}>
          {row.map(([token, n]) => (
            <Swatch key={n} token={token} open={n === open} toggle={() => setOpen(n === open ? null : n)} set={(hex) => tint(n, hex)} />
          ))}
        </div>
      ))}
      {reset ? (
        <button
          type="button"
          className="bm-reset"
          style={{ color: over(last.hex) }}
          onClick={() => {
            setOpen(null);
            reset();
          }}
        >
          Reset
        </button>
      ) : null}
    </section>
  );
}

function Swatch({ token, open, toggle, set }: { token: Token; open: boolean; toggle: () => void; set: (hex: string) => void }) {
  const hex = token.hex.toUpperCase();
  return (
    <div
      className="bm-sw"
      data-open={open ? "" : undefined}
      data-pale={light(token.hex) > 0.93 ? "" : undefined}
      style={{ background: token.hex, color: over(token.hex) }}
    >
      <button type="button" className="bm-sw-name" aria-expanded={open} onClick={toggle}>
        {token.name ? <span>{token.name}</span> : null}
        <span className="bm-sw-hex">{hex}</span>
      </button>
      {open ? <Tuner hex={token.hex} set={set} /> : null}
    </div>
  );
}

/* ── The page ─────────────────────────────────────────────────────────── */

/** The twenty-four icons in their order, each by its key: a brand's id for its first state, and that with -2 for its second. */
const ORDER: readonly string[] = LOOKS.map((one) => one.key);
const known = (key: string) => ORDER.includes(key);

/** How many icons stand in a row of the grid. */
const ACROSS = 6;

export default function Brandmaker() {
  /** The icon that is on, and the one the pointer is on in the grid for as long as it is there. */
  const [id, setId] = useState(ORDER[0]);
  const [seen, setSeen] = useState<string | null>(null);
  const now = seen ?? id;
  /** The brands that have been changed here, as they now stand. Kept only as long as the page is. A brand's two states are one brand, changed as one. */
  const [changed, setChanged] = useState<Record<string, Brand>>({});
  const all = useMemo(() => BRANDS.map((brand) => changed[brand.id] ?? brand), [changed]);
  const looks = useMemo(() => all.flatMap((brand) => [look(brand, 1), look(brand, 2)]), [all]);
  const brand = looks[ORDER.indexOf(now)] ?? looks[0];
  /** The same brand in its first state, which is what a profile shows whichever state is on. */
  const first = looks[ORDER.indexOf(brand.id)] ?? brand;
  const settled = useRef(false);

  // Every mark reads its own few colours from here, and here they are read from its brand's palette.
  const colours = useMemo(() => {
    const set: Record<string, string> = {};
    for (const b of all) b.marks.forEach((mark, i) => b.binds[i].forEach((n, k) => (set[`--bm-${mark}-k${k}`] = hexAt(b, n))));
    return set as CSSProperties;
  }, [all]);

  const { id: whose, state } = brand;
  const change = useCallback(
    (to: (was: Brand) => Brand) => setChanged((all) => ({ ...all, [whose]: to(all[whose] ?? BRANDS.find((b) => b.id === whose)!) })),
    [whose]
  );
  // A thing the second state changes is changed there. Any other is the same thing in both states, and stays so.
  const wear = useCallback(
    (part: Part, to: Partial<Wear>) =>
      change((was) =>
        state === 2 && was.second[part]
          ? { ...was, second: { ...was.second, [part]: { ...was.second[part], ...to } } }
          : { ...was, wear: { ...was.wear, [part]: { ...was.wear[part], ...to } } }
      ),
    [change, state]
  );
  const pace = (to: Partial<Rhythm>) => change((was) => ({ ...was, rhythm: { ...was.rhythm, ...to } }));
  const chart = (to: Partial<Brand["chart"]>) => change((was) => ({ ...was, chart: { ...was.chart, ...to } }));
  // A colour that has been changed is no longer the colour it was named for, so it goes by its number until it is that colour again.
  const tint = useCallback(
    (n: number, hex: string) => {
      const was = BRANDS.find((b) => b.id === whose)!.palette[n];
      change((now) => ({ ...now, palette: now.palette.map((token, i) => (i === n ? { hex, name: was.hex === hex ? was.name : undefined } : token)) }));
    },
    [change, whose]
  );
  const reset = () =>
    setChanged((all) => {
      const rest = { ...all };
      delete rest[whose];
      return rest;
    });
  const keep = useCallback((to: string) => {
    setSeen(to);
    setId(to);
  }, []);

  // An icon can be asked for by address (#zora, or #zora-2 for its second state), by any link that names one, and by the arrow keys.
  useEffect(() => {
    const byHash = () => {
      const asked = decodeURIComponent(window.location.hash.slice(1));
      if (known(asked)) setId(asked);
    };
    const byLink = (event: MouseEvent) => {
      const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>("a[data-brand]") : null;
      const asked = link?.dataset.brand;
      if (!asked || !known(asked)) return;
      event.preventDefault();
      setSeen(null);
      setId(asked);
    };
    const byKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.target instanceof Element && event.target.closest(".sl-scroll, input, textarea, select, [contenteditable]")) return;
      const step = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: ACROSS, ArrowUp: -ACROSS }[event.key];
      if (!step) return;
      event.preventDefault();
      setSeen(null);
      setId((was) => ORDER[(ORDER.indexOf(was) + step + ORDER.length) % ORDER.length]);
    };
    // An address changed by hand is news to the app's router, which would otherwise write the one it remembers back over it. Saying it again tells it.
    const hashed = () => {
      window.history.replaceState(null, "", window.location.href);
      byHash();
    };
    byHash();
    window.addEventListener("hashchange", hashed);
    document.addEventListener("click", byLink);
    window.addEventListener("keydown", byKey);
    return () => {
      window.removeEventListener("hashchange", hashed);
      document.removeEventListener("click", byLink);
      window.removeEventListener("keydown", byKey);
    };
  }, []);

  // The address says which icon is on, and so does whatever link names it.
  useEffect(() => {
    document.querySelectorAll<HTMLAnchorElement>("a[data-brand]").forEach((link) => {
      if (link.dataset.brand === id) link.setAttribute("aria-current", "true");
      else link.removeAttribute("aria-current");
    });
    // Moved by the keys from one of the grid, the grid's own place moves with it.
    const tile = document.querySelector<HTMLElement>(`.bm-tile[data-brand="${id}"]`);
    const held = document.activeElement;
    if (tile && held instanceof HTMLElement && held !== tile && held.classList.contains("bm-tile")) tile.focus();
    if (!settled.current) {
      settled.current = true;
      return;
    }
    // The pointer crosses several icons on its way to one, so the address waits until it has come to rest.
    const wait = window.setTimeout(() => {
      if (decodeURIComponent(window.location.hash.slice(1)) === id) return;
      try {
        window.history.replaceState(null, "", `#${id}`);
      } catch {
        // A browser that has had enough of being told keeps the address it has.
      }
    }, 250);
    return () => window.clearTimeout(wait);
  }, [id]);

  const { pattern, cover } = brand.wear;
  const slide = hexAt(brand, brand.chart.ground);
  const [above, below] = behind(under(brand, brand.wear.icon));
  return (
    <div className="bm-fig" data-brand={brand.id} data-state={brand.state} style={colours}>
      <Sprite />

      <Box
        at="pat"
        label="Pattern"
        ground={under(brand, pattern)}
        fill={sheet(brand, pattern.ground)}
        controls={
          <>
            <Picks brand={brand} part="pattern" wear={wear} />
            <Slide label="Size" min={36} max={420} step={1} value={brand.rhythm.size} set={(size) => pace({ size })} />
            <Slide label="Space" min={0} max={2} step={0.01} value={brand.rhythm.gap} set={(gap) => pace({ gap })} />
            <Slide label="Angle" min={-90} max={90} step={1} value={brand.rhythm.angle} set={(angle) => pace({ angle })} />
          </>
        }
      >
        <Repeat brand={brand} label={`Pattern, ${brand.name}`} />
      </Box>

      <Box at="ico" label="Icon" ground={mix(above, below, 0.7)} fill={`linear-gradient(${above}, ${below})`} controls={<Picks brand={brand} part="icon" wear={wear} />}>
        <Hero brand={brand} />
      </Box>

      <nav className="bm-box bm-nav" data-box="nav" aria-label="Brands" onPointerLeave={() => setSeen(null)}>
        {looks.map((one) => (
          <Tile key={one.key} brand={one} on={one.key === brand.key} kept={one.key === id} show={setSeen} keep={keep} />
        ))}
      </nav>

      {/* It does nothing yet. */}
      <button type="button" className="bm-box bm-sale" data-box="sal">
        <span>For Sale</span>
      </button>

      <Box at="shi" label="Shirt" ground={FLOOR} controls={<Picks brand={brand} part="shirt" wear={wear} />}>
        <Shirt brand={brand} />
      </Box>

      <Box at="pho" label="Phone" ground={FLOOR} controls={<Picks brand={brand} part="phone" wear={wear} />}>
        <Phone brand={brand} />
      </Box>

      <Box at="cov" label="Deck, cover" ground={under(brand, cover)} fill={sheet(brand, cover.ground)} controls={<Picks brand={brand} part="cover" wear={wear} />}>
        <Cover brand={brand} />
      </Box>

      <Box
        at="cha"
        label="Deck, chart"
        ground={slide}
        controls={
          <>
            <Dots label="Ground" brand={brand} on={[brand.chart.ground]} pick={(n) => chart({ ground: n })} />
            <Dots label="First" brand={brand} on={[brand.chart.bars[0]]} pick={(n) => chart({ bars: [n, brand.chart.bars[1]] })} />
            <Dots label="Second" brand={brand} on={[brand.chart.bars[1]]} pick={(n) => chart({ bars: [brand.chart.bars[0], n] })} />
          </>
        }
      >
        <Chart brand={brand} />
      </Box>

      <Box at="pro" label="Profile" ground="#ffffff">
        <Profile brand={first} />
      </Box>

      <Palette key={brand.id} brand={brand} tint={tint} reset={changed[brand.id] ? reset : undefined} />
    </div>
  );
}
