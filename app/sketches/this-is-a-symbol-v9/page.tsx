import type { Metadata } from "next";
import ThisIsASymbol from "../../../thisisasymbol/v9/ThisIsASymbol";

export const metadata: Metadata = {
  title: "This is a Symbol: v9 — Symboltheory",
};

/**
 * The ninth draft, with no corner of its own: the viewer at
 * /sketches/this-is-a-symbol/v9 frames this page and lays the site's corner
 * over it.
 *
 * It draws thisisasymbol/v9, kept as it stood: five spellings that differ
 * only in their capitals.
 */
export default function ThisIsASymbolV9() {
  return <ThisIsASymbol />;
}
