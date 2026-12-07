import type { Metadata } from "next";
import Brandmaker from "../../../brandmaker/v1/Brandmaker";

export const metadata: Metadata = {
  title: "Brandmaker: v1 — Symboltheory",
};

/**
 * The first draft, with no corner of its own: the viewer at
 * /sketches/brandmaker/v1 frames this page and lays the site's corner over it.
 *
 * It draws brandmaker/v1, which the page at /brandmaker also draws for as
 * long as v1 is the current draft. The next draft is a copy of that folder
 * (brandmaker/v2), so that this one stays as it stood.
 */
export default function BrandmakerV1() {
  return (
    <div className="bm">
      <Brandmaker />
    </div>
  );
}
