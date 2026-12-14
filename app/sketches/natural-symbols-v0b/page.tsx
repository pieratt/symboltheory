import type { Metadata } from "next";
import SymbolBuilder from "../../../builder/v0b/SymbolBuilder";

export const metadata: Metadata = {
  title: "Symbol builder: end of the first day — Symboltheory",
};

/**
 * The builder as it first stood, at 12:45 on 3 December 2026: builder/v0 is
 * rebuilt from that afternoon's chat record (the first writes and their five
 * patches), with shapes.ts from the first commit. builder/v0b is the same
 * afternoon's last state, the first commit (50fc02a), untouched.
 *
 * Two things were added to it afterwards, at his asking (13 December 2026): Animate acts only on a figure with a
 * nature of its own, and is off for one that would only breathe; and a small Show all under the tools sets every
 * sketch out in a grid. Both are marked where they are, in builder/v0b/SymbolBuilder.tsx. And opened at #all it is set
 * out so from the first, which is how his note links to it.
 */
export default function NaturalSymbolsV0b() {
  return <SymbolBuilder />;
}
