import type { Metadata } from "next";
import { pageMeta } from "../../site/meta";
import Brandmaker from "../../brandmaker/v12/Brandmaker";
import Corner from "../../site/Corner";

export const metadata: Metadata = pageMeta({
  title: "Damascus Machine",
  description: "What is needed from a symbol for it to be remembered?",
  path: "/damascus-machine",
});

/**
 * One screen, and the things have all of it. The site's menu is a card over
 * the top left, the same here as on every page, and the brand's picture is
 * what it lies over, open or folded (brandmaker/v12/brandmaker.css).
 */
export default function DamascusMachinePage() {
  return (
    <div className="bm">
      <Corner page="brandmaker" />
      <Brandmaker />
    </div>
  );
}
