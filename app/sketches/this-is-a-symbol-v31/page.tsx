import type { Metadata } from "next";
import ThisIsASymbol from "../../../thisisasymbol/v31/ThisIsASymbol";

export const metadata: Metadata = {
  title: "This is a Symbol: v31 — Symboltheory",
};

/**
 * The thirty-first draft, with no corner of its own: the viewer at
 * /sketches/this-is-a-symbol/v31 frames this page and lays the site's corner
 * over it.
 *
 * It draws thisisasymbol/v31, which the front page also draws for as long as
 * v31 is the current draft. The next draft is a copy of that folder
 * (thisisasymbol/v32), so that this one stays as it stood.
 */
export default function ThisIsASymbolV31() {
  return <ThisIsASymbol way="box" box="ruled" />;
}
