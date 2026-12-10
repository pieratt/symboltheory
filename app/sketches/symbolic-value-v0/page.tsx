import Field from "./Field";
import Panel from "./Panel";
import {
  CONTACT_NOTE,
  COROLLARY,
  FIGURE_NOTE,
  NAMES_LINE,
  PICTURES_NOTE,
  PRACTICE,
  PROPOSITIONS,
  REVISED,
  SECTIONS,
  SITE,
  STUDIES,
  THESIS,
} from "./content";
import { NAMES } from "./names";
import { CREDITS } from "./picture-credits";

function pad(n: number) {
  return String(n).padStart(2, "0");
}

/**
 * One screen. The figure has all of it. Everything that is said sits over
 * its top left corner: the headline, and under it a small box of text that
 * scrolls inside itself.
 */
/*
 * The figure as it stood at 04:04 on 4 December 2026 (Central), when it still
 * lived in pieratt.com: three grey volumes, conscious to unconscious. Rebuilt
 * from that night's chat record, every write and patch replayed in order. The
 * picture lists are v1's, from eight hours later; nothing else is.
 */
export default function SymbolicLogicPage() {
  // Frozen with the page: the archive is not read any more.
  const names = NAMES;

  return (
    <main className="sl-shell" id="top">
      <div className="sl-corner">
        <h1 className="sl-head" data-sl-clear="corner">
          {SITE.title}
        </h1>

        <Panel
          sections={SECTIONS}
          lead={
            <header className="sl-top">
              <p className="sl-name">{SITE.name}</p>
              <p className="sl-date">{REVISED}</p>
              <p className="sl-line">{SITE.line}</p>
            </header>
          }
        >
          <section className="sl-sec sl-thesis" id="thesis" aria-label="Thesis">
            <p>{THESIS.lead.join(" ")}</p>
            <p className="sl-turn">
              <span>{THESIS.turn[0]}</span> {THESIS.turn[1]}
            </p>
            <p className="sl-more">{THESIS.body}</p>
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

          {/* Where each of the figure's pictures came from, under the name of the point it floats beside. */}
          {CREDITS.length ? (
            <section className="sl-sec" id="pictures">
              <h2 className="sl-h">Pictures</h2>
              <p className="sl-more">{PICTURES_NOTE}</p>
              <p className="sl-more">
                {CREDITS.map((credit, i) => (
                  <span key={credit.name} className="sl-nm">
                    <a href={credit.source} target="_blank" rel="noopener noreferrer" title={credit.title}>
                      {credit.name}
                    </a>
                    <small>
                      {" "}
                      {credit.by}, {credit.licence}
                    </small>
                    {i < CREDITS.length - 1 ? "; " : "."}
                  </span>
                ))}
              </p>
            </section>
          ) : null}

          <footer className="sl-foot">
            <p>© 2026 Ben Pieratt</p>
            <p>
              <a href={SITE.url}>symboliclogic.co</a>
            </p>
            <p>Helvetica, Fragment Mono</p>
          </footer>
        </Panel>
      </div>

      <Field />

      <div className="sl-grain" aria-hidden="true" />
    </main>
  );
}
