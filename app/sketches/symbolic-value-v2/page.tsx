import type { Metadata } from "next";
import Field from "../../../economics/Field";
import "../../../economics/economics.css";

export const metadata: Metadata = {
  title: "Symbolic Value: the shoe — Symboltheory",
};

/**
 * The shoe figure, as it stood when the map took the front page. No corner
 * of its own: the viewer at /sketches/economics/shoe frames this page.
 */
export default function SymbolicValueShoe() {
  return (
    <div className="sl-page">
      <main className="sl-shell" id="top">
        <Field />
        <div className="sl-grain" aria-hidden="true" />
      </main>
    </div>
  );
}
