import type { Metadata } from "next";
import ThisIsASymbol from "../../../thisisasymbol/v19/ThisIsASymbol";

export const metadata: Metadata = {
  title: "This is a Symbol: v19 — Symboltheory",
};

/**
 * The nineteenth draft, with no corner of its own: the viewer at
 * /sketches/this-is-a-symbol/v19 frames this page and lays the site's corner
 * over it.
 *
 * It draws thisisasymbol/v19, kept as it stood: a serif label, and a heavy
 * leaning sans white in a black box.
 */
export default function ThisIsASymbolV19() {
  return <ThisIsASymbol way="box" box="black" />;
}
