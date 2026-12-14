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
 * It draws thisisasymbol/v27, which the front page also draws for as long as
 * v27 is the current draft. The next draft is a copy of that folder
 * (thisisasymbol/v28), so that this one stays as it stood.
 */
export default function ThisIsASymbolV27() {
  return <ThisIsASymbol way="box" box="ruled" />;
}
