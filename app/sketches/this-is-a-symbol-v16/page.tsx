import type { Metadata } from "next";
import ThisIsASymbol from "../../../thisisasymbol/v16/ThisIsASymbol";

export const metadata: Metadata = {
  title: "This is a Symbol: v16 — Symboltheory",
};

/**
 * The sixteenth draft, with no corner of its own: the viewer at
 * /sketches/this-is-a-symbol/v16 frames this page and lays the site's corner
 * over it.
 *
 * It draws thisisasymbol/v16, kept as it stood: the box ruled, the rule
 * opening where the label comes over it, and no rest the page falls into.
 */
export default function ThisIsASymbolV16() {
  return <ThisIsASymbol way="box" />;
}
