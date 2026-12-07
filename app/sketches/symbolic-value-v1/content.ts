/**
 * The words on the page, in one place. Edit here; the layout follows.
 * Everything is kept short on purpose: a statement, then summaries.
 */

export const REVISED = "3 Dec 2026";

export const SITE = {
  /** The headline, set large in the top left, as typed. */
  title: "SYMBOLTHEORY",
  /** The practice, named in the small print under it. */
  name: "Symbolic Logic",
  line: "Research and identity practice of Ben Pieratt",
  url: "https://symboliclogic.co",
  email: "ben@pieratt.com",
  x: "https://x.com/pieratt",
  portfolio: "https://pieratt.com",
};

/** The index above the text. Each one is a section of the page, by id. */
export const SECTIONS: { id: string; label: string }[] = [
  { id: "thesis", label: "Thesis" },
  { id: "propositions", label: "Propositions" },
  { id: "research", label: "Research" },
  { id: "practice", label: "Practice" },
  { id: "contact", label: "Contact" },
];

/** The opening lines. The last pair is set on its own line. */
export const THESIS = {
  lead: [
    "There are far fewer symbols than there are meanings, though anything can become one.",
    "Symbols can be made, but they are much harder to make than meaning is, and that is why they are valuable.",
    "A single symbol can carry meaning without limit.",
  ],
  turn: ["Anyone can create meaning.", "Few can create a symbol."],
  body: "A symbol is a finite form with an indefinite capacity for meaning. It stands between one ideal and the many things that take their meaning from it.",
};

/** The note on Fig. 1, set after the opening lines. */
export const FIGURE_NOTE =
  "Rings of rings that narrow to a point. At the base, everything that takes its meaning from a symbol, each ringed round the symbol that carries it, and many carried by more than one. Over them, the few symbols. Over those an ideal, the best of its kind: Jordan to begin with, and the boxes at the bottom left change it to NASA or Chanel. At the top, one point: aspiration. The higher the point, the more it moves.";

export const PROPOSITIONS: { title: string; text: string }[] = [
  {
    title: "Abundance",
    text: "Meaning is produced constantly, by everyone. Very few forms become lasting vessels for it.",
  },
  {
    title: "Compression",
    text: "A symbol packs a body of knowledge, history, and feeling into a very small amount of information.",
  },
  {
    title: "Extension",
    text: "A good symbol accepts meanings its maker never anticipated.",
  },
  {
    title: "Accumulation",
    text: "Most designed things wear out with use. A symbol gains value each time it is used.",
  },
  {
    title: "Emergence",
    text: "Anyone can draw a sign. A sign becomes a symbol only when other people recognize it, adopt it, and fill it with meaning of their own.",
  },
];

/** The last row under Propositions. */
export const COROLLARY = {
  title: "For design",
  text: "A good logo is rarely a good description of a company. It is a vessel for everything the company might become. The more completely a mark specifies its meaning, the less room it has to take on more.",
};

export type Study = {
  title: string;
  /** Two sentences at most. */
  summary: string;
  status: "live" | "proposed";
  link?: { label: string; href: string };
};

/** Numbered R-01 upward in this order. */
export const STUDIES: Study[] = [
  {
    title: "Taste",
    summary:
      "Can taste be written down? An attempt at a mathematical formulation, kept as a running thread on X in place of a paper. Opens soon.",
    status: "live",
    link: { label: "Follow at @pieratt", href: "https://x.com/pieratt" },
  },
  {
    title: "Capacity",
    summary:
      "How much can a mark hold? The working hypothesis: the more literally a mark describes its subject, the less it can come to mean.",
    status: "proposed",
  },
  {
    title: "Atlas",
    summary:
      "What the first forms have been made to mean: circle, cross, triangle, square. An index, kept form by form.",
    status: "proposed",
  },
  {
    title: "Binary",
    summary:
      "The I Ching has 64 hexagrams, Ifá 256 odù, geomancy 16 figures, Braille 64 cells. Why symbol systems that share nothing else count in twos.",
    status: "proposed",
  },
  {
    title: "Tokens",
    summary:
      "In Mesopotamia, writing grew out of bookkeeping. On the record as an early symbol, and what an account makes visible.",
    status: "proposed",
  },
  {
    title: "Logos",
    summary:
      "Logo comes from logos: word, reason, account. A reading of the term from Heraclitus to the trademark office.",
    status: "proposed",
  },
];

export const PRACTICE =
  "Symbolic Logic is also a working practice. Ben Pieratt has made names and marks for founders since 2004, among them the symbol on Dai, a currency with billions in circulation, and the name of Oscar, a health insurer that went public.";

/** Before the list of names. */
export const NAMES_LINE = "A name is a symbol that can be said.";

export const CONTACT_NOTE = "For commissions and correspondence.";

/** Above the list of where the figure's small pictures came from. */
export const PICTURES_NOTE =
  "The small pictures in Fig. 1 are from Wikimedia Commons, each in the public domain or under a free licence. All have been cropped; those under a share-alike licence are offered here on the same terms. The sky is a photograph by engin akyurt, from Unsplash.";
