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
 * It draws thisisasymbol/v23, which the front page also draws for as long as
 * v23 is the current draft. The next draft is a copy of that folder
 * (thisisasymbol/v24), so that this one stays as it stood.
 */
export default function ThisIsASymbolV19() {
  return <ThisIsASymbol way="box" box="ruled" />;
}
