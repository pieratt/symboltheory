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
 * It draws thisisasymbol/v24, which the front page also draws for as long as
 * v24 is the current draft. The next draft is a copy of that folder
 * (thisisasymbol/v25), so that this one stays as it stood.
 */
export default function ThisIsASymbolV24() {
  return <ThisIsASymbol way="box" box="ruled" />;
}
