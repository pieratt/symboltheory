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
 * It draws thisisasymbol/v4, which the page at /this-is-a-symbol also draws
 * for as long as v4 is the current draft. The next draft is a copy of that
 * folder (thisisasymbol/v5), so that this one stays as it stood.
 */
export default function ThisIsASymbolV4() {
  return <ThisIsASymbol />;
}
