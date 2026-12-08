import type { Metadata } from "next";
import ThisIsASymbol from "../../../thisisasymbol/v6/ThisIsASymbol";

export const metadata: Metadata = {
  title: "This is a Symbol: v6 — Symboltheory",
};

/**
 * The sixth draft, with no corner of its own: the viewer at
 * /sketches/this-is-a-symbol/v6 frames this page and lays the site's corner
 * over it.
 *
 * It draws thisisasymbol/v6, kept as it stood: the label growing into the
 * arched mark Ben drew.
 */
export default function ThisIsASymbolV6() {
  return <ThisIsASymbol />;
}
