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
 * It draws thisisasymbol/v20, which the front page also draws for as long as
 * v20 is the current draft. The next draft is a copy of that folder
 * (thisisasymbol/v21), so that this one stays as it stood.
 */
export default function ThisIsASymbolV19() {
  return <ThisIsASymbol way="box" box="black" />;
}
