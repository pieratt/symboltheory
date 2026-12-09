import type { Metadata } from "next";
import { Fragment_Mono } from "next/font/google";
import "./globals.css";
import { SITE_LINE, SITE_URL, pageMeta } from "../site/meta";

/** Ids, dates, labels and the index in the corner. Everything else is the system grotesque. */
const mono = Fragment_Mono({
  subsets: ["latin"],
  weight: "400",
  variable: "--sl-mono",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  ...pageMeta({ description: SITE_LINE }),
  // A draft. Take this out when the site is ready to be found.
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={mono.variable}>
      <body>{children}</body>
    </html>
  );
}
