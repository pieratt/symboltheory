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
 * It draws thisisasymbol/v32, kept as it stood: the phrase sliding left and
 * back as its .COM fades.
 */
export default function ThisIsASymbolV32() {
  return <ThisIsASymbol way="box" box="ruled" />;
}
