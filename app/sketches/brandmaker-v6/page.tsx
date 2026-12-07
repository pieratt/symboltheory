import type { Metadata } from "next";
import Brandmaker from "../../../brandmaker/v6/Brandmaker";

export const metadata: Metadata = {
  title: "Brandmaker: v6 — Symboltheory",
};

/**
 * The sixth draft, with no corner of its own: the viewer at
 * /sketches/brandmaker/v6 frames this page and lays the site's corner over it.
 *
 * It draws brandmaker/v6, which the page at /brandmaker also draws for as
 * long as v6 is the current draft. The next draft is a copy of that folder
 * (brandmaker/v7), so that this one stays as it stood.
 */
export default function BrandmakerV6() {
  return (
    <div className="bm">
      <Brandmaker />
    </div>
  );
}
