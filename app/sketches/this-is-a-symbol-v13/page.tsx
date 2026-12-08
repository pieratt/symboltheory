import type { Metadata } from "next";
import ThisIsASymbol from "../../../thisisasymbol/v12/ThisIsASymbol";

export const metadata: Metadata = {
  title: "This is a Symbol: v13 — Symboltheory",
};

/**
 * The thirteenth draft, with no corner of its own: the viewer at
 * /sketches/this-is-a-symbol/v13 frames this page and lays the site's corner
 * over it.
 *
 * Drafts twelve to fifteen are one round, four ways of setting the label
 * apart from the object, and all four draw thisisasymbol/v12. This is the
 * way it calls `turn`: the hold, and the faces change in the middle of the way and not all along it.
 * The next draft is a copy of that folder (thisisasymbol/v16), so that
 * these stay as they stood.
 */
export default function ThisIsASymbolV13() {
  return <ThisIsASymbol way="turn" />;
}
