import type { Metadata } from "next";
import Brandmaker from "../../../brandmaker/v9/Brandmaker";

export const metadata: Metadata = {
  title: "Brandmaker: v9 — Symboltheory",
};

/**
 * The ninth draft, with no corner of its own: the viewer at
 * /sketches/brandmaker/v9 frames this page and lays the site's corner over it.
 *
 * It draws brandmaker/v9, which the page at /brandmaker also draws for as
 * long as v9 is the current draft. The next draft is a copy of that folder
 * (brandmaker/v10), so that this one stays as it stood.
 */
export default function BrandmakerV9() {
  return (
    <div className="bm">
      <Brandmaker />
    </div>
  );
}
