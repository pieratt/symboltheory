import type { Metadata } from "next";
import ThisIsASymbol from "../../../thisisasymbol/v35/ThisIsASymbol";

export const metadata: Metadata = {
  title: "This is a Symbol: v35 — Symboltheory",
};

/**
 * The thirty-fifth draft, with no corner of its own: the viewer at
 * /sketches/this-is-a-symbol/v35 frames this page and lays the site's corner
 * over it.
 *
 * It draws thisisasymbol/v35, which the front page also draws for as long as
 * v35 is the current draft. The next draft is a copy of that folder
 * (thisisasymbol/v36), so that this one stays as it stood.
 */
export default function ThisIsASymbolV35() {
  return <ThisIsASymbol way="box" box="ruled" />;
}
