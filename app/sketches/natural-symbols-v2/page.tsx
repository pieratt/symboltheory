import type { Metadata } from "next";
import SymbolBuilder from "../../../builder/v2/SymbolBuilder";

export const metadata: Metadata = {
  title: "The Nature of Symbols: v2 — Symboltheory",
};

/**
 * The second draft, with no corner of its own: the viewer at
 * /sketches/natural-symbols/v2 frames this page. It draws builder/v2, which is kept as it stood on 8 December 2026:
 * seven marks off Ben's board, every one with a nature, the first of them a
 * square of rows that become one wall. The page at /natural-symbols draws the
 * draft after it.
 */
export default function NaturalSymbolsV2() {
  return <SymbolBuilder />;
}
