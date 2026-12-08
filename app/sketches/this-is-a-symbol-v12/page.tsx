import type { Metadata } from "next";
import ThisIsASymbol from "../../../thisisasymbol/v12/ThisIsASymbol";

export const metadata: Metadata = {
  title: "This is a Symbol: v12 — Symboltheory",
};

/**
 * The twelfth draft, with no corner of its own: the viewer at
 * /sketches/this-is-a-symbol/v12 frames this page and lays the site's corner
 * over it.
 *
 * Drafts twelve to fifteen are one round, four ways of setting the label
 * apart from the object, and all four draw thisisasymbol/v12. This is the
 * way it calls `hold`: the page holds a little at each rest, and nothing else is changed from the eleventh draft.
 * The next draft is a copy of that folder (thisisasymbol/v16), so that
 * these stay as they stood.
 */
export default function ThisIsASymbolV12() {
  return <ThisIsASymbol way="hold" />;
}
