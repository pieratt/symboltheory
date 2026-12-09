import type { Metadata } from "next";
import Brandmaker from "../../../brandmaker/v11/Brandmaker";

export const metadata: Metadata = {
  title: "Brandmaker: v11 — Symboltheory",
};

/**
 * The eleventh draft, with no corner of its own: the viewer at
 * /sketches/brandmaker/v11 frames this page and lays the site's corner over it.
 *
 * It draws brandmaker/v11, which the page at /brandmaker also draws for as
 * long as v11 is the current draft. The next draft is a copy of that folder
 * (brandmaker/v12), so that this one stays as it stood.
 */
export default function BrandmakerV11() {
  return (
    <div className="bm">
      <Brandmaker />
    </div>
  );
}
