"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from "react";
import { briefOf, type Brief } from "./briefs";
import "./picture.css";

/**
 * A brand's picture: a photograph, made by an image model from a prompt,
 * with a window of the brand's software standing over it.
 *
 * The photographs are files in public/brandmaker/pictures, listed in
 * index.json there with the prompt each was made from. A brand shows the
 * one that was kept, or else its newest draft.
 *
 * Beside `npm run dev` the box is also the workshop. Under the pointer it
 * has a row of small controls: the drafts to go through, Keep, Again (the
 * same prompt once more) and Brief. Brief opens the form: what the brand
 * is, what the picture shows, how it feels. Under those, Write prompt has
 * the writer turn them into a prompt, which can be changed by hand, and
 * under the prompt, Draw picture sends it off and shuts the form on the
 * picture that comes back. None of that is on the published site, which has no workshop
 * to ask (app/api/brandmaker/picture).
 */

type Draft = { file: string; prompt: string; model: string; at: string };
type Entry = { brief?: Brief; prompt?: string; kept?: string; drafts: Draft[] };
type Index = { brands: Record<string, Entry> };

const AT = "/brandmaker/pictures/";
const WORKSHOP = process.env.NODE_ENV === "development";

/* The list is read once and shared by every box that shows a picture. */
let index: Index | null = null;
let asked = false;
const heard = new Set<() => void>();
const tell = () => heard.forEach((fn) => fn());
const hear = (fn: () => void) => {
  heard.add(fn);
  return () => {
    heard.delete(fn);
  };
};

function load() {
  if (asked) return;
  asked = true;
  fetch(AT + "index.json", { cache: "no-store" })
    .then((res) => (res.ok ? res.json() : { brands: {} }))
    .catch(() => ({ brands: {} }))
    .then((got: Index) => {
      index = got?.brands ? got : { brands: {} };
      tell();
    });
}

function put(brand: string, entry: Entry) {
  index = { brands: { ...(index?.brands ?? {}), [brand]: entry } };
  tell();
}

function useEntry(id: string) {
  const all = useSyncExternalStore(
    hear,
    () => index,
    () => null
  );
  useEffect(load, []);
  return all?.brands[id];
}

async function ask(body: Record<string, unknown>) {
  const res = await fetch("/api/brandmaker/picture", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const got = await res.json().catch(() => ({ error: "No answer" }));
  if (!res.ok || got.error) throw new Error(got.error ?? "It failed");
  return got.entry as Entry;
}

export default function Picture({
  id,
  name,
  says,
  ground,
  ink,
  colours,
  tokens,
  mark,
  screen,
}: {
  id: string;
  name: string;
  says?: string;
  /** The window's own two colours. */
  ground: string;
  ink: string;
  /** The brand's colours, for the window's cards. */
  colours: readonly string[];
  /** The same by name, for the writer. */
  tokens: readonly string[];
  /** The brand's mark, drawn in a square of 100. */
  mark: ReactNode;
  /** What stands over the photograph in place of the window, where a draft draws its own (the twelfth: a phone's screen). */
  screen?: ReactNode;
}) {
  const entry = useEntry(id);
  const drafts = entry?.drafts ?? [];
  /** The draft that was asked for by hand, where one was. */
  const [at, setAt] = useState<string | null>(null);
  const shown = drafts.find((d) => d.file === at) ?? drafts.find((d) => d.file === entry?.kept) ?? drafts[drafts.length - 1];

  // The cards are the colours the window is not; a brand of two colours has them in its ink, each fainter.
  const others = colours.filter((c) => c.toLowerCase() !== ground.toLowerCase());
  const cards = [0, 1, 2].map((n) => (others.length > 1 ? { background: others[n % others.length] } : { background: ink, opacity: [1, 0.5, 0.22][n] }));

  return (
    <div className="bp" style={{ "--bp-ground": ground, "--bp-ink": ink } as CSSProperties}>
      {shown ? <img key={shown.file} className="bp-photo" src={AT + shown.file} alt="" draggable={false} /> : null}
      {screen ?? (
      <div className="bp-win" role="img" aria-label={`Software, ${name}`}>
        <div className="bp-bar">
          <i />
          <i />
          <i />
        </div>
        <div className="bp-side">
          <svg className="bp-mark" viewBox="0 0 100 100" aria-hidden="true">
            {mark}
          </svg>
          <i />
          <i />
          <i />
          <i />
        </div>
        <div className="bp-main">
          <p className="bp-name">{name}</p>
          {says ? <p className="bp-says">{says}</p> : null}
          <div className="bp-cards">
            {cards.map((style, n) => (
              <i key={n} style={style} />
            ))}
          </div>
          <div className="bp-rows">
            <i />
            <i />
            <i />
          </div>
        </div>
      </div>
      )}
      {WORKSHOP ? <Workshop id={id} name={name} says={says} tokens={tokens} entry={entry} shown={shown} show={setAt} /> : null}
    </div>
  );
}

function Workshop({
  id,
  name,
  says,
  tokens,
  entry,
  shown,
  show,
}: {
  id: string;
  name: string;
  says?: string;
  tokens: readonly string[];
  entry: Entry | undefined;
  shown: Draft | undefined;
  show: (file: string | null) => void;
}) {
  const drafts = entry?.drafts ?? [];
  const [open, setOpen] = useState(false);
  /** The form and the prompt as they have been typed here, where they have been. */
  const [typed, setTyped] = useState<Brief | null>(null);
  const [written, setWritten] = useState<string | null>(null);
  const [busy, setBusy] = useState<"" | "write" | "draft">("");
  const [failed, setFailed] = useState("");
  const brief = typed ?? entry?.brief ?? briefOf(id);
  const prompt = written ?? entry?.prompt ?? shown?.prompt ?? "";
  const n = shown ? drafts.indexOf(shown) : -1;

  // A wheel over the form is the form's own, and does not turn the page under it.
  const form = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = form.current;
    if (!el) return;
    const own = (event: WheelEvent) => event.stopPropagation();
    el.addEventListener("wheel", own);
    return () => el.removeEventListener("wheel", own);
  }, [open]);

  const run = async (what: "write" | "draft", body: Record<string, unknown>) => {
    setBusy(what);
    setFailed("");
    try {
      const next = await ask({ do: what, brand: id, ...body });
      put(id, next);
      return next;
    } catch (error) {
      setFailed(error instanceof Error ? error.message : "It failed");
      return null;
    } finally {
      setBusy("");
    }
  };
  const write = async () => {
    const next = await run("write", { name, says, colours: tokens, brief });
    if (next) setWritten(null);
  };
  const draft = async (from: string) => {
    const next = await run("draft", { prompt: from, brief });
    if (!next) return;
    show(next.drafts[next.drafts.length - 1].file);
    // The form lies over the picture, so it gets out of the way of the new one.
    setOpen(false);
  };
  const keep = async () => {
    if (!shown) return;
    try {
      put(id, await ask({ do: "keep", brand: id, file: entry?.kept === shown.file ? "" : shown.file }));
    } catch (error) {
      setFailed(error instanceof Error ? error.message : "It failed");
    }
  };
  const field = (key: keyof Brief, label: string) => (
    <label className="bp-field">
      <span>{label}</span>
      <textarea rows={2} value={brief[key]} onChange={(event) => setTyped({ ...brief, [key]: event.target.value })} />
    </label>
  );

  return (
    <>
      <div className="bp-tools" data-open={open ? "" : undefined}>
        {drafts.length > 1 ? (
          <>
            <button type="button" aria-label="Draft before" onClick={() => show(drafts[(n - 1 + drafts.length) % drafts.length].file)}>
              ‹
            </button>
            <span>
              {n + 1}/{drafts.length}
            </span>
            <button type="button" aria-label="Draft after" onClick={() => show(drafts[(n + 1) % drafts.length].file)}>
              ›
            </button>
          </>
        ) : null}
        {shown ? (
          <>
            <button type="button" aria-pressed={entry?.kept === shown.file} onClick={keep}>
              Keep
            </button>
            <button type="button" disabled={!!busy} onClick={() => draft(shown.prompt)}>
              {busy === "draft" && !open ? "Drawing" : "Again"}
            </button>
          </>
        ) : null}
        <button type="button" aria-pressed={open} onClick={() => setOpen(!open)}>
          Brief
        </button>
        {failed && !open ? <span className="bp-failed">{failed}</span> : null}
      </div>
      {open ? (
        <div className="bp-form" ref={form}>
          {field("about", "About")}
          {field("picture", "Picture")}
          {field("feel", "Feel")}
          {/* Each button stands under what it reads: the three lines make the prompt, and the prompt makes the picture. */}
          <div className="bp-do">
            <button type="button" disabled={!!busy} onClick={write}>
              {busy === "write" ? "Writing" : "Write prompt"}
            </button>
          </div>
          <label className="bp-field" data-long="">
            <span>Prompt</span>
            <textarea rows={5} value={prompt} onChange={(event) => setWritten(event.target.value)} />
          </label>
          <div className="bp-do">
            <button type="button" disabled={!!busy || !prompt.trim()} onClick={() => draft(prompt)}>
              {busy === "draft" ? "Drawing" : "Draw picture"}
            </button>
            {failed ? <span className="bp-failed">{failed}</span> : null}
          </div>
        </div>
      ) : null}
    </>
  );
}
