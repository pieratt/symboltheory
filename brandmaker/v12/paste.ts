import { MARKS, type Mark } from "./marks";

/**
 * A symbol that is pasted in.
 *
 * Anyone may paste an SVG over a brand's symbol, and it is then that
 * brand's symbol wherever the page draws it. It is theirs alone: it is kept
 * in their own browser and nowhere else. Only beside the dev server can one
 * be kept for good, which writes it over the brand's file in
 * brandmaker/art (app/api/brandmaker/mark).
 *
 * What is pasted is never put in the page as it came. It is read in a
 * document of its own, where nothing in it can run, and only shapes,
 * groups and gradients are taken from it, by name, with only the
 * attributes a drawing needs. Scripts, pictures, type, links, filters,
 * masks and anything that points outside the file are left behind, and so
 * is everything a drawing program adds for itself. Each shape is then
 * asked what it is painted with, as the browser works it out from the
 * file's styles, and is written out again with that and nothing else; a
 * background the size of the artboard is dropped, and the drawing is cut
 * to what is left.
 */

export type Pasted = Mark & {
  /** The file as it was pasted, for whoever may keep it. */
  raw: string;
};

// One map however many times this file is loaded: beside the dev server a kept mark loads it again, and what is on the page must still be able to let go of what it holds.
const held = globalThis as typeof globalThis & { __bmPasted?: Map<string, Pasted> };
const pasted = (held.__bmPasted ??= new Map<string, Pasted>());
const KEY = "bm-pasted-v1";
/** No drawing a brand needs is larger than this. */
const MOST = 600_000;

/** A mark as it is to be drawn: the one that was pasted over it, or its own. */
export const drawn = (id: string): Mark => pasted.get(id) ?? MARKS[id];
export const pastedOver = (id: string) => pasted.get(id);

const save = () => {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(pasted)));
  } catch {
    // There is no room, or no leave: it lasts as long as the page does.
  }
};

/** What was pasted here before, by the marks it was pasted over. */
export function restore(): string[] {
  try {
    const kept = JSON.parse(window.localStorage.getItem(KEY) ?? "{}") as Record<string, Pasted>;
    for (const [id, mark] of Object.entries(kept)) if (id in MARKS && typeof mark?.raw === "string") put(id, mark.raw, false);
  } catch {
    // Nothing that can be read is nothing kept.
  }
  return [...pasted.keys()];
}

/** A drawing is put over a mark. It answers whether there was a drawing in it; one that cannot be read is not one. */
export function put(id: string, text: string, keep = true) {
  let mark: Pasted | null = null;
  try {
    mark = clean(text, id);
  } catch {
    mark = null;
  }
  if (!mark) return false;
  pasted.set(id, mark);
  if (keep) save();
  return true;
}

export function drop(id: string) {
  if (!pasted.delete(id)) return;
  save();
}

/** Whether there is a drawing in it at all, before anything is done with it. */
export const looksDrawn = (text: string) => /<svg[\s>]/i.test(text) && text.length <= MOST;

/* ── What is kept of a file ───────────────────────────────────────────── */

const SVG = "http://www.w3.org/2000/svg";
const SHAPES = new Set(["path", "rect", "circle", "ellipse", "line", "polyline", "polygon"]);
const KEPT = new Set([...SHAPES, "svg", "g", "defs", "lineargradient", "radialgradient", "stop", "style"]);

/** Where a shape is, by what it is. */
const PLACE: Record<string, readonly string[]> = {
  path: ["d"],
  rect: ["x", "y", "width", "height", "rx", "ry"],
  circle: ["cx", "cy", "r"],
  ellipse: ["cx", "cy", "rx", "ry"],
  line: ["x1", "y1", "x2", "y2"],
  polyline: ["points"],
  polygon: ["points"],
};
const RUN = ["x1", "y1", "x2", "y2", "cx", "cy", "r", "fx", "fy", "gradientUnits", "gradientTransform", "spreadMethod"];

const esc = (value: string) => value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const attr = (name: string, value: string | null) => (value === null || value === "" ? "" : ` ${name}="${esc(value)}"`);

/** A colour as the browser gives it back, as a number with six places, and how much of it is there. */
function colour(value: string): { hex: string; alpha: number } | null {
  const got = /^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/.exec(value.trim());
  if (!got) return null;
  const hex = "#" + [got[1], got[2], got[3]].map((n) => Math.round(Math.max(0, Math.min(255, Number(n)))).toString(16).padStart(2, "0")).join("");
  const alpha = got[4] === undefined ? 1 : got[4].endsWith("%") ? Number(got[4].slice(0, -1)) / 100 : Number(got[4]);
  return { hex, alpha };
}

const pale = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.93;
};

type Paint = { none: true } | { hex: string; alpha: number } | { run: string };

function paint(value: string, runs: Map<string, string>): Paint {
  const to = /^url\(\s*["']?#([^"')]+)["']?\s*\)/.exec(value.trim());
  if (to) return runs.has(to[1]) ? { run: runs.get(to[1])! } : { none: true };
  const flat = colour(value);
  return flat && flat.alpha > 0 ? flat : { none: true };
}

/**
 * The file, read and cut down: what it draws, as the page's own marks are
 * kept (marks.ts). With one colour in it, that colour is the brand's to
 * give, as the first colour of the mark it stands for is; with more, it
 * keeps its own. In one ink every colour is the ink, and white, where there
 * is anything else, is a hole.
 */
export function clean(text: string, id: string): Pasted | null {
  if (typeof window === "undefined" || text.length > MOST) return null;
  const from = text.search(/<svg[\s>]/i);
  const to = text.toLowerCase().lastIndexOf("</svg>");
  if (from < 0 || to < from) return null;
  const raw = text.slice(from, to + 6);

  // Read where nothing can run: a parsed document is never drawn, and its scripts are never started.
  // One copied out of a page's own markup says nothing of what it is (it has no xmlns), and is read as a page reads it.
  let file = new DOMParser().parseFromString(raw, "image/svg+xml");
  if (file.querySelector("parsererror") || file.documentElement.namespaceURI !== SVG) file = new DOMParser().parseFromString(raw, "text/html");
  const root = file.querySelector("svg");
  if (!root || root.namespaceURI !== SVG) return null;

  // Everything that is not a shape, a group, a gradient or a style goes, and so does every attribute that could do anything.
  const strip = (el: Element) => {
    for (const child of [...el.children]) {
      const name = child.localName.toLowerCase();
      // A link or a switch round a shape is taken off it, and the shape kept.
      if (name === "a" || name === "switch") child.replaceWith(...child.childNodes);
      else if (!KEPT.has(name)) child.remove();
    }
    for (const child of [...el.children]) strip(child);
    for (const one of [...el.attributes]) {
      const name = one.name.toLowerCase();
      if (name.startsWith("on") || name === "href" || name.endsWith(":href") || name.startsWith("xmlns") || /url\(\s*["']?(?!#)/i.test(one.value) || /javascript:/i.test(one.value)) el.removeAttribute(one.name);
    }
  };
  strip(root);
  for (const style of root.querySelectorAll("style")) {
    style.textContent = (style.textContent ?? "").replace(/@import[^;]*;?/gi, "").replace(/url\(\s*["']?(?!#)[^)]*\)/gi, "none");
  }

  // Then it is stood where it can be measured and asked about, out of sight and apart from the page's own styles.
  const stand = document.createElement("div");
  // Out of sight by where it is, and not by being hidden: what is hidden answers that it is, all the way down.
  stand.style.cssText = "position:fixed;left:-99999px;top:0;width:1000px;height:1000px;opacity:0;pointer-events:none";
  const apart = stand.attachShadow({ mode: "closed" });
  const live = document.importNode(root, true) as unknown as SVGSVGElement;
  apart.appendChild(live);
  document.body.appendChild(stand);
  try {
    // Gradients, under names of this mark's own, so that two brands' never meet.
    const runs = new Map<string, string>();
    let defs = "";
    live.querySelectorAll("linearGradient, radialGradient").forEach((run, n) => {
      const was = run.getAttribute("id");
      if (!was) return;
      const name = `bm-p-${id}-${n}`;
      runs.set(was, name);
      const stops = [...run.querySelectorAll("stop")]
        .map((stop) => {
          const seen = getComputedStyle(stop);
          const at = colour(seen.stopColor);
          return at ? `<stop${attr("offset", stop.getAttribute("offset"))} stop-color="${at.hex}" stop-opacity="${(at.alpha * Number(seen.stopOpacity || 1)).toFixed(3)}"/>` : "";
        })
        .join("");
      defs += `<${run.localName} id="${name}"${RUN.map((a) => attr(a, run.getAttribute(a))).join("")}>${stops}</${run.localName}>`;
    });

    const view = live.viewBox?.baseVal;
    const board = view && view.width > 0 ? view.width * view.height : 0;
    const hues = new Map<string, number>();
    let shaded = false;
    let first = true;
    let widest = 0;
    type Piece = { art: string; ink: string };

    const walk = (el: Element): Piece | null => {
      const tag = el.localName;
      const seen = getComputedStyle(el);
      if (seen.display === "none" || seen.visibility === "hidden" || tag === "defs" || tag === "style") return null;
      const dim = Number(seen.opacity);
      const faint = dim < 1 ? ` opacity="${dim.toFixed(3)}"` : "";
      const turn = attr("transform", el.getAttribute("transform"));
      if (tag === "g" || tag === "svg") {
        const inside = [...el.children].map(walk).filter((piece): piece is Piece => !!piece);
        if (!inside.length) return null;
        const open = `<g${tag === "g" ? turn + faint : ""}>`;
        return { art: open + inside.map((piece) => piece.art).join("") + "</g>", ink: open + inside.map((piece) => piece.ink).join("") + "</g>" };
      }
      if (!SHAPES.has(tag)) return null;
      const fill = paint(seen.fill, runs);
      const line = Number.parseFloat(seen.strokeWidth) > 0 ? paint(seen.stroke, runs) : ({ none: true } as Paint);
      if ("none" in fill && "none" in line) return null;
      // The artboard, painted in: the first thing in the file, a plain rectangle as large as the file itself.
      const box = (el as SVGGraphicsElement).getBBox();
      const whole = first && tag === "rect" && board > 0 && box.width * box.height > board * 0.98 && "none" in line;
      first = false;
      if (whole) return null;
      if (!(box.width > 0 || box.height > 0)) return null;

      const place = PLACE[tag].map((a) => attr(a, el.getAttribute(a))).join("");
      const rule = seen.fillRule === "evenodd" ? ' fill-rule="evenodd"' : "";
      const stroke = "none" in line ? "" : `stroke-width:${Number.parseFloat(seen.strokeWidth)};stroke-linecap:${seen.strokeLinecap};stroke-linejoin:${seen.strokeLinejoin};stroke-miterlimit:${Number.parseFloat(seen.strokeMiterlimit) || 4};`;
      if (!("none" in line)) widest = Math.max(widest, Number.parseFloat(seen.strokeWidth));
      const as = (what: Paint, ink: boolean) => {
        if ("none" in what) return "none";
        if ("run" in what) {
          shaded = true;
          return ink ? "currentColor" : `url(#${what.run})`;
        }
        if (!ink) hues.set(what.hex, (hues.get(what.hex) ?? 0) + box.width * box.height);
        return ink ? (pale(what.hex) ? "\u0000hole" : "currentColor") : `\u0000${what.hex}`;
      };
      const strength = (what: Paint, more: string, name: string) => {
        const much = ("alpha" in what ? what.alpha : 1) * Number(more || 1);
        return much < 1 ? `${name}:${much.toFixed(3)};` : "";
      };
      const made = (ink: boolean) =>
        `<${tag}${place}${turn}${faint}${rule} style="fill:${as(fill, ink)};stroke:${as(line, ink)};${stroke}${strength(fill, seen.fillOpacity, "fill-opacity")}${strength(line, seen.strokeOpacity, "stroke-opacity")}"/>`;
      return { art: made(false), ink: made(true) };
    };

    const all = walk(live);
    if (!all) return null;

    // Cut to what is left, with room for the widest line.
    const edge = document.createElementNS(SVG, "svg");
    edge.innerHTML = all.ink.replace(/\u0000hole/g, "#000");
    apart.appendChild(edge);
    const bounds = (edge.firstElementChild as SVGGraphicsElement).getBBox();
    if (!(bounds.width > 0 && bounds.height > 0)) return null;
    const room = widest / 2;
    const box = [bounds.x - room, bounds.y - room, bounds.width + 2 * room, bounds.height + 2 * room].map((n) => Number(n.toFixed(2))) as [number, number, number, number];

    const slots = [...hues.entries()].sort((a, b) => b[1] - a[1]);
    const total = slots.reduce((sum, [, much]) => sum + much, 0) || 1;
    const one = slots.length === 1 && !shaded;
    // One colour is the brand's to give; several are the drawing's own. A hole is only a hole where there is something else to be the ink.
    const art = all.art.replace(/\u0000(#[0-9a-f]{6})/g, (_, hex: string) => (one ? `var(--bm-${id}-k0,${hex})` : hex));
    const dark = slots.some(([hex]) => !pale(hex)) || shaded;
    const ink = all.ink.replace(/\u0000hole/g, dark ? "var(--bm-under,#fff)" : "currentColor");
    return {
      box,
      shaded,
      slots: slots.map(([hex, much]) => [hex, Number((much / total).toFixed(3))] as const),
      kept: [],
      from: "pasted",
      art: (defs ? `<defs>${defs}</defs>` : "") + art,
      ink,
      raw,
    };
  } finally {
    stand.remove();
  }
}
