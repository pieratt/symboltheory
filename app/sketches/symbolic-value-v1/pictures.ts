/**
 * The small pictures that float beside a point of Fig. 1 while the pointer is
 * on it. Each is a file in /public/symboliclogic/pictures: a photograph or a
 * drawing from Wikimedia Commons, in the public domain or under a free
 * licence, cropped and otherwise as it was. The files have three pixels to
 * every one of the size given here.
 *
 * A key is a point's name as it is written in field-data.ts. Put an ideal's id
 * and a slash in front ("nasa/shoes") for a picture that belongs to one
 * version only; without it the picture is used in every version that has the
 * point. A point with no entry simply has no picture.
 *
 * Do not edit this by hand. It is written by tools/symboliclogic-pictures/make.py
 * from sources.json there, together with picture-credits.ts, which says where
 * each picture came from.
 */

export type Picture = {
  /** File name in /public/symboliclogic/pictures. */
  file: string;
  /** Its size on the page. */
  w: number;
  h: number;
};

export const PICTURE_ROOT = "/symboliclogic-v1/pictures/";

export const PICTURES: Record<string, Picture> = {
  "Aspiration": { file: "aspiration.jpg", w: 58, h: 84 },
  "Jordan": { file: "jordan.jpg", w: 62, h: 76 },
  "NASA": { file: "nasa.jpg", w: 72, h: 72 },
  "Chanel": { file: "chanel.jpg", w: 60, h: 78 },
  "Jumpman": { file: "jumpman.jpg", w: 64, h: 64 },
  "Black and red": { file: "black-and-red.jpg", w: 84, h: 63 },
  "Wings": { file: "wings.jpg", w: 64, h: 64 },
  "The name": { file: "the-name.jpg", w: 80, h: 35 },
  "23": { file: "23.jpg", w: 66, h: 66 },
  "Signature": { file: "signature.jpg", w: 90, h: 29 },
  "Meatball": { file: "meatball.jpg", w: 76, h: 63 },
  "Countdown": { file: "countdown.jpg", w: 84, h: 56 },
  "Worm": { file: "worm.jpg", w: 86, h: 24 },
  "Mission patch": { file: "mission-patch.jpg", w: 72, h: 72 },
  "The suit": { file: "the-suit.jpg", w: 54, h: 80 },
  "Tweed": { file: "tweed.jpg", w: 60, h: 70 },
  "No. 5": { file: "no-5.jpg", w: 44, h: 78 },
  "Black and white": { file: "black-and-white.jpg", w: 56, h: 78 },
  "Double C": { file: "double-c.jpg", w: 64, h: 64 },
  "Camellia": { file: "camellia.jpg", w: 68, h: 64 },
  "shoes": { file: "shoes.jpg", w: 60, h: 60 },
  "posters": { file: "posters.jpg", w: 60, h: 60 },
  "drinks": { file: "drinks.jpg", w: 60, h: 60 },
  "t-shirts": { file: "t-shirts.jpg", w: 60, h: 60 },
  "jackets": { file: "jackets.jpg", w: 60, h: 60 },
  "bags": { file: "bags.jpg", w: 60, h: 60 },
  "hats": { file: "hats.jpg", w: 60, h: 60 },
  "films": { file: "films.jpg", w: 60, h: 60 },
  "perfume": { file: "perfume.jpg", w: 60, h: 60 },
  "jerseys": { file: "jerseys.jpg", w: 60, h: 60 },
  "trading cards": { file: "trading-cards.jpg", w: 60, h: 60 },
  "statues": { file: "statues.jpg", w: 60, h: 60 },
  "video games": { file: "video-games.jpg", w: 60, h: 60 },
  "tattoos": { file: "tattoos.jpg", w: 60, h: 60 },
  "cereal boxes": { file: "cereal-boxes.jpg", w: 60, h: 60 },
  "murals": { file: "murals.jpg", w: 60, h: 60 },
  "billboards": { file: "billboards.jpg", w: 60, h: 60 },
  "balls": { file: "balls.jpg", w: 60, h: 60 },
  "banners": { file: "banners.jpg", w: 60, h: 60 },
  "courts": { file: "courts.jpg", w: 60, h: 60 },
  "stickers": { file: "stickers.jpg", w: 60, h: 60 },
  "socks": { file: "socks.jpg", w: 60, h: 60 },
  "books": { file: "books.jpg", w: 60, h: 60 },
  "toys": { file: "toys.jpg", w: 60, h: 60 },
  "photographs": { file: "photographs.jpg", w: 60, h: 60 },
  "shorts": { file: "shorts.jpg", w: 60, h: 60 },
  "magazines": { file: "magazines.jpg", w: 60, h: 60 },
  "hoodies": { file: "hoodies.jpg", w: 60, h: 60 },
  "pins": { file: "pins.jpg", w: 60, h: 60 },
  "race cars": { file: "race-cars.jpg", w: 60, h: 60 },
  "shoe boxes": { file: "shoe-boxes.jpg", w: 60, h: 60 },
  "patches": { file: "patches.jpg", w: 60, h: 60 },
  "keychains": { file: "keychains.jpg", w: 60, h: 60 },
  "tickets": { file: "tickets.jpg", w: 60, h: 60 },
  "necklaces": { file: "necklaces.jpg", w: 60, h: 60 },
  "backpacks": { file: "backpacks.jpg", w: 60, h: 60 },
  "cakes": { file: "cakes.jpg", w: 60, h: 60 },
  "cups": { file: "cups.jpg", w: 60, h: 60 },
  "gloves": { file: "gloves.jpg", w: 60, h: 60 },
  "burgers": { file: "burgers.jpg", w: 60, h: 60 },
  "graffiti": { file: "graffiti.jpg", w: 60, h: 60 },
  "museum cases": { file: "museum-cases.jpg", w: 60, h: 60 },
  "shop windows": { file: "shop-windows.jpg", w: 60, h: 60 },
  "videotapes": { file: "videotapes.jpg", w: 60, h: 60 },
  "golf courses": { file: "golf-courses.jpg", w: 60, h: 60 },
  "rockets": { file: "rockets.jpg", w: 60, h: 60 },
  "launches": { file: "launches.jpg", w: 60, h: 60 },
  "control rooms": { file: "control-rooms.jpg", w: 60, h: 60 },
  "snacks": { file: "snacks.jpg", w: 60, h: 60 },
  "pens": { file: "pens.jpg", w: 60, h: 60 },
  "building sets": { file: "building-sets.jpg", w: 60, h: 60 },
  "calendars": { file: "calendars.jpg", w: 60, h: 60 },
  "stamps": { file: "stamps.jpg", w: 60, h: 60 },
  "earrings": { file: "earrings.jpg", w: 60, h: 60 },
  "sunglasses": { file: "sunglasses.jpg", w: 60, h: 60 },
  "lipstick": { file: "lipstick.jpg", w: 60, h: 60 },
  "nails": { file: "nails.jpg", w: 60, h: 60 },
  "scarves": { file: "scarves.jpg", w: 60, h: 60 },
  "dresses": { file: "dresses.jpg", w: 60, h: 60 },
  "buttons": { file: "buttons.jpg", w: 60, h: 60 },
  "shopping bags": { file: "shopping-bags.jpg", w: 60, h: 60 },
  "ribbons": { file: "ribbons.jpg", w: 60, h: 60 },
  "bottles": { file: "bottles.jpg", w: 60, h: 60 },
  "soap": { file: "soap.jpg", w: 60, h: 60 },
  "runway shows": { file: "runway-shows.jpg", w: 60, h: 60 },
  "model kits": { file: "model-kits.jpg", w: 60, h: 60 },
  "watches": { file: "watches.jpg", w: 60, h: 60 },
  "helmets": { file: "helmets.jpg", w: 60, h: 60 },
  "skateboards": { file: "skateboards.jpg", w: 60, h: 60 },
  "water bottles": { file: "water-bottles.jpg", w: 60, h: 60 },
  "magnets": { file: "magnets.jpg", w: 60, h: 60 },
  "trophies": { file: "trophies.jpg", w: 60, h: 60 },
  "airplanes": { file: "airplanes.jpg", w: 60, h: 60 },
  "gift wrap": { file: "gift-wrap.jpg", w: 60, h: 60 },
  "flowers": { file: "flowers.jpg", w: 60, h: 60 },
  "mannequins": { file: "mannequins.jpg", w: 60, h: 60 },
  "sketches": { file: "sketches.jpg", w: 60, h: 60 },
  "notebooks": { file: "notebooks.jpg", w: 60, h: 60 },
  "rugs": { file: "rugs.jpg", w: 60, h: 60 },
  "neon signs": { file: "neon-signs.jpg", w: 60, h: 60 },
  "ornaments": { file: "ornaments.jpg", w: 60, h: 60 },
  "baby clothes": { file: "baby-clothes.jpg", w: 60, h: 60 },
  "new year's eve": { file: "new-year-s-eve.jpg", w: 60, h: 60 },
  "lunchboxes": { file: "lunchboxes.jpg", w: 60, h: 60 },
  "phone cases": { file: "phone-cases.jpg", w: 60, h: 60 },
  "cleats": { file: "cleats.jpg", w: 60, h: 60 },
  "uniforms": { file: "uniforms.jpg", w: 60, h: 60 },
  "hang tags": { file: "hang-tags.jpg", w: 60, h: 60 },
  "catalogs": { file: "catalogs.jpg", w: 60, h: 60 },
  "classrooms": { file: "classrooms.jpg", w: 60, h: 60 },
  "air fresheners": { file: "air-fresheners.jpg", w: 60, h: 60 },
  "restaurants": { file: "restaurants.jpg", w: 60, h: 60 },
  "car dealerships": { file: "car-dealerships.jpg", w: 60, h: 60 },
  "auctions": { file: "auctions.jpg", w: 60, h: 60 },
  "certificates": { file: "certificates.jpg", w: 60, h: 60 },
  "songs": { file: "songs.jpg", w: 60, h: 60 },
  "documentaries": { file: "documentaries.jpg", w: 60, h: 60 },
  "commercials": { file: "commercials.jpg", w: 60, h: 60 },
  "headlines": { file: "headlines.jpg", w: 60, h: 60 },
  "store signs": { file: "store-signs.jpg", w: 60, h: 60 },
  "exhibitions": { file: "exhibitions.jpg", w: 60, h: 60 },
  "costumes": { file: "costumes.jpg", w: 60, h: 60 },
  "queues": { file: "queues.jpg", w: 60, h: 60 },
  "display cases": { file: "display-cases.jpg", w: 60, h: 60 },
  "lawsuits": { file: "lawsuits.jpg", w: 60, h: 60 },
  "trademarks": { file: "trademarks.jpg", w: 60, h: 60 },
  "memes": { file: "memes.jpg", w: 60, h: 60 },
  "websites": { file: "websites.jpg", w: 60, h: 60 },
  "wristbands": { file: "wristbands.jpg", w: 60, h: 60 },
  "suits": { file: "suits.jpg", w: 60, h: 60 },
};

/** The picture for a point: the one for this version if there is one, else the general one. */
export function pictureFor(ideal: string, label: string): Picture | null {
  return PICTURES[`${ideal}/${label}`] ?? PICTURES[label] ?? null;
}
