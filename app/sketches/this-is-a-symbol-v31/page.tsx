import type { Metadata } from "next";
import ThisIsASymbol from "../../../thisisasymbol/v31/ThisIsASymbol";

export const metadata: Metadata = {
  title: "This is a Symbol: v31 — Symboltheory",
};

/**
 * The thirty-first draft, with no corner of its own: the viewer at
 * /sketches/this-is-a-symbol/v31 frames this page and lays the site's corner
 * over it.
 *
 * It draws thisisasymbol/v31, kept as it stood: the label's .COM hanging off
 * the end of a centred phrase, and the column running off the foot of the page.
 */
export default function ThisIsASymbolV31() {
  return <ThisIsASymbol way="box" box="ruled" />;
}
