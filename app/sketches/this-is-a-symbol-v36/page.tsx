import type { Metadata } from "next";
import ThisIsASymbol from "../../../thisisasymbol/v36/ThisIsASymbol";

export const metadata: Metadata = {
  title: "This is a Symbol: v36 — Symboltheory",
};

/**
 * The thirty-sixth draft, with no corner of its own: the viewer at
 * /sketches/this-is-a-symbol/v36 frames this page and lays the site's corner
 * over it.
 *
 * It draws thisisasymbol/v36, which the front page also draws for as long as
 * v36 is the current draft. The next draft is a copy of that folder
 * (thisisasymbol/v37), so that this one stays as it stood.
 */
export default function ThisIsASymbolV36() {
  return <ThisIsASymbol way="box" box="ruled" />;
}
