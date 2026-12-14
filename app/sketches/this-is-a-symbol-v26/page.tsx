import type { Metadata } from "next";
import ThisIsASymbol from "../../../thisisasymbol/v26/ThisIsASymbol";

export const metadata: Metadata = {
  title: "This is a Symbol: v26 — Symboltheory",
};

/**
 * The twenty-sixth draft, with no corner of its own: the viewer at
 * /sketches/this-is-a-symbol/v26 frames this page and lays the site's corner
 * over it.
 *
 * It draws thisisasymbol/v26, which the front page also draws for as long as
 * v26 is the current draft. The next draft is a copy of that folder
 * (thisisasymbol/v27), so that this one stays as it stood.
 */
export default function ThisIsASymbolV26() {
  return <ThisIsASymbol way="box" box="ruled" />;
}
