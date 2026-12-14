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
 * It draws thisisasymbol/v28, which the front page also draws for as long as
 * v28 is the current draft. The next draft is a copy of that folder
 * (thisisasymbol/v29), so that this one stays as it stood.
 */
export default function ThisIsASymbolV28() {
  return <ThisIsASymbol way="box" box="ruled" />;
}
