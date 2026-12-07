import type { Metadata } from "next";
import { Fragment_Mono } from "next/font/google";
import { SITE, THESIS } from "./content";
import "./symboliclogic.css";

/** Ids, years, labels and the figure's lettering. Everything else is the system grotesque. */
const mono = Fragment_Mono({
  subsets: ["latin"],
  weight: "400",
  variable: "--sl-mono",
  display: "swap",
});

/** The headline, then the practice. */
const TITLE = `Symboltheory \u2014 ${SITE.name}`;

export const metadata: Metadata = {
  title: TITLE,
  description: THESIS.lead[0],
  // A draft. Take this out when the site is ready to be found.
  robots: { index: false, follow: false },
  openGraph: {
    title: TITLE,
    description: THESIS.lead[0],
    url: SITE.url,
    type: "website",
  },
  icons: {
    icon: [{ url: "/symboliclogic-v1/favicon.svg", type: "image/svg+xml" }],
  },
};

export default function SymbolicLogicLayout({ children }: { children: React.ReactNode }) {
  return <div className={`sl-page ${mono.variable}`}>{children}</div>;
}
