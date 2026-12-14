import type { Metadata } from "next";
import ThisIsASymbol from "../../../thisisasymbol/v25/ThisIsASymbol";

export const metadata: Metadata = {
  title: "This is a Symbol: v25 — Symboltheory",
};

/**
 * The twenty-fifth draft, with no corner of its own: the viewer at
 * /sketches/this-is-a-symbol/v25 frames this page and lays the site's corner
 * over it.
 *
 * It draws thisisasymbol/v25, kept as it stood: the .COM under the label,
 * and the bubble whose tail goes round its edge.
 */
export default function ThisIsASymbolV25() {
  return <ThisIsASymbol way="box" box="ruled" />;
}
