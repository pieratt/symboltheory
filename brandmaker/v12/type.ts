import {
  Anton,
  Archivo,
  Bricolage_Grotesque,
  DM_Sans,
  DM_Serif_Display,
  Fraunces,
  IBM_Plex_Mono,
  Inconsolata,
  Inter,
  JetBrains_Mono,
  Newsreader,
  Playfair_Display,
  Source_Serif_4,
  Space_Grotesk,
  Syne,
  Unbounded,
  Work_Sans,
} from "next/font/google";

/**
 * The typefaces a brand may be set in, and which a brand is.
 *
 * A pairing is a face for the name and the headlines and another, quieter
 * one for reading. Each brand is given one (PICKED), and its box offers two
 * more to try against it. None is loaded until something is set in it.
 *
 * Which brand gets which is a first guess, made by hand, to be edited.
 */

// Each is asked for in full, as the loader wants it written.
const anton = Anton({ subsets: ["latin"], display: "swap", preload: false, weight: "400" });
const archivo = Archivo({ subsets: ["latin"], display: "swap", preload: false });
const bricolage = Bricolage_Grotesque({ subsets: ["latin"], display: "swap", preload: false });
const dmSans = DM_Sans({ subsets: ["latin"], display: "swap", preload: false });
const dmSerif = DM_Serif_Display({ subsets: ["latin"], display: "swap", preload: false, weight: "400" });
const fraunces = Fraunces({ subsets: ["latin"], display: "swap", preload: false });
const plexMono = IBM_Plex_Mono({ subsets: ["latin"], display: "swap", preload: false, weight: "400" });
const inconsolata = Inconsolata({ subsets: ["latin"], display: "swap", preload: false });
const inter = Inter({ subsets: ["latin"], display: "swap", preload: false });
const jetbrains = JetBrains_Mono({ subsets: ["latin"], display: "swap", preload: false });
const newsreader = Newsreader({ subsets: ["latin"], display: "swap", preload: false });
const playfair = Playfair_Display({ subsets: ["latin"], display: "swap", preload: false });
const sourceSerif = Source_Serif_4({ subsets: ["latin"], display: "swap", preload: false });
const spaceGrotesk = Space_Grotesk({ subsets: ["latin"], display: "swap", preload: false });
const syne = Syne({ subsets: ["latin"], display: "swap", preload: false });
const unbounded = Unbounded({ subsets: ["latin"], display: "swap", preload: false });
const workSans = Work_Sans({ subsets: ["latin"], display: "swap", preload: false });

/** One face: what it is called, its family as CSS has it, the weight it is shown at, and how wide its letters run (an em is 1). */
export type Cut = { name: string; family: string; weight: number; wide: number; track?: number };

const cut = (name: string, font: { style: { fontFamily: string } }, weight: number, wide: number, track = 0): Cut => ({ name, family: font.style.fontFamily, weight, wide, track });

export type Pair = { display: Cut; body: Cut };

/** The page's own faces, for Results and for the small print under a line of copy: a sans to read, and a mono for what is small. */
export const SANS = dmSans.style.fontFamily;
export const MONO = inconsolata.style.fontFamily;

export const PAIRS: readonly Pair[] = [
  { display: cut("Fraunces", fraunces, 600, 0.58, -0.02), body: cut("Inter", inter, 400, 0.52) },
  { display: cut("Space Grotesk", spaceGrotesk, 700, 0.58, -0.03), body: cut("Source Serif 4", sourceSerif, 400, 0.48) },
  { display: cut("DM Sans", dmSans, 700, 0.56, -0.03), body: cut("Inconsolata", inconsolata, 400, 0.5) },
  { display: cut("Unbounded", unbounded, 700, 0.8, -0.02), body: cut("Work Sans", workSans, 400, 0.52) },
  { display: cut("Syne", syne, 800, 0.66, -0.02), body: cut("Inter", inter, 400, 0.52) },
  { display: cut("Bricolage Grotesque", bricolage, 700, 0.56, -0.03), body: cut("Newsreader", newsreader, 400, 0.46) },
  { display: cut("Archivo", archivo, 900, 0.62, -0.03), body: cut("Source Serif 4", sourceSerif, 400, 0.48) },
  { display: cut("Playfair Display", playfair, 700, 0.56, -0.01), body: cut("DM Sans", dmSans, 400, 0.52) },
  { display: cut("JetBrains Mono", jetbrains, 700, 0.62, -0.02), body: cut("Inter", inter, 400, 0.52) },
  { display: cut("Anton", anton, 400, 0.46, 0.01), body: cut("Work Sans", workSans, 400, 0.52) },
  { display: cut("DM Serif Display", dmSerif, 400, 0.52, -0.01), body: cut("IBM Plex Mono", plexMono, 400, 0.6) },
];

/** Which pairing each brand is given, by its place in PAIRS. */
const PICKED: Readonly<Record<string, number>> = {
  symbol: 2,
  "listen-public": 8,
  "electric-objects": 1,
  this: 0,
  svpply: 7,
  zora: 4,
  dai: 5,
  pye: 10,
  "new-sounds": 3,
  hessian: 9,
  caldera: 1,
  "ten-thousand": 6,
  "rolling-flowers": 0,
  library: 5,
  "good-damn": 9,
  "thanks-bud": 7,
  artcorp: 3,
  "you-always-look-good": 2,
  "morning-grid": 8,
  rosette: 10,
  cluster: 4,
  wave: 1,
  sunrise: 5,
  pyramids: 6,
};

/** A brand's pairing, and the two it is offered beside it: one near it in the list and one far from it. */
export function offered(id: string): readonly [number, number, number] {
  const pick = PICKED[id] ?? 0;
  const n = PAIRS.length;
  return [pick, (pick + 4) % n, (pick + 7) % n];
}
