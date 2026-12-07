import type { Metadata } from "next";
import ThisIsASymbol from "../../../thisisasymbol/v3/ThisIsASymbol";

export const metadata: Metadata = {
  title: "This is a Symbol: v3 — Symboltheory",
};

/**
 * The third draft, with no corner of its own: the viewer at
 * /sketches/this-is-a-symbol/v3 frames this page and lays the site's corner
 * over it.
 *
 * It draws thisisasymbol/v3, kept as it stood: a sans label, and a serif
 * headline in two lines, white in a black rectangle. The page at
 * /this-is-a-symbol draws it too, for now.
 */
export default function ThisIsASymbolV3() {
  return <ThisIsASymbol />;
}
