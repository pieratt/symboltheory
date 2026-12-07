import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

/**
 * The pictures' workshop. It runs only beside `npm run dev`, on this
 * machine: it spends money (FAL_KEY, in .env.local) and writes files, so on
 * the site as it is published it answers 404 and the page shows only what
 * was kept.
 *
 * Three things are asked of it, all by POST:
 *   write  a brief (the form) is given to a writer, which answers a prompt.
 *   draft  a prompt is given to the image model; the picture is saved in
 *          public/brandmaker/pictures and listed in index.json there.
 *   keep   one of a brand's drafts is marked as the one the page shows.
 */
export const dynamic = "force-dynamic";

const DIR = path.join(process.cwd(), "public", "brandmaker", "pictures");
const INDEX = path.join(DIR, "index.json");

/** What draws the drafts, and what writes their prompts: both through fal, on the one key. */
const PAINTER = "blackforestlabs/flux-3.1/fast/text-to-image";
const WRITER = "anthropic/claude-sonnet-5";

type Brief = { about: string; picture: string; feel: string };
type Draft = { file: string; prompt: string; model: string; at: string };
type Entry = { brief?: Brief; prompt?: string; kept?: string; drafts: Draft[] };
type Index = { brands: Record<string, Entry> };

const WRITE = `You write prompts for an image model. Each prompt is for one stock photograph that will sit behind a software window in a brand presentation, the way a product screenshot floats over a landscape on a company's site.

You are given a brand, the brief for its photograph, and its colours. Write one prompt of 45 to 70 words that describes that photograph: the subject, the place, the light, the lens and the framing. Keep to the brief; where it leaves something open, choose what suits the brand.

Rules for every picture:
- A real photograph: natural light, believable colour, fine grain. Not an illustration, not a render.
- Wide and open, with room in it. The middle of the frame stays quiet, because the window will cover it; what matters sits toward the edges or the horizon.
- The brand's colours come through what is in the scene and its light, never as a tint or a graphic.
- No text, letters, logos, signs, screens, interfaces or watermarks anywhere. Do not name the brand.
- No recognisable people; a figure is small, distant or seen from behind.

Answer with the prompt alone.`;

/** One change to the list at a time. */
let line: Promise<unknown> = Promise.resolve();

async function read(): Promise<Index> {
  try {
    return JSON.parse(await readFile(INDEX, "utf8")) as Index;
  } catch {
    return { brands: {} };
  }
}

function change<T>(to: (index: Index) => T): Promise<{ index: Index; made: T }> {
  const next = line.then(async () => {
    const index = await read();
    const made = to(index);
    await mkdir(DIR, { recursive: true });
    await writeFile(INDEX, JSON.stringify(index, null, 2) + "\n");
    return { index, made };
  });
  line = next.catch(() => undefined);
  return next;
}

async function fal(endpoint: string, body: unknown) {
  const res = await fetch(`https://fal.run/${endpoint}`, {
    method: "POST",
    headers: { Authorization: `Key ${process.env.FAL_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`fal ${res.status}: ${text.slice(0, 300)}`);
  return JSON.parse(text);
}

const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const briefOf = (v: unknown): Brief => {
  const b = (v ?? {}) as Record<string, unknown>;
  return { about: text(b.about, 400), picture: text(b.picture, 400), feel: text(b.feel, 400) };
};

export async function POST(request: Request) {
  const host = request.headers.get("host") ?? "";
  if (process.env.NODE_ENV !== "development" || !/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host)) return new Response(null, { status: 404 });
  if (!process.env.FAL_KEY) return Response.json({ error: "No FAL_KEY in .env.local" }, { status: 500 });

  const asked = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const brand = text(asked.brand, 60);
  if (!/^[a-z0-9][a-z0-9-]*$/.test(brand)) return Response.json({ error: "Which brand?" }, { status: 400 });

  try {
    if (asked.do === "write") {
      const brief = briefOf(asked.brief);
      const colours = Array.isArray(asked.colours) ? asked.colours.map((c) => text(c, 40)).filter(Boolean).slice(0, 8) : [];
      const said = [
        `Brand: ${text(asked.name, 80) || brand}`,
        text(asked.says, 200) ? `What it says for itself: ${text(asked.says, 200)}` : "",
        `What it is: ${brief.about}`,
        `The photograph: ${brief.picture}`,
        `Its light and colour: ${brief.feel}`,
        colours.length ? `The brand's colours: ${colours.join(", ")}` : "",
      ];
      const out = await fal("openrouter/router", { model: WRITER, system_prompt: WRITE, prompt: said.filter(Boolean).join("\n"), temperature: 0.8, max_tokens: 400 });
      const prompt = text(out.output, 1200);
      if (!prompt) throw new Error("The writer answered nothing");
      const { index } = await change((all) => {
        const entry = (all.brands[brand] ??= { drafts: [] });
        entry.brief = brief;
        entry.prompt = prompt;
      });
      return Response.json({ entry: index.brands[brand] });
    }

    if (asked.do === "draft") {
      const prompt = text(asked.prompt, 1200);
      if (!prompt) return Response.json({ error: "No prompt" }, { status: 400 });
      const out = await fal(PAINTER, { prompt, aspect_ratio: "4:3", resolution: "1k", output_format: "jpeg" });
      const url = out.images?.[0]?.url;
      if (typeof url !== "string") throw new Error("The model sent no picture");
      const bytes = Buffer.from(await (await fetch(url)).arrayBuffer());
      const { index } = await change((all) => {
        const entry = (all.brands[brand] ??= { drafts: [] });
        const n = 1 + Math.max(0, ...entry.drafts.map((d) => Number(d.file.match(/-(\d+)\.jpg$/)?.[1] ?? 0)));
        const file = `${brand}-${n}.jpg`;
        entry.drafts.push({ file, prompt, model: PAINTER, at: new Date().toISOString() });
        entry.prompt = prompt;
        if (asked.brief) entry.brief = briefOf(asked.brief);
        return file;
      }).then(async (done) => {
        await writeFile(path.join(DIR, done.made), bytes);
        return done;
      });
      return Response.json({ entry: index.brands[brand] });
    }

    if (asked.do === "keep") {
      const file = text(asked.file, 80);
      const { index } = await change((all) => {
        const entry = all.brands[brand];
        if (!entry) return;
        if (!file) delete entry.kept;
        else if (entry.drafts.some((d) => d.file === file)) entry.kept = file;
      });
      return Response.json({ entry: index.brands[brand] ?? { drafts: [] } });
    }
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "It failed" }, { status: 502 });
  }

  return Response.json({ error: "Do what?" }, { status: 400 });
}
