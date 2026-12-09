import { execFile } from "node:child_process";
import { access, mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";

/**
 * A pasted symbol, kept for good. It runs only beside `npm run dev`, on
 * this machine, since it writes files: on the site as it is published it
 * answers 404, and a symbol pasted there stays in the browser it was
 * pasted in.
 *
 * It is given a mark's name and an SVG. The SVG is put over the mark's file
 * in brandmaker/art by the tool that makes those files, which reads any
 * drawing and cuts it to its shapes (tools/brandmaker-art.py --from), and
 * then the page's marks are written again from the art
 * (tools/brandmaker-marks.py). The page takes the new mark up by itself.
 */
export const dynamic = "force-dynamic";

const run = promisify(execFile);
const HERE = process.cwd();

export async function POST(request: Request) {
  const host = request.headers.get("host") ?? "";
  if (process.env.NODE_ENV !== "development" || !/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host)) return new Response(null, { status: 404 });

  const asked = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const mark = typeof asked.mark === "string" ? asked.mark : "";
  const svg = typeof asked.svg === "string" ? asked.svg : "";
  // Only a brand's symbol, by its own plain name, and only a drawing of a size a symbol is.
  if (!/^[a-z0-9]+(-[a-z0-9]+)*-1$/.test(mark)) return Response.json({ error: "Not a symbol" }, { status: 400 });
  if (!/<svg[\s>]/i.test(svg) || svg.length > 600_000) return Response.json({ error: "Not an SVG" }, { status: 400 });
  // And only over a symbol that is there already: this changes a mark, and does not add one.
  if (!(await access(path.join(HERE, "brandmaker", "art", mark + ".svg")).then(() => true, () => false))) return Response.json({ error: "No such symbol" }, { status: 400 });

  const dir = await mkdtemp(path.join(os.tmpdir(), "bm-mark-"));
  const file = path.join(dir, "pasted.svg");
  try {
    await writeFile(file, svg);
    const art = await run("python3", ["-I", path.join("tools", "brandmaker-art.py"), "--from", file, mark], { cwd: HERE, timeout: 60_000 });
    const marks = await run("python3", ["-I", path.join("tools", "brandmaker-marks.py")], { cwd: HERE, timeout: 60_000 });
    return Response.json({ ok: true, said: (art.stdout + marks.stdout).trim().split("\n").slice(-2).join(" / ") });
  } catch (error) {
    const why = error instanceof Error ? ((error as Error & { stderr?: string }).stderr || error.message) : "It failed";
    return Response.json({ error: why.trim().split("\n").slice(-1)[0].slice(0, 200) }, { status: 500 });
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
