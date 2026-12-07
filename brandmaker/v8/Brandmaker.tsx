"use client";

import { Fragment, memo, useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { BRANDS, SHELVES, apart, light, markOf, mix, over, rgb, toHex, type Brand, type Face, type Part, type Rhythm, type Shelf, type Token, type Wear } from "./brands";
import { MARKS } from "./marks";
import "./brandmaker.css";

/**
 * The Brandmaker, eighth draft: a presentation. The window is cut in three
 * each way and the logo has the middle of it, a third of the page across
 * and a third down, and stays there. Round it are the things it goes on, a
 * box for each, and none of them larger than its own. Most of them stay
 * too: the pattern down the left, the name under the logo, the palette.
 * Three of them are turned, by a scroll or a click, to show three more, so
 * a brand has two versions of its grid with the logo holding the middle of
 * both. Along the foot, as a dock is under a home screen, are the brands
 * themselves, six at a time. The pointer on an icon is enough to put it on.
 *
 * Nothing here is placed or sized by the state of the site's menu. The menu
 * is a card over the top left, and the pattern is what lies under it,
 * whether the card is open or folded away.
 *
 * The brands are on two shelves of twelve, one icon to a brand, two pages
 * to a shelf, and two buttons over them say which shelf is in view: what
 * has shipped, and the store, where everything is for sale. Going from one
 * to the other changes one box, the one under the logo: a shipped brand
 * shows its name there, as it is drawn, and a brand of the store shows the
 * button that says For Sale. The rest stay exactly as they are.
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
  // A cover that sets the name has no mark on it to draw one way or the other, and nor has the box of the name.
  const several = MARKS[markOf(brand, now)].slots.length > 1 && !((part === "cover" || part === "name") && brand.lines);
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
 * the more of it, the smaller every mark is drawn.
 */
function Repeat({ brand, label, span = 1000 }: { brand: Brand; label?: string; span?: number }) {
  const key = useKey();
  const wear = brand.wear.pattern;
  const { size, gap, angle } = brand.rhythm;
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
function Logo({ brand }: { brand: Brand }) {
  const wear = brand.wear.logo;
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
        {brand.says ? <span>{brand.says}</span> : null}
      </p>
    </>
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
function Icon({ brand }: { brand: Brand }) {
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
 * One of the brands: its icon, small, as in a dock. The pointer coming onto
 * it is enough to put the brand on everything, and the one that is on
 * stands larger than the rest. To get off the row the pointer may have to
 * cross other icons, so one is only kept once the pointer has come to rest
 * on it, or it is pressed; crossed in passing, it is let go.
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
function Cover({ brand }: { brand: Brand }) {
  const wear = brand.wear.cover;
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
function Wordmark({ brand }: { brand: Brand }) {
  const wear = brand.wear.name;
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
 * The palette, which is where a colour is changed. A swatch is pressed and
 * opens; what is done to it there is done to everything that wears it.
 */
function Palette({ brand, tint, reset }: { brand: Brand; tint: (n: number, hex: string) => void; reset?: () => void }) {
  const [open, setOpen] = useState<number | null>(null);
  const box = useRef<HTMLElement>(null);

  // The box is sized by the page, and a narrow one holds fewer colours across.
  const [per, setPer] = useState(HELD);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const watch = new ResizeObserver(() => setPer((HELD = holds(el.clientWidth))));
    watch.observe(el);
    return () => watch.disconnect();
  }, []);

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

  const set = rows(brand.palette.map((token, n) => [token, n] as const), per);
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

/* ── For sale ─────────────────────────────────────────────────────────── */

/**
 * The store's one button. At rest it is a pill, and flat. Under the pointer
 * it is a solid thing: its round ends come to points, it is given a
 * thickness and a cut edge, and it turns to show them, a little further
 * toward wherever the pointer is. It is the one shape throughout, the
 * pill's own outline with each point of it moved to where the solid has it,
 * and it is drawn here a face at a time. It does nothing yet.
 */

type P3 = readonly [number, number, number];
type P2 = readonly [number, number];

/** The steps round each end of the pill, and along each side. */
const ENDS = 16;
const SIDES = 6;

/** The pill's outline, `a` to each end and `b` up and down, going round from the top of its right end. */
function pill(a: number, b: number): P2[] {
  const c = a - b;
  const out: P2[] = [];
  for (let j = 0; j < ENDS; j++) out.push([c + b * Math.sin((j * Math.PI) / ENDS), -b * Math.cos((j * Math.PI) / ENDS)]);
  for (let j = 0; j < SIDES; j++) out.push([c - (2 * c * j) / SIDES, b]);
  for (let j = 0; j < ENDS; j++) out.push([-c - b * Math.sin((j * Math.PI) / ENDS), b * Math.cos((j * Math.PI) / ENDS)]);
  for (let j = 0; j < SIDES; j++) out.push([-c + (2 * c * j) / SIDES, -b]);
  return out;
}

/** Where a point of the pill is on the solid: straight out from the middle, onto six sides with a point at each end. */
function cut([x, y]: P2, a: number, b: number): P2 {
  const [sc, sb, tip] = [(a - b) * 1.06, b * 1.06, a * 1.2];
  const [ax, ay] = [Math.abs(x), Math.abs(y)];
  const t = ax * sb <= ay * sc ? sb / ay : tip / (ax + ((tip - sc) * ay) / sb);
  return [x * t, y * t];
}

/** How thick the solid is and how high its face stands above its edge, in pill heights, and how far in the face is cut. */
const DEEP = 0.34;
const RISE = 0.1;
const BEVEL = 0.15;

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

/** How much of a face is turned to the eye: its area as it is seen, which is less than nothing when it faces away. */
const facing = (pts: readonly P2[]) => pts.reduce((sum, [x, y], i) => sum + x * pts[(i + 1) % pts.length][1] - pts[(i + 1) % pts.length][0] * y, 0) / 2;

/** How much light a face has, by the way three of its corners lie. */
function lit(a: P3, b: P3, c: P3) {
  const [u, v] = [[b[0] - a[0], b[1] - a[1], b[2] - a[2]], [c[0] - a[0], c[1] - a[1], c[2] - a[2]]];
  const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  const long = Math.hypot(n[0], n[1], n[2]) || 1;
  // Only faces that are seen are asked, and those face the eye.
  const sign = n[2] < 0 ? -1 : 1;
  return (sign * (n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2])) / long;
}

/** The store's blue, and the same with more light on it or less than the face of the button has. */
const SALE = "#007aff";
const tone = (more: number) => (more >= 0 ? mix(SALE, "#ffffff", Math.min(0.62, more * 1.5)) : mix(SALE, "#001238", Math.min(0.86, -more * 1.05)));

type Pose = { solid: number; x: number; y: number; down: number };
const FLAT: Pose = { solid: 0, x: 0, y: 0, down: 0 };

function ForSale({ fit = 0.9 }: { fit?: number }) {
  const box = useRef<HTMLButtonElement>(null);
  const [size, setSize] = useState<P2>([0, 0]);
  /** How it stands now, and how it is to stand: how solid, where the pointer is in the box (-1 to 1), and how far it is pressed. */
  const [pose, setPose] = useState<Pose>(FLAT);
  const now = useRef<Pose>(FLAT);
  const want = useRef<Pose>({ ...FLAT });
  const frame = useRef(0);

  useEffect(() => {
    const el = box.current;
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

  /** It goes to where it is wanted over a few frames, and then stops asking for frames. */
  const go = useCallback((to: Partial<Pose>) => {
    Object.assign(want.current, to);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      now.current = { ...want.current, x: 0, y: 0 };
      setPose(now.current);
      return;
    }
    if (frame.current) return;
    let last = performance.now();
    const step = (time: number) => {
      const k = 1 - Math.exp(-Math.min(48, time - last) / 80);
      last = time;
      const [was, to] = [now.current, want.current];
      const next: Pose = {
        solid: was.solid + (to.solid - was.solid) * k,
        x: was.x + (to.x - was.x) * k,
        y: was.y + (to.y - was.y) * k,
        down: was.down + (to.down - was.down) * Math.min(1, k * 2.4),
      };
      const there = (Object.keys(next) as (keyof Pose)[]).every((key) => Math.abs(to[key] - next[key]) < 0.002);
      now.current = there ? { ...to } : next;
      setPose(now.current);
      frame.current = there ? 0 : requestAnimationFrame(step);
    };
    frame.current = requestAnimationFrame(step);
  }, []);

  const [w, h] = size;
  // Half its length: a share of the box's width, and no more of its height than it is told it may have.
  const a = Math.min(w * 0.35, h * fit);
  const b = a / 3;
  // Eased at both ends.
  const e = pose.solid * pose.solid * (3 - 2 * pose.solid);
  const [rx, ry] = [e * (0.36 - pose.y * 0.24), e * (-0.44 + pose.x * 0.3)];
  const grow = 1 + 0.1 * e - 0.03 * pose.down;

  const rim: P3[] = [];
  const face: P3[] = [];
  const back: P3[] = [];
  if (a > 0) {
    for (const flat of pill(a, b)) {
      const to = cut(flat, a, b);
      const [x, y] = [(flat[0] + (to[0] - flat[0]) * e) * grow, (flat[1] + (to[1] - flat[1]) * e) * grow];
      const inner = 1 - BEVEL * e;
      rim.push(turned([x, y, 0], rx, ry));
      face.push(turned([x * inner, y * inner, RISE * 2 * b * e * grow], rx, ry));
      back.push(turned([x, y, -DEEP * 2 * b * e * grow * (1 - 0.6 * pose.down)], rx, ry));
    }
  }
  const front = face.map(cast);
  // The light on the face of it is the measure; every other face has more than that, or less.
  const base = face.length ? lit(face[0], face[ENDS], face[ENDS + SIDES]) : 0;
  const sides: { pts: string; fill: string }[] = [];
  rim.forEach((_, i) => {
    const j = (i + 1) % rim.length;
    for (const quad of [
      [back[i], back[j], rim[j], rim[i]],
      [rim[i], rim[j], face[j], face[i]],
    ]) {
      const flat = quad.map(cast);
      if (facing(flat) > 0.02) sides.push({ pts: flat.map((pt) => pt.map((v) => v.toFixed(2)).join(",")).join(" "), fill: tone(lit(quad[0], quad[1], quad[3]) - base) });
    }
  });
  // The words lie on the face, and are turned as it is.
  const mid = turned([0, 0, RISE * 2 * b * e * grow], rx, ry);
  const near = (FAR / (FAR - mid[2])) * grow;
  const [ex, ey] = [turned([1, 0, 0], rx, ry), turned([0, 1, 0], rx, ry)];
  const lie = [ex[0] * near, ex[1] * near, ey[0] * near, ey[1] * near, ...cast(mid)].map((v) => v.toFixed(4)).join(" ");
  const drop = back.map(cast).map(([x, y]) => `${(x + 0.3 * b * e).toFixed(2)},${(y + 0.42 * b * e).toFixed(2)}`).join(" ");

  return (
    <button
      ref={box}
      type="button"
      className="bm-box bm-sale"
      data-box="sal"
      data-pale=""
      aria-label="For Sale"
      onPointerEnter={(event) => {
        if (event.pointerType === "mouse") go({ solid: 1 });
      }}
      onPointerMove={(event) => {
        if (event.pointerType !== "mouse") return;
        const at = event.currentTarget.getBoundingClientRect();
        go({ solid: 1, x: ((event.clientX - at.left) / at.width) * 2 - 1, y: ((event.clientY - at.top) / at.height) * 2 - 1 });
      }}
      onPointerLeave={() => go(FLAT)}
      onPointerDown={() => go({ solid: 1, down: 1 })}
      onPointerUp={(event) => go(event.pointerType === "mouse" ? { down: 0 } : FLAT)}
      onPointerCancel={() => go(FLAT)}
      onFocus={(event) => {
        if (event.currentTarget.matches(":focus-visible")) go({ solid: 1 });
      }}
      onBlur={() => go(FLAT)}
    >
      {a > 0 ? (
        <svg viewBox={`${-w / 2} ${-h / 2} ${w} ${h}`} aria-hidden="true" focusable="false">
          {e > 0.01 ? <polygon points={drop} fill="#0b0b0b" opacity={0.13 * e} /> : null}
          {sides.map((side, i) => (
            <polygon key={i} points={side.pts} fill={side.fill} stroke={side.fill} strokeWidth={0.7} strokeLinejoin="round" />
          ))}
          <polygon points={front.map((pt) => pt.map((v) => v.toFixed(2)).join(",")).join(" ")} fill={SALE} stroke={SALE} strokeWidth={0.7} strokeLinejoin="round" />
          <text transform={`matrix(${lie})`} textAnchor="middle" dy="0.35em" fontSize={b * 0.94} fill="#fff">
            For Sale
          </text>
        </svg>
      ) : null}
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

/* ── More ─────────────────────────────────────────────────────────────── */

/** An arrow, pointing on. */
const ARROW = "M 21 50 H 69 M 48 27 L 71 50 L 48 73";

/**
 * The way to the other version of the grid, and back: two blocks as chunky
 * as the shelves' own, and under them a dot for each version. The block
 * that has somewhere to go is the black one; at either end the other is a
 * pane, and does nothing.
 */
function Pager({ at, count, step, go }: { at: number; count: number; step: (way: number) => void; go: (to: number) => void }) {
  return (
    <div className="bm-box bm-pager" data-box="pag" role="group" aria-label="More">
      <div className="bm-steps">
        {([-1, 1] as const).map((way) => (
          <button
            key={way}
            type="button"
            className="bm-step"
            data-way={way < 0 ? "back" : "on"}
            aria-label={way < 0 ? "Back" : "More"}
            // Said, not enforced: a block that can no longer be pressed would drop the keyboard that had just pressed it.
            aria-disabled={at + way < 0 || at + way >= count}
            onClick={() => step(way)}
          >
            <svg viewBox="0 0 100 100" aria-hidden="true" focusable="false">
              <path d={ARROW} />
            </svg>
          </button>
        ))}
      </div>
      <div className="bm-pips">
        {Array.from({ length: count }, (_, n) => (
          <button key={n} type="button" className="bm-pip" aria-label={`${n + 1} of ${count}`} aria-current={n === at ? "true" : undefined} onClick={() => go(n)} />
        ))}
      </div>
    </div>
  );
}

/**
 * A place in the grid that is turned. It holds a box for each version of
 * the grid and shows the one whose turn it is; the others wait above it or
 * below, out of sight, and come in as the next thing down a page would
 * (brandmaker.css). Only the one in view takes the pointer and the
 * keyboard. Where the page is one long column (`all`), every box is in it
 * and none of them waits.
 */
function Cell({ at, on, all, children }: { at: string; on: number; all: boolean; children: readonly ReactNode[] }) {
  return (
    <div className="bm-cell" data-cell={at}>
      {children.map((child, n) => (
        <div key={n} className="bm-leaf" data-away={all || n === on ? undefined : n < on ? "up" : "down"} inert={!all && n !== on}>
          {child}
        </div>
      ))}
    </div>
  );
}

/* ── The page ─────────────────────────────────────────────────────────── */

const known = (id: string) => BRANDS.some((brand) => brand.id === id);

/** The shelf a brand is on. */
const shelfOf = (id: string): Shelf => SHELVES.find((shelf) => shelf.brands.some((brand) => brand.id === id))?.id ?? "shipped";

/** The first of each shelf is on there until another is picked. */
const FIRST = Object.fromEntries(SHELVES.map((shelf) => [shelf.id, shelf.brands[0].id])) as Record<Shelf, string>;

/** The shelf the page opens on. */
const OPEN: Shelf = "shipped";

/** How many brands stand in the dock at a time. */
const PER = 6;

/** The dock's pages: a shelf's brands, that many at a time, and then the other shelf's, in the order of their buttons. */
const PAGES: readonly { shelf: Shelf; name: string; brands: readonly Brand[] }[] = SHELVES.flatMap((shelf) =>
  Array.from({ length: Math.ceil(shelf.brands.length / PER) }, (_, n) => ({ shelf: shelf.id, name: shelf.name, brands: shelf.brands.slice(n * PER, (n + 1) * PER) }))
);

/** Every brand in the order the dock has them, and the page of the dock a brand is on. */
const ROW: readonly Brand[] = PAGES.flatMap((page) => page.brands);
const pageOf = (id: string) => Math.max(0, PAGES.findIndex((page) => page.brands.some((brand) => brand.id === id)));

/** How much of the pattern its box shows down its length. It is a wall of it, and a texture: its marks are a fraction of the logo's size. */
const WALL = 2000;

/** The grid comes in two versions. Three of its boxes are what differ: what the logo is worn on, and then what it is seen in. */
const SETS = 2;

export default function Brandmaker() {
  /** The shelf whose brand is on, the icon that is on upon each shelf, and the one the pointer is on for as long as it is there. */
  const [shelf, setShelf] = useState<Shelf>(OPEN);
  const [kept, setKept] = useState<Record<Shelf, string>>(FIRST);
  const [seen, setSeen] = useState<string | null>(null);
  const id = kept[shelf];
  const now = seen ?? id;
  /** The brands that have been changed here, as they now stand. Kept only as long as the page is. */
  const [changed, setChanged] = useState<Record<string, Brand>>({});
  const all = useMemo(() => BRANDS.map((brand) => changed[brand.id] ?? brand), [changed]);
  const brand = all.find((one) => one.id === now) ?? all[0];
  const settled = useRef(false);
  /** Where things stand, for what is asked from outside a render: a key, a link. */
  const here = useRef({ shelf, id });
  here.current = { shelf, id };

  /** The version of the grid that is in view, and the pages of brands in the dock. */
  const fig = useRef<HTMLDivElement>(null);
  const [set, setSet] = useState(0);
  const go = useCallback((to: number) => setSet(Math.max(0, Math.min(SETS - 1, to))), []);
  /** One on, or one back, and no further than the ends. */
  const turn = useCallback((way: number) => setSet((was) => Math.max(0, Math.min(SETS - 1, was + way))), []);
  const rail = usePages(PAGES.length, pageOf(FIRST[OPEN]));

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

  /** A brand is put on, and kept. */
  const pick = useCallback((to: string) => {
    const on = shelfOf(to);
    setShelf(on);
    setKept((was) => (was[on] === to ? was : { ...was, [on]: to }));
  }, []);
  const keep = useCallback(
    (to: string) => {
      setSeen(to);
      pick(to);
    },
    [pick]
  );
  /** A shelf's button: the brand that was on there is on again, and the dock turns to it. */
  const out = (to: Shelf) => {
    setSeen(null);
    setShelf(to);
    rail.go(pageOf(kept[to]));
  };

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
      if (known(asked)) pick(asked);
    };
    const byLink = (event: globalThis.MouseEvent) => {
      const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>("a[data-brand]") : null;
      const asked = link?.dataset.brand;
      if (!asked || !known(asked)) return;
      event.preventDefault();
      setSeen(null);
      pick(asked);
    };
    const byKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.target instanceof Element && event.target.closest(".sl-scroll, input, textarea, select, [contenteditable]")) return;
      // Up and down turn the grid, as a wheel does; where the page itself scrolls, they are its own.
      const page = ({ ArrowDown: 1, PageDown: 1, ArrowUp: -1, PageUp: -1 } as Record<string, number>)[event.key];
      if (page) {
        if (stacked.current) return;
        event.preventDefault();
        turn(page);
        return;
      }
      // Left and right go along the dock, off the end of one shelf and onto the other.
      const way = ({ ArrowRight: 1, ArrowLeft: -1 } as Record<string, number>)[event.key];
      if (!way) return;
      event.preventDefault();
      setSeen(null);
      const from = ROW.findIndex((one) => one.id === here.current.id);
      pick(ROW[(from + way + ROW.length) % ROW.length].id);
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
  }, [pick, turn]);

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

  // A wheel or a swipe turns: the brands where the pointer is on them, and the grid anywhere else. One turn to a push, however long it rolls on.
  const { step: flip } = rail;
  useEffect(() => {
    const el = fig.current;
    if (!el) return;
    let spent = false;
    let rest = 0;
    let last = 0;
    let when = 0;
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
      rest = window.setTimeout(() => (spent = false), 160);
      const by = sideways ? event.deltaX : event.deltaY;
      const size = Math.abs(by);
      // A roll only ever dies away, so one that is suddenly stronger is a second push.
      const again = spent && size > last * 2 + 12 && event.timeStamp - when > 260;
      last = size;
      if ((spent && !again) || size < 4) return;
      spent = true;
      when = event.timeStamp;
      (target?.closest(".bm-nav") ? flip : turn)(by > 0 ? 1 : -1);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      el.removeEventListener("wheel", onWheel);
      window.clearTimeout(rest);
    };
  }, [flip, turn]);

  const { logo, pattern, cover, name } = brand.wear;
  const slide = hexAt(brand, brand.chart.ground);
  const [above, below] = behind(under(brand, brand.wear.icon));
  return (
    <div className="bm-fig" ref={fig} data-brand={brand.id} data-shelf={shelf} style={colours}>
      <Sprite />

      {/* What the site's menu lies over: a field, which loses nothing by it. */}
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
        <Repeat brand={brand} label={`Pattern, ${brand.name}`} span={WALL} />
      </Box>

      {/* The logo, in the middle, which stays where it is whatever else is turned. */}
      <Box at="log" label="Logo" ground={under(brand, logo)} fill={sheet(brand, logo.ground)} controls={<Picks brand={brand} part="logo" wear={wear} />}>
        <Logo brand={brand} />
      </Box>

      {/* The three places that are turned, round the top right of the logo: over it, in the corner, and beside it. The name is under the logo, so what is over it is a thing that does not say the name large. */}
      <Cell at="top" on={set} all={stack}>
        <Box at="shi" label="Shirt" ground={FLOOR} controls={<Picks brand={brand} part="shirt" wear={wear} />}>
          <Shirt brand={brand} />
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
      </Cell>

      <Cell at="cor" on={set} all={stack}>
        <Box at="ico" label="Icon" ground={mix(above, below, 0.7)} fill={`linear-gradient(${above}, ${below})`} controls={<Picks brand={brand} part="icon" wear={wear} />}>
          <Icon brand={brand} />
        </Box>
        <Box at="cov" label="Deck, cover" ground={under(brand, cover)} fill={sheet(brand, cover.ground)} controls={<Picks brand={brand} part="cover" wear={wear} />}>
          <Cover brand={brand} />
        </Box>
      </Cell>

      <Cell at="sid" on={set} all={stack}>
        <Box at="pho" label="Phone" ground={FLOOR} controls={<Picks brand={brand} part="phone" wear={wear} />}>
          <Phone brand={brand} />
        </Box>
        <Box at="pro" label="Profile" ground="#ffffff">
          <Profile brand={brand} />
        </Box>
      </Cell>

      {/* Where a colour is changed, which is in view whichever way the grid is turned. */}
      <Palette key={brand.id} brand={brand} tint={tint} reset={changed[brand.id] ? reset : undefined} />

      {/* Under the logo, the one box that is not the same for both shelves: a brand of the store is for sale, and a shipped one has its name.
          In the grid the button is held to about the width of the mark over it, however wide its box; stacked, it has its box. */}
      {brand.sale ? (
        <ForSale fit={stack ? 0.9 : 0.55} />
      ) : (
        <Box at="nam" label="Name" ground={under(brand, name)} fill={sheet(brand, name.ground)} controls={<Picks brand={brand} part="name" wear={wear} />}>
          <Wordmark brand={brand} />
        </Box>
      )}

      <nav className="bm-box bm-nav" data-box="nav" aria-label="Brands" onPointerLeave={() => setSeen(null)}>
        <div className="bm-nav-in">
          {/* The two shelves, by name: the one whose icons are in view is the one that is pressed. */}
          <div className="bm-pods">
            {SHELVES.map((one) => (
              <button key={one.id} type="button" className="bm-pod" data-shelf={one.id} aria-pressed={one.id === PAGES[rail.at].shelf} onClick={() => out(one.id)}>
                <span>{one.name}</span>
              </button>
            ))}
          </div>
          {/* The brands, a few at a time: one shelf's pages and then the other's, in a row that is turned as a home screen is. */}
          <div className="bm-rail" ref={rail.ref} onScroll={rail.onScroll}>
            {PAGES.map((page, n) => (
              <div key={n} className="bm-page" data-shelf={page.shelf} data-open={n === pageOf(FIRST[OPEN]) ? "" : undefined}>
                {page.brands.map((listed) => {
                  const as = changed[listed.id] ?? listed;
                  return <Tile key={as.id} brand={as} on={as.id === brand.id} kept={as.id === id} show={setSeen} keep={keep} />;
                })}
              </div>
            ))}
          </div>
          {/* And a dot for each page, the shelves a little apart. */}
          <div className="bm-turns">
            {PAGES.map((page, n) => (
              <button
                key={n}
                type="button"
                className="bm-turn"
                data-shelf={page.shelf}
                aria-label={`${page.name}, ${PAGES.slice(0, n + 1).filter((one) => one.shelf === page.shelf).length}`}
                aria-current={n === rail.at ? "true" : undefined}
                onClick={() => rail.go(n)}
              />
            ))}
          </div>
        </div>
      </nav>

      <Pager at={set} count={SETS} step={turn} go={go} />
    </div>
  );
}
