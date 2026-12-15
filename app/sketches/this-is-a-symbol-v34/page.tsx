import type { Metadata } from "next";
import ThisIsASymbol from "../../../thisisasymbol/v34/ThisIsASymbol";

export const metadata: Metadata = {
  title: "This is a Symbol: v34 — Symboltheory",
};

/**
 * The thirty-fourth draft, with no corner of its own: the viewer at
 * /sketches/this-is-a-symbol/v34 frames this page and lays the site's corner
 * over it.
 *
 * It draws thisisasymbol/v34, which the front page also draws for as long as
 * v34 is the current draft. The next draft is a copy of that folder
 * (thisisasymbol/v35), so that this one stays as it stood.
 */
export default function ThisIsASymbolV34() {
  return <ThisIsASymbol way="box" box="ruled" />;
}
