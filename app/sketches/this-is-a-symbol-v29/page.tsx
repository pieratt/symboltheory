import type { Metadata } from "next";
import ThisIsASymbol from "../../../thisisasymbol/v29/ThisIsASymbol";

export const metadata: Metadata = {
  title: "This is a Symbol: v29 — Symboltheory",
};

/**
 * The twenty-ninth draft, with no corner of its own: the viewer at
 * /sketches/this-is-a-symbol/v29 frames this page and lays the site's corner
 * over it.
 *
 * It draws thisisasymbol/v29, which the front page also draws for as long as
 * v29 is the current draft. It is a copy of v27, not of v28: the shirt and
 * the can of v28 were taken back. The next draft is a copy of this folder
 * (thisisasymbol/v30), so that this one stays as it stood.
 */
export default function ThisIsASymbolV29() {
  return <ThisIsASymbol way="box" box="ruled" />;
}
