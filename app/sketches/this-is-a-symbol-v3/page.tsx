import type { Metadata } from "next";
import ThisIsASymbol from "../../../thisisasymbol/v3/ThisIsASymbol";

export const metadata: Metadata = {
  title: "This is a Symbol: v3 — Symboltheory",
};

/**
 * The third draft, with no corner of its own: the viewer at
 * /sketches/this-is-a-symbol/v3 frames this page and lays the site's corner
 * over it.
 *
 * It draws thisisasymbol/v3, which the page at /this-is-a-symbol also draws
 * for as long as v3 is the current draft. The next draft is a copy of that
 * folder (thisisasymbol/v4), so that this one stays as it stood.
 */
export default function ThisIsASymbolV3() {
  return <ThisIsASymbol />;
}
