import type { Metadata } from "next";
import ThisIsASymbol from "../../../thisisasymbol/v4/ThisIsASymbol";

export const metadata: Metadata = {
  title: "This is a Symbol: v4 — Symboltheory",
};

/**
 * The fourth draft, with no corner of its own: the viewer at
 * /sketches/this-is-a-symbol/v4 frames this page and lays the site's corner
 * over it.
 *
 * It draws thisisasymbol/v4, kept as it stood: the word Symbol as a script
 * mark, with THIS IS A small over it.
 */
export default function ThisIsASymbolV4() {
  return <ThisIsASymbol />;
}
