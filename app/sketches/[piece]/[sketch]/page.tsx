import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Corner from "../../../../site/Corner";
import { PIECES, SKETCHES, type PageId } from "../../../../site/pages";

function find(piece: string, sketch: string) {
  const owner = PIECES.find((p) => p.id === piece && "href" in p);
  const draft = (SKETCHES[piece] ?? []).find((s) => s.id === sketch);
  return owner && draft?.raw ? { owner, draft } : null;
}

export async function generateMetadata({ params }: { params: Promise<{ piece: string; sketch: string }> }): Promise<Metadata> {
  const { piece, sketch } = await params;
  const got = find(piece, sketch);
  return { title: got ? `${got.owner.title}: ${got.draft.note} — Symboltheory` : "Symboltheory" };
}

/**
 * A draft, as it stood: the fossil has the whole window, in a frame of its
 * own, and the site's corner lies over it exactly as it lies over every
 * page. So drafts can be stepped through without the corner moving at all.
 */
export default async function SketchViewer({ params }: { params: Promise<{ piece: string; sketch: string }> }) {
  const { piece, sketch } = await params;
  const got = find(piece, sketch);
  if (!got) notFound();
  const { owner, draft } = got;

  return (
    <div className="sl-page sl-sketchbed">
      <iframe className="sl-sketchframe" src={draft.raw} title={`${owner.title}: ${draft.note}`} />
      <Corner page={owner.id as PageId} />
    </div>
  );
}
