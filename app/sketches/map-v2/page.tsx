import type { Metadata } from "next";
import MapFigure from "../../../map/v2/MapFigure";
import "../../../economics/economics.css";
import "../../../map/v2/map.css";

export const metadata: Metadata = {
  title: "Symbolic Value: Map v2 — Symboltheory",
};

/**
 * The map as one cube that opens. It is a draft of Symbolic Value, with no
 * corner of its own: the viewer at /sketches/economics/map-v2 frames this
 * page and lays the site's corner over it. It draws map/v2.
 */
export default function MapV2() {
  return (
    <div className="sl-page">
      <main className="sl-shell" id="top">
        <MapFigure />
        <div className="sl-grain" aria-hidden="true" />
      </main>
    </div>
  );
}
