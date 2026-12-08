import type { Metadata } from "next";
import ThisIsASymbol from "../../../thisisasymbol/v11/ThisIsASymbol";

export const metadata: Metadata = {
  title: "This is a Symbol: v11 — Symboltheory",
};

/**
 * The eleventh draft, with no corner of its own: the viewer at
 * /sketches/this-is-a-symbol/v11 frames this page and lays the site's corner
 * over it.
 *
 * It draws thisisasymbol/v11, which the page at /this-is-a-symbol also draws
 * for as long as v11 is the current draft. The next draft is a copy of that
 * folder (thisisasymbol/v12), so that this one stays as it stood.
 */
export default function ThisIsASymbolV11() {
  return <ThisIsASymbol />;
}
