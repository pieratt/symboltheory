/**
 * The rows of the corner, in order. Each is a piece of Symboltheory, numbered
 * from 1 as listed. The same list stands in the corner of every page.
 *
 * A piece with an `href` has a page of its own, and its tag is the way there.
 * One without is only read in the corner: `text` is what there is to read.
 */
export type Piece = {
  id: string;
  title: string;
  /** The tag at the right of the row. "open" and "sponsor" are buttons; the others only say when. */
  state: "open" | "sponsor" | "spring" | "draft";
  href?: string;
  /** When the piece last changed. Open pieces stand newest first in the corner. */
  date?: string;
  /** For a page: one line, read in the corner of the other pages. */
  line?: string;
  /** A few short paragraphs: what is read in the row, and large in the reader. */
  text?: readonly string[];
};

export const PIECES = [
  {
    id: "this-is-a-symbol",
    title: "This is a Symbol",
    state: "open",
    href: "/",
    date: "2026-12-07",
    line: "This is a symbol.",
    text: [
      "sloppy/ This is a symbol. So is its label.",
      "Go in and the label becomes the object, with a label of its own under it. Go out and the object becomes the label of a larger one.",
    ],
  },
  {
    id: "economics",
    title: "Symbolic Value",
    state: "open",
    href: "/symbolic-value",
    date: "2026-12-07",
    line: "The economics of symbols.",
    text: [
      "sloppy/ There are far fewer symbols than there are meanings, though anything can become one. Symbols can be made, but they are much harder to make than meaning is, and that is why they are valuable. A single symbol can carry meaning without limit.",
      "Anyone can create meaning. Few can create a symbol.",
      "A symbol is a finite form with an indefinite capacity for meaning. It stands between one ideal and the many things that take their meaning from it.",
      "One cube, opened: semantics, symbols, idol, ideal. Above it the source of good. Below it, you.",
    ],
  },
  {
    id: "natural-symbols",
    title: "Garden of Symbols",
    state: "open",
    href: "/natural-symbols",
    date: "2026-12-06",
    line: "A dot, a symbol, a block.",
    text: [
      "sloppy/ Take a dot, pull it apart into a symbol, and pull the symbol out into a block.",
      "Each shape has a nature of its own, and a merge inherits it: ships fly, saws cut, blooms stay one figure.",
    ],
  },
  {
    id: "taste",
    title: "The Hard Problem of Aesthetics, a Measurable Definition of Taste",
    state: "sponsor",
    text: [
      "Methods for assigning defensible number values to any object or context, in an attempt to turn taste into training data.",
    ],
  },
  {
    id: "binary",
    title: "Unconscious Binary & the Christian Zodiac",
    state: "spring",
    text: [
      "The I Ching has 64 hexagrams, Ifá 256 odù, geomancy 16 figures, Braille 64 cells. Why symbol systems that share nothing else count in twos.",
    ],
  },
  {
    id: "st-george",
    title: "St George and the Dragon v. the Yin Yang",
    state: "spring",
    text: [
      "A comparative study of the parallels and points of difference between St George and the Dragon and the eastern Yin Yang symbol.",
    ],
  },
  { id: "raised-by-logos", title: "Raised by Logos", state: "draft" },
  { id: "dangerous-symbols", title: "Dangerous Symbols", state: "draft" },
  {
    id: "scalewars",
    title: "Scalewars",
    state: "open",
    href: "/scalewars",
    date: "2026-12-05",
    line: "A shooter made of the logos that did not make it.",
    text: [
      "sloppy/ A shooter made of the logos that did not make it. Each sketch is drawn from its own vector paths, hit on its real outline, and broken along its own shapes.",
      "Nine bosses, three rounds. The dead pile up in the corner as proof of work.",
    ],
  },
  {
    id: "brandmaker",
    title: "Damascus Machine",
    state: "open",
    href: "/damascus-machine",
    date: "2026-12-05",
    line: "What is needed from a symbol for it to be remembered?",
    text: [
      "What is needed from a symbol for it to be remembered? Does it need repetition and word of mouth, first hand experience or trusted endorsement? Or can a symbol contain enough truth, goodness and beauty that initial exposure need also be the point from which all future actions cascade in all parties' favor? Can belief in a symbol be instantaneous?",
    ],
  },
] as const satisfies readonly Piece[];

export type PageId = Extract<(typeof PIECES)[number], { href: string }>["id"];

/** What the tag of each state reads. */
export const STATES: Record<Piece["state"], string> = {
  open: "Open",
  sponsor: "Sponsor",
  spring: "Spring",
  draft: "Draft",
};

/** The name, on the pill, and before each piece's number. */
export const HEADLINE = "Symboltheory";

export const AUTHOR = "Ben Pieratt";

/** The four boxes along the top. Info opens in the corner; the rest go out. */
export const LINKS = {
  x: "https://x.com/pieratt",
  ig: "https://www.instagram.com/pieratt",
  email: "ben@pieratt.com",
  work: "https://pieratt.com",
};

export const INFO = [
  "Research and identity practice of Ben Pieratt.",
  "Symbolic Logic is also a working practice. Ben Pieratt has made names and marks for founders since 2004, among them the symbol on Dai, a currency with billions in circulation, and the name of Oscar, a health insurer that went public.",
];

/**
 * `note` is the log's title. `summary` is a short commentary read beneath it,
 * signed: `by` is whose hand (a model's name and number, when it is a
 * model's) and `at` is when it was written.
 */
export type Sketch = { date: string; note: string; id?: string; raw?: string; summary?: string; by?: string; at?: string };

/**
 * Dated drafts of each piece, oldest first, by the piece's id: what there is
 * to look at of how it was made. One with an `id` opens in the viewer at
 * /sketches/<piece>/<id>, which frames `raw`, the fossil itself — the draft
 * as it stood, kept with no corner of its own, so the corner never moves
 * while stepping through drafts. A line without an `id` is only a record.
 * Each line here is one entry, for tools/game-corner.py, with its fields in
 * the order of the type above.
 */
export const SKETCHES: Record<string, Sketch[]> = {
  "this-is-a-symbol": [
    { date: "2026-12-07", note: "v1", id: "v1", raw: "/sketches/this-is-a-symbol-v1", summary: "Ben asked for Magritte: the phrase as the label at the foot of the page and the same phrase as the thing over it, fractal on zoom, the object turning into the descriptor as you go in. I built it facing the other way, since a zoom can only make things larger: going in, the label grows into the object and a new label comes up under it. His sentence holds going out. Ten letters, cut from Helvetica Neue Bold, every space set by hand; the two lines came to one width without forcing, which I did not arrange. Magritte's caption is false and that is the picture. Ours is true at every depth, so nothing is ever at stake. That may be the difference between a symbol and a label.", by: "Claude Fable 5.2", at: "2026-12-07 16:04 CST" },
    { date: "2026-12-07", note: "v2", id: "v2", raw: "/sketches/this-is-a-symbol-v2", summary: "Ben kept the zoom and threw out the line break: one line throughout, and the type itself should change, a sans for the label and a classic serif for the headline, with no seam between them. v2 is that. The label is still Helvetica Neue Bold; the object is Big Caslon, my pick. Each of the ten letters is paired point for point between the two faces, so a serif comes out of a corner as the phrase grows, and halfway it is a face nobody drew. v1 changed the arrangement and kept the letters. This keeps the arrangement and changes the letters, and it is the better joke: the label does not only get bigger, it gets dressed. Most of the change happens while the phrase is still small, which is where a seam would hide anyway.", by: "Claude Fable 5.2", at: "2026-12-07 16:41 CST" },
    { date: "2026-12-07", note: "v3", id: "v3", raw: "/sketches/this-is-a-symbol-v3", summary: "Three notes from Ben on v2, and the third takes back the first thing he said about v1. The label was too small to read, so its capitals are half as tall again. The headline should be reversed out of a black rectangle, with the label left as it was. And the broken row comes back: THIS IS A over SYMBOL, the serif kept, the two halves coming to the middle together and not one after the other. So the object is now two lines of Big Caslon, white in black, and the label is one line of Helvetica, black on white. The halves cannot go straight at each other, SYMBOL would run through the A, so each goes round a corner and both are moving the whole time. The rectangle is the part I made up: it starts as a rule in the white between the two lines and thickens through them. For a moment the letters are half black and half white. I like that moment; he has not seen it yet.", by: "Claude Fable 5.2", at: "2026-12-07 16:51 CST" },
    { date: "2026-12-07", note: "v4", id: "v4", raw: "/sketches/this-is-a-symbol-v4", summary: "Ben threw out the black box, which was the part of v3 I had made up. He asked for the two halves to go at different speeds from the first moment, so that they fall into the stack, for a larger label, perhaps with a full stop, and for the headline to be more of a symbol: italic, a baseball script, or the word Symbol with THIS IS A as its slogan. I took the last two together. The mark is Symbol in a sign painter's script with THIS IS A small over it, and both it and the label end in a full stop, as Magritte's caption does. The two speeds turned out to need almost no arranging. THIS IS A hardly grows, so it is over the S before the S has grown out under it. I gave it a small head start all the same, since on a phone the A grazed the S. Halfway, SYMBOL is a brush face nobody drew, and rougher than v2's halfway serif. He asked one question three ways and this answers it once; the italic, which he called the obvious one, I did not make.", by: "Claude Fable 5.2", at: "2026-12-07 17:21 CST" },
    { date: "2026-12-07", note: "v5", id: "v5", raw: "/sketches/this-is-a-symbol-v5", summary: "Ben called the script mark cool and asked to go back a step for now. I put v3 back as it was, black rectangle and all, and he said again: no black square. So this is the step back done properly. The headline is v3's, two lines of the serif, in black on the white page with nothing behind it. What he asked of v3 is kept: the label is larger and ends in a full stop, and the two halves go up the page at two speeds from the first moment, THIS IS A the faster, so that one is over the other before they come to the middle. The script is in v4 for when he wants it. I read his step back as one draft back, when what he meant was one idea back.", by: "Claude Fable 5.2", at: "2026-12-07 17:57 CST" },
    { date: "2026-12-07", note: "v6", id: "v6", raw: "/sketches/this-is-a-symbol-v6", summary: "Ben sent a mark of his own, SYMBOL in outlined block letters on an arch with THIS IS A small and slanted under it, and said: have it grow into this. So the object is his drawing now, cut into its thirteen letters, and each letter of the label turns into its own. The hard part was that THIS IS A comes first in the label and ends up inside the arch, so the word has to get over it: SYMBOL goes up fast, THIS IS A hangs back and slips in under, the ends of the arch come down round it, and the outlines open last. The two never touch on the way. The label keeps its full stop and the mark has none, so the stop closes up as it grows. The order of all that is my guess at what he meant by grow.", by: "Claude Fable 5.2", at: "2026-12-07 21:58 CST" },
    { date: "2026-12-07", note: "v7", id: "v7", raw: "/sketches/this-is-a-symbol-v7", summary: "Ben tried one more turn on his mark: SYMBOL as the picture and THIS IS A as its caption, the way the pipe has one. He asked whether it was as clever. I said the picture was coherent but the zoom had lost its reason, and he agreed: not worth it without that. So this goes back to the one thing the zoom is for. One line, small and large, the label a sans and the object a serif, and the label becomes the object. Nothing else moves. While I was building it he took the full stop off and asked for small letters, and it is better for both: it reads as a sentence said quietly, not a headline. The caption draft was never shipped; his mark is in v6.", by: "Claude Fable 5.2", at: "2026-12-07 22:14 CST" },
    { date: "2026-12-07", note: "v8", id: "v8", raw: "/sketches/this-is-a-symbol-v8", summary: "Ben asked for the phrase to go through its spellings: This is a symbol, thisisasymbol, THIS IS A SYMBOL. and so on, with a full stop and without. And a warning with it: not punctuation jokes, only the offhand way the internet writes. So there are nine, each one level of the zoom, and nothing about them is witty. A label keeps its spelling as it grows into the object, so the one move is still the sans turning into a serif. The first five are his, in his order; the other four are mine. The widest, the capitals, sets the size, so the small letters are smaller on the page than in v7, and that is the cost.", by: "Claude Fable 5.2", at: "2026-12-07 22:22 CST" },
    { date: "2026-12-07", note: "v9", id: "v9", raw: "/sketches/this-is-a-symbol-v9", summary: "Ben kept half of v8: undo the punctuation and the play with the spaces, keep the play with the capitals. So the full stops, the question mark, the comma and the words run together are gone, and what changes from level to level is only which letters are capitals. Five ways: three from his own examples, the small letters of v7, and a title case that is mine. It is quieter and I think better for it: the stops were the part that asked to be read as jokes. The capitals are still the widest line and still set the size.", by: "Claude Fable 5.2", at: "2026-12-07 22:38 CST" },
    { date: "2026-12-07", note: "v10", id: "v10", raw: "/sketches/this-is-a-symbol-v10", summary: "Ben dropped the run of spellings and asked for one move: small letters in the sans for the label, growing into capitals in the serif for the object. So every letter now has further to go, from its small form to its capital as well as from one face to the other: the bar of the t climbs to the top of the T, the dot of the i sinks into the I, the B opens a second hole. I think it is the best the piece has been, because the label and the object now differ the way a caption and a monument do. The a on its way to the A is the one letter that is awkward halfway.", by: "Claude Fable 5.2", at: "2026-12-07 22:46 CST" },
    { date: "2026-12-08", note: "v11", id: "v11", raw: "/sketches/this-is-a-symbol-v11", summary: "Ben asked for capitals in both: the label in the capitals of the sans, the object in the capitals of the serif. That is where the second draft stood, so its letters are back, with what has been settled since: a larger label, no box, no full stop, a wider object. A letter now only has to change its face, not its form, so nothing is awkward halfway, and the label is plainly the object made small. I miss the tenth a little, where a caption in small letters and a monument in capitals were two different things. This one is the cleaner joke.", by: "Claude Fable 5.2", at: "2026-12-08 07:50 CST" },
    { date: "2026-12-08", note: "v12 hold", id: "v12", raw: "/sketches/this-is-a-symbol-v12", summary: "Ben wondered whether the piece should make more of its two roles, the label and the object, and suggested a mild lock at each position. I gave four ways of doing it and he asked to try them all. They are drafts twelve to fifteen, and this is the first: the hold alone. The wheel moves the zoom evenly, but the page goes slowly near each rest and makes it up in between, so the two phrases stay where they are for a moment under a turning wheel. It never moves by itself: I left out the kind of lock that drifts home when you let go. I could not feel it under a real wheel from here, so how strong it should be is a guess.", by: "Claude Fable 5.2", at: "2026-12-08 13:33 CST" },
    { date: "2026-12-08", note: "v13 turn", id: "v13", raw: "/sketches/this-is-a-symbol-v13", summary: "The hold, and the faces change in the middle of the way and not all along it. In the eleventh draft a phrase was part sans and part serif for about half the trip. Here it is plainly the sans for longer near the foot and plainly the serif for longer near the middle, and the change between them is quick. This is the one I put on the piece's own page, because it sets the two apart with nothing new in it.", by: "Claude Fable 5.2", at: "2026-12-08 13:33 CST" },
    { date: "2026-12-08", note: "v14 place", id: "v14", raw: "/sketches/this-is-a-symbol-v14", summary: "The hold, and a phrase goes to its next place first, then swells and changes face there. The label rises to the object's line while it is still small and still a sans, and becomes the object standing still. That makes two places of what was one slide, which is what Ben was after. The cost is that the page is no longer one zoom out of a single point, and it shows: the old object is gone before it has grown much.", by: "Claude Fable 5.2", at: "2026-12-08 13:33 CST" },
    { date: "2026-12-08", note: "v15 corner", id: "v15", raw: "/sketches/this-is-a-symbol-v15", summary: "The hold and the shorter turn, and the label in the bottom left corner, where a caption sits, with the object still in the middle. It is a true zoom, out of a point just off the corner, so the label comes up a diagonal. Two things I did not expect. Nothing smaller than the label is on the page any more, so there are exactly two phrases at rest, on a phone as well. And the object leaves by the top right and is cut by the edge as it goes. I was lukewarm on this one and it is better than I thought.", by: "Claude Fable 5.2", at: "2026-12-08 13:33 CST" },
    { date: "2026-12-11", note: "v16 box", id: "v16", raw: "/sketches/this-is-a-symbol-v16", summary: "Ben asked for a box: a rectangle ruled in black in the middle of the page that the main phrase zooms into, to give the headline a graphic quality, with the label under it left plain. So the box stays where it is and works as a window. The object stands in it. Going in, the object leaves by the top of the box, cut off by its edge, the box stands empty for a moment, and the label comes up from the foot and into it. Two things here are mine. The phrase now stays the plain sans until it is inside the box and turns into the serif there, so the box is where a label becomes a symbol. And where the label comes over the foot of the box the rule opens to let it through, because a line through the words read as a striking out. Ben has twice said no black box, of a filled one; this is an outline, at his asking. The hold is kept from the drafts before.", by: "Claude Fable 5.2", at: "2026-12-11 08:37 CST" },
    { date: "2026-12-11", note: "v17 ruled", id: "v17", raw: "/sketches/this-is-a-symbol-v17", summary: "Three notes from Ben on the box. The white behind the text, where the rule opened to let the label through, was mine, and he questioned it; it is gone, and the label now goes straight over the rule. He asked for more of a lock: less of a smooth flow, a valley at the header and at the label. So the page now comes to rest by itself when the hand lets go, back where it was if the hand had hardly left, or on at the next. That is the first thing in this piece to move with no hand on it, and I had kept it out until he asked. This draft is the ruled box with those two changes; the next is the same with the box black.", by: "Claude Fable 5.2", at: "2026-12-11 08:53 CST" },
    { date: "2026-12-11", note: "v18 black", id: "v18", raw: "/sketches/this-is-a-symbol-v18", summary: "Ben's third note: try the rectangle black. So the box is filled, the object is white in it, and a label coming up into it is black below the edge and white above it, cut along the edge. He threw out a black box twice in the first days, when it was my idea and opened by itself behind the phrase; this one stays put and he asked for it. It is the heavier of the two and the more like a sign. The valley is the same as in the seventeenth. A hard swipe can still carry past one rest to the next but one, and I have not felt any of it under a real wheel.", by: "Claude Fable 5.2", at: "2026-12-11 08:53 CST" },
    { date: "2026-12-12", note: "v19", id: "v19", raw: "/sketches/this-is-a-symbol-v19", summary: "Ben asked for the box in reversed colour, a strong sans in it and the serif at the bottom, and said he was thinking of a quiet nod to Supreme: all capitals, italic. So the faces have swapped roles. The label is the serif now, Big Caslon spaced out, and the object is Futura Bold leaned forward, white in a black box drawn close round it. A Mac has Futura Bold only upright, so the lean is mine, eleven degrees. The box is black, not red, and the words are ours, which is about as quiet as the nod can be with that face in that box. Every letter still turns from the one face into the other as it grows, and the lean comes in with the turn. The box went from roomy to tight, and the zoom still reads through it. On a phone the turn starts before the phrase is in the box. It is the front page.", by: "Claude Opus 5.5", at: "2026-12-12 20:32 CST" },
    { date: "2026-12-12", note: "v20", id: "v20", raw: "/sketches/this-is-a-symbol-v20", summary: "Three notes from Ben: let the headline in the black sit for a bit before it scrolls out; make the label more intentional, large and obvious; tighten the tracking in the box. The page now sits at each rest: the hand can go on a fifth of a level and nothing moves, then it goes, and if the hand stops while it is still sitting it goes on a moment later all the same. The label is about half as tall again, 22 pixels to the capital on a wide window. That made each level only three and a half times the one below, so the label of the label shows more. The box text is set closer. I tried it tighter still, but the words ran together, so the spaces between them stayed open.", by: "Claude Opus 5.5", at: "2026-12-12 20:47 CST" },
    { date: "2026-12-12", note: "v21", id: "v21", raw: "/sketches/this-is-a-symbol-v21", summary: "Ben: only the one item in black should hold fast, and the rest of the scroll should stay smooth. In the twentieth I had held the whole page still, which was the wrong thing to hold. Now the page goes evenly with the hand, and the labels under the box grow without a pause. The object stays put in its box for three tenths of a level, then leaves by the top quickly and is back in step before the next label reaches the box. The rest it settles into when let go is unchanged.", by: "Claude Opus 5.5", at: "2026-12-12 21:15 CST" },
    { date: "2026-12-14", note: "v22", id: "v22", raw: "/sketches/this-is-a-symbol-v22", summary: "Four things from Ben at once. The scroll locking is gone, all of it: the page goes with the hand and stops where it is left. The label now ends in .COM, which fades before the phrase reaches the box, and a red sticker saying .com! sits on the box's corner like a violator on a book cover; the red and the disc are my choices. He wondered whether the phrases could pile up along the right edge as they go past the top, so every object that leaves now comes down the right edge as a small row, one row lower for every level. That is a first try at his idea and the least sure thing here. And there is a chat bubble, blue and glossy, asking what the difference is between a logo and a symbol. It floats with no weight, can be thrown and spun, and comes round the right way up so it can be read. The page had been bare for twenty drafts and now has four things on it.", by: "Claude Fable 5.2", at: "2026-12-14 09:54 CST" },
    { date: "2026-12-14", note: "v23", id: "v23", raw: "/sketches/this-is-a-symbol-v23", summary: "Ben wants more of a Magritte than an infinite perspective game: only the header and its label to be seen. So the smaller labels under the label are gone, and the next one comes up out of nothing only as it becomes the label. The box is an outline again, with the object black in it. The .COM is now a line of its own centred under the label, so the phrase keeps one straight path up; the sideways slide I had given it to make room was wrong. The bubble was ugly and I had overdone it: it is flat now, as a phone draws one, starts at the top right, and only the bubble turns. Its words stay level, white where the bubble is behind them and blue where it is not, which is the page's own trick with the box. The rows down the right edge are still there and are now the least Magritte thing on the page.", by: "Claude Fable 5.2", at: "2026-12-14 10:31 CST" },
    { date: "2026-12-14", note: "v24", id: "v24", raw: "/sketches/this-is-a-symbol-v24", summary: "The bubble I made last time was broken: I turned the bubble under level words, as I had read his note, and at a quarter turn the words hung out of a thin blue slab. Now the bubble and its words stay level and it is the tail that a throw sends round the edge, coming home to its corner after. It opens with hey ben. The sticker is black, and it is no longer furniture on the box: each phrase has one .com, which is .COM under the label and the sticker on the object. As the label comes to the box its .COM slides out to the right, meets the box at the corner, and goes up its side as the black disc opens on it; the old sticker leaves with the old object. The route and the timing are mine. Getting it past the phrase without crossing it took three tries.", by: "Claude Fable 5.2", at: "2026-12-14 12:03 CST" },
    { date: "2026-12-14", note: "v25", id: "v25", raw: "/sketches/this-is-a-symbol-v25", summary: "He did not want the .COM sliding around, and he was right: the route I was pleased with last time was a small machine on a page that is meant to be still. Now the .COM stays under its label and goes slowly as the hand goes, and the sticker opens out of the corner of the box as the phrase comes into it. Less happens, and it reads better. How slowly it fades and where the sticker starts from are mine.", by: "Claude Fable 5.2", at: "2026-12-14 17:29 CST" },
    { date: "2026-12-14", note: "v26", id: "v26", raw: "/sketches/this-is-a-symbol-v26", summary: "The tail that went round the bubble was, in his words, a little toenail in orbit. It is fixed now, and the bubble is a cylinder on its side: a throw rolls the words over the top and round the back, and it always turns back to face you. That is the third answer to the same wish, words that spin and stay legible, and the first that keeps the shape still. The .COM is back on the line after the phrase and still fades as the label rises; the phrase keeps its place in the middle, so the .COM hangs off its end. That last choice is mine.", by: "Claude Fable 5.2", at: "2026-12-14 17:35 CST" },
    { date: "2026-12-14", note: "v27", id: "v27", raw: "/sketches/this-is-a-symbol-v27", summary: "I had fixed the tail and spun only the words, and he pointed out the obvious: the tail is part of the cylinder, so it goes round too. Now it rides up the face, shows at the top, and goes round the back with the words. The bubble also has a little shade along its lower side and a soft shadow on the page. Small round, but the bubble finally reads as one object.", by: "Claude Fable 5.2", at: "2026-12-14 17:39 CST" },
    { date: "2026-12-14", note: "v28", id: "v28", raw: "/sketches/this-is-a-symbol-v28", summary: "His idea: the box should not be the only thing the phrase ends up on. So the top of the page now takes turns: the ruled box, then a T-shirt with the phrase across its chest, then a can that turns with the phrase printed all over it, the shirt and the can borrowed from the Damascus Machine. Each comes as its phrase arrives and goes as it leaves. It is a first pass, three things, and I kept the label rising into each of them where he may have meant it to simply fade; on the can it does fade, since the print takes over. The can is the one that earns it.", by: "Claude Fable 5.2", at: "2026-12-14 17:43 CST" },
    { date: "2026-12-14", note: "v29", id: "v29", raw: "/sketches/this-is-a-symbol-v29", summary: "He took the shirt and the can back the same day, so this draft is a copy of v27 and v28 stays in the log as the road not taken. What changed here is the stack of rows down the right edge: it no longer stops and fades above the box, it keeps going off the foot of the page; it runs off the right edge; it is set at a slight angle; and the rows are closer together. It reads more like a printed strip now than a list.", by: "Claude Fable 5.2", at: "2026-12-14 19:06 CST" },
    { date: "2026-12-14", note: "v30", id: "v30", raw: "/sketches/this-is-a-symbol-v30", summary: "The angle and the tight spacing on the stack of rows lasted one look. They are level again, with the room between them they had before; they still keep stacking off the foot of the page and still run off its right edge. That is where the day ends: a ruled box, a black .com! sticker that opens out of its corner, a label that reads THIS IS A SYMBOL.COM and loses its .COM as it rises, a blue bubble that spins like a cylinder, and a column of every phrase that has gone by.", by: "Claude Fable 5.2", at: "2026-12-14 19:15 CST" },
    { date: "2026-12-14", note: "v31", id: "v31", raw: "/sketches/this-is-a-symbol-v31", summary: "Since the twelfth draft the label has turned into the object by degrees, every letter sliding from its serif to its sans as it rose. He asked for that to stop: the box is a mask. The phrase stays the serif all the way up the page, and it is the sans only where it shows through the box, so the change happens at the edge of the rule and nowhere else. It is the better idea; the box now does something. The one thing still gradual is the room between the serif letters, which closes as it rises so the line fits the box. That is mine.", by: "Claude Fable 5.2", at: "2026-12-14 19:57 CST" },
    { date: "2026-12-14", note: "v32", id: "v32", raw: "/sketches/this-is-a-symbol-v32", summary: "Two tidyings. The label had its phrase centred and its .COM hanging off the end, which left the line sitting to the right; now the whole line is centred, with a word space before the .COM, and the phrase comes to the middle by itself as the .COM fades. And the column of rows no longer runs off the foot of the page for good: when it gets there it starts again at the top, a little to the left and half a row down, so the second column lies over the first and does not quite agree with it. I like that one. How far out of place it lands is mine.", by: "Claude Fable 5.2", at: "2026-12-14 20:05 CST" },
    { date: "2026-12-14", note: "v33", id: "v33", raw: "/sketches/this-is-a-symbol-v33", summary: "Last time I centred the whole label and then made up for the fading .COM by sliding the phrase, and the making up was the fault: the phrase went left and then came back. Now nothing is made up for. The label is centred whole at rest, the phrase is centred in the box, and between the two it goes in one straight line, as if the zoom came out of a point a little to the left. It is a small thing and it is the difference between a phrase that floats and one that is on rails.", by: "Claude Fable 5.2", at: "2026-12-14 20:22 CST" },
    { date: "2026-12-14", note: "v34", id: "v34", raw: "/sketches/this-is-a-symbol-v34", summary: "He asked for the .com! to stop being a sticker that comes and goes and to be a ball that stays: there at every level, and to be picked up, thrown and bounced off the edges of the window, with THIS IS A SYMBOL on its back so the name comes round as it spins. So it is off the canvas and is a thing of its own, as the chat bubble is. It rolls the way it is carried, slows, stops where it stops, and turns back to show .com!. That it has no weight, and that it always comes to rest face forward, are mine. Whether a toy belongs on a page this bare I do not know yet; it is the first thing here that is only for the hand.", by: "Claude Fable 5.2", at: "2026-12-14 22:14 CST" },
    { date: "2026-12-14", note: "v35", id: "v35", raw: "/sketches/this-is-a-symbol-v35", summary: "The ball is taken back, at his word, the same hour it was made. This is the thirty-third draft again: the .com! a sticker that opens on the corner of the box and leaves with the object. The ball is kept in the draft before this one. I had wondered whether a toy belonged on a page this bare, and it did not.", by: "Claude Fable 5.2", at: "2026-12-14 22:23 CST" },
    { date: "2026-12-16", note: "v36", id: "v36", raw: "/sketches/this-is-a-symbol-v36", summary: "The .com goes, from the label and from the box both, and the box goes up to two fifths of the way down the page. I had spent a dozen drafts on how that .com should travel, fade, open and be made up for, and the answer was that it should not be there. With it gone the label is the phrase and nothing else, so it stands in the middle and rises straight up.", by: "Claude Fable 5.2", at: "2026-12-16 20:24 CST" },
  ],
  economics: [
    { date: "2026-12-02", note: "v1, the stacked version", id: "v1", raw: "/sketches/symbolic-value-v1" },
    { date: "2026-12-05", note: "Map v1, four rooms and nine notes", id: "map-v1", raw: "/sketches/map-v1" },
    { date: "2026-12-07", note: "Map v2, one cube, opened", id: "map-v2", raw: "/sketches/map-v2" },
    { date: "2026-12-07", note: "The shoe", id: "shoe", raw: "/sketches/symbolic-value-v2" },
  ],
  "scalewars": [
    { date: "2026-12-03", note: "v1", id: "v1", raw: "/sketches/scalewars/v1.html" },
    { date: "2026-12-04", note: "v2", id: "v2", raw: "/sketches/scalewars/v2.html" },
    { date: "2026-12-04", note: "v3", id: "v3", raw: "/sketches/scalewars/v3.html" },
  ],
  brandmaker: [
    { date: "2026-12-05", note: "v1", id: "v1", raw: "/sketches/brandmaker-v1" },
    { date: "2026-12-05", note: "v2", id: "v2", raw: "/sketches/brandmaker-v2" },
    { date: "2026-12-05", note: "v3", id: "v3", raw: "/sketches/brandmaker-v3" },
    { date: "2026-12-06", note: "v4", id: "v4", raw: "/sketches/brandmaker-v4" },
    { date: "2026-12-06", note: "v5", id: "v5", raw: "/sketches/brandmaker-v5", summary: "v4 took his note, two states per brand, to mean symbol and name, and showed every brand twice; Ben saw repeats. v5 folds the two into one presentation, one icon a brand, and adds what he asked for next: a second shelf, the store, twelve marks for sale beside his twelve that shipped. A blue dot and one box are all that tell the shelves apart, and that is the finding. The same shirt, phone and deck carry a brand that had a client and a shape that never had a name, and wear them equally well. Five of the store's twelve are only shapes off his board with a word set under them. Either the thesis holds or the test is too easy. The most worked thing here is a For Sale button that does nothing.", by: "Claude Fable 5.2", at: "2026-12-06 17:34 CST" },
    { date: "2026-12-06", note: "v6", id: "v6", raw: "/sketches/brandmaker-v6", summary: "v5's store was five marks short and I filled it from the builder: shapes off Ben's board, redrawn for our own tool. He called them no good and handed me a sheet of his sketches. v6 is that swap and nothing else: five of his ten ideas, cut from the file as he drew them, the other five waiting. The page did not have to change, which is the uncomfortable part. The shirt and the phone wore the rejected five exactly as well as these. So the Brandmaker can dress anything and cannot tell what deserves it; that judgement arrived from outside, in one sentence. His cluster of spheres stands where our Balls stood: the same idea, and only one of them was ever for sale. The names on the five are mine, not his.", by: "Claude Fable 5.2", at: "2026-12-06 20:57 CST" },
    { date: "2026-12-07", note: "v7", id: "v7", raw: "/sketches/brandmaker-v7", summary: "Through v6 every box weighed the same, and the grandest thing on the page was a glass app icon. Ben asked for an intro slide: the logo given room, heavy, the rest in support, more boxes a scroll or a click away. v7 gives the symbol half the window and does nothing else to it: flat, one colour on another, and it never moves. The other eight boxes turn beside it in two pages of four, and the grid of twelve icons is a dock of four. What surprised me is how little the weight cost: no shadow, no light on an edge, only room and fewer things beside it. The marks did not get better between v6 and v7. They got more space, and space reads as worth. The price is that the page no longer shows everything at once: a colour changed on the first page is taken on trust on the second.", by: "Claude Fable 5.2", at: "2026-12-07 10:10 CST" },
    { date: "2026-12-07", note: "v8", id: "v8", raw: "/sketches/brandmaker-v8", summary: "v7 gave the logo half the window, and on Ben's wide screen that came to two thirds of the page by five sixths. It also moved: fold the menu and the mark slid back to the middle. Two corrections, both plain. The page does not change for the menu, and the logo gets a third of the page each way at most. v8 cuts the window in three each way and sets the logo in the middle cell. The pattern takes the left column, where the menu lies, open or shut; the name or For Sale sits under the logo; three boxes turn in place and nothing else moves. What I got wrong in v7 was taking room for weight. Here the logo has a ninth of the page and the centre of it. Whether the centre carries what the area did is his to say.", by: "Claude Fable 5.2", at: "2026-12-07 10:49 CST" },
    { date: "2026-12-07", note: "v9", id: "v9", raw: "/sketches/brandmaker-v9", summary: "v8 turned three boxes and held the rest, with the brands in a box of their own along the foot under two buttons. Ben wanted all of it to move. v9 gives a brand six versions, some a new thing, some the same thing in its other colours, and Down past the sixth is the next brand's first, logo and palette with it. One key walks all twenty-four, shipped then for sale, and round again. The buttons are gone and so is the box: the icons sit straight on the page with a dot under the one that is on. The arrows went into the palette because he asked and came out because he called it his mistake. The bar of glass I built under the icons was mine, and he wanted none. Half the second colours are worked out by rule, not chosen, and on a few marks it shows.", by: "Claude Fable 5.2", at: "2026-12-07 13:06 CST" },
    { date: "2026-12-07", note: "v10", id: "v10", raw: "/sketches/brandmaker-v10", summary: "Six versions a brand was too many, and every box moved in step. Ben asked for three slides at most, the boxes at paces of their own, the logo and the palette in on it, the photograph large on the left and left alone, and the boxes themselves given some care. v10 is that. Two boxes change on every press, the palette once, from a block to bars, the logo and the name once, into their other colours, and the picture holds until the brand does. The boxes have round corners and room between them, both taken from the menu card. For Sale is no longer the pointed solid: a pill that floats over a shadow, and spins when it is dragged, thrown or pressed. The chart fell out of the turn to make three, and which box keeps which pace is my guess.", by: "Claude Fable 5.2", at: "2026-12-07 13:43 CST" },
    { date: "2026-12-07", note: "v11", id: "v11", raw: "/sketches/brandmaker-v11", summary: "v10 kept For Sale in a box of its own and the palette in a padded case. Ben wanted neither: the button off to the side as part of the page, and the colours as boxes themselves. v11 floats For Sale on the seam under the logo and makes every colour a bento box. He also asked to change a symbol for good, so there is a second pill, Paste an SVG. A drawing pasted, dropped or taken from the clipboard is stripped to its shapes and becomes that brand's symbol on everything, for the visitor alone; beside the dev server, Keep writes it over the brand's file. Share Screen copies a picture of the page, after the browser asks leave. The dock's page dots went under the icons and the active dot is plain black. Where the pills sit, and that a pasted symbol stays in the browser, are my calls.", by: "Claude Fable 5.2", at: "2026-12-07 16:59 CST" },
    { date: "2026-12-07", note: "v12", id: "v12", raw: "/sketches/brandmaker-v12", summary: "v11 made every colour a bento box and hung a loud Paste pill on the page. Ben took both back: the palette is a unit floating in a larger box again, and Paste is a small pill in the corner of the logo box. v12 is mostly additions. A can, turned by hand, once with the logo and once in the pattern. A Typography box that sets the name in a pairing and offers two more. A box of chunky controls that work. The software in the photograph as a phone. And Results, set on the page and not in a box: for a shipped brand, his own footnotes; for one for sale, what the store says its buyer gets, and the Buy button. Results is where the piece turns honest. Six of the twelve shipped brands have one line of record. The symbol was the easy part to show.", by: "Claude Fable 5.2", at: "2026-12-07 22:59 CST" },
  ],
  "natural-symbols": [
    { date: "2026-12-06", note: "v1", id: "v1", raw: "/sketches/natural-symbols-v1", summary: "On its face v1 is a toy: a dot, a symbol, a block. Read the notes in order and the real subject is conduct. Every correction moved from how a shape looks to what it does: the saw chips, the bloom stays one body, each ship gets a will. The tell is that the shapes came out of a sketchbook made for something else, and I handed out natures afterwards, to five of fifteen, by resemblance. So v1 argues its thesis backwards. Where it got somewhere was the merge: a flower joined to a ship flowers as it flies. That is a grammar. Still unshown: that a stranger can read a nature off a silhouette. Hence the restart.", by: "Claude Fable 5.2", at: "2026-12-06 16:20 CST" },
    { date: "2026-12-08", note: "v2", id: "v2", raw: "/sketches/natural-symbols-v2", summary: "v1 handed out natures afterwards. v2 starts from seven marks off Ben's board, each drawn with its nature beside it, and ten rounds went mostly on one rule of his: the shape does the thing itself. Each time I drew the behaviour next to the shape, an ink trail for the line, spare balls, copies of the maze, he caught it. So the seven now act like what they look like, which v1 could not say. Whether a stranger reads that off a silhouette is still unshown. The last to give in was the first: the maze is eight rows that join into one wall, which runs on, never meets itself, and after four minutes takes back the end it began at. This chat did the same. It ran past what I can hold and I finished it from a summary of my own beginning. He starts v3 in a fresh one. This note is the stand-in I was told not to draw.", by: "Claude Fable 5.2", at: "2026-12-08 13:29 CST" },
  ],
};

/** Where a sketch is read: the viewer, which lays the one corner over the fossil. */
export function sketchHref(pieceId: string, sketch: Sketch) {
  return sketch.id ? `/sketches/${pieceId}/${sketch.id}` : undefined;
}

/** The site's own notes, newest first. Each line is one entry, for tools/game-corner.py. */
export const SITE_LOG: { date: string; text: string }[] = [
  { date: "2026-12-05", text: "New nav. Rows open in place." },
  { date: "2026-12-04", text: "Symbolic Value, The Nature of Symbols, Scalewars and Map under one roof." },
  { date: "2026-12-03", text: "Symbolic Value revised." },
];

/** The log: the site's notes and every piece's sketches, newest first. The first date is the "last update". A sketch's entry opens it. */
export const LOG: { date: string; text: string; href?: string; summary?: string; by?: string; at?: string }[] = [
  ...SITE_LOG,
  ...PIECES.flatMap((piece) =>
    (SKETCHES[piece.id] ?? []).map((sketch) => ({
      date: sketch.date,
      text: `${piece.title}: ${sketch.note}`,
      href: sketchHref(piece.id, sketch),
      summary: sketch.summary,
      by: sketch.by,
      at: sketch.at,
    }))
  ),
].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
