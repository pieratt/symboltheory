import type { Metadata } from "next";
import ThisIsASymbol from "../../../thisisasymbol/v21/ThisIsASymbol";

export const metadata: Metadata = {
  title: "This is a Symbol: v21 — Symboltheory",
};

/**
 * The twenty-first draft, with no corner of its own: the viewer at
 * /sketches/this-is-a-symbol/v21 frames this page and lays the site's corner
 * over it.
 *
 * It draws thisisasymbol/v21, kept as it stood: the object holds fast in its
 * box a while, and the page settles into a rest when let go.
 */
export default function ThisIsASymbolV19() {
  return <ThisIsASymbol way="box" box="black" />;
}
