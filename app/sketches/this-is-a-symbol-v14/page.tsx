import type { Metadata } from "next";
import ThisIsASymbol from "../../../thisisasymbol/v12/ThisIsASymbol";

export const metadata: Metadata = {
  title: "This is a Symbol: v14 — Symboltheory",
};

/**
 * The fourteenth draft, with no corner of its own: the viewer at
 * /sketches/this-is-a-symbol/v14 frames this page and lays the site's corner
 * over it.
 *
 * Drafts twelve to fifteen are one round, four ways of setting the label
 * apart from the object, and all four draw thisisasymbol/v12. This is the
 * way it calls `place`: the hold, and a phrase goes to its next place first and does the rest of its growing there.
 * The next draft is a copy of that folder (thisisasymbol/v16), so that
 * these stay as they stood.
 */
export default function ThisIsASymbolV14() {
  return <ThisIsASymbol way="place" />;
}
