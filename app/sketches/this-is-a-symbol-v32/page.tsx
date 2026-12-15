import type { Metadata } from "next";
import ThisIsASymbol from "../../../thisisasymbol/v32/ThisIsASymbol";

export const metadata: Metadata = {
  title: "This is a Symbol: v32 — Symboltheory",
};

/**
 * The thirty-second draft, with no corner of its own: the viewer at
 * /sketches/this-is-a-symbol/v32 frames this page and lays the site's corner
 * over it.
 *
 * It draws thisisasymbol/v32, which the front page also draws for as long as
 * v32 is the current draft. The next draft is a copy of that folder
 * (thisisasymbol/v33), so that this one stays as it stood.
 */
export default function ThisIsASymbolV32() {
  return <ThisIsASymbol way="box" box="ruled" />;
}
