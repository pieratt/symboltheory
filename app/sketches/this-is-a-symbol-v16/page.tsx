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
 * It draws thisisasymbol/v16, which the page at /this-is-a-symbol also draws
 * for as long as v16 is the current draft. The next draft is a copy of that
 * folder (thisisasymbol/v17), so that this one stays as it stood.
 */
export default function ThisIsASymbolV16() {
  return <ThisIsASymbol way="box" />;
}
