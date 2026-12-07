import type { Metadata } from "next";
import Brandmaker from "../../../brandmaker/v7/Brandmaker";

export const metadata: Metadata = {
  title: "Brandmaker: v7 — Symboltheory",
};

/**
 * The seventh draft, with no corner of its own: the viewer at
 * /sketches/brandmaker/v7 frames this page and lays the site's corner over it.
 *
 * It draws brandmaker/v7, which the page at /brandmaker also draws for as
 * long as v7 is the current draft. The next draft is a copy of that folder
 * (brandmaker/v8), so that this one stays as it stood.
 */
export default function BrandmakerV7() {
  return (
    <div className="bm">
      <Brandmaker />
    </div>
  );
}
