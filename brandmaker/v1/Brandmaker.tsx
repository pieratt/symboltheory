"use client";

import { Fragment, useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { BRANDS, SKETCHES, STORE, flat, light, over, type Brand, type Face, type Ground, type Side } from "./brands";
import { MARKS } from "./marks";
import "./brandmaker.css";

/**
 * The Brandmaker: six things, each drawn once, and a column of brands. A
 * brand is pressed and every thing puts it on. Nothing here is drawn for a
 * brand in particular: a thing knows where a mark goes, where a name goes
 * and what is filled, and a brand only says with what.
 *
 * Every thing is a square of 600, drawn bare when there is no brand.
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

/** A name, a line at a time, as large as its box allows and set on the middle of it. */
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
  const f = FACES[brand.face];
  const set = lines.map((line) => (f.upper ? line.toUpperCase() : line));
  const widest = Math.max(...set.map((line) => ems(line, brand.face)));
  const size = Math.min(max, (w * 0.95) / widest, h / ((set.length - 1) * f.lead + f.cap));
  const top = y - ((set.length - 1) * f.lead + f.cap) * size * 0.5;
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

/* ── Marks and grounds ────────────────────────────────────────────────── */

/** Every mark, once, off the page. The things only point at them. */
function Sprite() {
  return (
    <svg className="bm-sprite" aria-hidden="true" focusable="false">
      {Object.entries(MARKS).map(([id, mark]) => (
        <Fragment key={id}>
          <symbol id={`bm-a-${id}`} viewBox={mark.box.join(" ")} dangerouslySetInnerHTML={{ __html: mark.art }} />
          <symbol id={`bm-i-${id}`} viewBox={mark.box.join(" ")} dangerouslySetInnerHTML={{ __html: mark.ink }} />
        </Fragment>
      ))}
    </svg>
  );
}

/** The brand's mark, fitted in a box, as the side it is on wants it: as drawn, or in that side's one ink. */
function Mark({ brand, side, x, y, w, h = w }: { brand: Brand; side: Side; x: number; y: number; w: number; h?: number }) {
  return (
    <use
      href={`#bm-${side.draw === "art" ? "a" : "i"}-${brand.mark}`}
      x={x}
      y={y}
      width={w}
      height={h}
      style={{ color: side.on, "--bm-under": flat(side.ground) } as CSSProperties}
    />
  );
}

/** Two colours running down, for a ground that is not flat. */
function Blend({ id, ground }: { id: string; ground: Ground }) {
  if (typeof ground === "string") return null;
  return (
    <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stopColor={ground[0]} />
      <stop offset="1" stopColor={ground[1]} />
    </linearGradient>
  );
}

const paint = (ground: Ground, id: string) => (typeof ground === "string" ? ground : `url(#${id})`);

/** Something pale on a white page needs an edge to be seen at all. */
const edge = (ground: Ground) =>
  light(flat(ground)) > 0.8 ? ({ stroke: "rgba(11, 11, 11, 0.24)", strokeWidth: 1, vectorEffect: "non-scaling-stroke" } as const) : {};

/** An id of this thing's own, for what it defines and points back at. */
function useKey() {
  return "bm" + useId().replace(/[^a-zA-Z0-9]/g, "");
}

function Thing({ label, children }: { label: string; children: ReactNode }) {
  return (
    <svg viewBox="0 0 600 600" role="img" aria-label={label}>
      {children}
    </svg>
  );
}

type Wears = { brand: Brand | null };

/* ── The shirt ────────────────────────────────────────────────────────── */

/** The store's own shirt: a body with a neck cut into it and two square sleeves, as one outline. */
const TEE =
  "M 29.71 0 C 28.87 0.68 27.16 1.15 25.2 1.15 C 23.23 1.15 21.52 0.68 20.68 0 L 0 0 L 0 11.54 L 12.63 13.88 L 12.63 38.11 L 37.76 38.11 L 37.76 13.88 L 50.38 11.54 L 50.38 0 Z";
const TEE_AT = "translate(40 103) scale(10.32)";

function Shirt({ brand }: Wears) {
  const key = useKey();
  if (!brand)
    return (
      <Thing label="Shirt">
        <path className="bm-line" d={TEE} transform={TEE_AT} />
      </Thing>
    );
  const side = brand.shirt;
  return (
    <Thing label={`Shirt, ${brand.name}`}>
      <defs>
        <Blend id={key} ground={side.ground} />
      </defs>
      <path d={TEE} transform={TEE_AT} fill={paint(side.ground, key)} {...edge(side.ground)} />
      {brand.lines ? (
        <>
          <Mark brand={brand} side={side} x={246} y={158} w={108} />
          <Name brand={brand} lines={brand.lines} x={300} y={322} w={204} h={80} max={42} fill={side.on} />
        </>
      ) : (
        <Mark brand={brand} side={side} x={222} y={170} w={156} />
      )}
    </Thing>
  );
}

/* ── The phone ────────────────────────────────────────────────────────── */

function Phone({ brand }: Wears) {
  const key = useKey();
  if (!brand)
    return (
      <Thing label="Phone">
        <rect className="bm-line" x={178} y={40} width={244} height={520} rx={46} />
        <rect className="bm-line" x={189} y={51} width={222} height={498} rx={36} />
        <rect className="bm-faint" x={264} y={529} width={72} height={5} rx={2.5} />
      </Thing>
    );
  const side = brand.phone;
  return (
    <Thing label={`Phone, ${brand.name}`}>
      <defs>
        <Blend id={key} ground={side.ground} />
      </defs>
      <rect x={178} y={40} width={244} height={520} rx={46} fill="#0b0b0b" />
      <rect x={189} y={51} width={222} height={498} rx={36} fill={paint(side.ground, key)} />
      <Mark brand={brand} side={side} x={228} y={196} w={144} />
      <Name brand={brand} lines={[brand.lines ? brand.lines.join(" ") : brand.name]} x={300} y={486} w={176} h={20} max={15} fill={side.on} />
      <rect x={264} y={529} width={72} height={5} rx={2.5} fill={side.on} opacity={0.45} />
    </Thing>
  );
}

/* ── The deck ─────────────────────────────────────────────────────────── */

/** Three quarters, two bars each: where each pair stands, and how tall its bars are. */
const BARS: readonly (readonly [x: number, a: number, b: number])[] = [
  [140, 46, 26],
  [262, 104, 52],
  [384, 122, 84],
];
const BASE = 516;

function Deck({ brand }: Wears) {
  const key = useKey();
  if (!brand)
    return (
      <Thing label="Deck">
        <rect className="bm-line" x={20} y={28} width={560} height={268} rx={12} />
        <rect className="bm-faint" x={190} y={140} width={220} height={44} rx={5} />
        <rect className="bm-faint" x={40} y={270} width={92} height={8} rx={4} />
        <rect className="bm-faint" x={524} y={270} width={36} height={8} rx={4} />
        <rect className="bm-line" x={20} y={304} width={560} height={268} rx={12} />
        <rect className="bm-faint" x={44} y={330} width={96} height={12} rx={5} />
        {BARS.map(([x, a, b]) => (
          <Fragment key={x}>
            <rect className="bm-faint" x={x} y={BASE - a} width={38} height={a} />
            <rect className="bm-faint" x={x + 38} y={BASE - b} width={38} height={b} />
          </Fragment>
        ))}
        <rect className="bm-faint" x={508} y={548} width={48} height={8} rx={4} />
      </Thing>
    );
  const { cover, chart } = brand;
  const small = { fontFamily: SANS, fontSize: 10.5, fontWeight: 500 };
  return (
    <Thing label={`Deck, ${brand.name}`}>
      <defs>
        <Blend id={key} ground={cover.ground} />
      </defs>
      <rect x={20} y={28} width={560} height={268} rx={12} fill={paint(cover.ground, key)} {...edge(cover.ground)} />
      {brand.lines ? (
        <Name brand={brand} lines={brand.lines} x={300} y={152} w={430} h={148} max={84} fill={cover.on} />
      ) : (
        <Mark brand={brand} side={cover} x={226} y={78} w={148} />
      )}
      <text x={40} y={278} fill={cover.on} style={small}>
        Quarterly Update
      </text>
      <text x={560} y={278} textAnchor="end" fill={cover.on} style={small}>
        2026
      </text>

      <rect x={20} y={304} width={560} height={268} rx={12} fill={chart.ground} {...edge(chart.ground)} />
      <text x={44} y={345} fill={chart.ink} style={{ fontFamily: SANS, fontSize: 18, fontWeight: 500, letterSpacing: "-0.01em" }}>
        Revenue
      </text>
      {BARS.map(([x, a, b], i) => (
        <Fragment key={x}>
          <rect x={x} y={BASE - a} width={38} height={a} fill={chart.bars[0]} />
          <rect x={x + 38} y={BASE - b} width={38} height={b} fill={chart.bars[1]} {...edge(chart.bars[1])} />
          <text x={x} y={BASE + 18} fill={chart.ink} opacity={0.7} style={{ ...small, fontSize: 9 }}>
            Q{i + 1}
          </text>
        </Fragment>
      ))}
      <text x={556} y={556} textAnchor="end" fill={chart.ink} opacity={0.7} style={{ ...small, fontSize: 9.5 }}>
        Deck 2026
      </text>
    </Thing>
  );
}

/* ── The profile ──────────────────────────────────────────────────────── */

const CARD = "M 20 580 V 64 a 44 44 0 0 1 44 -44 H 536 a 44 44 0 0 1 44 44 V 580 Z";
const BANNER = "M 20 292 V 64 a 44 44 0 0 1 44 -44 H 536 a 44 44 0 0 1 44 44 V 292 Z";

/** Where the mark is repeated across the banner: rows of it, every other row moved over by half. */
const SPOTS: readonly (readonly [number, number])[] = [0, 1, 2, 3].flatMap((row) =>
  [-1, 0, 1, 2, 3, 4, 5, 6].map((col) => [40 + col * 96 + (row % 2) * 48, 62 + row * 82] as const)
);

function Profile({ brand }: Wears) {
  const key = useKey();
  if (!brand)
    return (
      <Thing label="Profile">
        <path className="bm-line" d={CARD} />
        <line className="bm-line" x1={20} y1={292} x2={580} y2={292} />
        <circle className="bm-line bm-paper" cx={118} cy={292} r={70} />
        <rect className="bm-faint" x={404} y={318} width={152} height={36} rx={18} />
        <rect className="bm-faint" x={46} y={388} width={200} height={22} rx={5} />
        <rect className="bm-faint" x={46} y={432} width={104} height={11} rx={5} />
        <rect className="bm-faint" x={166} y={432} width={120} height={11} rx={5} />
        <line className="bm-faint" x1={46} y1={474} x2={554} y2={474} />
        <circle className="bm-faint" cx={80} cy={528} r={30} />
        <rect className="bm-faint" x={124} y={508} width={170} height={11} rx={5} />
        <rect className="bm-faint" x={124} y={534} width={300} height={11} rx={5} />
      </Thing>
    );
  const { banner, avatar } = brand;
  const face = paint(avatar.ground, key + "a");
  const grey = "#8c8c8c";
  return (
    <Thing label={`Profile, ${brand.name}`}>
      <defs>
        <clipPath id={key + "c"}>
          <path d={BANNER} />
        </clipPath>
        <Blend id={key + "b"} ground={banner.ground} />
        <Blend id={key + "a"} ground={avatar.ground} />
      </defs>
      <path d={CARD} fill="#fff" stroke="rgba(11, 11, 11, 0.24)" strokeWidth={1} vectorEffect="non-scaling-stroke" />
      <g clipPath={`url(#${key}c)`}>
        <rect x={20} y={20} width={560} height={272} fill={paint(banner.ground, key + "b")} />
        {SPOTS.map(([x, y]) => (
          <Mark key={`${x} ${y}`} brand={brand} side={banner} x={x - 25} y={y - 25} w={50} />
        ))}
      </g>
      <path d={BANNER} fill="none" {...edge(banner.ground)} />

      <circle cx={118} cy={292} r={70} fill={face} stroke="#fff" strokeWidth={8} />
      <circle cx={118} cy={292} r={66} fill="none" {...edge(avatar.ground)} />
      <Mark brand={brand} side={avatar} x={74} y={248} w={88} />
      <rect x={404} y={318} width={152} height={36} rx={18} fill="#d9d9d9" />

      <text x={46} y={411} fill="#111" style={{ fontFamily: SANS, fontSize: 33, fontWeight: 600, letterSpacing: "-0.02em" }}>
        {brand.name}
      </text>
      <text x={46} y={447} fill={grey} style={{ fontFamily: SANS, fontSize: 17.5 }}>
        333 Following
        <tspan dx={22}>3,333 Followers</tspan>
      </text>
      <line x1={46} y1={474} x2={554} y2={474} stroke="#dcdcdc" strokeWidth={1.5} />

      <circle cx={80} cy={528} r={30} fill={face} {...edge(avatar.ground)} />
      <Mark brand={brand} side={avatar} x={61} y={509} w={38} />
      <text x={124} y={523} fill="#111" style={{ fontFamily: SANS, fontSize: 18.5, fontWeight: 700, letterSpacing: "-0.01em" }}>
        {brand.name}
        <tspan dx={8} fill={grey} style={{ fontSize: 16, fontWeight: 400 }}>
          {brand.handle}
        </tspan>
      </text>
      {brand.says ? (
        <text x={124} y={549} fill="#333" style={{ fontFamily: SANS, fontSize: 16.5 }}>
          {brand.says}
        </text>
      ) : (
        <>
          <rect x={124} y={537} width={300} height={10} rx={5} fill="#e6e6e6" />
          <rect x={124} y={555} width={210} height={10} rx={5} fill="#e6e6e6" />
        </>
      )}
    </Thing>
  );
}

/* ── The icon ─────────────────────────────────────────────────────────── */

/** The store's own app icon: its outer edge, in a box of 1139.14. */
const SQUIRCLE =
  "M 1133.63 401.73 C 1122.62 297.17 1075.85 202.93 1005.69 133.46 L 1005.68 133.45 C 936.21 63.29 841.97 16.52 737.41 5.51 C 679.63 2.76 624.59 0 569.57 0 C 514.55 0 459.51 2.76 401.73 5.51 C 297.17 16.52 202.93 63.29 133.45 133.45 L 133.45 133.46 C 63.29 202.93 16.52 297.17 5.51 401.73 C 2.76 459.51 0 514.55 0 569.57 C 0 624.59 2.76 679.63 5.51 737.41 C 16.52 841.97 63.29 936.21 133.45 1005.69 C 202.93 1075.85 297.17 1122.62 401.73 1133.63 C 459.51 1136.39 514.55 1139.14 569.57 1139.14 C 624.59 1139.14 679.63 1136.39 737.41 1133.63 C 841.97 1122.62 936.21 1075.85 1005.68 1005.69 L 1005.69 1005.69 C 1075.85 936.21 1122.62 841.97 1133.63 737.41 C 1136.38 679.63 1139.14 624.59 1139.14 569.57 C 1139.14 514.55 1136.38 459.51 1133.63 401.73 Z";
const SQ = 1139.14;

/** The icon in a box of 1139.14: the squircle, and the mark on the middle of it. */
function IconArt({ brand, id }: { brand: Brand | null; id: string }) {
  if (!brand) return <path className="bm-line" d={SQUIRCLE} />;
  const side = brand.icon;
  const w = SQ * 0.54;
  return (
    <>
      <defs>
        <Blend id={id} ground={side.ground} />
      </defs>
      <path d={SQUIRCLE} fill={paint(side.ground, id)} {...edge(side.ground)} />
      <Mark brand={brand} side={side} x={(SQ - w) / 2} y={(SQ - w) / 2} w={w} />
    </>
  );
}

function Icon({ brand }: Wears) {
  const key = useKey();
  return (
    <Thing label={brand ? `Icon, ${brand.name}` : "Icon"}>
      <g transform="translate(70 70) scale(0.4038)">
        <IconArt brand={brand} id={key} />
      </g>
    </Thing>
  );
}

/* ── The palette ──────────────────────────────────────────────────────── */

/** The first two colours get a row each; the rest share the third. */
function rows<T>(list: readonly T[]): T[][] {
  if (list.length <= 3) return list.map((item) => [item]);
  return [[list[0]], [list[1]], list.slice(2)];
}

function Palette({ brand }: Wears) {
  const key = useKey();
  const set = rows(brand ? brand.swatches : [null, null, null, null, null]);
  const gap = 8;
  const tall = (560 - gap * (set.length - 1)) / set.length;
  return (
    <Thing label={brand ? `Palette, ${brand.name}` : "Palette"}>
      {set.map((row, r) => {
        const wide = (560 - gap * (row.length - 1)) / row.length;
        return row.map((swatch, c) => {
          const [x, y] = [20 + c * (wide + gap), 20 + r * (tall + gap)];
          if (!swatch) return <rect key={`${r} ${c}`} className="bm-line" x={x} y={y} width={wide} height={tall} rx={12} />;
          const id = `${key}${r}${c}`;
          const says = over(flat(swatch.fill));
          const hex = (typeof swatch.fill === "string" ? [swatch.fill] : swatch.fill).join(" ").toUpperCase();
          const small = { fontFamily: SANS, fontSize: 10.5, fontWeight: 500 };
          return (
            <Fragment key={id}>
              <defs>
                <Blend id={id} ground={swatch.fill} />
              </defs>
              <rect x={x} y={y} width={wide} height={tall} rx={12} fill={paint(swatch.fill, id)} {...edge(swatch.fill)} />
              <text x={x + 13} y={y + 23} fill={says} style={small}>
                {swatch.name ?? hex}
              </text>
              {swatch.name ? (
                <text x={x + 13} y={y + 36} fill={says} opacity={0.7} style={small}>
                  {hex}
                </text>
              ) : null}
            </Fragment>
          );
        });
      })}
    </Thing>
  );
}

/* ── The page ─────────────────────────────────────────────────────────── */

const THINGS: readonly (readonly [string, (props: Wears) => ReactNode])[] = [
  ["Shirt", Shirt],
  ["Phone", Phone],
  ["Deck", Deck],
  ["Profile", Profile],
  ["Icon", Icon],
  ["Palette", Palette],
];

/** One of the column: the brand's own icon, small. Pressed, it has a ring. */
function Chip({ brand, on, pick }: { brand: Brand | null; on: boolean; pick: (id: string | null) => void }) {
  const key = useKey();
  const name = brand ? brand.name : "No brand";
  return (
    <button type="button" className="bm-chip" aria-pressed={on} aria-label={name} title={name} onClick={() => pick(brand && !on ? brand.id : null)}>
      <svg viewBox={`-110 -110 ${SQ + 220} ${SQ + 220}`} aria-hidden="true" focusable="false">
        <IconArt brand={brand} id={key} />
        <path className="bm-ring" d={SQUIRCLE} transform={`translate(${SQ / 2} ${SQ / 2}) scale(1.15) translate(${-SQ / 2} ${-SQ / 2})`} />
      </svg>
    </button>
  );
}

const ORDER: readonly (string | null)[] = [null, ...BRANDS.map((brand) => brand.id)];
const known = (id: string) => BRANDS.some((brand) => brand.id === id);

export default function Brandmaker() {
  const [id, setId] = useState<string | null>(null);
  const brand = BRANDS.find((b) => b.id === id) ?? null;
  const settled = useRef(false);

  // A brand can be asked for by address (#thanks-bud) and by any link that names one, as the corner's do.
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
      setId((now) => (now === asked ? null : asked));
    };
    const byKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.target instanceof Element && event.target.closest(".sl-scroll, input, textarea, select, [contenteditable]")) return;
      const step = event.key === "ArrowRight" || event.key === "ArrowDown" ? 1 : event.key === "ArrowLeft" || event.key === "ArrowUp" ? -1 : 0;
      if (!step && event.key !== "Escape") return;
      event.preventDefault();
      setId((now) => (step ? ORDER[(ORDER.indexOf(now) + step + ORDER.length) % ORDER.length] : null));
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

  // The address says which brand is on, and so does whatever link names it. Any other address is left alone: the corner has its own.
  useEffect(() => {
    document.querySelectorAll<HTMLAnchorElement>("a[data-brand]").forEach((link) => {
      if (link.dataset.brand === id) link.setAttribute("aria-current", "true");
      else link.removeAttribute("aria-current");
    });
    if (!settled.current) {
      settled.current = true;
      return;
    }
    const at = decodeURIComponent(window.location.hash.slice(1));
    if (id && at !== id) window.history.replaceState(null, "", `#${id}`);
    else if (!id && known(at)) window.history.replaceState(null, "", window.location.pathname + window.location.search);
  }, [id]);

  return (
    <div className="bm-fig" data-brand={brand?.id}>
      <Sprite />

      <div className="bm-stage">
        <ul className="bm-plate">
          {THINGS.map(([label, Draw]) => (
            <li key={label} className="bm-thing">
              <Draw brand={brand} />
              <p className="bm-label">{label}</p>
            </li>
          ))}
        </ul>
      </div>

      <nav className="bm-dock" aria-label="Brands">
        <div className="bm-set">
          <Chip brand={null} on={!brand} pick={setId} />
          {STORE.map((b) => (
            <Chip key={b.id} brand={b} on={b.id === id} pick={setId} />
          ))}
        </div>
        <div className="bm-set">
          {SKETCHES.map((b) => (
            <Chip key={b.id} brand={b} on={b.id === id} pick={setId} />
          ))}
        </div>
      </nav>
    </div>
  );
}
