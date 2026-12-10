import type { Metadata } from "next";
import SymbolBuilder from "../../../builder/v0/SymbolBuilder";

export const metadata: Metadata = {
  title: "Symbol builder: the original — Symboltheory",
};

/**
 * The builder as it first stood, at 12:45 on 3 December 2026: builder/v0 is
 * rebuilt from that afternoon's chat record (the first writes and their five
 * patches), with shapes.ts from the first commit. builder/v0b is the same
 * afternoon's last state, the first commit (50fc02a), untouched.
 */
export default function NaturalSymbolsV0() {
  return <SymbolBuilder />;
}
