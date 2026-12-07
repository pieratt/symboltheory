import type { Metadata } from "next";
import ThisIsASymbol from "../../../thisisasymbol/v4/ThisIsASymbol";

export const metadata: Metadata = {
  title: "This is a Symbol: v4 — Symboltheory",
};

/**
 * The fourth draft, with no corner of its own: the viewer at
 * /sketches/this-is-a-symbol/v4 frames this page and lays the site's corner
 * over it.
 *
 * It draws thisisasymbol/v4, the newest draft: a script mark with THIS IS A
 * small over it. The page at /this-is-a-symbol draws v3 for now, a step
 * back. The next draft is a copy of this folder (thisisasymbol/v5).
 */
export default function ThisIsASymbolV4() {
  return <ThisIsASymbol />;
}
