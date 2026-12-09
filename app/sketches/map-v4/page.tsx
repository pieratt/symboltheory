import type { Metadata } from "next";
import MapFigure from "../../../map/v4/MapFigure";
import "../../../economics/economics.css";
import "../../../map/v4/map.css";

export const metadata: Metadata = {
  title: "Map: v4 — Symboltheory",
};

/**
 * The map laid out along one line of sight: you in the middle, looking one
 * way, and as much again behind you. A press goes on one step. No corner of
 * its own. It draws map/v4.
 */
export default function MapV4() {
  return (
    <div className="sl-page">
      <main className="sl-shell" id="top">
        <MapFigure />
        <div className="sl-grain" aria-hidden="true" />
      </main>
    </div>
  );
}
