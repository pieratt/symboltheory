import type { Metadata } from "next";
import ThisIsASymbol from "../../../thisisasymbol/v30/ThisIsASymbol";

export const metadata: Metadata = {
  title: "This is a Symbol: v30 — Symboltheory",
};

/**
 * The thirtieth draft, with no corner of its own: the viewer at
 * /sketches/this-is-a-symbol/v30 frames this page and lays the site's corner
 * over it.
 *
 * It draws thisisasymbol/v30, kept as it stood: the last draft in which the
 * label turns into the object by degrees, letter by letter.
 */
export default function ThisIsASymbolV30() {
  return <ThisIsASymbol way="box" box="ruled" />;
}
