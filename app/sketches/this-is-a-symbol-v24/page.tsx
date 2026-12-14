import type { Metadata } from "next";
import ThisIsASymbol from "../../../thisisasymbol/v24/ThisIsASymbol";

export const metadata: Metadata = {
  title: "This is a Symbol: v24 — Symboltheory",
};

/**
 * The twenty-fourth draft, with no corner of its own: the viewer at
 * /sketches/this-is-a-symbol/v24 frames this page and lays the site's corner
 * over it.
 *
 * It draws thisisasymbol/v24, kept as it stood: the .COM that slides out
 * from under the label and up the box's side into the sticker.
 */
export default function ThisIsASymbolV24() {
  return <ThisIsASymbol way="box" box="ruled" />;
}
