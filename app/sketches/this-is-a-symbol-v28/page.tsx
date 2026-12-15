import type { Metadata } from "next";
import ThisIsASymbol from "../../../thisisasymbol/v28/ThisIsASymbol";

export const metadata: Metadata = {
  title: "This is a Symbol: v28 — Symboltheory",
};

/**
 * The twenty-eighth draft, with no corner of its own: the viewer at
 * /sketches/this-is-a-symbol/v28 frames this page and lays the site's corner
 * over it.
 *
 * It draws thisisasymbol/v28, kept as it stood: the box taking turns with a
 * T-shirt and a can. It was taken back; the draft after it is a copy of v27.
 */
export default function ThisIsASymbolV28() {
  return <ThisIsASymbol way="box" box="ruled" />;
}
