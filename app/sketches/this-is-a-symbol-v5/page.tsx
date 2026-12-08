import type { Metadata } from "next";
import ThisIsASymbol from "../../../thisisasymbol/v5/ThisIsASymbol";

export const metadata: Metadata = {
  title: "This is a Symbol: v5 — Symboltheory",
};

/**
 * The fifth draft, with no corner of its own: the viewer at
 * /sketches/this-is-a-symbol/v5 frames this page and lays the site's corner
 * over it.
 *
 * It draws thisisasymbol/v5, kept as it stood: the headline in two lines of
 * a serif, black on the white page.
 */
export default function ThisIsASymbolV5() {
  return <ThisIsASymbol />;
}
