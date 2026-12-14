import type { Metadata } from "next";
import ThisIsASymbol from "../../../thisisasymbol/v22/ThisIsASymbol";

export const metadata: Metadata = {
  title: "This is a Symbol: v22 — Symboltheory",
};

/**
 * The twenty-second draft, with no corner of its own: the viewer at
 * /sketches/this-is-a-symbol/v22 frames this page and lays the site's corner
 * over it.
 *
 * It draws thisisasymbol/v22, kept as it stood: the black box, the label
 * ending in .COM, the smaller labels under it, and the glossy bubble.
 */
export default function ThisIsASymbolV19() {
  return <ThisIsASymbol way="box" box="black" />;
}
