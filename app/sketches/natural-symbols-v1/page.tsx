import type { Metadata } from "next";
import SymbolBuilder from "../../../builder/v1/SymbolBuilder";

export const metadata: Metadata = {
  title: "The Nature of Symbols: v1 — Symboltheory",
};

/**
 * The first draft, with no corner of its own: the viewer at
 * /sketches/natural-symbols/v1 frames this page and lays the site's corner
 * over it. It draws builder/v1, which is kept as it stood: fifteen sketches
 * from the library, five of them with a nature. The page at /natural-symbols
 * draws the newest draft.
 *
 * The one thing in here that is not the draft is an unseen box where the
 * viewer's menu lies, so that Add all sets the shapes out clear of it.
 */
export default function NaturalSymbolsV1() {
  return (
    <SymbolBuilder>
      <div
        className="sl-panel"
        aria-hidden="true"
        style={{ position: "fixed", left: 12, top: 12, width: "23rem", height: 420, visibility: "hidden", pointerEvents: "none" }}
      />
    </SymbolBuilder>
  );
}
