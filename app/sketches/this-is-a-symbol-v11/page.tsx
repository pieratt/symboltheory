import type { Metadata } from "next";
import ThisIsASymbol from "../../../thisisasymbol/v11/ThisIsASymbol";

export const metadata: Metadata = {
  title: "This is a Symbol: v11 — Symboltheory",
};

/**
 * The eleventh draft, with no corner of its own: the viewer at
 * /sketches/this-is-a-symbol/v11 frames this page and lays the site's corner
 * over it.
 *
 * It draws thisisasymbol/v11, kept as it stood: the capitals of a sans
 * growing into the capitals of a serif, at one even pace.
 */
export default function ThisIsASymbolV11() {
  return <ThisIsASymbol />;
}
