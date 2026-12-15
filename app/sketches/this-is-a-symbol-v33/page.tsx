import type { Metadata } from "next";
import ThisIsASymbol from "../../../thisisasymbol/v33/ThisIsASymbol";

export const metadata: Metadata = {
  title: "This is a Symbol: v33 — Symboltheory",
};

/**
 * The thirty-third draft, with no corner of its own: the viewer at
 * /sketches/this-is-a-symbol/v33 frames this page and lays the site's corner
 * over it.
 *
 * It draws thisisasymbol/v33, kept as it stood: the .com! a sticker that
 * opens on the box and leaves with the object.
 */
export default function ThisIsASymbolV33() {
  return <ThisIsASymbol way="box" box="ruled" />;
}
