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
 * It draws thisisasymbol/v7, kept as it stood: one line of small letters,
 * a sans that grows into a serif.
 */
export default function ThisIsASymbolV7() {
  return <ThisIsASymbol />;
}
