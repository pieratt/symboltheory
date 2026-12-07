import type { Metadata } from "next";
import ThisIsASymbol from "../../../thisisasymbol/v5/ThisIsASymbol";

export const metadata: Metadata = {
  title: "This is a Symbol: v5 — Symboltheory",
};

/**
 * The fifth draft, with no corner of its own: the viewer at
 * /sketches/this-is-a-symbol/v5 frames this page and lays the site's corner
 * over it.
 *
 * It draws thisisasymbol/v5, which the page at /this-is-a-symbol also draws
 * for as long as v5 is the current draft. The next draft is a copy of that
 * folder (thisisasymbol/v6), so that this one stays as it stood.
 */
export default function ThisIsASymbolV5() {
  return <ThisIsASymbol />;
}
