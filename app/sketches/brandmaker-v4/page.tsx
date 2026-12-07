import type { Metadata } from "next";
import Brandmaker from "../../../brandmaker/v4/Brandmaker";

export const metadata: Metadata = {
  title: "Brandmaker: v4 — Symboltheory",
};

/**
 * The fourth draft, with no corner of its own: the viewer at
 * /sketches/brandmaker/v4 frames this page and lays the site's corner over it.
 *
 * It draws brandmaker/v4, which the page at /brandmaker also draws for as
 * long as v4 is the current draft. The next draft is a copy of that folder
 * (brandmaker/v5), so that this one stays as it stood.
 */
export default function BrandmakerV4() {
  return (
    <div className="bm">
      <Brandmaker />
    </div>
  );
}
