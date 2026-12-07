/**
 * The pictures: what each brand's photograph is asked to be.
 *
 * A brief is the form. `about` is what the brand is, `picture` what the
 * photograph shows, `feel` its light and colour. The writer (the route at
 * app/api/brandmaker/picture) turns a brief into a prompt, and the prompt
 * goes to the image model for a draft.
 *
 * These are the briefs a brand starts with. One changed in the form is kept
 * beside its drafts, in public/brandmaker/pictures/index.json.
 */
export type Brief = { about: string; picture: string; feel: string };

export const BRIEFS: Record<string, Brief> = {
  symbol: {
    about: "A studio that makes symbols for companies.",
    picture: "One standing stone on an empty salt flat, the horizon dead level.",
    feel: "High noon, hard shadow, almost black and white.",
  },
  "listen-public": {
    about: "Software that listens to public meetings so anyone can monitor their government.",
    picture: "An empty small-town council chamber: rows of wooden seats, a dais, one microphone.",
    feel: "Morning light through tall windows. Civic and calm, a little blue.",
  },
  "electric-objects": {
    about: "A screen for the wall that shows digital art at home.",
    picture: "A quiet living room at dusk: a bare wall, the edge of a sofa, a plant, a long shadow.",
    feel: "Blue hour, plum shadows, one warm lamp.",
  },
  this: {
    about: "A social network for The Atlantic where each person shares one link a day.",
    picture: "A reading table by a window: a folded newspaper, a cup of coffee, reading glasses.",
    feel: "Overcast, paper whites and warm ink blacks.",
  },
  svpply: {
    about: "A social network for collecting the products you want.",
    picture: "Objects laid out in a neat grid on a white studio floor, seen from above: sneakers, a chair, a watch, a jacket.",
    feel: "Black and white, hard studio light.",
  },
  zora: {
    about: "A marketplace for culture made onchain: art, music, moments.",
    picture: "A crowd at an open-air night festival seen from behind, coloured smoke and light over them.",
    feel: "Iridescent: violet, cyan and lime.",
  },
  dai: {
    about: "A stablecoin: steady digital money.",
    picture: "A wide still lake at dawn, the horizon perfectly level, one small boat.",
    feel: "Gold light on teal water. Nothing moves.",
  },
  pye: {
    about: "A platform for staking on Solana.",
    picture: "Terraced fields climbing a hillside into mist.",
    feel: "Dusk, violet and deep purple.",
  },
  "new-sounds": {
    about: "A New York public radio show for new and unusual music.",
    picture: "A late-night radio studio seen through glass, a microphone, the city's lights beyond.",
    feel: "Pastel neon haze: pink, violet, mint.",
  },
  hessian: {
    about: "An invader, an ode, a brand for sale: heavy and heraldic.",
    picture: "A lone rider carrying a banner across a vast empty plain under a storm.",
    feel: "Red and yellow against navy. Epic.",
  },
  caldera: {
    about: "Infrastructure for launching blockchains: a chain of chains.",
    picture: "A volcanic caldera seen from its rim, black ash slopes, a thread of lava far below.",
    feel: "Ash grey with one streak of red.",
  },
  "ten-thousand": {
    about: "High performance techwear for athletes.",
    picture: "A runner alone on a desert road at first light, a long shadow behind.",
    feel: "Black and white, hard contrast, grit.",
  },
  "rolling-flowers": {
    about: "Peace on Earth, said with flowers.",
    picture: "A wildflower meadow rolling to the horizon, wind moving through it.",
    feel: "Soft greens under a pale sky.",
  },
  library: {
    about: "Friends with libraries: a station for readers.",
    picture: "A long reading room: oak tables, lamps, tall shelves running away.",
    feel: "Warm paper and brown. Quiet.",
  },
  "good-damn": {
    about: "A feed of good things only. It's not news.",
    picture: "One enormous white cumulus over a flat green field.",
    feel: "Cyan sky, bright, cheerful.",
  },
  "thanks-bud": {
    about: "Flowers sent as a thank-you.",
    picture: "A bunch of red and pink flowers left on a doorstep in morning sun.",
    feel: "Red and pink, hot and happy.",
  },
  artcorp: {
    about: "New art money: a company that funds and sells art.",
    picture: "A vast empty white gallery with one ultramarine canvas on the far wall.",
    feel: "Deep blue, white and grey. Cool and exact.",
  },
  "you-always-look-good": {
    about: "A mirror that only pays compliments.",
    picture: "A full-length mirror standing in an empty sunlit room.",
    feel: "Black, white and grey, flattering light.",
  },
  "morning-grid": {
    about: "A personal dashboard: the day laid out each morning.",
    picture: "Sunrise over a city grid from a high window, a cup of coffee on the sill.",
    feel: "Orange, magenta and violet.",
  },
  rosette: {
    about: "A mark for sale: a rosette, a seal, a flower.",
    picture: "A field of sunflowers facing the camera, one of them sharp.",
    feel: "Black and white, bright sun.",
  },
  cluster: {
    about: "A mark for sale: a cluster of spheres.",
    picture: "Smooth river stones gathered on pale sand.",
    feel: "Soft greys, even light.",
  },
  wave: {
    about: "A mark for sale: a wave in a frame.",
    picture: "One long ocean swell rolling in, seen from a cliff.",
    feel: "Black and white, the water drawn smooth.",
  },
  sunrise: {
    about: "A mark for sale: a sun and its rays.",
    picture: "The sun breaking over a mountain ridge, rays fanning through thin cloud.",
    feel: "The whole spectrum, saturated.",
  },
  pyramids: {
    about: "A mark for sale: three pyramids.",
    picture: "Three pyramids on a desert horizon, a caravan small in the foreground.",
    feel: "Teal sky, grey sand, level light.",
  },
};

/** A brand with no brief of its own starts with an empty form. */
export const briefOf = (id: string): Brief => BRIEFS[id] ?? { about: "", picture: "", feel: "" };
