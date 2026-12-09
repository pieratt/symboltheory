import type { Metadata } from "next";
import Brandmaker from "../../../brandmaker/v12/Brandmaker";

export const metadata: Metadata = {
  title: "Brandmaker: v12 — Symboltheory",
};

/**
 * The twelfth draft, with no corner of its own: the viewer at
 * /sketches/brandmaker/v12 frames this page and lays the site's corner over it.
 *
 * It draws brandmaker/v12, which the page at /damascus-machine also draws
 * for as long as v12 is the current draft. The next draft is a copy of that
 * folder (brandmaker/v13), so that this one stays as it stood.
 */
export default function BrandmakerV12() {
  return (
    <div className="bm">
      <Brandmaker />
    </div>
  );
}
