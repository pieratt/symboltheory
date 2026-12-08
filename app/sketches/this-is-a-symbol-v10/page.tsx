import type { Metadata } from "next";
import ThisIsASymbol from "../../../thisisasymbol/v10/ThisIsASymbol";

export const metadata: Metadata = {
  title: "This is a Symbol: v10 — Symboltheory",
};

/**
 * The tenth draft, with no corner of its own: the viewer at
 * /sketches/this-is-a-symbol/v10 frames this page and lays the site's corner
 * over it.
 *
 * It draws thisisasymbol/v10, which the page at /this-is-a-symbol also draws
 * for as long as v10 is the current draft. The next draft is a copy of that
 * folder (thisisasymbol/v11), so that this one stays as it stood.
 */
export default function ThisIsASymbolV10() {
  return <ThisIsASymbol />;
}
