import type { Metadata } from "next";
import ThisIsASymbol from "../../../thisisasymbol/v1/ThisIsASymbol";

export const metadata: Metadata = {
  title: "This is a Symbol: v1 — Symboltheory",
};

/**
 * The first draft, with no corner of its own: the viewer at
 * /sketches/this-is-a-symbol/v1 frames this page and lays the site's corner
 * over it.
 *
 * It draws thisisasymbol/v1, kept as it stood: the object in two lines, the
 * label in one, and the line breaking between them.
 */
export default function ThisIsASymbolV1() {
  return <ThisIsASymbol />;
}
