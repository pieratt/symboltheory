import type { Metadata } from "next";
import ThisIsASymbol from "../../../thisisasymbol/v17/ThisIsASymbol";

export const metadata: Metadata = {
  title: "This is a Symbol: v17 — Symboltheory",
};

/**
 * The seventeenth draft, with no corner of its own: the viewer at
 * /sketches/this-is-a-symbol/v17 frames this page and lays the site's corner
 * over it.
 *
 * Drafts seventeen and eighteen are one round and both draw
 * thisisasymbol/v17, where each rest is a valley the page settles into.
 * This one has the box only ruled, as in the sixteenth, with nothing white behind a phrase that goes over the rule.
 * The next draft is a copy of that folder (thisisasymbol/v19), so that
 * these stay as they stood.
 */
export default function ThisIsASymbolV17() {
  return <ThisIsASymbol way="box" box="ruled" />;
}
