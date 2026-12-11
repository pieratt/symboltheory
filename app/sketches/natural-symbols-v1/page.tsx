import type { Metadata } from "next";
import SymbolBuilder from "../../../builder/v1/SymbolBuilder";

export const metadata: Metadata = {
  title: "The Nature of Symbols: v1 — Symboltheory",
};

/**
 * The first draft, with no corner of its own: the viewer at
 * /sketches/natural-symbols/v1 frames this page. It draws builder/v1, which is kept as it stood: fifteen sketches
 * from the library, five of them with a nature. The page at /natural-symbols
 * draws the newest draft.
 */
export default function NaturalSymbolsV1() {
  return <SymbolBuilder />;
}
