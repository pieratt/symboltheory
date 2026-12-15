import type { Metadata } from "next";
import ThisIsASymbol from "../../../thisisasymbol/v34/ThisIsASymbol";

export const metadata: Metadata = {
  title: "This is a Symbol: v34 — Symboltheory",
};

/**
 * The thirty-fourth draft, with no corner of its own: the viewer at
 * /sketches/this-is-a-symbol/v34 frames this page and lays the site's corner
 * over it.
 *
 * It draws thisisasymbol/v34, kept as it stood: the .com! a black ball that
 * stays and can be thrown. Withdrawn; the draft after is a copy of v33.
 */
export default function ThisIsASymbolV34() {
  return <ThisIsASymbol way="box" box="ruled" />;
}
