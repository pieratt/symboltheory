import type { ReactNode } from "react";
import Wake from "./Wake";
import { AUTHOR, HEADLINE, INFO, LINKS, PIECES, SKETCHES, STATES, sketchHref, type PageId, type Piece } from "./pages";
import "./corner.css";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/**
 * Off since 10 December 2026, at Ben's asking: the menu is drawn on no page
 * and over no draft. Every page and the draft viewer still mount this, so
 * this one word takes it away everywhere, and would bring it back. The
 * sheet is still read, because the pages' own ground rules live in it.
 */
const SHOWN: boolean = false;

/** The dress: "" for the glass look (Ben's pick), or "block" (mono caps, flat, square). */
const SKIN = "";

function day(iso: string) {
  const [, m, d] = iso.split("-").map(Number);
  return `${MONTHS[m - 1]} ${d}`;
}

function fullDay(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

/** A row's one soft line: the first sentence of the text itself. */
function firstSentence(lead: string) {
  const cut = lead.match(/^.*?[.?!](?=\s|$)/);
  return cut ? cut[0] : lead;
}

/**
 * Before first paint: put back the tab, the grown column, the fold, the
 * place in the roll, the visited marks, the open row ("slx") and its open
 * commentary ("sll"), so the menu stands exactly as it was left — a page
 * load NEVER changes it. The menu is a notepad: nothing in it opens or
 * closes except under the hand. Kept inline, at the end of the markup.
 */
const RESTORE = `(function(){try{var c=document.currentScript.closest("[data-sl-corner]");var h=c.getAttribute("data-here")||"";var t="";try{t=sessionStorage.getItem("slt")||""}catch(e){}if(t==="info"){var p=c.querySelector(".sl-panel");if(p)p.setAttribute("data-tab",t);var bs=c.querySelectorAll("[data-tab-to]");for(var j=0;j<bs.length;j++)bs[j].setAttribute("aria-selected",String(bs[j].getAttribute("data-tab-to")===t))}var g="";try{g=sessionStorage.getItem("slb")||""}catch(e){}if(g==="1")c.setAttribute("data-big","");var m="";try{m=sessionStorage.getItem("slm")||""}catch(e){}if(m==="1"){c.setAttribute("data-min","");c.removeAttribute("data-big")}var sv=null;try{sv=JSON.parse(localStorage.getItem("slv")||"null")}catch(e){}if(!Array.isArray(sv))sv=[];if(h&&sv.indexOf(h)<0){sv.push(h);try{localStorage.setItem("slv",JSON.stringify(sv))}catch(e){}}for(var k=0;k<sv.length;k++){var vr=c.querySelector('[data-row="'+sv[k]+'"]');if(vr)vr.setAttribute("data-seen","")}var x=null;try{x=JSON.parse(sessionStorage.getItem("slx")||"null")}catch(e){try{x=sessionStorage.getItem("slx")}catch(e2){}}if(typeof x==="string"&&x)x=[x];if(Array.isArray(x))for(var q=0;q<x.length;q++){var xr=c.querySelector('[data-row="'+x[q]+'"]');if(xr)xr.setAttribute("data-x","")}var L=null;try{L=JSON.parse(sessionStorage.getItem("sll")||"null")}catch(e){try{L=sessionStorage.getItem("sll")}catch(e2){}}if(typeof L==="string"&&L)L=[L];if(Array.isArray(L))for(var w=0;w<L.length;w++){var la=c.querySelector('.sl-logs a[href="'+L[w]+'"]');if(la){var li=la.closest("li");if(li)li.setAttribute("data-x","")}}var sY=null;try{sY=JSON.parse(sessionStorage.getItem("sly")||"null")}catch(e){}if(sY){var ro=c.querySelector(".sl-roll");var tb=t==="info"?t:"index";if(ro&&sY[tb])ro.scrollTop=sY[tb]}}catch(e){}})();`;

type LogEntry = { date: string; text: string; href?: string; summary?: string; by?: string; at?: string };

/**
 * A log as rows: dated, each one quiet line. One with a commentary
 * unfolds it in place (data-x, the script's doing); one that is only a
 * dated draft opens it.
 */
function Logs({ entries }: { entries: readonly LogEntry[] }) {
  if (!entries.length) return null;
  return (
    <ol className="sl-logs">
      {entries.map((entry) => {
        const signed = [entry.by, entry.at].filter(Boolean).join(" · ");
        const bar = (
          <>
            <span className="sl-ldate">{day(entry.date)}</span>
            <span className="sl-lnote">{entry.text}</span>
          </>
        );
        return (
          <li key={entry.date + entry.text} suppressHydrationWarning>
            {entry.href ? (
              <a className="sl-lbar" href={entry.href}>
                {bar}
              </a>
            ) : (
              <div className="sl-lbar">{bar}</div>
            )}
            {entry.summary ? (
              <>
                <button type="button" className="sl-lmore" aria-expanded="false" aria-label="Commentary" suppressHydrationWarning />
                <div className="sl-lx">
                  {/* A commentary in a model's hand owns up to it. */}
                  <p className="sl-lsum">{entry.by ? `sloppy/ ${entry.summary}` : entry.summary}</p>
                  {signed ? <p className="sl-lby">{signed}</p> : null}
                  <button type="button" className="sl-lcopy" suppressHydrationWarning>
                    Copy
                  </button>
                </div>
              </>
            ) : null}
          </li>
        );
      })}
    </ol>
  );
}

/**
 * One row of the menu: the title, the piece's first sentence, when and how
 * many logs; a page already visited carries data-seen (localStorage "slv")
 * and says so with a gray name. Read more (data-x) unfolds the piece in
 * place: a few paragraphs, the acts, and its whole log beneath, newest
 * first. One row open at a time, and the same everywhere.
 */
function Row({ piece, here }: { piece: Piece; here: boolean }) {
  const live = piece.state === "open" && !!piece.href;
  const n = PIECES.findIndex((p) => p.id === piece.id) + 1;
  const logs = (SKETCHES[piece.id] ?? []).slice().reverse();
  const text = piece.text ?? (piece.line ? [piece.line] : []);
  return (
    <li
      className="sl-row"
      data-row={piece.id}
      data-live={live ? "" : undefined}
      data-prog={live ? undefined : ""}
      data-here={here ? "" : undefined}
      data-href={piece.href}
      suppressHydrationWarning
    >
      <div className="sl-bar" data-go={live && !here ? piece.href : undefined} suppressHydrationWarning>
        <span className="sl-tt">
          <span className="sl-name">{piece.title}</span>
          {here && text.length ? <span className="sl-sub">{firstSentence(text[0])}</span> : null}
          <span className="sl-meta">
            {piece.date ? (
              <span data-ago={piece.date} suppressHydrationWarning>
                {day(piece.date)}
              </span>
            ) : (
              <span>{STATES[piece.state]}</span>
            )}
            {logs.length ? <span>{logs.length === 1 ? "1 log" : `${logs.length} logs`}</span> : live ? <span>New</span> : null}
            <button type="button" data-more aria-expanded="false" suppressHydrationWarning>
              Read more
            </button>
          </span>
        </span>
        <button type="button" className="sl-rmore" data-more aria-expanded="false" aria-label="Expand" suppressHydrationWarning />
      </div>
      <div className="sl-x">
        <div
          className="sl-post"
          data-kicker={`${HEADLINE} ${n}:`}
          data-title={piece.title}
          data-by={piece.date ? `${fullDay(piece.date)}, ${AUTHOR}` : `${STATES[piece.state]}, ${AUTHOR}`}
        >
          {text.map((p) => (
            <p key={p}>{p}</p>
          ))}
        </div>
        <div className="sl-acts">
          {text.length ? (
            <button type="button" data-act="read">
              Expand
            </button>
          ) : null}
          <button type="button" data-act="link">
            Copy link
          </button>
          {piece.state === "sponsor" ? (
            <a data-act="sponsor" href={`mailto:${LINKS.email}?subject=${encodeURIComponent(`Sponsor: ${piece.title}`)}`}>
              Sponsor
            </a>
          ) : null}
          <button type="button" data-act="shut">
            Close
          </button>
        </div>
      </div>
      {logs.length ? (
        <div className="sl-rowlogs">
          <Logs
            entries={logs.map((sketch) => ({
              date: sketch.date,
              text: sketch.note,
              href: sketchHref(piece.id, sketch),
              summary: sketch.summary,
              by: sketch.by,
              at: sketch.at,
            }))}
          />
        </div>
      ) : null}
    </li>
  );
}

/** A plain outward row: the same shape as a piece's, for the Info tab's links. */
function LinkRow({ name, sub, href, out }: { name: string; sub: string; href: string; out?: boolean }) {
  return (
    <li className="sl-row">
      <a className="sl-bar" href={href} {...(out ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
        <span className="sl-tt">
          <span className="sl-name">{name}</span>
          <span className="sl-sub">{sub}</span>
        </span>
      </a>
    </li>
  );
}

/**
 * The menu, over the top left of every page: a black pill with the name,
 * three counted tabs, then the pieces as white rows — the open ones newest
 * first, the ones in progress dimmed beneath them. The triangle at the
 * foot grows it into a column the full height of the window. It is the
 * same menu everywhere; what it shows is kept across pages
 * (sessionStorage), so nothing in it moves except under the hand.
 */
export default function Corner({
  page,
}: {
  /** The page this corner is on, if it is a piece's own page. */
  page?: PageId;
  /** Said by older pages; the menu is the same everywhere and shows none of it. */
  children?: ReactNode;
  /** Said by older pages; the menu no longer needs any of them. */
  date?: string;
  line?: string;
  open?: boolean;
  sketch?: string;
  name?: string;
  sections?: unknown;
}) {
  if (!SHOWN) return null;

  const newest =(a: Piece, b: Piece) => ((a.date ?? "") < (b.date ?? "") ? 1 : (a.date ?? "") > (b.date ?? "") ? -1 : 0);
  const lives = PIECES.filter((p) => p.state === "open").slice().sort(newest);
  const making = PIECES.filter((p) => p.state !== "open");
  const shown = [...lives, ...making];

  return (
    <div className="sl-corner" data-sl-corner data-skin={SKIN || undefined} data-here={page ?? ""} suppressHydrationWarning>
      <div className="sl-panel" data-sl-clear="corner" data-tab="index" suppressHydrationWarning>
        <h1 className="sl-head">
          <a href="/">{HEADLINE}</a>
          <button type="button" className="sl-fold" data-fold aria-label="Fold the menu" suppressHydrationWarning />
        </h1>
        <div className="sl-box">
          <div className="sl-tabs" role="tablist" aria-label={HEADLINE}>
            <button type="button" role="tab" data-tab-to="index" aria-selected="true" suppressHydrationWarning>
              <span className="sl-tabname">Index</span>
              <span className="sl-tabnum">{shown.length}</span>
            </button>
            <button type="button" role="tab" data-tab-to="info" aria-selected="false" suppressHydrationWarning>
              <span className="sl-tabname">Info</span>
              <span className="sl-tabnum">5</span>
            </button>
          </div>
          <nav className="sl-roll" aria-label={HEADLINE}>
            <ol className="sl-list" data-view="index">
              {lives.map((piece) => (
                <Row key={piece.id} piece={piece} here={piece.id === page} />
              ))}
              {making.length ? <li className="sl-next">Next:</li> : null}
              {making.map((piece) => (
                <li key={piece.id} className="sl-row" data-row={piece.id} data-prog="" suppressHydrationWarning>
                  <div className="sl-bar">
                    <span className="sl-tt">
                      <span className="sl-name">{piece.title}</span>
                      <span className="sl-meta">
                        <span>{STATES[piece.state]}</span>
                      </span>
                    </span>
                  </div>
                </li>
              ))}
            </ol>
            <div className="sl-view" data-view="info">
              <ol className="sl-list">
                <li className="sl-row" data-row="info" suppressHydrationWarning>
                  <div className="sl-bar">
                    <span className="sl-tt">
                      <span className="sl-name">About</span>
                      {INFO.length ? <span className="sl-sub">{firstSentence(INFO[0])}</span> : null}
                      <span className="sl-meta">
                        <button type="button" data-more aria-expanded="false" suppressHydrationWarning>
                          Read more
                        </button>
                      </span>
                    </span>
                    <button type="button" className="sl-rmore" data-more aria-expanded="false" aria-label="Expand" suppressHydrationWarning />
                  </div>
                  <div className="sl-x">
                    <div className="sl-post">
                      {INFO.map((p) => (
                        <p key={p}>{p}</p>
                      ))}
                    </div>
                  </div>
                </li>
                <LinkRow name="Email" sub={LINKS.email} href={`mailto:${LINKS.email}`} />
                <LinkRow name="X" sub="@pieratt" href={LINKS.x} out />
                <LinkRow name="Instagram" sub="@pieratt" href={LINKS.ig} out />
                <LinkRow name="Work" sub="pieratt.com" href={LINKS.work} />
              </ol>
            </div>
          </nav>
          <button type="button" className="sl-grow" data-grow aria-label="Full height" />
        </div>
      </div>
      <dialog className="sl-reader">
        <div className="sl-reader-in">
          <button type="button" className="sl-reader-shut" data-act="close">
            Close
          </button>
          <p className="sl-reader-kicker" data-slot="kicker" />
          <h2 className="sl-reader-title" data-slot="title" />
          <p className="sl-reader-by" data-slot="by" />
          <div className="sl-reader-body" data-slot="body" />
        </div>
      </dialog>
      <script dangerouslySetInnerHTML={{ __html: RESTORE }} />
      <Wake />
    </div>
  );
}
