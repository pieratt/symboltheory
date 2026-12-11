import type { Metadata } from "next";
import Corner from "../../site/Corner";
import { pageMeta } from "../../site/meta";
import MapFigure from "../../map/v3/MapFigure";
import {
  CONTACT_NOTE,
  COROLLARY,
  FIGURE_NOTE,
  NAMES_LINE,
  PRACTICE,
  PROPOSITIONS,
  SITE,
  STUDIES,
  THESIS,
} from "../../economics/content";
import { NAMES } from "../../economics/names";
import "../../economics/economics.css";
import "../../map/v3/map.css";

export const metadata: Metadata = pageMeta({ title: "Symbolic Value", description: THESIS.lead.join(" "), path: "/symbolic-value" });

function pad(n: number) {
  return String(n).padStart(2, "0");
}

/**
 * Symbolic Value, at an address of its own since 11 December 2026: it was the
 * site's front page until This is a Symbol took that place.
 *
 * One screen. The figure has all of it. Everything that is said sits over
 * its top left corner: the headline, and under it a small box of text that
 * scrolls inside itself.
 */
export default function SymbolicLogicPage() {
  const names = NAMES;

  return (
    <div className="sl-page">
      <main className="sl-shell" id="top">
        <Corner page="economics">
          <section className="sl-sec" id="thesis" aria-label="Figure">
            <div className="sl-item sl-fig-note">
              <span className="sl-id">Fig. 1</span>
              <p id="fig-1-note">{FIGURE_NOTE}</p>
            </div>
          </section>

          <section className="sl-sec" id="propositions">
            <h2 className="sl-h">Propositions</h2>
            <ol className="sl-rows">
              {PROPOSITIONS.map((item, i) => (
                <li key={item.title} className="sl-item">
                  <span className="sl-id">P-{i + 1}</span>
                  <p>
                    <em>{item.title}.</em> {item.text}
                  </p>
                </li>
              ))}
              <li className="sl-item">
                <span className="sl-id">Cor.</span>
                <p>
                  <em>{COROLLARY.title}.</em> {COROLLARY.text}
                </p>
              </li>
            </ol>
          </section>

          <section className="sl-sec" id="research">
            <h2 className="sl-h">Research</h2>
            <ol className="sl-rows">
              {STUDIES.map((study, i) => (
                <li key={study.title} className="sl-item" data-status={study.status}>
                  <span className="sl-id">R-{pad(i + 1)}</span>
                  <div>
                    <h3>
                      {study.title}
                      {study.status === "live" ? (
                        <span className="sl-tag">Live</span>
                      ) : (
                        <span className="sl-quiet">Proposed</span>
                      )}
                    </h3>
                    <p>{study.summary}</p>
                    {study.link ? (
                      <p className="sl-link">
                        <a href={study.link.href} target="_blank" rel="noopener noreferrer">
                          {study.link.label}
                        </a>
                        <span aria-hidden="true"> ↗</span>
                      </p>
                    ) : null}
                  </div>
                </li>
              ))}
            </ol>
          </section>

          <section className="sl-sec" id="practice">
            <h2 className="sl-h">Practice</h2>
            <p className="sl-more">{PRACTICE}</p>
            <p className="sl-more">
              {NAMES_LINE}{" "}
              {names.map((entry, i) => (
                <span key={entry.id} className="sl-nm">
                  {entry.name}
                  {entry.outcome ? <small> {entry.outcome}</small> : null}
                  {i < names.length - 1 ? ", " : "."}
                </span>
              ))}
            </p>
          </section>

          <section className="sl-sec" id="contact">
            <h2 className="sl-h">Contact</h2>
            <p className="sl-more">{CONTACT_NOTE}</p>
            <ul className="sl-rows">
              <li className="sl-item">
                <span className="sl-id">Email</span>
                <p>
                  <a href={`mailto:${SITE.email}`}>{SITE.email}</a>
                </p>
              </li>
              <li className="sl-item">
                <span className="sl-id">X</span>
                <p>
                  <a href={SITE.x} target="_blank" rel="noopener noreferrer">
                    @pieratt
                  </a>
                </p>
              </li>
              <li className="sl-item">
                <span className="sl-id">Work</span>
                <p>
                  <a href={SITE.portfolio}>pieratt.com</a>
                </p>
              </li>
            </ul>
          </section>

          <footer className="sl-foot">
            <p>© 2026 Ben Pieratt</p>
            <p>
              <a href={SITE.url}>symboliclogic.co</a>
            </p>
            <p>Helvetica, Fragment Mono</p>
          </footer>
        </Corner>

        <MapFigure />

        <div className="sl-grain" aria-hidden="true" />
      </main>
    </div>
  );
}
