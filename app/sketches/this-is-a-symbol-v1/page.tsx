import type { Metadata } from "next";
import ThisIsASymbol from "../../../thisisasymbol/v1/ThisIsASymbol";

export const metadata: Metadata = {
  title: "This is a Symbol: v1 — Symboltheory",
};

/**
 * The first draft, with no corner of its own: the viewer at
 * /sketches/this-is-a-symbol/v1 frames this page and lays the site's corner
 * over it.
 *
 * It draws thisisasymbol/v1, which the page at /this-is-a-symbol also draws
 * for as long as v1 is the current draft. The next draft is a copy of that
 * folder (thisisasymbol/v2), so that this one stays as it stood.
 */
export default function ThisIsASymbolV1() {
  return <ThisIsASymbol />;
}
