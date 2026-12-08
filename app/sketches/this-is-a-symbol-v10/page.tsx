import type { Metadata } from "next";
import ThisIsASymbol from "../../../thisisasymbol/v10/ThisIsASymbol";

export const metadata: Metadata = {
  title: "This is a Symbol: v10 — Symboltheory",
};

/**
 * The tenth draft, with no corner of its own: the viewer at
 * /sketches/this-is-a-symbol/v10 frames this page and lays the site's corner
 * over it.
 *
 * It draws thisisasymbol/v10, kept as it stood: the small letters of a sans
 * growing into the capitals of a serif.
 */
export default function ThisIsASymbolV10() {
  return <ThisIsASymbol />;
}
