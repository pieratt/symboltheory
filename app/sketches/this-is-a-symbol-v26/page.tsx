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
 * It draws thisisasymbol/v26, kept as it stood: the bubble whose words go
 * round it while its tail stays put, with no shade or shadow.
 */
export default function ThisIsASymbolV26() {
  return <ThisIsASymbol way="box" box="ruled" />;
}
