import type { Metadata } from "next";
import Brandmaker from "../../../brandmaker/v3/Brandmaker";

export const metadata: Metadata = {
  title: "Brandmaker: v3 — Symboltheory",
};

/**
 * The third draft, with no corner of its own: the viewer at
 * /sketches/brandmaker/v3 frames this page and lays the site's corner over it.
 *
 * It draws brandmaker/v3, which the page at /brandmaker also draws for as
 * long as v3 is the current draft. The next draft is a copy of that folder
 * (brandmaker/v4), so that this one stays as it stood.
 */
export default function BrandmakerV3() {
  return (
    <div className="bm">
      <Brandmaker />
    </div>
  );
}
