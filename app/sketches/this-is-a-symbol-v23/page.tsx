import type { Metadata } from "next";
import ThisIsASymbol from "../../../thisisasymbol/v23/ThisIsASymbol";

export const metadata: Metadata = {
  title: "This is a Symbol: v23 — Symboltheory",
};

/**
 * The twenty-third draft, with no corner of its own: the viewer at
 * /sketches/this-is-a-symbol/v23 frames this page and lays the site's corner
 * over it.
 *
 * It draws thisisasymbol/v23, kept as it stood: the red sticker fixed to the
 * box, the .COM that fades under the label, and the bubble that turns under
 * level words.
 */
export default function ThisIsASymbolV19() {
  return <ThisIsASymbol way="box" box="ruled" />;
}
