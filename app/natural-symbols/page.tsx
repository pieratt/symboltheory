import type { Metadata } from "next";
import SymbolBuilder from "../../builder/v2/SymbolBuilder";
import { KEYS, STAGES } from "../../builder/v2/copy";
import Corner from "../../site/Corner";

export const metadata: Metadata = {
  title: "Natural Symbols — Symboltheory",
  description: "Take a dot, pull it apart into a symbol, and pull the symbol out into a block.",
};

const REVISED = "6 Dec 2026";

const SECTIONS = [
  { id: "build", label: "Build" },
  { id: "keys", label: "Keys" },
];

/** The builder has the whole window, and the site's corner sits over its top left. */
export default function NaturalSymbolsPage() {
  return (
    <SymbolBuilder>
      <Corner
        page="natural-symbols"
        name="Natural Symbols"
        date={REVISED}
        line="A dot, a symbol, a block"
        open
        sections={SECTIONS}
      >
        {/* What to do next, for the figure in front. Only the line for where it has got to is shown. */}
        <section className="sl-sec sb-stages" id="build" aria-label="Build" aria-live="polite">
          {STAGES.map((line, index) => (
            <p key={index} className="sb-stage" data-for={index + 1}>
              {line}
            </p>
          ))}
        </section>

        <section className="sl-sec" id="keys">
          <h2 className="sl-h">Keys</h2>
          <ul className="sl-rows sb-keys">
            {KEYS.map(([keys, does]) => (
              <li key={does} className="sl-item">
                <span className="sl-id">{keys}</span>
                <p>{does}</p>
              </li>
            ))}
          </ul>
        </section>

        <footer className="sl-foot">
          <p>© 2026 Ben Pieratt</p>
        </footer>
      </Corner>
    </SymbolBuilder>
  );
}
