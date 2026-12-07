import type { Metadata } from "next";
import Brandmaker from "../../../brandmaker/v8/Brandmaker";

export const metadata: Metadata = {
  title: "Brandmaker: v8 — Symboltheory",
};

/**
 * The eighth draft, with no corner of its own: the viewer at
 * /sketches/brandmaker/v8 frames this page and lays the site's corner over it.
 *
 * It draws brandmaker/v8, which the page at /brandmaker also draws for as
 * long as v8 is the current draft. The next draft is a copy of that folder
 * (brandmaker/v9), so that this one stays as it stood.
 */
export default function BrandmakerV8() {
  return (
    <div className="bm">
      <Brandmaker />
    </div>
  );
}
