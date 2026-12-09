"use client";

import { Fragment, memo, useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { BRANDS, apart, light, markOf, mix, over, rgb, toHex, type Bars, type Brand, type Face, type First, type Part, type Rhythm, type Token, type Wear } from "./brands";
import { MARKS } from "./marks";
import { drawn, drop, looksDrawn, pastedOver, put, restore } from "./paste";
import Picture from "../pictures/Picture";
import Can, { LABEL } from "./Can";
import { Copy, Details, Results, Screen, Type, accentOf, buyAt } from "./Extras";
import "./brandmaker.css";

/**
 * The Brandmaker, eleventh draft: a presentation. The window is cut in three
 * each way, into boxes with round corners and room between them, and the
 * logo has the middle one, a third of the page across and a third down.
 * The whole left is the brand's picture. Round the logo are the things it
 * goes on, the name, and the palette, whose colours are boxes of the page
 * themselves.
 *
 * A brand has three slides, turned by a scroll, a key or a click, and the
 * boxes do not all keep the same time through them. The two small ones
 * over the logo change with every slide. The palette changes once, to
 * another arrangement of itself; the logo and its name change once, later,
 * to their other colours. The picture stays for all three. After a brand's
 * third slide comes the first of the next brand, and then everything goes
 * together; and after the last brand comes the first again.
 *
 * Along the foot of the page, on top of the boxes and in none of them, are
 * the brands themselves, six at a time, as apps are on a home screen: on no
 * bar and no ground of their own, with a dot under the one that is on, and
 * the page's own edge the only one they are ever cut by. The pointer on an
 * icon is enough to put it on. At the end of the row are the two arrows
 * that turn the page.
 *
 * Nothing here is placed or sized by the state of the site's menu. The menu
 * is a card over the top left, and the picture is what lies under it,
 * whether the card is open or folded away.
 *
 * The brands are one row: what has shipped, and then the store, where
 * everything is for sale and has a blue dot to say so. A brand of the store
 * also has the button that says For Sale, which is in no box: a pill that
 * floats over the page, on the seam under the logo, and can be spun.
 *
 * On the seam over the logo is another, which says Paste an SVG. A drawing
 * pasted anywhere on the page, or dropped on it, or taken from the
 * clipboard by that button, becomes the symbol of the brand in view on
 * everything that carries it (paste.ts), for whoever pasted it and no one
 * else. And over the arrows is Share Screen, which copies a picture of the
 * page as it stands.
 *
 * Nothing is coloured where it is drawn. A brand is a palette, and each thing
 * says which two of its colours it wears, and which two it wears the second
 * time; so a colour changed in the palette changes on everything that wears
 * it, and a thing changes colour only by pointing at another.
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
const FLOOR = "#f5f5f7";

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
const shape = (mark: string) => drawn(mark).box[2] / drawn(mark).box[3];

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
        <filter id="bm-cast" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation={CAST.soft} />
        </filter>
        {/* What something that floats casts on what is under it. */}
        <radialGradient id="bm-drop">
          <stop offset="0" stopColor="#000" stopOpacity="0.26" />
          <stop offset="0.55" stopColor="#000" stopOpacity="0.1" />
          <stop offset="1" stopColor="#000" stopOpacity="0" />
        </radialGradient>
      </defs>
      {Object.keys(MARKS).map((id) => {
        // Each as it is to be drawn: its own, or what was pasted over it.
        const mark = drawn(id);
        return (
          <Fragment key={id}>
            <symbol id={`bm-a-${id}`} viewBox={mark.box.join(" ")} dangerouslySetInnerHTML={{ __html: mark.art }} />
            <symbol id={`bm-i-${id}`} viewBox={mark.box.join(" ")} dangerouslySetInnerHTML={{ __html: mark.ink }} />
          </Fragment>
        );
      })}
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

/** A thing by its first name, whichever of its two sets of colours it is in. */
const thingOf = (part: Part) => part.replace(/2$/, "") as First;

/** What a thing wears, as two rows of the palette: what it is filled with, and what it is marked in. */
function Picks({ brand, part, wear }: { brand: Brand; part: Part; wear: (part: Part, to: Partial<Wear>) => void }) {
  const now = brand.wear[part];
  const thing = thingOf(part);
  // A cover that sets the name has no mark on it to draw one way or the other, and nor has the box of the name.
  const several = drawn(markOf(brand, now)).slots.length > 1 && !((thing === "cover" || thing === "name") && brand.lines);
  const own = (brand.binds[now.mark - 1] ?? brand.binds[0]).slice(0, 3).map((n) => hexAt(brand, n));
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
 *
 * `span` is how much of the pattern its box shows along its longer side:
 * the more of it, the smaller every mark is drawn. `scale` is how many
 * times the size the brand paces it at each mark is drawn here.
 */
function Repeat({ brand, part = "pattern", label, span = 1000, scale = 1 }: { brand: Brand; part?: "pattern" | "pattern2"; label?: string; span?: number; scale?: number }) {
  const key = useKey();
  const wear = brand.wear[part];
  const { gap, angle } = brand.rhythm;
  const size = brand.rhythm.size * scale;
  const across = size * (1 + gap);
  const down = across * 0.866;
  const turn = `translate(${span / 2} ${span / 2}) rotate(${angle})`;
  const tile = { patternUnits: "userSpaceOnUse", width: across, height: 2 * down } as const;
  return (
    <svg className="bm-full" viewBox={`0 0 ${span} ${span}`} preserveAspectRatio="xMidYMid slice" role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      <defs>
        <Blend id={key + "g"} brand={brand} ground={wear.ground} />
        <pattern id={key + "a"} {...tile} patternTransform={`${turn} translate(${-size / 2} ${-size / 2})`}>
          <Mark brand={brand} wear={wear} x={0} y={0} w={size} />
        </pattern>
        <pattern id={key + "b"} {...tile} patternTransform={`${turn} translate(${across / 2 - size / 2} ${down - size / 2})`}>
          <Mark brand={brand} wear={wear} x={0} y={0} w={size} />
        </pattern>
      </defs>
      <rect width={span} height={span} fill={paint(brand, wear.ground, key + "g")} />
      <rect width={span} height={span} fill={`url(#${key}a)`} />
      <rect width={span} height={span} fill={`url(#${key}b)`} />
    </svg>
  );
}

/* ── The logo ─────────────────────────────────────────────────────────── */

/** How much of the lesser side of its room a square symbol takes, in hundredths. One of another shape takes the same area, as far as the room lets it. */
const HEFT = 70;

/**
 * The symbol by itself and flat, in the middle of the page: what every
 * other box is a use of. Its box is a third of the page each way and no
 * more (brandmaker.css), and in the corner of it the brand says who it is.
 */
function Logo({ brand, part = "logo", acts, paste }: { brand: Brand; part?: "logo" | "logo2"; acts?: ReactNode; paste?: ReactNode }) {
  const wear = brand.wear[part];
  const across = shape(markOf(brand, wear));
  return (
    <>
      <div className="bm-logo" role="img" aria-label={`Logo, ${brand.name}`}>
        <svg
          className="bm-logo-mark"
          viewBox={`0 0 100 ${(100 / across).toFixed(2)}`}
          style={{ "--a": across.toFixed(4), "--w": (HEFT * Math.sqrt(across)).toFixed(2), aspectRatio: across } as CSSProperties}
          aria-hidden="true"
        >
          <Mark brand={brand} wear={wear} x={0} y={0} w={100} h={100 / across} />
        </svg>
      </div>
      <p className="bm-said">
        <b>{brand.name}</b>
        {/* Beside its name, once it has been changed here: what undoes that, and beside the dev server, what keeps a pasted symbol for good. */}
        {acts}
        {brand.says ? <span>{brand.says}</span> : null}
      </p>
      {/* In its corner, small: what takes a copied drawing for the brand's symbol. */}
      {paste}
    </>
  );
}

/* ── The can ──────────────────────────────────────────────────────────── */

/**
 * A can's label (Can.tsx bends it round the can). There are two. One has
 * the symbol, large, on the front and the name on the back, in what the
 * deck's cover wears. The other is the pattern all the way round, in what
 * the pattern wears, paced as the brand paces it but stood upright and fitted
 * to the can a whole number of times, so that it meets itself at the back.
 */
function Tin({ brand, part }: { brand: Brand; part: "cover" | "pattern" }) {
  const key = useKey();
  const worn = brand.wear[part];
  const { w: W, h: H, r } = LABEL;
  const blend = <Blend id={key + "g"} brand={brand} ground={worn.ground} />;
  const field = paint(brand, worn.ground, key + "g");
  if (part === "pattern") {
    const { gap } = brand.rhythm;
    const n = Math.max(3, Math.round(W / (brand.rhythm.size * 0.42 * (1 + gap))));
    const across = W / n;
    const size = across / (1 + gap);
    const down = across * 0.866;
    const tile = { patternUnits: "userSpaceOnUse", width: across, height: 2 * down } as const;
    return (
      <Can
        name={`${brand.id}/pattern`}
        label={`Can, pattern, ${brand.name}`}
        ground={under(brand, worn)}
        field={field}
        start={0.2}
        defs={
          <>
            {blend}
            <pattern id={key + "a"} {...tile} patternTransform={`translate(${-size / 2} ${H / 2 - size / 2})`}>
              <Mark brand={brand} wear={worn} x={0} y={0} w={size} />
            </pattern>
            <pattern id={key + "b"} {...tile} patternTransform={`translate(${across / 2 - size / 2} ${H / 2 + down - size / 2})`}>
              <Mark brand={brand} wear={worn} x={0} y={0} w={size} />
            </pattern>
          </>
        }
      >
        <rect x={-W / 2} width={W} height={H} fill={`url(#${key}a)`} />
        <rect x={-W / 2} width={W} height={H} fill={`url(#${key}b)`} />
      </Can>
    );
  }
  const symbol: Wear = { ...worn, mark: 1 };
  const named: Wear = { ...worn, mark: 2 };
  const s = r * (wide(brand, symbol) ? 1.7 : 1.42);
  // The back is half a turn from the front, which on the flat label is both of its ends.
  const backs = [-W / 2, W / 2];
  return (
    <Can name={`${brand.id}/logo`} label={`Can, ${brand.name}`} ground={under(brand, worn)} field={field} defs={blend}>
      <Mark brand={brand} wear={symbol} x={-s / 2} y={(H - s) / 2} w={s} />
      {backs.map((at) =>
        brand.marks[1] ? (
          <Mark key={at} brand={brand} wear={named} x={at - r * 0.8} y={H / 2 - r * 0.5} w={r * 1.6} h={r} />
        ) : (
          <Name key={at} brand={brand} lines={brand.lines ?? [brand.name]} x={at} y={H / 2} w={r * 1.6} h={r} max={46} fill={hexAt(brand, worn.on)} />
        )
      )}
    </Can>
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
function Glass({ brand, part = "icon", fine }: { brand: Brand; part?: "icon" | "icon2"; fine?: boolean }) {
  const key = useKey();
  const wear = brand.wear[part];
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
function Icon({ brand, part = "icon" }: { brand: Brand; part?: "icon" | "icon2" }) {
  return (
    <svg className="bm-art" viewBox={`${-AIR} ${-AIR} ${SIDE + 2 * AIR} ${SIDE + 2 * AIR}`} role="img" aria-label={`Icon, ${brand.name}`}>
      <Glass brand={brand} part={part} fine />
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

/** Room round a small icon in its square of the row: for the dot at its corner, and the dot under it. */
const ROOM = 150;

/** What a small icon casts on the page under it: how far down it falls, how soft it is and how dark. */
const CAST = { down: 22, soft: 24, dark: 0.3 };

/** How long the pointer is still on a brand before the brand is kept, in thousandths of a second. */
const REST = 120;

/** The dot on a brand that is for sale: how large it is, and how far in from the icon's top right corner its middle lies, which is on the turn of the corner. */
const DOT = { r: 112, in: 66 };

/** The dot under the brand that is on: how large it is, and how far under the icon its middle lies. */
const LIT = { r: 46, under: 104 };

/**
 * One of the brands: its icon, small, as an app is on a home screen. The
 * pointer coming onto it is enough to put the brand on everything, and the
 * one that is on has a dot under it, as an app that is open has. To get off
 * the row the pointer may have to cross other icons, so one is only kept
 * once the pointer has come to rest on it, or it is pressed; crossed in
 * passing, it is let go.
 *
 * It sits on the page itself, over whatever box is there, which may be its
 * own colour; so here, and only here, an icon casts a little shadow. The
 * dot under it is plain black.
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
  brand: Brand;
  /** Whether this is what is on everything now. */
  on: boolean;
  /** Whether it is the one that stays when the pointer leaves the brands. */
  kept: boolean;
  show: (id: string) => void;
  keep: (id: string) => void;
}) {
  const rest = useRef(0);
  const wait = () => {
    window.clearTimeout(rest.current);
    rest.current = window.setTimeout(() => keep(brand.id), REST);
  };
  useEffect(() => () => window.clearTimeout(rest.current), []);
  return (
    <button
      type="button"
      className="bm-tile"
      data-brand={brand.id}
      data-on={on ? "" : undefined}
      aria-pressed={kept}
      // One stop for the keyboard, on the icon that is kept: the arrow keys go from there.
      tabIndex={kept ? 0 : -1}
      aria-label={brand.sale ? `${brand.name}, for sale` : brand.name}
      title={brand.name}
      onPointerEnter={(event) => {
        if (event.pointerType !== "mouse") return;
        show(brand.id);
        wait();
      }}
      onPointerMove={(event) => {
        if (event.pointerType === "mouse") wait();
      }}
      onPointerLeave={() => window.clearTimeout(rest.current)}
      onFocus={() => keep(brand.id)}
      onClick={() => keep(brand.id)}
    >
      <svg viewBox={`${-ROOM} ${-ROOM} ${SIDE + 2 * ROOM} ${SIDE + 2 * ROOM}`} aria-hidden="true" focusable="false">
        <path className="bm-plate" d={APP} transform={about(1.27)} />
        <path d={APP} transform={`translate(0 ${CAST.down})`} fill="#0b0b0b" opacity={CAST.dark} filter="url(#bm-cast)" />
        <Glass brand={brand} />
        {brand.sale ? <circle className="bm-sale-dot" cx={SIDE - DOT.in} cy={DOT.in} r={DOT.r} /> : null}
        <circle className="bm-lit" cx={SIDE / 2} cy={SIDE + LIT.under} r={LIT.r} />
      </svg>
    </button>
  );
});

/* ── The shirt ────────────────────────────────────────────────────────── */

/** The store's own shirt: a body with a neck cut into it and two square sleeves, as one outline. */
const TEE =
  "M 29.71 0 C 28.87 0.68 27.16 1.15 25.2 1.15 C 23.23 1.15 21.52 0.68 20.68 0 L 0 0 L 0 11.54 L 12.63 13.88 L 12.63 38.11 L 37.76 38.11 L 37.76 13.88 L 50.38 11.54 L 50.38 0 Z";
const TEE_AT = "translate(40 103) scale(10.32)";

function Shirt({ brand, part = "shirt" }: { brand: Brand; part?: "shirt" | "shirt2" }) {
  const key = useKey();
  const wear = brand.wear[part];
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

function Phone({ brand, part = "phone" }: { brand: Brand; part?: "phone" | "phone2" }) {
  const key = useKey();
  const wear = brand.wear[part];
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

/**
 * A name, large in the middle of its box: set in the brand's face where the
 * brand has lines to set, and otherwise its mark, in a box of the mark's own
 * shape. `room` is how much of the box it may take, across and down, in
 * hundredths; a name that is drawn is wide, and is given more of the width.
 */
function Large({ brand, wear, room }: { brand: Brand; wear: Wear; room: readonly [number, number] }) {
  const name = brand.lines ? setting(brand, brand.lines) : null;
  const across = shape(markOf(brand, wear));
  const [w, h] = room;
  return (
    <div className="bm-mid">
      {name ? (
        <p
          className="bm-name"
          style={{
            fontFamily: name.f.family,
            fontWeight: brand.weight ?? name.f.weight,
            fontSize: `min(${(w / name.wide).toFixed(2)}cqw, ${Math.min(h / name.tall, h * 0.62).toFixed(2)}cqh)`,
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
          style={{ width: `min(${(across > 2 ? w * 0.84 : w * 0.57).toFixed(1)}cqw, ${(h * 1.08 * across).toFixed(1)}cqh)`, aspectRatio: across }}
          aria-hidden="true"
        >
          <Mark brand={brand} wear={wear} x={0} y={0} w={100} h={100 / across} />
        </svg>
      )}
    </div>
  );
}

/** The first slide: the name, as large as the slide allows. */
function Cover({ brand, part = "cover" }: { brand: Brand; part?: "cover" | "cover2" }) {
  const wear = brand.wear[part];
  return (
    <div className="bm-sheet" style={{ color: hexAt(brand, wear.on) }}>
      <Large brand={brand} wear={wear} room={[74, 50]} />
      <p className="bm-fine" data-at="bl">
        Quarterly Update
      </p>
      <p className="bm-fine" data-at="br">
        2026
      </p>
    </div>
  );
}

/** The name by itself, as it is drawn, in a box of its own under the logo, and the lesser of the two. */
function Wordmark({ brand, part = "name" }: { brand: Brand; part?: "name" | "name2" }) {
  const wear = brand.wear[part];
  return (
    <div className="bm-sheet" role="img" aria-label={`Name, ${brand.name}`} style={{ color: hexAt(brand, wear.on) }}>
      <Large brand={brand} wear={wear} room={[66, 44]} />
    </div>
  );
}

/** Three quarters, two bars each, and how tall each bar is against the tallest. */
const BARS: readonly (readonly [number, number])[] = [
  [46, 26],
  [104, 52],
  [122, 84],
];

function Chart({ brand, chart }: { brand: Brand; chart: Bars }) {
  const ground = hexAt(brand, chart.ground);
  return (
    <>
      <p className="bm-chart-h">Revenue</p>
      <div className="bm-bars">
        {BARS.map((pair, i) => (
          <div key={i} className="bm-pair">
            {pair.map((tall, n) => {
              const hex = hexAt(brand, chart.bars[n]);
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
function FaceOf({ brand, part = "icon" }: { brand: Brand; part?: "icon" | "icon2" }) {
  const key = useKey();
  const wear = brand.wear[part];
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

/** A profile has nothing of its own: its banner is the pattern and its face is the icon, in their first colours or, the second time, in their second. */
function Profile({ brand, again }: { brand: Brand; again?: boolean }) {
  const face = again ? "icon2" : "icon";
  return (
    <>
      <div className="bm-banner">
        <Repeat brand={brand} part={again ? "pattern2" : "pattern"} />
      </div>
      <div className="bm-who">
        <FaceOf brand={brand} part={face} />
        <span className="bm-follow" />
        <p className="bm-who-name">{brand.name}</p>
        {brand.by ? <p className="bm-who-by">{brand.by}</p> : null}
        <p className="bm-who-count">
          333 Following<span>3,333 Followers</span>
        </p>
        <ol className="bm-posts">
          {[0, 1, 2, 3, 4].map((n) => (
            <li key={n} className="bm-post">
              <FaceOf brand={brand} part={face} />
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

/** The first two colours get a row each; the rest share as few rows as will hold them `per` to a row, the same number in each. */
function rows<T>(list: readonly T[], per: number): T[][] {
  if (list.length <= 3) return list.map((item) => [item]);
  const rest = list.slice(2);
  const lines = Math.ceil(rest.length / per);
  const each = Math.ceil(rest.length / lines);
  return [[list[0]], [list[1]], ...Array.from({ length: lines }, (_, n) => rest.slice(n * each, (n + 1) * each))];
}

/** How many colours a palette this wide holds in a row with their names still whole. */
const holds = (width: number) => (width < 196 ? 2 : width < 263 ? 3 : 4);

/** The last palette's answer, so that the next brand's is drawn right the first time. */
let HELD = 4;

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
 * The palette: the brand's colours as one small arrangement in the middle
 * of a plain field, as a stone is in its case, with room all round it and
 * nowhere touching the sides. There are two arrangements: a block, the
 * first two colours a row each and the rest sharing rows, and bars, every
 * colour standing side by side. A swatch is pressed and opens; what is done
 * to it there is done to everything that wears it. (The eleventh draft had
 * each colour a box of the page; the twelfth went back to the case.)
 */
function Case({ brand, tint, edited, bars }: { brand: Brand; tint: (n: number, hex: string) => void; edited: boolean; bars?: boolean }) {
  /** The swatch that is open, and whose it is: another brand's palette opens shut. */
  const [opened, setOpened] = useState<{ id: string; n: number } | null>(null);
  const open = opened?.id === brand.id ? opened.n : null;
  const box = useRef<HTMLElement>(null);
  const jewel = useRef<HTMLDivElement>(null);

  // The arrangement is sized by the page, and a narrow one holds fewer colours across.
  const [per, setPer] = useState(HELD);
  useLayoutEffect(() => {
    const el = jewel.current;
    if (!el) return;
    const watch = new ResizeObserver(() => setPer((HELD = holds(el.clientWidth))));
    watch.observe(el);
    return () => watch.disconnect();
  }, []);

  // Open, a swatch shuts again on Escape, or when anything else on the page is pressed; and when the brand is put back as it was.
  useEffect(() => {
    if (open === null) return;
    const out = (event: PointerEvent) => {
      if (event.target instanceof Node && !box.current?.contains(event.target)) setOpened(null);
    };
    const esc = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpened(null);
    };
    document.addEventListener("pointerdown", out);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", out);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);
  useEffect(() => {
    if (!edited) setOpened(null);
  }, [edited]);

  const all = brand.palette.map((token, n) => [token, n] as const);
  const set = bars ? [all] : rows(all, per);
  return (
    <section ref={box} className="bm-box bm-case" data-box="pal" aria-label={`Palette, ${brand.name}`}>
      {/* The field: what is seen of the box, which is all of it but what the dock lies over. */}
      <div className="bm-case-in">
        <div ref={jewel} className="bm-jewel" data-bars={bars ? "" : undefined}>
          {set.map((row, r) => (
            <div key={r} className="bm-pal-row" data-open={row.some(([, n]) => n === open) ? "" : undefined}>
              {row.map(([token, n]) => (
                <Swatch key={n} token={token} open={n === open} toggle={() => setOpened(n === open ? null : { id: brand.id, n })} set={(hex) => tint(n, hex)} />
              ))}
            </div>
          ))}
        </div>
      </div>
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

/* ── The pills ────────────────────────────────────────────────────────── */

/**
 * A button that is a thing: a pill, and a solid one, round at its ends and
 * round at its edge, floating a little over the page. It is in no box. It
 * stands turned a little aside, to show how thick it is, and leans toward
 * the pointer. It can be spun: a drag turns it, let go it runs on and comes
 * to rest face on, whichever face that is, and a press gives it one whole
 * turn. It is drawn here a face at a time, with no library.
 *
 * There are two. The store's says For Sale, in the store's blue, and does
 * nothing yet. The other is black and says Paste an SVG, and a press of it
 * takes the drawing that was last copied.
 */
type P3 = readonly [number, number, number];
type P2 = readonly [number, number];

/** The steps round each end of the pill, and round its edge from its back face to its front. */
const ENDS = 24;
const EDGE = 14;

/** The pill's outline, `a` to each end and `b` up and down, going round from the top of its right end. */
function pill(a: number, b: number): P2[] {
  const c = a - b;
  const out: P2[] = [];
  for (let j = 0; j < ENDS; j++) out.push([c + b * Math.sin((j * Math.PI) / ENDS), -b * Math.cos((j * Math.PI) / ENDS)]);
  out.push([c, b]);
  for (let j = 0; j < ENDS; j++) out.push([-c - b * Math.sin((j * Math.PI) / ENDS), b * Math.cos((j * Math.PI) / ENDS)]);
  out.push([-c, -b]);
  return out;
}

/** Half its thickness, in half heights. Its edge is turned at that radius, so the side of it is a half round. */
const THICK = 0.36;

/** How far off the eye is, in pixels, and where the light comes from: above, and a little to the left. */
const FAR = 760;
const LIGHT: P3 = [-0.399, -0.618, 0.678];

/** A point turned about the upright and then about the level, in radians. */
function turned([x, y, z]: P3, rx: number, ry: number): P3 {
  const [x1, z1] = [x * Math.cos(ry) + z * Math.sin(ry), -x * Math.sin(ry) + z * Math.cos(ry)];
  return [x1, y * Math.cos(rx) - z1 * Math.sin(rx), y * Math.sin(rx) + z1 * Math.cos(rx)];
}

/** Where a point falls on the page: nearer is larger. */
const cast = ([x, y, z]: P3): P2 => [(x * FAR) / (FAR - z), (y * FAR) / (FAR - z)];

const dot = (a: P3, b: P3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** Whether a face is turned to the eye: `n` is the way it faces, and `at` a point on it. */
const seen = (n: P3, at: P3) => -n[0] * at[0] - n[1] * at[1] + n[2] * (FAR - at[2]) > 0;

const flat = (pts: readonly P3[]) => pts.map((pt) => cast(pt).map((v) => v.toFixed(2)).join(",")).join(" ");

/** What a pill is made of: its colour, what that goes toward in the shade, and how far it goes toward white in the light. */
type Tint = { base: string; deep: string; lit: number };
const BLUE: Tint = { base: "#007aff", deep: "#001238", lit: 0.62 };
const INK: Tint = { base: "#1f1f22", deep: "#000000", lit: 0.34 };
const tone = (tint: Tint, more: number) => (more >= 0 ? mix(tint.base, "#ffffff", Math.min(tint.lit, more * 1.5)) : mix(tint.base, tint.deep, Math.min(0.86, -more * 1.05)));

/** How it stands at rest: tipped back a little, and turned a little aside. */
const POISE = { x: 0.3, y: -0.42 };

/** The rest nearest a turn: face on, either face. */
const settle = (y: number) => Math.round((y - POISE.y) / Math.PI) * Math.PI + POISE.y;

/** The light on its face at rest, which is its own colour. Every other face has more than that, or less. */
const BASE = dot(turned([0, 0, 1], POISE.x, POISE.y), LIGHT);

/** How far a drag turns it, in radians to the pixel: about the upright, and about the level. */
const SPIN = 0.012;
const TIP = 0.006;

const within = (v: number, low: number, top: number) => Math.max(low, Math.min(top, v));

function Pill({
  label,
  name = label,
  tint = BLUE,
  long = 3,
  nudge = 0,
  onPress,
}: {
  /** What it says, on both faces. */
  label: string;
  /** What it is called, where that is not what it says just now. */
  name?: string;
  tint?: Tint;
  /** How many times as long as it is tall. */
  long?: number;
  /** Counted up from outside, each count gives it a turn. */
  nudge?: number;
  onPress?: () => void;
}) {
  /** The room it has, which is where the page stood it (brandmaker.css). It floats in the middle of that. */
  const room = useRef<HTMLSpanElement>(null);
  const [size, setSize] = useState<P2>([0, 0]);
  /** How it is turned as it is drawn: about the level, and about the upright. */
  const [pose, setPose] = useState(POISE);
  /** The same as it moves: where it is, how fast it is turning, where it is to come to rest and how quickly, and how far the pointer leans it. */
  const at = useRef({ x: POISE.x, y: POISE.y, v: 0, to: POISE.y, quick: 9, leanX: 0, leanY: 0 });
  /** A press that is held: where it began, how the pill stood then, where the pointer last was and when, and whether it has become a drag. */
  const held = useRef<{ x: number; y: number; fromX: number; fromY: number; lastX: number; lastT: number; drag: boolean } | null>(null);
  const dragged = useRef(false);
  const frame = useRef(0);

  useEffect(() => {
    const el = room.current;
    if (!el) return;
    const measure = () => setSize([el.clientWidth, el.clientHeight]);
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    measure();
    return () => {
      watch.disconnect();
      cancelAnimationFrame(frame.current);
    };
  }, []);

  /** It goes to its rest on a spring, damped so that it does not go past by much, and then stops asking for frames. */
  const run = useCallback(() => {
    if (frame.current) return;
    let last = performance.now();
    const step = (time: number) => {
      const dt = Math.min(0.034, (time - last) / 1000);
      last = time;
      const now = at.current;
      if (held.current) {
        frame.current = 0;
        return;
      }
      const [toX, toY] = [POISE.x + now.leanX, now.to + now.leanY];
      now.v += (-now.quick * now.quick * (now.y - toY) - 1.7 * now.quick * now.v) * dt;
      now.y += now.v * dt;
      now.x += (toX - now.x) * (1 - Math.exp(-dt / 0.09));
      const there = Math.abs(now.v) < 0.004 && Math.abs(now.y - toY) < 0.002 && Math.abs(now.x - toX) < 0.002;
      if (there) [now.x, now.y, now.v] = [toX, toY, 0];
      setPose({ x: now.x, y: now.y });
      frame.current = there ? 0 : requestAnimationFrame(step);
    };
    frame.current = requestAnimationFrame(step);
  }, []);

  /** It is sent to a rest, and takes longer over a long way round than over a short one. */
  const send = useCallback(
    (to: number) => {
      const now = at.current;
      now.to = to;
      now.quick = within(9 / (1 + Math.abs(to - now.y) / 5), 3.6, 9);
      if (calm()) {
        [now.y, now.v] = [to, 0];
        setPose({ x: now.x, y: now.y });
        return;
      }
      run();
    },
    [run]
  );

  // Turned from outside: something was pasted, say.
  useEffect(() => {
    if (nudge) send(at.current.to + 2 * Math.PI);
  }, [nudge, send]);

  const [w, h] = size;
  // Half its length: most of its room's width, and no more of the height than leaves it room to float in.
  const a = Math.min(w * 0.4, (h / 3.5) * long);
  const b = a / long;
  const t = THICK * b;

  // The solid as rings, from the edge of its back face round to the edge of its front.
  const rings = useMemo(() => {
    if (!(a > 0)) return [];
    return Array.from({ length: EDGE + 1 }, (_, i) => {
      const round = -Math.PI / 2 + (i * Math.PI) / EDGE;
      const d = t * (1 - Math.cos(round));
      return pill(a - d, b - d).map(([x, y]): P3 => [x, y, t * Math.sin(round)]);
    });
  }, [a, b, t]);
  const spun = rings.map((ring) => ring.map((pt) => turned(pt, pose.x, pose.y)));

  // Its edge, a small face at a time: those that are turned to the eye, each with the light it has.
  const edge: { pts: string; fill: string }[] = [];
  for (let i = 0; i + 1 < spun.length; i++) {
    const [low, high] = [spun[i], spun[i + 1]];
    for (let j = 0; j < low.length; j++) {
      const k = (j + 1) % low.length;
      const quad = [low[j], low[k], high[k], high[j]];
      const mid: P3 = [(quad[0][0] + quad[2][0]) / 2, (quad[0][1] + quad[2][1]) / 2, (quad[0][2] + quad[2][2]) / 2];
      const [u, v] = [[quad[2][0] - quad[0][0], quad[2][1] - quad[0][1], quad[2][2] - quad[0][2]], [quad[3][0] - quad[1][0], quad[3][1] - quad[1][1], quad[3][2] - quad[1][2]]];
      const across: P3 = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      // It is round and whole, so the way out of any face is the way from its middle.
      const out = (dot(across, mid) < 0 ? -1 : 1) / (Math.hypot(across[0], across[1], across[2]) || 1);
      const n: P3 = [across[0] * out, across[1] * out, across[2] * out];
      if (seen(n, mid)) edge.push({ pts: flat(quad), fill: tone(tint, dot(n, LIGHT) - BASE) });
    }
  }

  // And the face that is turned to the eye, with the words lying on it and turned as it is.
  const face = (front: boolean) => {
    const side = front ? 1 : -1;
    const n = turned([0, 0, side], pose.x, pose.y);
    const mid = turned([0, 0, side * t], pose.x, pose.y);
    if (!rings.length || !seen(n, mid)) return null;
    const near = FAR / (FAR - mid[2]);
    const [ex, ey] = [turned([side, 0, 0], pose.x, pose.y), turned([0, 1, 0], pose.x, pose.y)];
    const lie = [ex[0] * near, ex[1] * near, ey[0] * near, ey[1] * near, ...cast(mid)].map((v) => v.toFixed(4)).join(" ");
    const fill = tone(tint, dot(n, LIGHT) - BASE);
    return (
      <g key={side}>
        <polygon points={flat(spun[front ? EDGE : 0])} fill={fill} stroke={fill} strokeWidth={0.7} strokeLinejoin="round" />
        {/* Edge on, the words are gone before the face is. */}
        <text transform={`matrix(${lie})`} textAnchor="middle" dy="0.35em" fontSize={b * 0.9} fill="#fff" opacity={within((n[2] - 0.1) / 0.3, 0, 1)}>
          {label}
        </text>
      </g>
    );
  };
  // What it casts on what is under it is as wide as it is seen to be.
  const reach = spun.length ? Math.max(...spun[EDGE / 2].map((pt) => Math.abs(cast(pt)[0]))) : 0;

  const lean = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const box = (room.current ?? event.currentTarget).getBoundingClientRect();
    at.current.leanY = within(((event.clientX - box.left) / box.width) * 2 - 1, -1, 1) * 0.3;
    at.current.leanX = -within(((event.clientY - box.top) / box.height) * 2 - 1, -1, 1) * 0.22;
    run();
  };
  const release = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const was = held.current;
    if (!was) return;
    held.current = null;
    const now = at.current;
    if (!was.drag) {
      run();
      return;
    }
    // Let go after a pause, it is not thrown.
    if (event.timeStamp - was.lastT > 90) now.v = 0;
    now.v = within(now.v, -40, 40);
    send(settle(now.y + now.v * 0.32));
  };

  return (
    <button
      type="button"
      className="bm-pill"
      aria-label={name}
      onPointerEnter={(event) => {
        if (event.pointerType === "mouse" && !held.current) lean(event);
      }}
      onPointerDown={(event) => {
        if (event.button) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        cancelAnimationFrame(frame.current);
        frame.current = 0;
        const now = at.current;
        [now.v, now.leanX, now.leanY] = [0, 0, 0];
        held.current = { x: event.clientX, y: event.clientY, fromX: now.x, fromY: now.y, lastX: event.clientX, lastT: event.timeStamp, drag: false };
        dragged.current = false;
      }}
      onPointerMove={(event) => {
        const was = held.current;
        if (!was) {
          if (event.pointerType === "mouse") lean(event);
          return;
        }
        const [dx, dy] = [event.clientX - was.x, event.clientY - was.y];
        if (!was.drag && Math.hypot(dx, dy) < 5) return;
        was.drag = dragged.current = true;
        const now = at.current;
        const dt = Math.max(1, event.timeStamp - was.lastT) / 1000;
        now.v = now.v * 0.5 + (((event.clientX - was.lastX) * SPIN) / dt) * 0.5;
        [was.lastX, was.lastT] = [event.clientX, event.timeStamp];
        [now.x, now.y] = [within(was.fromX - dy * TIP, -0.9, 0.9), was.fromY + dx * SPIN];
        setPose({ x: now.x, y: now.y });
      }}
      onPointerUp={release}
      onPointerCancel={release}
      onPointerLeave={() => {
        if (held.current) return;
        [at.current.leanX, at.current.leanY] = [0, 0];
        run();
      }}
      onClick={(event) => {
        // The end of a drag is not a press.
        if (dragged.current) {
          dragged.current = false;
          return;
        }
        const box = event.currentTarget.getBoundingClientRect();
        // One whole turn, toward the side that was pressed.
        send(at.current.to + (event.detail && event.clientX < box.left + box.width / 2 ? -1 : 1) * 2 * Math.PI);
        onPress?.();
      }}
    >
      <span ref={room} className="bm-pill-in">
        {a > 0 ? (
          <svg viewBox={`${-w / 2} ${-h / 2 + b * 0.3} ${w} ${h}`} style={{ "--bm-bob": `${(b * 0.07).toFixed(2)}px` } as CSSProperties} aria-hidden="true" focusable="false">
            <ellipse className="bm-pill-cast" cx={0} cy={b * 1.72} rx={reach * 0.94} ry={b * 0.2} fill="url(#bm-drop)" />
            <g className="bm-pill-float">
              {edge.map((one, i) => (
                <polygon key={i} points={one.pts} fill={one.fill} stroke={one.fill} strokeWidth={0.7} strokeLinejoin="round" />
              ))}
              {face(false)}
              {face(true)}
            </g>
          </svg>
        ) : null}
      </span>
    </button>
  );
}

/* ── Pages ────────────────────────────────────────────────────────────── */

/** Which child of a thing that scrolls is in view: the one the scroll is nearest the start of, or the last, once there is no further to go. */
function nearest(el: HTMLElement) {
  const kids = [...el.children] as HTMLElement[];
  const flat = el.scrollWidth - el.clientWidth >= el.scrollHeight - el.clientHeight;
  const [pos, max] = flat ? [el.scrollLeft, el.scrollWidth - el.clientWidth] : [el.scrollTop, el.scrollHeight - el.clientHeight];
  if (max <= 0) return 0;
  if (pos >= max - 1) return kids.length - 1;
  const off = (kid: HTMLElement) => Math.abs((flat ? kid.offsetLeft : kid.offsetTop) - pos);
  return kids.reduce((best, kid, n) => (off(kid) < off(kids[best]) ? n : best), 0);
}

/** Whether whoever is looking has asked for less movement. */
const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * A row of pages that the browser itself scrolls, and brings to rest on one
 * (brandmaker.css): which page is in view, and a way to ask for another. A
 * page that is asked for counts as in view at once, though the slide to it
 * takes a moment.
 */
function usePages(count: number, first = 0) {
  const ref = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState(first);
  const now = useRef(at);
  now.current = at;
  /** The page a slide is on its way to, and when to stop believing it. */
  const aim = useRef<{ n: number; until: number } | null>(null);

  const go = useCallback(
    (to: number, glide = true) => {
      const n = Math.max(0, Math.min(count - 1, to));
      const el = ref.current;
      const kid = el?.children[n] as HTMLElement | undefined;
      if (!el || !kid) return;
      // As far as it can go: the last page comes to rest short of its own start, where the one before shows beside it.
      const [left, top] = [Math.min(kid.offsetLeft, el.scrollWidth - el.clientWidth), Math.min(kid.offsetTop, el.scrollHeight - el.clientHeight)];
      const there = Math.abs(el.scrollLeft - left) < 1 && Math.abs(el.scrollTop - top) < 1;
      const slide = glide && !there && !calm();
      aim.current = slide ? { n, until: performance.now() + 1200 } : null;
      // Known at once, and not only when the page is next drawn: what puts the page in view again (below) may be asked first.
      now.current = n;
      setAt(n);
      if (!there) el.scrollTo({ left, top, behavior: slide ? "smooth" : "auto" });
    },
    [count]
  );

  /** One on, or one back, and no further than the ends. */
  const step = useCallback((way: number) => go(now.current + way), [go]);

  const onScroll = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    const n = nearest(el);
    const want = aim.current;
    if (want) {
      if (n !== want.n && performance.now() < want.until) return;
      aim.current = null;
    }
    setAt(n);
  }, []);

  // A page is sized by the window. When that changes, and when the page is first drawn, the one in view is put in view.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const watch = new ResizeObserver(() => {
      const kid = el.children[now.current] as HTMLElement | undefined;
      if (kid && !aim.current) el.scrollTo({ left: kid.offsetLeft, top: kid.offsetTop, behavior: "auto" });
    });
    watch.observe(el);
    return () => watch.disconnect();
  }, []);

  return { ref, at, go, step, onScroll };
}

/* ── Turning ──────────────────────────────────────────────────────────── */

/** Which slide of the brand is in view, the way it was last turned (on, or back), and how many turns there have been. */
type Turned = { on: number; way: 1 | -1; n: number };

/** What a place has in it: a brand, on one of its slides, and a name for the pair that changes only when what is seen there would. */
type Held = { who: Brand; set: number; id: string };

/**
 * A place in the grid. It is told whose turn it is there, and draws two
 * boxes: that one, and the one that has just left. Turned on, the new one
 * comes up from below as the old one goes off above, as the next thing down
 * a page would; turned back, the other way. It is the same from the last
 * slide of one brand to the first of the next as from any slide to the
 * one after it, which is how one key goes through them all.
 *
 * Only a turn moves anything. A place a turn leaves as it was (the picture's,
 * from one slide of its brand to the next) stays where it is; and a brand
 * put on any other way, by the pointer on the dock, is drawn where the last
 * one stood. A box that is coming is first put where it comes from, unseen,
 * and only then asked to come (brandmaker.css). Only the one in view takes
 * the pointer and the keyboard.
 */
function Cell({ at, turned, who, set, id, draw }: Held & { at: string; turned: Turned; draw: (who: Brand, set: number) => ReactNode }) {
  const el = useRef<HTMLDivElement>(null);
  /** What was here when the page was last drawn: it is what leaves. */
  const last = useRef<Held>({ who, set, id });
  /** The turn this stands at; the box in view and the one leaving, each by a number of its own; the highest number given out; and whether the one in view has been asked to come yet. */
  const [now, setNow] = useState<{ n: number; id: string; key: number; top: number; was: (Held & { key: number }) | null; way: 1 | -1; put: boolean }>(() => ({
    n: turned.n,
    id,
    key: 0,
    top: 0,
    was: null,
    way: turned.way,
    put: true,
  }));
  if (now.n !== turned.n || now.id !== id) {
    if (now.id === id) setNow({ ...now, n: turned.n });
    else if (now.n === turned.n) setNow({ ...now, id, was: null, put: true });
    else {
      // One that has only just left by the way it is now to come back is there already, or on its way, and is turned round where it is.
      const back = now.put && now.was?.id === id && now.way !== turned.way ? now.was : null;
      setNow({ n: turned.n, id, key: back ? back.key : now.top + 1, top: back ? now.top : now.top + 1, was: { ...last.current, key: now.key }, way: turned.way, put: !!back });
    }
  }
  useLayoutEffect(() => {
    last.current = { who, set, id };
  });
  useLayoutEffect(() => {
    if (now.put) return;
    // It has to have been where it comes from before it is asked to come.
    el.current?.getBoundingClientRect();
    setNow((was) => (was.put ? was : { ...was, put: true }));
  }, [now]);
  const [coming, going] = now.way > 0 ? (["down", "up"] as const) : (["up", "down"] as const);
  const here = (
    <div key={now.key} className="bm-leaf" data-away={now.put ? undefined : coming} data-put={now.put ? undefined : ""}>
      {draw(who, set)}
    </div>
  );
  const gone = now.was ? (
    <div key={now.was.key} className="bm-leaf" data-away={now.put ? going : undefined} inert>
      {draw(now.was.who, now.was.set)}
    </div>
  ) : null;
  // Always in the order they were made, so that neither is ever taken out of the page and put back, which would stop it where it was.
  const older = !!now.was && now.was.key < now.key;
  return (
    <div className="bm-cell" data-cell={at} ref={el}>
      {older ? gone : here}
      {older ? here : gone}
    </div>
  );
}

/** An arrow, pointing on. */
const ARROW = "M 21 50 H 69 M 48 27 L 71 50 L 48 73";

/**
 * The two arrows, at the end of the row of brands: up for what came before,
 * down for what comes next. There is always somewhere to go.
 */
function Stepper({ turned, turn }: { turned: Turned; turn: (way: number) => void }) {
  const back = useRef<HTMLButtonElement>(null);
  const on = useRef<HTMLButtonElement>(null);
  // However the page was turned, by a key, the wheel or the arrow itself, the arrow for that way is seen to give.
  useEffect(() => {
    if (!turned.n || calm()) return;
    (turned.way > 0 ? on : back).current?.animate([{ scale: "0.86" }, { scale: "1" }], { duration: 260, easing: "cubic-bezier(0.3, 0.75, 0.15, 1)" });
  }, [turned]);
  const step = (way: 1 | -1) => (
    <button ref={way < 0 ? back : on} type="button" className="bm-step" data-way={way < 0 ? "back" : "on"} aria-label={way < 0 ? "Back" : "Next"} onClick={() => turn(way)}>
      <svg viewBox="0 0 100 100" aria-hidden="true" focusable="false">
        <path d={ARROW} />
      </svg>
    </button>
  );
  return (
    <div className="bm-stepper" role="group" aria-label="Turn">
      {step(-1)}
      {step(1)}
    </div>
  );
}

/* ── The page ─────────────────────────────────────────────────────────── */

const known = (id: string) => BRANDS.some((brand) => brand.id === id);

/** A picture of the page as it stands: the browser is asked to show this tab, one frame of that is taken, and the showing is stopped. */
async function snap(): Promise<Blob> {
  // Asked for at the page's own size, dot for dot: left to itself a browser may hand over something smaller.
  const [wide, tall] = [Math.round(window.innerWidth * window.devicePixelRatio), Math.round(window.innerHeight * window.devicePixelRatio)];
  const stream = await navigator.mediaDevices.getDisplayMedia({
    video: { displaySurface: "browser", width: { ideal: wide }, height: { ideal: tall } },
    audio: false,
    preferCurrentTab: true,
    selfBrowserSurface: "include",
  } as DisplayMediaStreamOptions);
  try {
    const video = document.createElement("video");
    video.muted = true;
    video.playsInline = true;
    video.srcObject = stream;
    await video.play();
    // The browser's own question has to be off the page, and a whole frame in.
    await new Promise((done) => window.setTimeout(done, 400));
    const canvas = document.createElement("canvas");
    [canvas.width, canvas.height] = [video.videoWidth, video.videoHeight];
    canvas.getContext("2d")!.drawImage(video, 0, 0);
    return await new Promise<Blob>((done, fail) => canvas.toBlob((blob) => (blob ? done(blob) : fail(new Error("No picture"))), "image/png"));
  } finally {
    stream.getTracks().forEach((track) => track.stop());
  }
}

/**
 * Share Screen: a block over the arrows, as they are. Pressed, it copies a
 * picture of the whole page to the clipboard, and says so. It is only there
 * where a browser can do both halves of that.
 */
function Share() {
  const [can, setCan] = useState(false);
  const [said, setSaid] = useState("");
  const wait = useRef(0);
  useEffect(() => {
    setCan(!!navigator.mediaDevices?.getDisplayMedia && typeof ClipboardItem !== "undefined" && !!navigator.clipboard?.write);
    return () => window.clearTimeout(wait.current);
  }, []);
  if (!can) return null;
  const go = async () => {
    try {
      // Handed over as a promise, so that it is still this press that is writing when the picture comes.
      await navigator.clipboard.write([new ClipboardItem({ "image/png": snap() })]);
      setSaid("Copied");
    } catch {
      setSaid("Not copied");
    }
    window.clearTimeout(wait.current);
    wait.current = window.setTimeout(() => setSaid(""), 1800);
  };
  return (
    <button type="button" className="bm-share" aria-label="Share Screen: copy a picture of this page" onClick={go}>
      <span aria-live="polite">{said || "Share Screen"}</span>
    </button>
  );
}

/** Whether this is beside the dev server, where a pasted symbol can be kept for good. */
const DEV = process.env.NODE_ENV === "development";

/** The brand the page opens on: the first there is. */
const FIRST = BRANDS[0].id;

/** How many brands stand in the dock at a time. */
const PER = 6;

/** The dock's pages: every brand, that many at a time, in the order they are listed, which is what has shipped and then the store. */
const PAGES: readonly (readonly Brand[])[] = Array.from({ length: Math.ceil(BRANDS.length / PER) }, (_, n) => BRANDS.slice(n * PER, (n + 1) * PER));
const pageOf = (id: string) => Math.max(0, PAGES.findIndex((page) => page.some((brand) => brand.id === id)));

/** How much of the pattern its box shows down its length. It is a wall of it, and a texture: its marks are a fraction of the logo's size. */
const WALL = 2000;

/** A brand has three slides, and after the last comes the first of the next brand. */
const SETS = 3;

/**
 * The boxes do not all keep the same time. This is which of its states each
 * place is in on each of a brand's slides: the two small ones over the logo
 * change with every slide; so does the place down the right, which is the
 * palette twice and then the results; the logo and the name under it
 * change once, late. The picture on the left is in none of
 * these: it stays for as long as the brand does.
 */
const PACE = {
  top: [0, 1, 2],
  cor: [0, 1, 2],
  pal: [0, 1, 2],
  log: [0, 0, 1],
  sal: [0, 1, 1],
} as const;

export default function Brandmaker() {
  /** The brand that is on, and the one the pointer is on for as long as it is there. */
  const [id, setId] = useState(FIRST);
  const [seen, setSeen] = useState<string | null>(null);
  const now = seen ?? id;
  /** The brands that have been changed here, as they now stand. Kept only as long as the page is. */
  const [changed, setChanged] = useState<Record<string, Brand>>({});
  const all = useMemo(() => BRANDS.map((brand) => changed[brand.id] ?? brand), [changed]);
  const brand = all.find((one) => one.id === now) ?? all[0];
  const settled = useRef(false);

  /** The slide that is in view, and the pages of brands in the dock. */
  const fig = useRef<HTMLDivElement>(null);
  const [turned, setTurned] = useState<Turned>({ on: 0, way: 1, n: 0 });
  const rail = usePages(PAGES.length, pageOf(FIRST));

  /** Where things stand, for what is asked from outside a render: a key, a wheel, a link. `id` is the brand that is kept, and `brand` the one in view. */
  const here = useRef({ id, brand: brand.id, on: turned.on });
  here.current = { id, brand: brand.id, on: turned.on };

  /**
   * One on, or one back. Within a brand that is its next slide. Past its
   * last slide it is the first of the next brand along the row, and before
   * its first it is the last of the one before; and round, from the last
   * brand to the first.
   */
  const turn = useCallback((way: number) => {
    const step = way < 0 ? -1 : 1;
    const at = here.current;
    const to = at.on + step;
    if (to >= 0 && to < SETS) {
      here.current = { ...at, on: to };
      setTurned((was) => ({ on: to, way: step, n: was.n + 1 }));
      return;
    }
    const from = BRANDS.findIndex((one) => one.id === at.brand);
    const next = BRANDS[(from + step + BRANDS.length) % BRANDS.length].id;
    const on = step > 0 ? 0 : SETS - 1;
    here.current = { id: next, brand: next, on };
    setSeen(null);
    setId(next);
    setTurned((was) => ({ on, way: step, n: was.n + 1 }));
  }, []);

  /** Where there is no room to hold the page still, the boxes go down it in one column and nothing is turned (brandmaker.css). */
  const [stack, setStack] = useState(false);
  const stacked = useRef(stack);
  stacked.current = stack;
  useEffect(() => {
    const narrow = window.matchMedia("(max-width: 640px)");
    const say = () => setStack(narrow.matches);
    say();
    narrow.addEventListener("change", say);
    return () => narrow.removeEventListener("change", say);
  }, []);

  // Every mark reads its own few colours from here, and here they are read from its brand's palette.
  const colours = useMemo(() => {
    const set: Record<string, string> = {};
    for (const b of all) b.marks.forEach((mark, i) => b.binds[i].forEach((n, k) => (set[`--bm-${mark}-k${k}`] = hexAt(b, n))));
    return set as CSSProperties;
  }, [all]);

  const whose = brand.id;
  const change = useCallback(
    (to: (was: Brand) => Brand) => setChanged((all) => ({ ...all, [whose]: to(all[whose] ?? BRANDS.find((b) => b.id === whose)!) })),
    [whose]
  );
  const wear = useCallback((part: Part, to: Partial<Wear>) => change((was) => ({ ...was, wear: { ...was.wear, [part]: { ...was.wear[part], ...to } } })), [change]);
  const pace = (to: Partial<Rhythm>) => change((was) => ({ ...was, rhythm: { ...was.rhythm, ...to } }));
  const bars = (which: "chart" | "chart2", to: Partial<Bars>) => change((was) => ({ ...was, [which]: { ...was[which], ...to } }));
  // A colour that has been changed is no longer the colour it was named for, so it goes by its number until it is that colour again.
  const tint = useCallback(
    (n: number, hex: string) => {
      const was = BRANDS.find((b) => b.id === whose)!.palette[n];
      change((now) => ({ ...now, palette: now.palette.map((token, i) => (i === n ? { hex, name: was.hex === hex ? was.name : undefined } : token)) }));
    },
    [change, whose]
  );
  /** A brand is put back as it was: its colours, what wears them, and its symbol, if one was pasted over it. */
  const undo = useCallback((who: string) => {
    const was = BRANDS.find((b) => b.id === who);
    if (was) drop(was.marks[0]);
    setChanged((all) => {
      const rest = { ...all };
      delete rest[who];
      return rest;
    });
  }, []);

  /* A symbol pasted in (paste.ts). It is the symbol of the brand in view from then on, on everything; and a brand it was pasted over counts as changed, which is what draws it again and what offers to undo it. */
  const touch = useCallback((who: readonly string[]) => {
    setChanged((all) => {
      const next = { ...all };
      for (const b of BRANDS) if (who.includes(b.id)) next[b.id] = { ...(next[b.id] ?? b) };
      return next;
    });
  }, []);
  // What was pasted here on another day is here again before the page is first seen.
  useLayoutEffect(() => {
    const marks = restore();
    if (marks.length) touch(BRANDS.filter((b) => marks.includes(b.marks[0])).map((b) => b.id));
  }, [touch]);
  /** How many have been pasted from somewhere other than the button, which turns for each; and what the button says for a moment when there was nothing to take. */
  const [pastes, setPastes] = useState(0);
  const [none, setNone] = useState(false);
  const noneFor = useRef(0);
  const take = useCallback(
    (text: string, turn: boolean) => {
      const who = BRANDS.find((b) => b.id === here.current.brand) ?? BRANDS[0];
      if (!looksDrawn(text) || !put(who.marks[0], text)) {
        setNone(true);
        window.clearTimeout(noneFor.current);
        noneFor.current = window.setTimeout(() => setNone(false), 1800);
        return;
      }
      setNone(false);
      touch([who.id]);
      if (turn) setPastes((n) => n + 1);
    },
    [touch]
  );
  /** The button: whatever drawing was last copied, if the browser will say. */
  const fromClipboard = useCallback(async () => {
    let text = "";
    try {
      if (navigator.clipboard?.read) {
        for (const item of await navigator.clipboard.read()) {
          for (const type of ["image/svg+xml", "text/plain", "text/html"]) {
            if (text || !item.types.includes(type)) continue;
            const got = await (await item.getType(type)).text();
            if (looksDrawn(got)) text = got;
          }
        }
      } else if (navigator.clipboard?.readText) text = await navigator.clipboard.readText();
    } catch {
      // Not allowed to look: the keyboard's own paste still works.
    }
    take(text, false);
  }, [take]);
  // And the page itself: a paste anywhere but in a field, and a file dropped anywhere.
  useEffect(() => {
    const typing = (target: EventTarget | null) => target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));
    const isSvg = (file: File) => file.type === "image/svg+xml" || /\.svg$/i.test(file.name);
    const onPaste = (event: ClipboardEvent) => {
      const data = event.clipboardData;
      if (!data || typing(event.target)) return;
      const file = [...data.files].find(isSvg);
      const text = data.getData("image/svg+xml") || data.getData("text/plain") || data.getData("text/html");
      if (!file && !looksDrawn(text)) return;
      event.preventDefault();
      if (file) void file.text().then((read) => take(read, true));
      else take(text, true);
    };
    const onOver = (event: DragEvent) => {
      if (event.dataTransfer?.types.includes("Files")) event.preventDefault();
    };
    const onDrop = (event: DragEvent) => {
      const file = [...(event.dataTransfer?.files ?? [])].find(isSvg);
      if (!file) return;
      event.preventDefault();
      void file.text().then((read) => take(read, true));
    };
    document.addEventListener("paste", onPaste);
    window.addEventListener("dragover", onOver);
    window.addEventListener("drop", onDrop);
    return () => {
      document.removeEventListener("paste", onPaste);
      window.removeEventListener("dragover", onOver);
      window.removeEventListener("drop", onDrop);
      window.clearTimeout(noneFor.current);
    };
  }, [take]);

  /* Beside the dev server, a pasted symbol can be kept for good: it is written over the brand's own file, and the page's marks are made again (app/api/brandmaker/mark). */
  const [keeping, setKeeping] = useState<{ who: string; said: string } | null>(null);
  const keepMark = useCallback(
    async (who: Brand) => {
      const mark = who.marks[0];
      const over = pastedOver(mark);
      if (!over) return;
      setKeeping({ who: who.id, said: "Keeping" });
      try {
        const res = await fetch("/api/brandmaker/mark", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ mark, svg: over.raw }) });
        if (!res.ok) throw new Error("It failed");
        setKeeping({ who: who.id, said: "Kept" });
        // The page takes the new file up by itself, and then what was pasted has done its work.
        window.setTimeout(() => {
          drop(mark);
          // Drawn again; and a brand with nothing else changed is as it was, with nothing left to undo.
          setChanged((all) => {
            const next = { ...all };
            const now = next[who.id];
            if (now && (Object.keys(who) as (keyof Brand)[]).every((k) => now[k] === who[k])) delete next[who.id];
            else next[who.id] = { ...(now ?? who) };
            return next;
          });
          setKeeping(null);
        }, 2500);
      } catch {
        setKeeping({ who: who.id, said: "Not kept" });
        window.setTimeout(() => setKeeping(null), 2500);
      }
    },
    []
  );
  const acts = (who: Brand) =>
    changed[who.id] ? (
      <>
        <button type="button" className="bm-act" onClick={() => undo(who.id)}>
          Reset
        </button>
        {DEV && pastedOver(who.marks[0]) ? (
          <button type="button" className="bm-act" disabled={!!keeping} onClick={() => keepMark(who)}>
            {keeping?.who === who.id ? keeping.said : "Keep"}
          </button>
        ) : null}
      </>
    ) : null;

  /** A brand is put on, and kept. */
  const keep = useCallback((to: string) => {
    setSeen(to);
    setId(to);
  }, []);

  // A page opened at a brand opens with the dock already at it: the dock slides only once it has been drawn there.
  const [live, setLive] = useState(false);
  const lively = useRef(live);
  lively.current = live;
  useEffect(() => {
    let next = 0;
    const first = requestAnimationFrame(() => (next = requestAnimationFrame(() => setLive(true))));
    return () => {
      cancelAnimationFrame(first);
      cancelAnimationFrame(next);
    };
  }, []);

  // An icon can be asked for by address (#zora), by any link that names one, and by the arrow keys.
  useEffect(() => {
    const byHash = () => {
      const asked = decodeURIComponent(window.location.hash.slice(1));
      if (known(asked)) setId(asked);
    };
    const byLink = (event: globalThis.MouseEvent) => {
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
      // Up and down turn the page, as a wheel does; where the page itself scrolls, they are its own.
      const page = ({ ArrowDown: 1, PageDown: 1, ArrowUp: -1, PageUp: -1 } as Record<string, number>)[event.key];
      if (page) {
        if (stacked.current) return;
        event.preventDefault();
        // One turn to a press: it goes round for ever, and a key held down would spin it.
        if (!event.repeat) turn(page);
        return;
      }
      // Left and right go along the dock, a brand at a time, and round.
      const way = ({ ArrowRight: 1, ArrowLeft: -1 } as Record<string, number>)[event.key];
      if (!way) return;
      event.preventDefault();
      setSeen(null);
      const from = BRANDS.findIndex((one) => one.id === here.current.id);
      setId(BRANDS[(from + way + BRANDS.length) % BRANDS.length].id);
    };
    // An address changed by hand is news to the app's router, which would otherwise write the one it remembers back over it. Saying it again tells it.
    const hashed = () => {
      window.history.replaceState(null, "", window.location.href);
      byHash();
    };
    byHash();
    // Opened at a brand, the dock is put at that brand's page at once, and not slid there once the page has come to life.
    const opened = decodeURIComponent(window.location.hash.slice(1));
    if (known(opened)) rail.go(pageOf(opened), false);
    window.addEventListener("hashchange", hashed);
    document.addEventListener("click", byLink);
    window.addEventListener("keydown", byKey);
    return () => {
      window.removeEventListener("hashchange", hashed);
      document.removeEventListener("click", byLink);
      window.removeEventListener("keydown", byKey);
    };
  }, [turn]);

  // The address says which icon is on, and so does whatever link names it.
  const { go: show } = rail;
  useEffect(() => {
    document.querySelectorAll<HTMLAnchorElement>("a[data-brand]").forEach((link) => {
      if (link.dataset.brand === id) link.setAttribute("aria-current", "true");
      else link.removeAttribute("aria-current");
    });
    // The dock turns to the page it is on; and moved by the keys from one of the dock, the dock's own place moves with it.
    show(pageOf(id), lively.current);
    const tile = document.querySelector<HTMLElement>(`.bm-tile[data-brand="${id}"]`);
    const held = document.activeElement;
    if (tile && held instanceof HTMLElement && held !== tile && held.classList.contains("bm-tile")) tile.focus({ preventScroll: true });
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
  }, [id, show]);

  // A wheel or a swipe turns: the dock's pages where the pointer is on the dock, and the page anywhere else.
  // The page goes on turning for as long as the roll goes on, a turn to so much of it, so that one long roll runs through slide after slide and brand after brand, and slows as the roll dies away. The dock's pages take one turn to a push.
  const { step: flip } = rail;
  useEffect(() => {
    const el = fig.current;
    if (!el) return;
    /** How far a roll has to go on for another turn once it is turning, how far for its first, the least time between two turns, and how long a wheel is still before the next thing it does is a new roll. */
    const MORE = 170;
    const START = 4;
    const GAP = 95;
    const STILL = 150;
    let rest = 0;
    // The page: what has been rolled since the last turn, which way, whether this roll has turned yet, and when it last did.
    let rolled = 0;
    let way = 0;
    let rolling = false;
    let when = -1e9;
    // The dock: whether this push has been used, and how hard it last was.
    let spent = false;
    let last = 0;
    let then = 0;
    const onWheel = (event: WheelEvent) => {
      // Pinched, it is a zoom; and where the page itself scrolls, the wheel is its own.
      if (event.ctrlKey || stacked.current) return;
      const target = event.target instanceof Element ? event.target : null;
      const sideways = Math.abs(event.deltaX) > Math.abs(event.deltaY);
      // Sideways, over the brands, is the browser's own to do, and it does it better.
      const own = target?.closest<HTMLElement>(".bm-rail");
      if (sideways && own && own.scrollWidth > own.clientWidth + 1) return;
      event.preventDefault();
      window.clearTimeout(rest);
      rest = window.setTimeout(() => {
        spent = false;
        rolling = false;
        rolled = 0;
      }, STILL);
      // A wheel that counts in lines or in pages is put into the same measure as one that counts in points.
      const by = (sideways ? event.deltaX : event.deltaY) * (event.deltaMode === 1 ? 40 : event.deltaMode === 2 ? 800 : 1);
      const size = Math.abs(by);
      if (target?.closest(".bm-dock")) {
        // A roll only ever dies away, so one that is suddenly stronger is a second push.
        const again = spent && size > last * 2 + 12 && event.timeStamp - then > 260;
        last = size;
        if ((spent && !again) || size < 4) return;
        spent = true;
        then = event.timeStamp;
        flip(by > 0 ? 1 : -1);
        return;
      }
      if (!size) return;
      const to = by > 0 ? 1 : -1;
      // Turned round, it starts again.
      if (to !== way) {
        way = to;
        rolled = 0;
        rolling = false;
      }
      // What is rolled faster than the page can turn is not saved up to be turned after the roll has stopped.
      rolled = Math.min(rolled + size, MORE * 2);
      const need = rolling ? MORE : START;
      if (rolled < need || event.timeStamp - when < GAP) return;
      rolled -= need;
      rolling = true;
      when = event.timeStamp;
      turn(to);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      el.removeEventListener("wheel", onWheel);
      window.clearTimeout(rest);
    };
  }, [flip, turn]);

  /* Each thing in its box, for whichever brand it is asked for, in its first set of colours or, asked again, in its second. */
  const wall = (who: Brand, span = WALL) => {
    const worn = who.wear.pattern;
    return (
      <Box
        at="pat"
        label="Pattern"
        ground={under(who, worn)}
        fill={sheet(who, worn.ground)}
        controls={
          <>
            <Picks brand={who} part="pattern" wear={wear} />
            <Slide label="Size" min={36} max={420} step={1} value={who.rhythm.size} set={(size) => pace({ size })} />
            <Slide label="Space" min={0} max={2} step={0.01} value={who.rhythm.gap} set={(gap) => pace({ gap })} />
            <Slide label="Angle" min={-90} max={90} step={1} value={who.rhythm.angle} set={(angle) => pace({ angle })} />
          </>
        }
      >
        <Repeat brand={who} part="pattern" label={`Pattern, ${who.name}`} span={span} />
      </Box>
    );
  };
  /* The pattern in a small box: five marks or so across. */
  const field = (who: Brand) => wall(who, 1000);
  const shirt = (who: Brand, again?: boolean) => {
    const part = again ? "shirt2" : "shirt";
    return (
      <Box at="shi" label="Shirt" ground={FLOOR} controls={<Picks brand={who} part={part} wear={wear} />}>
        <Shirt brand={who} part={part} />
      </Box>
    );
  };
  const phone = (who: Brand, again?: boolean) => {
    const part = again ? "phone2" : "phone";
    return (
      <Box at="pho" label="Phone" ground={FLOOR} controls={<Picks brand={who} part={part} wear={wear} />}>
        <Phone brand={who} part={part} />
      </Box>
    );
  };
  const profile = (who: Brand, again?: boolean) => (
    <Box at="pro" label="Profile" ground="#ffffff">
      <Profile brand={who} again={again} />
    </Box>
  );
  const icon = (who: Brand, again?: boolean) => {
    const part = again ? "icon2" : "icon";
    const [above, below] = behind(under(who, who.wear[part]));
    return (
      <Box at="ico" label="Icon" ground={mix(above, below, 0.7)} fill={`linear-gradient(${above}, ${below})`} controls={<Picks brand={who} part={part} wear={wear} />}>
        {/* The brand's photograph again, by itself, behind the icon. */}
        <Picture key={who.id} id={who.id} name={who.name} says={who.says} ground="transparent" ink="#fff" colours={[]} tokens={[]} mark={null} screen={<></>} />
        <Icon brand={who} part={part} />
      </Box>
    );
  };
  const cover = (who: Brand, again?: boolean) => {
    const part = again ? "cover2" : "cover";
    const worn = who.wear[part];
    return (
      <Box at="cov" label="Deck, cover" ground={under(who, worn)} fill={sheet(who, worn.ground)} controls={<Picks brand={who} part={part} wear={wear} />}>
        <Cover brand={who} part={part} />
      </Box>
    );
  };
  const chart = (who: Brand, again?: boolean) => {
    const which = again ? "chart2" : "chart";
    const now = who[which];
    return (
      <Box
        at="cha"
        label="Deck, chart"
        ground={hexAt(who, now.ground)}
        controls={
          <>
            <Dots label="Ground" brand={who} on={[now.ground]} pick={(n) => bars(which, { ground: n })} />
            <Dots label="First" brand={who} on={[now.bars[0]]} pick={(n) => bars(which, { bars: [n, now.bars[1]] })} />
            <Dots label="Second" brand={who} on={[now.bars[1]]} pick={(n) => bars(which, { bars: [now.bars[0], n] })} />
          </>
        }
      >
        <Chart brand={who} chart={now} />
      </Box>
    );
  };
  const name = (who: Brand, again?: boolean) => {
    const part = again ? "name2" : "name";
    const worn = who.wear[part];
    return (
      <Box at="nam" label="Name" ground={under(who, worn)} fill={sheet(who, worn.ground)} controls={<Picks brand={who} part={part} wear={wear} />}>
        <Wordmark brand={who} part={part} />
      </Box>
    );
  };
  /* A photograph, with the brand's software standing over it in what the phone wears (brandmaker/pictures). */
  const scene = (who: Brand) => {
    const worn = who.wear.phone;
    return (
      <Box at="sce" label="Picture" ground={under(who, worn)}>
        <Picture
          key={who.id}
          id={who.id}
          name={who.name}
          says={who.says}
          ground={under(who, worn)}
          ink={hexAt(who, worn.on)}
          colours={who.palette.map((token) => token.hex)}
          tokens={who.palette.map((token) => (token.name ? `${token.name} ${token.hex}` : token.hex))}
          mark={<Mark brand={who} wear={worn} x={0} y={0} w={100} />}
          screen={
            <Screen
              name={who.name}
              says={who.says}
              ground={under(who, worn)}
              ink={hexAt(who, worn.on)}
              accent={accentOf(
                who.palette.map((token) => token.hex),
                under(who, worn),
                hexAt(who, worn.on)
              )}
              colours={who.palette.map((token) => token.hex)}
              mark={<Mark brand={who} wear={worn} x={0} y={0} w={100} />}
            />
          }
        />
      </Box>
    );
  };
  /* The symbol by itself: what every other box is a use of. */
  const logo = (who: Brand, again?: boolean) => {
    const part = again ? "logo2" : "logo";
    const worn = who.wear[part];
    return (
      <Box at="log" label="Logo" ground={under(who, worn)} fill={sheet(who, worn.ground)} controls={<Picks brand={who} part={part} wear={wear} />}>
        <Logo
          brand={who}
          part={part}
          acts={acts(who)}
          paste={
            <button type="button" className="bm-paste" onClick={fromClipboard}>
              {none ? "No SVG copied" : "Paste SVG"}
            </button>
          }
        />
      </Box>
    );
  };
  const palette = (who: Brand, bars?: boolean) => <Case brand={who} tint={tint} edited={!!changed[who.id]} bars={bars} />;
  /* The can, twice: the symbol large on it, in what the deck's cover wears, and the pattern all round it. */
  const can = (who: Brand) => (
    <Box at="can" label="Can" ground={FLOOR} controls={<Picks brand={who} part="cover" wear={wear} />}>
      <Tin brand={who} part="cover" />
    </Box>
  );
  const cans = (who: Brand) => (
    <Box
      at="cap"
      label="Can, pattern"
      ground={FLOOR}
      controls={
        <>
          <Picks brand={who} part="pattern" wear={wear} />
          <Slide label="Size" min={36} max={420} step={1} value={who.rhythm.size} set={(size) => pace({ size })} />
          <Slide label="Space" min={0} max={2} step={0.01} value={who.rhythm.gap} set={(gap) => pace({ gap })} />
        </>
      }
    >
      <Tin brand={who} part="pattern" />
    </Box>
  );
  /* Its copy, in the name's other colours: its own line where it has one, and the two quotes it was given. */
  const copy = (who: Brand) => {
    const worn = who.wear.name2;
    const lines = [...(who.copy ? [{ text: who.copy }] : []), ...who.quotes];
    return (
      <Box at="cpy" label="Copy" ground={under(who, worn)}>
        <Copy id={who.id} name={who.name} lines={lines} ground={under(who, worn)} ink={hexAt(who, worn.on)} />
      </Box>
    );
  };
  /* Its typefaces, in what the name wears. */
  const type = (who: Brand) => {
    const worn = who.wear.name;
    return (
      <Box at="typ" label="Typography" ground={under(who, worn)}>
        <Type id={who.id} name={who.line ?? who.lines?.join(" ") ?? who.name} says={who.says} ground={under(who, worn)} ink={hexAt(who, worn.on)} />
      </Box>
    );
  };
  /* The parts of its interface, in what the icon wears. */
  const details = (who: Brand) => {
    const worn = who.wear.icon;
    const [ground, ink] = [under(who, worn), hexAt(who, worn.on)];
    const accent = accentOf(
      who.palette.map((token) => token.hex),
      ground,
      ink
    );
    return (
      <Box at="ui" label="Interface" ground={ground}>
        <Details id={who.id} name={who.name} ground={ground} ink={ink} accent={accent} mark={<Mark brand={who} wear={worn} x={0} y={0} w={100} />} />
      </Box>
    );
  };
  /* What came of it, on the page itself; and for one of the store, what its buyer gets and the button that buys it. */
  const results = (who: Brand) => (
    <Results
      id={who.id}
      name={who.name}
      sale={who.sale}
      buy={who.sale ? <Pill label="Buy" onPress={() => window.open(buyAt(who.id), "_blank", "noopener")} /> : undefined}
    />
  );

  /* What each place has in each of its states (PACE says which state goes with which slide). */
  const places = {
    /* Down the left: the pattern, and under it, twice as tall, the brand's picture with its software. */
    wal: (who: Brand) => field(who),
    pat: (who: Brand) => scene(who),
    /* Over the logo: what it is worn on, what it is drunk from, and what it is set in. */
    top: (who: Brand, at: number) => [shirt, can, type][at](who),
    /* In the corner: the icon, then the parts of its interface, then the can again in its pattern. */
    cor: (who: Brand, at: number) => [icon, details, cans][at](who),
    /* The logo, and then the logo in its other colours. */
    log: (who: Brand, at: number) => logo(who, at === 1),
    /* Under the logo, the name, and then for two slides its copy. */
    sal: (who: Brand, at: number) => (at === 1 ? copy(who) : name(who)),
    /* The palette as a block, and then as bars; and last, in no box, what came of it. */
    pal: (who: Brand, at: number) => (at === 2 ? results(who) : palette(who, at === 1)),
  };
  /** A place's state on the slide in view, and a name for what is seen there, which changes only when that would. */
  const state = (place: keyof typeof PACE) => PACE[place][turned.on];
  const held = (place: keyof typeof PACE) => `${brand.id}/${state(place)}`;

  return (
    <div className="bm-fig" ref={fig} data-brand={brand.id} data-sale={brand.sale ? "" : undefined} style={colours}>
      <Sprite />

      {stack ? (
        // Down a phone nothing is turned: every thing is there once, in its first colours.
        <>
          {logo(brand)}
          {wall(brand)}
          {name(brand)}
          {copy(brand)}
          {palette(brand)}
          {scene(brand)}
          {icon(brand)}
          {shirt(brand)}
          {phone(brand)}
          {profile(brand)}
          {cover(brand)}
          {chart(brand)}
          {can(brand)}
          {cans(brand)}
          {type(brand)}
          {details(brand)}
          {results(brand)}
        </>
      ) : (
        // Six places, and each keeps its own time. The picture stays for as long as its brand does; the rest change on the slides PACE
        // gives them, and all of them from one brand to another.
        <>
          <Cell at="wal" turned={turned} who={brand} set={0} id={brand.id} draw={places.wal} />
          <Cell at="pat" turned={turned} who={brand} set={0} id={brand.id} draw={places.pat} />
          <Cell at="top" turned={turned} who={brand} set={state("top")} id={held("top")} draw={places.top} />
          <Cell at="cor" turned={turned} who={brand} set={state("cor")} id={held("cor")} draw={places.cor} />
          <Cell at="log" turned={turned} who={brand} set={state("log")} id={held("log")} draw={places.log} />
          <Cell at="sal" turned={turned} who={brand} set={state("sal")} id={held("sal")} draw={places.sal} />
          <Cell at="pal" turned={turned} who={brand} set={state("pal")} id={held("pal")} draw={places.pal} />
        </>
      )}

      {/* In no box, on the seam under the logo: on a brand of the store, the button that says it is for sale. On the last slide it is in the results, and buys. */}
      {brand.sale ? (
        <button
          type="button"
          className="bm-start"
          style={(() => {
            // In the brand's strongest colour, so that it is read as a button on the page.
            const loud = accentOf(
              brand.palette.map((token) => token.hex),
              "#f4f4f5",
              "#0b0b0b"
            );
            return { "--bm-start": loud, "--bm-start-on": over(loud) } as CSSProperties;
          })()}
          onClick={() => window.open(buyAt(brand.id), "_blank", "noopener")}
        >
          <span>Start Here</span>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M4 12h15M13 5.5 19.5 12 13 18.5" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      ) : null}

      {/* The brands, on top of the page along its foot, with nothing under them but the page. Their row is as wide as the page, so what leaves it leaves at the page's own edge. */}
      <nav className="bm-dock" aria-label="Brands" onPointerLeave={() => setSeen(null)}>
        {/* A few at a time, in a row of pages that is turned as a home screen is. */}
        <div className="bm-rail" ref={rail.ref} onScroll={rail.onScroll}>
          {PAGES.map((page, n) => (
            <div key={n} className="bm-page" data-open={n === pageOf(FIRST) ? "" : undefined}>
              {page.map((listed) => {
                const as = changed[listed.id] ?? listed;
                return <Tile key={as.id} brand={as} on={as.id === brand.id} kept={as.id === id} show={setSeen} keep={keep} />;
              })}
            </div>
          ))}
        </div>
        {/* And a dot for each page, under them. */}
        <div className="bm-turns">
          {PAGES.map((_, n) => (
            <button key={n} type="button" className="bm-turn" aria-label={`Brands, ${n + 1} of ${PAGES.length}`} aria-current={n === rail.at ? "true" : undefined} onClick={() => rail.go(n)} />
          ))}
        </div>
      </nav>

      {/* At the end of the row, what turns the page; and over that, what copies it. */}
      <Stepper turned={turned} turn={turn} />
      <Share />
    </div>
  );
}
