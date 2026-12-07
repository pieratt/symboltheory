import type { Metadata } from "next";
import ThisIsASymbol from "../../../thisisasymbol/v2/ThisIsASymbol";

export const metadata: Metadata = {
  title: "This is a Symbol: v2 — Symboltheory",
};

/**
 * The second draft, with no corner of its own: the viewer at
 * /sketches/this-is-a-symbol/v2 frames this page and lays the site's corner
 * over it.
 *
 * It draws thisisasymbol/v2, kept as it stood: one line always, black on
 * white, a sans for the label turning into a serif for the object.
 */
export default function ThisIsASymbolV2() {
  return <ThisIsASymbol />;
}
