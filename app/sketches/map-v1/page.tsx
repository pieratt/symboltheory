import type { Metadata } from "next";
import MapFigure from "../../../map/v1/MapFigure";
import "../../../economics/economics.css";
import "../../../map/v1/map.css";

export const metadata: Metadata = {
  title: "Map: v1 — Symboltheory",
};

/**
 * The first map, as it stood: four rooms, the source of good over them and
 * you under, and nine notes to walk. It has no corner of its own: the viewer
 * at /sketches/map/v1 frames this page (at /sketches/economics/map-v1) and lays the site's corner over it.
 * It draws map/v1, which is not to be changed; the map now is map/v2.
 */
export default function MapV1() {
  return (
    <div className="sl-page">
      <main className="sl-shell" id="top">
        <MapFigure />
        <div className="sl-grain" aria-hidden="true" />
      </main>
    </div>
  );
}
