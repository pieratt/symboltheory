import type { Metadata } from "next";
import Corner from "../../site/Corner";
import ThisIsASymbol from "../../thisisasymbol/v3/ThisIsASymbol";

export const metadata: Metadata = {
  title: "This is a Symbol — Symboltheory",
  description: "This is a symbol. So is its label.",
};

/** One screen, and the phrase has all of it. It draws the third draft: Ben asked to go a step back from the fourth, which is kept at /sketches/this-is-a-symbol/v4. The site's menu is a card over the top left, as on every page. */
export default function ThisIsASymbolPage() {
  return (
    <div className="tias-page">
      <Corner page="this-is-a-symbol" />
      <ThisIsASymbol />
    </div>
  );
}
