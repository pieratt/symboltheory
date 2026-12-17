import type { Metadata } from "next";
import ThisIsASymbol from "../../../thisisasymbol/v35/ThisIsASymbol";

export const metadata: Metadata = {
  title: "This is a Symbol: v35 — Symboltheory",
};

/**
 * The thirty-fifth draft, with no corner of its own: the viewer at
 * /sketches/this-is-a-symbol/v35 frames this page and lays the site's corner
 * over it.
 *
 * It draws thisisasymbol/v35, kept as it stood: the last with a .com, and
 * with the box nearer the middle of the page.
 */
export default function ThisIsASymbolV35() {
  return <ThisIsASymbol way="box" box="ruled" />;
}
