import type { Metadata } from "next";
import Brandmaker from "../../../brandmaker/v5/Brandmaker";

export const metadata: Metadata = {
  title: "Brandmaker: v5 — Symboltheory",
};

/**
 * The fifth draft, with no corner of its own: the viewer at
 * /sketches/brandmaker/v5 frames this page and lays the site's corner over it.
 *
 * It draws brandmaker/v5, which the page at /brandmaker also draws for as
 * long as v5 is the current draft. The next draft is a copy of that folder
 * (brandmaker/v6), so that this one stays as it stood.
 */
export default function BrandmakerV5() {
  return (
    <div className="bm">
      <Brandmaker />
    </div>
  );
}
