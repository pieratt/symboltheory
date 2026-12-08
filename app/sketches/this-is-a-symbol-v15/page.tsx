import type { Metadata } from "next";
import ThisIsASymbol from "../../../thisisasymbol/v12/ThisIsASymbol";

export const metadata: Metadata = {
  title: "This is a Symbol: v15 — Symboltheory",
};

/**
 * The fifteenth draft, with no corner of its own: the viewer at
 * /sketches/this-is-a-symbol/v15 frames this page and lays the site's corner
 * over it.
 *
 * Drafts twelve to fifteen are one round, four ways of setting the label
 * apart from the object, and all four draw thisisasymbol/v12. This is the
 * way it calls `corner`: the hold and the shorter turn, and the label stands in the bottom left corner as a caption does.
 * The next draft is a copy of that folder (thisisasymbol/v16), so that
 * these stay as they stood.
 */
export default function ThisIsASymbolV15() {
  return <ThisIsASymbol way="corner" />;
}
