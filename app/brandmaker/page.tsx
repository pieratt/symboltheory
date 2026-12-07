import type { Metadata } from "next";
import Brandmaker from "../../brandmaker/v9/Brandmaker";
import Corner from "../../site/Corner";

export const metadata: Metadata = {
  title: "Brandmaker — Symboltheory",
  description: "One shirt, one phone, any brand.",
};

/**
 * One screen, and the things have all of it. The site's menu is a card over
 * the top left, the same here as on every page, and the pattern is what it
 * lies over, open or folded (brandmaker/v9/brandmaker.css).
 */
export default function BrandmakerPage() {
  return (
    <div className="bm">
      <Corner page="brandmaker" />
      <Brandmaker />
    </div>
  );
}
