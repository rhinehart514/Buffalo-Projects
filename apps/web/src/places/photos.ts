/**
 * One photo per town, for the header of its pages. Each is a Wikimedia
 * Commons photo under an open license (CC BY, CC BY-SA or public domain),
 * cropped to 1600 × 640 and kept in `public/places/`, and its credit is
 * always shown under it. A town whose photos were weak has none here and its
 * pages show no photo. Buildings and streets only, never a person.
 */
export interface PlacePhoto {
  /** Our own path to the cropped file. */
  readonly src: string;
  readonly width: number;
  readonly height: number;
  /** What the photo shows, named by its place. */
  readonly alt: string;
  readonly author: string;
  /** As Commons states it, e.g. "CC BY-SA 4.0". */
  readonly license: string;
  readonly licenseUrl: string;
  /** The file's page on Commons. */
  readonly sourceUrl: string;
  /** The credit line in words, as shown under the photo. */
  readonly credit: string;
}

type PhotoFacts = Omit<PlacePhoto, "width" | "height" | "credit">;

function photo(facts: PhotoFacts): PlacePhoto {
  return {
    ...facts,
    width: 1600,
    height: 640,
    credit: `Photo: ${facts.author}, ${facts.license}, via Wikimedia Commons, cropped`,
  };
}

const ANDRE = "Andre Carrotflower";
const DOUG_KERR = "Doug Kerr";
const BY_SA_4 = {
  license: "CC BY-SA 4.0",
  licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
} as const;
const BY_SA_2 = {
  license: "CC BY-SA 2.0",
  licenseUrl: "https://creativecommons.org/licenses/by-sa/2.0/",
} as const;

const COMMONS = "https://commons.wikimedia.org/wiki/File:";

/** By the town's slug, as its job pages use it (`/jobs/location/<slug>`). */
export const PLACE_PHOTOS = {
  buffalo: photo({
    src: "/places/buffalo.jpg",
    alt: "Downtown Buffalo's skyline at the end of Ohio Street",
    author: ANDRE,
    ...BY_SA_4,
    sourceUrl: `${COMMONS}Downtown_skyline_from_Ohio_Street,_Buffalo,_New_York_-_20200404.jpg`,
  }),
  "east-aurora": photo({
    src: "/places/east-aurora.jpg",
    alt: "A brick and green-trimmed corner building on Main Street in East Aurora",
    author: "Dougtone",
    ...BY_SA_2,
    sourceUrl: `${COMMONS}East_Aurora,_New_York_-_4096018030.jpg`,
  }),
  hamburg: photo({
    src: "/places/hamburg.jpg",
    alt: "87 Main Street, a brick building with a cupola in Hamburg's Main Street Historic District",
    author: DOUG_KERR,
    ...BY_SA_2,
    sourceUrl: `${COMMONS}87_Main_Street_Hamburg_Main_St_Historic_District_Nov_09.jpg`,
  }),
  lackawanna: photo({
    src: "/places/lackawanna.jpg",
    alt: "The dome of Our Lady of Victory Basilica in Lackawanna",
    author: "Jayu",
    ...BY_SA_2,
    sourceUrl: `${COMMONS}Lackawanna,_New_York_(413009540).jpg`,
  }),
  lockport: photo({
    src: "/places/lockport.jpg",
    alt: "A wooden Durham boat replica in an Erie Canal lock in Lockport",
    author: "GullyWalker",
    ...BY_SA_4,
    sourceUrl: `${COMMONS}Durham_Boat_Replica_Lockport_New_York.jpg`,
  }),
  "niagara-falls": photo({
    src: "/places/niagara-falls.jpg",
    alt: "The American Falls in Niagara Falls, frozen over in winter",
    author: "The Cosmonaut, edited by Wilfredor",
    license: "CC BY-SA 2.5 CA",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/2.5/ca/deed.en",
    sourceUrl: `${COMMONS}American_and_Bridal_Veil_Falls_winter.jpg`,
  }),
  "orchard-park": photo({
    src: "/places/orchard-park.jpg",
    alt: "Orchard Park's brick Municipal Center under a cloudy sky",
    author: ANDRE,
    ...BY_SA_4,
    sourceUrl: `${COMMONS}Orchard_Park_Municipal_Center,_Orchard_Park,_New_York_-_20201206.jpg`,
  }),
  tonawanda: photo({
    src: "/places/tonawanda.jpg",
    alt: "The Erie Canal's Gateway Harbor in Tonawanda on a clear day",
    author: ANDRE,
    ...BY_SA_4,
    sourceUrl: `${COMMONS}Erie_Canal_Gateway_Harbor_as_seen_from_North_Tonawanda,_New_York_-_20220429.jpg`,
  }),
  "west-seneca": photo({
    src: "/places/west-seneca.jpg",
    alt: "West Seneca Town Hall behind two large trees",
    author: ANDRE,
    ...BY_SA_4,
    sourceUrl: `${COMMONS}Town_Hall,_West_Seneca,_New_York_-_20220704.jpg`,
  }),
  williamsville: photo({
    src: "/places/williamsville.jpg",
    alt: "The footbridge over Ellicott Creek at Island Park in Williamsville",
    author: ANDRE,
    ...BY_SA_4,
    sourceUrl: `${COMMONS}Island_Park,_Williamsville,_New_York_-_20220820_-_02.jpg`,
  }),
} satisfies Readonly<Record<string, PlacePhoto>>;

const BY_PLACE: ReadonlyMap<string, PlacePhoto> = new Map(
  Object.entries(PLACE_PHOTOS),
);

/** The photo for a town's pages, by its slug; null shows none. */
export function placePhoto(slug: string): PlacePhoto | null {
  return BY_PLACE.get(slug) ?? null;
}
