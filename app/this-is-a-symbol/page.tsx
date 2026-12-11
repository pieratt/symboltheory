import type { Metadata } from "next";
import { pageMeta } from "../../site/meta";
import Corner from "../../site/Corner";
import ThisIsASymbol from "../../thisisasymbol/v17/ThisIsASymbol";

export const metadata: Metadata = pageMeta({
  title: "This is a Symbol",
  description: "This is a symbol. So is its label.",
  path: "/this-is-a-symbol",
});

/** One screen, and the phrase has all of it. The site's menu is a card over the top left, as on every page. */
export default function ThisIsASymbolPage() {
  return (
    <div className="tias-page">
      <Corner page="this-is-a-symbol" />
      <ThisIsASymbol way="box" box="black" />
    </div>
  );
}
