import type { Metadata } from "next";
import ThisIsASymbol from "../../../thisisasymbol/v27/ThisIsASymbol";

export const metadata: Metadata = {
  title: "This is a Symbol: v27 — Symboltheory",
};

/**
 * The twenty-seventh draft, with no corner of its own: the viewer at
 * /sketches/this-is-a-symbol/v27 frames this page and lays the site's corner
 * over it.
 *
 * It draws thisisasymbol/v27, kept as it stood: the last draft in which the
 * object is always in the box.
 */
export default function ThisIsASymbolV27() {
  return <ThisIsASymbol way="box" box="ruled" />;
}
