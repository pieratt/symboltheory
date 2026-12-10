import type { Metadata } from "next";

export const SITE_NAME = "Symboltheory";
export const SITE_URL = "https://thisisasymbol.com";
export const SITE_LINE = "Research and identity practice of Ben Pieratt";

/**
 * A page's title and description, said the same way to the tab, to a search
 * result and to a link pasted into a message. Open Graph does not take the
 * page's title by itself, so every page says it here.
 */
const CARD = { url: "/opengraph-image", width: 1200, height: 630, alt: SITE_NAME };

export function pageMeta(opts: { title?: string; description: string; path?: string }): Metadata {
  const title = opts.title ? `${opts.title} — ${SITE_NAME}` : SITE_NAME;
  return {
    title,
    description: opts.description,
    openGraph: {
      type: "website",
      siteName: SITE_NAME,
      title: opts.title ?? SITE_NAME,
      description: opts.description,
      ...(opts.path ? { url: opts.path } : {}),
      images: [CARD],
    },
    twitter: {
      card: "summary_large_image",
      title: opts.title ?? SITE_NAME,
      description: opts.description,
      creator: "@pieratt",
      images: [CARD],
    },
  };
}
