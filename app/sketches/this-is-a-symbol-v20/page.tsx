import type { Metadata } from "next";
import ThisIsASymbol from "../../../thisisasymbol/v20/ThisIsASymbol";

export const metadata: Metadata = {
  title: "This is a Symbol: v20 — Symboltheory",
};

/**
 * The twentieth draft, with no corner of its own: the viewer at
 * /sketches/this-is-a-symbol/v20 frames this page and lays the site's corner
 * over it.
 *
 * It draws thisisasymbol/v20, kept as it stood: the whole page sits a while
 * at each rest before it goes.
 */
export default function ThisIsASymbolV19() {
  return <ThisIsASymbol way="box" box="black" />;
}
