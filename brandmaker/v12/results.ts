/**
 * What came of each brand, for the Results that close its slides.
 *
 * Nothing here is written for this page. A shipped brand's lines are Ben's
 * own, from pieratt.com: its headline is the Notable entry's on the front
 * page (app/sep2626/NotableItems.tsx), its notes are that page's footnotes
 * (the NOTES in app/sep2626/Home.tsx) with the source each one names, and
 * where there are no footnotes it has only what the CMS says of it
 * (app/data/logos.json, app/data/projects.ts). Where two of his pages give
 * different years, no year is given here.
 *
 * A brand of the store has no results yet, so it has what its buyer gets:
 * the list its page on pre-brand.com gives under "Purchase Includes", as it
 * is written there. One with no page there has only what this page shows
 * of it (ASSETS), which is a guess to be put right.
 *
 * To be edited by hand, like brands.ts.
 */

export type Note = {
  /** The fact, or the headline that reported it. */
  text: string;
  /** Who said it, and when. */
  from?: string;
};

export type Result = {
  /** The line over all of it. */
  head: string;
  /** What Ben did, and when. */
  role?: string;
  notes?: readonly Note[];
};

export const RESULTS: Readonly<Record<string, Result>> = {
  symbol: {
    head: "I help founders compress big ideas into symbols.",
    notes: [{ text: "Named Oscar and Pronoun. Drew the symbol for DAI. Branded Mirror and Zora. Started Svpply, sold to eBay." }],
  },
  "listen-public": {
    head: "Monitor your government.",
    role: "2025. listenpublic.com",
  },
  "electric-objects": {
    head: "A screen for art, funded thirty times over.",
    role: "2013. Name, identity, design for Kickstarter campaign.",
    notes: [
      { text: "$787,612 pledged of a $25,000 goal.", from: "Kickstarter" },
      { text: "Electric Objects Raises $1.7M", from: "TechCrunch, April 30, 2014" },
      { text: "Electric Objects shutters digital art display business and sells app to Giphy", from: "The Verge, June 27, 2017" },
    ],
  },
  this: {
    head: "Designed a social network for The Atlantic.",
    role: "2015. Logo, product.",
    notes: [
      { text: "This. Has People Clamoring for an Invite", from: "The New York Times, January 29, 2015" },
      { text: "“I’ve been able to recruit Ben Pieratt, a friend of mine who’s a beautiful designer”", from: "Andrew Golis, Knight Lab, March 16, 2015" },
      { text: "They “struggled to raise money and just ran out of time.”", from: "Nieman Lab, July 2016" },
    ],
  },
  svpply: {
    head: "Social shopping before Pinterest, sold to eBay.",
    role: "September 2009. Founder, CEO, designer.",
    notes: [
      { text: "Svpply picks up $550K seed for social retail", from: "VatorNews, November 22, 2010" },
      { text: "Pinterest’s first prototype: March 6, 2010, about six months after Svpply.", from: "Web Design Museum" },
      { text: "eBay Acquires Style-Focused, Social, Curated Shopping Site Svpply", from: "TechCrunch, September 6, 2012" },
      { text: "Social Shopping Site Svpply To Shut Down, Nearly 2 Years After Selling To eBay", from: "TechCrunch, June 24, 2014" },
    ],
  },
  zora: {
    head: "A logo drawn live on stream, with the client’s community helping.",
    role: "2021. Hired at seed. Letterforms by Joshua Kaplan.",
    notes: [
      { text: "Three-hour livestream; community in the Figma file.", from: "Pre-Brand Live: Zora, YouTube" },
      { text: "Haun Ventures leads $50M round in NFT startup Zora Labs. $600 million valuation.", from: "TechCrunch, May 5, 2022" },
    ],
  },
  dai: {
    head: "Designed the symbol on a currency with billions in circulation.",
    role: "Mark for the stablecoin.",
    notes: [{ text: "“More than 1 billion DAI… has been created”", from: "The Block, November 2020" }],
  },
  pye: {
    head: "DeFi platform for Solana staking",
    role: "2024. pye.fi",
  },
  "new-sounds": {
    head: "Hand-picked and genre free, WQXR’s New Sounds is a staple of NYC radio.",
    role: "2017. Logo, product.",
  },
  hessian: {
    head: "A brand sold off the shelf, no company attached.",
    role: "2013. Complete brand — name, mark, patterns, site, brand book — listed at $18,000 before any product existed.",
    notes: [
      { text: "Hessian: The Product-Less Brand Your Company Can Buy for Only $18,000", from: "Wired, February 2013" },
      { text: "Designer Selling Complete Brand Identity for $18,000 (Product Not Included)", from: "Adweek, 2013" },
      { text: "For Sale: Hessian, A Brand without A Product", from: "Fast Company, 2013" },
      { text: "Sold.", from: "hessian.tv/forsale.html" },
      { text: "What happens when design becomes prefab? Lineage given as Zag, Hessian, Pre-Brand.", from: "It’s Nice That, September 24, 2025" },
    ],
  },
  caldera: {
    head: "Onchain chain of chains (sorry)",
    role: "Pre-Brand. caldera.xyz",
  },
  "ten-thousand": {
    head: "Athletic apparel and essentials for high-performance athletes.",
    role: "2014. Name, logo. tenthousand.cc",
  },
};

/* ── The store ────────────────────────────────────────────────────────── */

export type Offer = {
  /** Its page on pre-brand.com, where it has one. */
  page?: string;
  /** What its buyer gets. */
  includes: readonly string[];
};

/** The store's own line (pre-brand.com). */
export const PITCH = "You don’t need a brand, you need to launch.";

/** What every purchase comes with, as the store's pages say it. */
export const TERMS = ["Immediate ownership transfer", "Vector download link in receipt", "Includes a call to review your purchase and its potential uses"] as const;

/** Where the store is asked about a brand that has no page of its own yet. */
export const ASK = "https://pre-brand.com/join";

/** The list four of the store's pages share. */
const TEN = ["All Rights and Ownership", "3 Logos", "3 Slogans", "3 Shirt Designs", "3 Mobile Wallpapers", "2 Domains", "1 Color Palette", "1 Graphic Pattern", "1 Social Media Account", "1 Google Slides Deck Template"] as const;

/** For a brand with no page in the store: what this page shows of it. A guess, to be put right. */
export const ASSETS = ["All Rights and Ownership", "1 Symbol, as vectors", "1 Color Palette", "1 Graphic Pattern", "1 Type Pairing"] as const;

export const OFFERS: Readonly<Record<string, Offer>> = {
  "rolling-flowers": {
    page: "https://pre-brand.com/rollingflowers",
    includes: ["Rights and Ownership", "3 Logos", "10 Icons", "2 Slogans", "2 Domains", "1 Color Palette", "2 Shirt Designs", "3 Packaging templates", "1 Social Media Account"],
  },
  library: {
    page: "https://pre-brand.com/library",
    includes: ["All Rights and Ownership", "3 Logos", "1 Domain", "3 Slogans", "1 Color Palette", "2 Shirt Designs", "3 Mobile Wallpapers", "1 Social Media Account", "1 Ghost mascot w/ a few angles", "1 Google Slides Deck Template"],
  },
  "good-damn": { page: "https://pre-brand.com/gooddamn", includes: TEN },
  "thanks-bud": { page: "https://pre-brand.com/thanksbud", includes: TEN },
  artcorp: {
    page: "https://pre-brand.com/artcorp",
    includes: ["All Rights and Ownership", "1 Logo", "1 Slogan", "1 Domain", "2 Wallpapers", "3 Shirt Designs", "1 Color Palette", "1 Graphic Pattern", "1 Social Media Account", "1 Google Slides Deck Template"],
  },
  "you-always-look-good": { page: "https://pre-brand.com/youalwayslookgood", includes: TEN },
};
