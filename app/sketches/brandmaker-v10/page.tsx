import type { Metadata } from "next";
import Brandmaker from "../../../brandmaker/v10/Brandmaker";

export const metadata: Metadata = {
  title: "Brandmaker: v10 — Symboltheory",
};

/**
 * The tenth draft, with no corner of its own: the viewer at
 * /sketches/brandmaker/v10 frames this page and lays the site's corner over it.
 *
 * It draws brandmaker/v10, which the page at /brandmaker also draws for as
 * long as v10 is the current draft. The next draft is a copy of that folder
 * (brandmaker/v11), so that this one stays as it stood.
 */
export default function BrandmakerV10() {
  return (
    <div className="bm">
      <Brandmaker />
    </div>
  );
}
