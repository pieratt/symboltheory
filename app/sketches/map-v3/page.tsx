import type { Metadata } from "next";
import MapFigure from "../../../map/v3/MapFigure";
import "../../../economics/economics.css";
import "../../../map/v3/map.css";

export const metadata: Metadata = {
  title: "Map: v3 — Symboltheory",
};

/**
 * The map with nothing said over it: the four rooms, the source of good
 * above and you below. It can be turned, and a press opens or shuts it by
 * one state. No corner of its own. It draws map/v3.
 */
export default function MapV3() {
  return (
    <div className="sl-page">
      <main className="sl-shell" id="top">
        <MapFigure />
        <div className="sl-grain" aria-hidden="true" />
      </main>
    </div>
  );
}
