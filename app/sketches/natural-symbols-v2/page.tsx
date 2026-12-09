import type { Metadata } from "next";
import SymbolBuilder from "../../../builder/v2/SymbolBuilder";

export const metadata: Metadata = {
  title: "The Nature of Symbols: v2 — Symboltheory",
};

/**
 * The second draft, with no corner of its own: the viewer at
 * /sketches/natural-symbols/v2 frames this page and lays the site's corner
 * over it. It draws builder/v2, which is kept as it stood on 8 December 2026:
 * seven marks off Ben's board, every one with a nature, the first of them a
 * square of rows that become one wall. The page at /natural-symbols draws the
 * draft after it.
 *
 * The one thing in here that is not the draft is an unseen box where the
 * viewer's menu lies, so that Add all sets the shapes out clear of it.
 */
export default function NaturalSymbolsV2() {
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
