"use client";

import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { ASK, ASSETS, OFFERS, PITCH, RESULTS, TERMS } from "./results";
import { MONO, PAIRS, SANS, offered } from "./type";

/**
 * What the twelfth draft added round the logo, each a thing by itself that
 * is handed its colours and its mark and knows nothing else of the page:
 *
 *   Copy     the brand's own line, and two quotes, a press apart
 *   Type     the brand's typefaces, and two more to try against them
 *   Details  the brand as chunky interface parts, which work
 *   Screen   the brand's software on a phone, for the picture on the left
 *   Results  what came of the brand, or what its buyer gets, set on the
 *            page itself and in no box
 *
 * What is chosen in the first two is kept for as long as the page is open.
 */

/* ── Copy ─────────────────────────────────────────────────────────────── */

export type Line = { text: string; by?: string; of?: string; when?: string };

/**
 * The brand's copy: one line at a time, set large in the face its name is
 * set in, with who said it under it. A press goes to the next line, and the
 * brand keeps the one it was left on.
 */
export function Copy({ id, name, lines, ground, ink }: { id: string; name: string; lines: readonly Line[]; ground: string; ink: string }) {
  const [at, setAt] = useState(() => READ.get(id) ?? 0);
  const [face, setFace] = useState(() => CHOSEN.get(id) ?? offered(id)[0]);
  // The face may have been changed in the Typography box since this was last drawn.
  useEffect(() => setFace(CHOSEN.get(id) ?? offered(id)[0]), [id]);
  const pair = PAIRS[face] ?? PAIRS[0];
  const line = lines[at % lines.length];
  const long = line.text.length;
  const from = [line.by, line.of, line.when].filter(Boolean);
  return (
    <button
      type="button"
      className="bm-copy"
      aria-label={`Copy, ${name}: next line`}
      style={{ "--bm-copy-ground": ground, "--bm-copy-ink": ink, "--bm-copy-k": Math.min(1, Math.sqrt(22 / long)).toFixed(3) } as CSSProperties}
      data-long={long > 110 ? "" : undefined}
      onClick={() => {
        const next = (at + 1) % lines.length;
        READ.set(id, next);
        setAt(next);
      }}
    >
      <span className="bm-copy-text" style={{ fontFamily: pair.display.family, fontWeight: pair.display.weight, letterSpacing: `${pair.display.track ?? 0}em` }}>
        {line.text}
      </span>
      <span className="bm-copy-from" style={{ fontFamily: MONO }}>
        {from.length ? from.join(", ") : name}
      </span>
      {lines.length > 1 ? (
        <span className="bm-copy-dots" aria-hidden="true">
          {lines.map((_, n) => (
            <i key={n} data-on={n === at % lines.length ? "" : undefined} />
          ))}
        </span>
      ) : null}
    </button>
  );
}

/* ── Colour ───────────────────────────────────────────────────────────── */

const rgb = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255] as const;
};
const light = (hex: string) => {
  const [r, g, b] = rgb(hex);
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
};
const strong = (hex: string) => {
  const [r, g, b] = rgb(hex);
  const max = Math.max(r, g, b);
  return max ? (max - Math.min(r, g, b)) / max : 0;
};
/** What is read on a colour. */
const over = (hex: string) => (light(hex) > 0.5 ? "#0b0b0b" : "#ffffff");

/** The brand's loudest colour that stands off a ground: what is pressed, what is on. A brand of black and white has its ink. */
export function accentOf(colours: readonly string[], ground: string, ink: string) {
  let best = ink;
  let most = 0.18;
  for (const hex of colours) {
    const off = Math.abs(light(hex) - light(ground));
    const score = strong(hex) * (0.35 + Math.min(off, 0.5));
    if (score > most) {
      most = score;
      best = hex;
    }
  }
  return best;
}

/* ── Typography ───────────────────────────────────────────────────────── */

/** The pairing each brand was left in here. */
const CHOSEN = new Map<string, number>();
/** Which line of its copy each brand was left on. */
const READ = new Map<string, number>();

export function Type({ id, name, says, ground, ink }: { id: string; name: string; says?: string; ground: string; ink: string }) {
  const offer = offered(id);
  const [at, setAt] = useState(() => CHOSEN.get(id) ?? offer[0]);
  const pair = PAIRS[at] ?? PAIRS[offer[0]];
  // The name, on one line or two, as large as its room lets its letters be.
  const words = name.split(" ");
  const two = name.length > 11 && words.length > 1;
  const lines = two ? halves(words) : [name];
  // How wide its longest line is, in ems: a guess from the face's usual width until the face is here to be measured.
  const guess = Math.max(...lines.map((line) => line.length)) * pair.display.wide;
  const [measured, setMeasured] = useState<{ of: string; em: number } | null>(null);
  const face = `${pair.display.weight} 100px ${pair.display.family}`;
  const of = face + "|" + lines.join("|");
  useEffect(() => {
    let live = true;
    const measure = () => {
      const pen = document.createElement("canvas").getContext("2d");
      if (!live || !pen) return;
      pen.font = face;
      const em = Math.max(...lines.map((line) => pen.measureText(line).width / 100 + line.length * (pair.display.track ?? 0)));
      if (em > 0) setMeasured({ of, em });
    };
    document.fonts.load(face, name).then(measure, measure);
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [of]);
  const per = measured?.of === of ? measured.em : guess;
  return (
    <div
      className="bm-type"
      style={
        {
          "--bm-type-ground": ground,
          "--bm-type-ink": ink,
          "--bm-type-per": per.toFixed(3),
          "--bm-type-lines": two ? 2 : 1,
        } as CSSProperties
      }
    >
      <div className="bm-type-show">
        <p className="bm-type-name" style={{ fontFamily: pair.display.family, fontWeight: pair.display.weight, letterSpacing: `${pair.display.track ?? 0}em` }}>
          {two ? lines.map((line, n) => <span key={n}>{line}</span>) : name}
        </p>
        {says ? (
          <p className="bm-type-says" style={{ fontFamily: pair.body.family, fontWeight: pair.body.weight }}>
            {says}
          </p>
        ) : null}
        <p className="bm-type-abc" style={{ fontFamily: pair.body.family, fontWeight: pair.body.weight }}>
          ABCDEFGHIJKLMNOPQRSTUVWXYZ abcdefghijklmnopqrstuvwxyz 0123456789
        </p>
      </div>
      <div className="bm-type-pick" role="radiogroup" aria-label={`Typefaces, ${name}`}>
        {offer.map((n) => {
          const one = PAIRS[n];
          return (
            <button
              key={n}
              type="button"
              role="radio"
              aria-checked={n === at}
              className="bm-type-opt"
              onClick={() => {
                CHOSEN.set(id, n);
                setAt(n);
              }}
            >
              <b style={{ fontFamily: one.display.family, fontWeight: one.display.weight }}>Aa</b>
              <span>
                <strong>{one.display.name}</strong>
                <em>{one.body.name}</em>
              </span>
              <i aria-hidden="true" />
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** A name's words as two lines, as near the same length as they will go. */
function halves(words: readonly string[]): [string, string] {
  let best: [string, string] = [words.join(" "), ""];
  let least = Infinity;
  for (let i = 1; i < words.length; i++) {
    const a = words.slice(0, i).join(" ");
    const b = words.slice(i).join(" ");
    const long = Math.max(a.length, b.length);
    if (long < least) {
      least = long;
      best = [a, b];
    }
  }
  return best;
}

/* ── Details ──────────────────────────────────────────────────────────── */

type Kept = { on: boolean; level: number; count: number };
/** How each brand's parts were left. */
const SET = new Map<string, Kept>();

/**
 * The brand as the parts of an interface, larger than life: a switch, a
 * counter, its icon with a number on it, a slider and the dial the slider
 * turns, and a button. They work. The switch turns the whole box over, ink
 * for ground; the counter is the number on the icon.
 */
export function Details({ id, name, ground, ink, accent, mark }: { id: string; name: string; ground: string; ink: string; accent: string; mark: ReactNode }) {
  const [kept, setKept] = useState<Kept>(() => SET.get(id) ?? { on: true, level: 62, count: 3 });
  const keep = (next: Partial<Kept>) => {
    const to = { ...kept, ...next };
    SET.set(id, to);
    setKept(to);
  };
  const { on, level, count } = kept;
  // Switched off, the box is turned over, ink for ground; and what is pressed must still stand off it.
  const [floor, pen] = on ? [ground, ink] : [ink, ground];
  const loud = accent.toLowerCase() === floor.toLowerCase() ? pen : accent;
  // The dial: a ring of 100, of which the slider's share is drawn.
  const R = 38;
  const round = 2 * Math.PI * R;
  return (
    <div
      className="bm-ui"
      data-on={on ? "" : undefined}
      style={{ "--bm-ui-ground": floor, "--bm-ui-ink": pen, "--bm-ui-accent": loud, "--bm-ui-over": over(loud), "--bm-ui-level": level } as CSSProperties}
    >
      <button type="button" role="switch" aria-checked={on} aria-label="Switch" className="bm-ui-switch" onClick={() => keep({ on: !on })}>
        <i />
      </button>

      <div className="bm-ui-step" role="group" aria-label="Counter">
        <button type="button" aria-label="Fewer" onClick={() => keep({ count: Math.max(0, count - 1) })}>
          <svg viewBox="0 0 20 20" aria-hidden="true">
            <path d="M4 10 H16" />
          </svg>
        </button>
        <output>{count}</output>
        <button type="button" aria-label="More" onClick={() => keep({ count: Math.min(99, count + 1) })}>
          <svg viewBox="0 0 20 20" aria-hidden="true">
            <path d="M4 10 H16 M10 4 V16" />
          </svg>
        </button>
      </div>

      <div className="bm-ui-badge" role="img" aria-label={`${name}, ${count}`}>
        <svg viewBox="0 0 100 100" aria-hidden="true">
          {mark}
        </svg>
        {count ? <b>{count}</b> : null}
      </div>

      <label className="bm-ui-slide">
        <input type="range" min={0} max={100} step={1} value={level} aria-label="Level" onChange={(event) => keep({ level: Number(event.target.value) })} />
      </label>

      <div className="bm-ui-dial" role="img" aria-label={`${level} of 100`}>
        <svg viewBox="0 0 100 100" aria-hidden="true">
          <circle cx="50" cy="50" r={R} className="bm-ui-dial-way" />
          <circle cx="50" cy="50" r={R} className="bm-ui-dial-on" strokeDasharray={`${(round * level) / 100} ${round}`} transform="rotate(-90 50 50)" />
        </svg>
        <b>{level}</b>
      </div>

      <button type="button" className="bm-ui-go" onClick={() => keep({ count: Math.min(99, count + 1) })}>
        <span>{name}</span>
        <svg viewBox="0 0 20 20" aria-hidden="true">
          <path d="M4 10 H15 M10 4.5 L15.5 10 L10 15.5" />
        </svg>
      </button>
    </div>
  );
}

/* ── The phone screen ─────────────────────────────────────────────────── */

/**
 * The brand's software on a phone, standing over its photograph: a head
 * with the mark and the name, a card in the brand's loudest colour with a
 * button on it, two
 * rows with a switch each, and a bar of tabs. It is a picture of an
 * interface and nothing in it is pressed. It stands in the room between the
 * site's menu and the brands along the foot.
 */
export function Screen({ name, says, ground, ink, accent, colours, mark }: { name: string; says?: string; ground: string; ink: string; accent: string; colours: readonly string[]; mark: ReactNode }) {
  const others = colours.filter((c) => c.toLowerCase() !== ground.toLowerCase() && c.toLowerCase() !== accent.toLowerCase());
  const second = others.find((c) => strong(c) > 0.2) ?? ink;
  return (
    <div className="bm-scr-room">
      <div
        className="bm-scr"
        role="img"
        aria-label={`Software, ${name}`}
        style={{ "--bm-scr-ground": ground, "--bm-scr-ink": ink, "--bm-scr-accent": accent, "--bm-scr-over": over(accent), "--bm-scr-second": second } as CSSProperties}
      >
        <div className="bm-scr-head">
          <svg viewBox="0 0 100 100" aria-hidden="true">
            {mark}
          </svg>
          <p>{name}</p>
          <i />
        </div>
        <div className="bm-scr-card">
          <b />
          <i />
          <i />
        </div>
        {says ? <p className="bm-scr-says">{says}</p> : null}
        <div className="bm-scr-rows">
          <div>
            <i />
            <u data-on="" />
          </div>
          <div>
            <i />
            <u />
          </div>
        </div>
        <div className="bm-scr-tabs">
          <i data-on="" />
          <i />
          <i />
          <i />
        </div>
      </div>
    </div>
  );
}

/* ── Results ──────────────────────────────────────────────────────────── */

/**
 * What came of a brand, at the end of its slides: set on the page itself,
 * in no box, the way a paper sets its notes. A shipped brand has its
 * headline, what Ben did, and the notes, numbered, each with who said it.
 * A brand of the store has the store's line, what its buyer gets, and the
 * button that buys it (`buy`), which the page hands in.
 */
export function Results({ id, name, sale, buy }: { id: string; name: string; sale?: boolean; buy?: ReactNode }) {
  const style = { "--bm-sans": SANS, "--bm-mono": MONO } as CSSProperties;
  if (sale) {
    const offer = OFFERS[id];
    const includes = offer?.includes ?? ASSETS;
    return (
      <section className="bm-res" data-box="res" data-sale="" aria-label={`For sale, ${name}`} style={style}>
        <p className="bm-res-kick">For sale</p>
        <h3 className="bm-res-head">{PITCH}</h3>
        <p className="bm-res-label">Purchase includes</p>
        <ul className="bm-res-list">
          {includes.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
        <ul className="bm-res-terms">
          {TERMS.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
        {buy ? <div className="bm-res-buy">{buy}</div> : null}
      </section>
    );
  }
  const result = RESULTS[id];
  if (!result) return <section className="bm-res" data-box="res" aria-label={`Results, ${name}`} style={style} />;
  return (
    <section className="bm-res" data-box="res" aria-label={`Results, ${name}`} style={style}>
      <p className="bm-res-kick">Results</p>
      <h3 className="bm-res-head">{result.head}</h3>
      {result.role ? <p className="bm-res-role">{result.role}</p> : null}
      {result.notes ? (
        <ol className="bm-res-notes">
          {result.notes.map((note, n) => (
            <li key={n}>
              <span>{note.text}</span>
              {note.from ? <cite>{note.from}</cite> : null}
            </li>
          ))}
        </ol>
      ) : null}
    </section>
  );
}

/** Where a brand of the store is bought, or asked about. */
export const buyAt = (id: string) => OFFERS[id]?.page ?? ASK;
