import type { Metadata } from "next";
import ThisIsASymbol from "../../../thisisasymbol/v6/ThisIsASymbol";

export const metadata: Metadata = {
  title: "This is a Symbol: v6 — Symboltheory",
};

/**
 * The sixth draft, with no corner of its own: the viewer at
 * /sketches/this-is-a-symbol/v6 frames this page and lays the site's corner
 * over it.
 *
 * It draws thisisasymbol/v6, which the page at /this-is-a-symbol also draws
 * for as long as v6 is the current draft. The next draft is a copy of that
 * folder (thisisasymbol/v7), so that this one stays as it stood.
 */
export default function ThisIsASymbolV6() {
  return <ThisIsASymbol />;
}
