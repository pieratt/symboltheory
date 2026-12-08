import type { Metadata } from "next";
import ThisIsASymbol from "../../../thisisasymbol/v8/ThisIsASymbol";

export const metadata: Metadata = {
  title: "This is a Symbol: v8 — Symboltheory",
};

/**
 * The eighth draft, with no corner of its own: the viewer at
 * /sketches/this-is-a-symbol/v8 frames this page and lays the site's corner
 * over it.
 *
 * It draws thisisasymbol/v8, kept as it stood: nine spellings, with stops
 * and without, run together and not.
 */
export default function ThisIsASymbolV8() {
  return <ThisIsASymbol />;
}
