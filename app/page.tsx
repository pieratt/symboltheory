import type { Metadata } from "next";
import { pageMeta } from "../site/meta";
import Corner from "../site/Corner";
import ThisIsASymbol from "../thisisasymbol/v17/ThisIsASymbol";

export const metadata: Metadata = pageMeta({
  title: "This is a Symbol",
  description: "This is a symbol. So is its label.",
  path: "/",
});

/**
 * The front page, since 11 December 2026, at Ben's asking: This is a Symbol,
 * and nothing else. One screen, and the phrase has all of it. The box is the
 * ruled one of the seventeenth draft, as in the picture he sent with the
 * asking; `box="black"` is the eighteenth. (Symbolic Value, the front page
 * before it, is at /symbolic-value. The site's menu is off: see Corner.tsx.)
 */
export default function FrontPage() {
  return (
    <div className="tias-page">
      <Corner page="this-is-a-symbol" />
      <ThisIsASymbol way="box" box="ruled" />
    </div>
  );
}
