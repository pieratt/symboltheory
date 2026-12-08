import type { Metadata } from "next";
import ThisIsASymbol from "../../../thisisasymbol/v7/ThisIsASymbol";

export const metadata: Metadata = {
  title: "This is a Symbol: v7 — Symboltheory",
};

/**
 * The seventh draft, with no corner of its own: the viewer at
 * /sketches/this-is-a-symbol/v7 frames this page and lays the site's corner
 * over it.
 *
 * It draws thisisasymbol/v7, which the page at /this-is-a-symbol also draws
 * for as long as v7 is the current draft. The next draft is a copy of that
 * folder (thisisasymbol/v8), so that this one stays as it stood.
 */
export default function ThisIsASymbolV7() {
  return <ThisIsASymbol />;
}
