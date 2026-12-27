/**
 * One photo per town, and a few for the venues and districts records happen
 * in. Each is a Wikimedia Commons or Library of Congress photo under an open
 * license (CC BY, CC BY-SA or public domain), cropped to 1600 × 640 and kept
 * in `public/places/`, and its credit is on /legal/credits. A town whose
 * photos were weak has none here and its pages show no photo. Buildings and
 * streets only, never a person. After adding one, run `images:fit`, which
 * writes the smaller files a page loads.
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
  /** Where the file is kept, as the credit names it. */
  readonly via: string;
  /** Where the photo's subject sits, as a CSS object-position, so a wide
   * crop keeps the buildings instead of the sky. */
  readonly focus: string;
}

/** The widths each photo is kept at as WebP, the smallest for a phone. */
export const PLACE_PHOTO_WIDTHS = [800, 1200, 1600] as const;

/** Our own path to a photo at one of its widths. */
export function placePhotoFile(
  photo: PlacePhoto,
  width: (typeof PLACE_PHOTO_WIDTHS)[number],
): string {
  return photo.src.replace(/\.jpg$/u, `-${width}.webp`);
}

/**
 * A photo's files for an `<img>` that spans the page. A phone asks for two
 * pixels to one, not the three its screen has: on a photo nobody sees the
 * third, and the 800 px file is half the bytes of the next. From 1024 px the
 * site's sidebar takes the other 18% of the window.
 */
export function placePhotoSizes(photo: PlacePhoto) {
  return {
    srcSet: PLACE_PHOTO_WIDTHS.map(
      (width) => `${placePhotoFile(photo, width)} ${width}w`,
    ).join(", "),
    sizes: "(max-width: 640px) 62vw, (max-width: 1023px) 100vw, 82vw",
  };
}

type PhotoFacts = Omit<PlacePhoto, "width" | "height" | "via" | "focus"> & {
  readonly via?: string;
  readonly focus?: string;
};

function photo({
  via = "Wikimedia Commons",
  focus = "50% 50%",
  ...facts
}: PhotoFacts): PlacePhoto {
  return {
    ...facts,
    via,
    focus,
    width: 1600,
    height: 640,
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
const BY_2 = {
  license: "CC BY 2.0",
  licenseUrl: "https://creativecommons.org/licenses/by/2.0/",
} as const;
const PUBLIC_DOMAIN = {
  license: "Public domain",
  licenseUrl: "https://creativecommons.org/publicdomain/mark/1.0/",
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

/**
 * Venues, districts and the region, for records that happen somewhere more
 * exact than a town, and for the band across the top of each list.
 */
export const LANDMARK_PHOTOS = {
  "grain-elevators": photo({
    src: "/places/grain-elevators.jpg",
    alt: "Buffalo's grain elevators along the river, seen across the water",
    author: "Historic American Engineering Record (HAER NY-239-1)",
    ...PUBLIC_DOMAIN,
    via: "the Library of Congress",
    focus: "50% 45%",
    sourceUrl: "https://www.loc.gov/pictures/item/ny1667.photos.350072p",
  }),
  "fountain-plaza": photo({
    src: "/places/fountain-plaza.jpg",
    alt: "The downtown Christmas tree at Fountain Plaza in Buffalo",
    author: ANDRE,
    ...BY_SA_4,
    sourceUrl: `${COMMONS}Downtown_Christmas_Tree_@_Fountain_Plaza,_Buffalo,_New_York_-_20211219.jpg`,
  }),
  "medical-campus": photo({
    src: "/places/medical-campus.jpg",
    alt: "The Buffalo Niagara Medical Campus skyline across a field",
    focus: "50% 72%",
    author: ANDRE,
    ...BY_SA_4,
    sourceUrl: `${COMMONS}Medical_Corridor_skyline,_Buffalo,_New_York_-_20191109.jpg`,
  }),
  "erie-basin": photo({
    src: "/places/erie-basin.jpg",
    alt: "City Hall and the downtown Buffalo skyline across the Erie Basin Marina",
    author: "Reading Tom",
    ...BY_2,
    sourceUrl: `${COMMONS}Autumnal_skyline_view_from_Erie_Basin_Marina,_Buffalo,_New_York,_October_2012.jpg`,
  }),
  sheas: photo({
    src: "/places/sheas.jpg",
    alt: "The lit vertical sign of Shea's Performing Arts Center on Main Street",
    author: "Michael Barera",
    ...BY_SA_4,
    sourceUrl: `${COMMONS}Buffalo_December_2024_06_(Shea's_Performing_Arts_Center).jpg`,
  }),
  "buffalo-zoo": photo({
    src: "/places/buffalo-zoo.jpg",
    alt: "The entrance court of the Buffalo Zoo",
    author: "Pubdog",
    ...PUBLIC_DOMAIN,
    sourceUrl: `${COMMONS}Entrance_Court_at_Buffalo_Zoo_Apr_13.jpg`,
  }),
  rochester: photo({
    src: "/places/rochester.jpg",
    alt: "The Genesee River and downtown Rochester from the Ford Street bridge",
    focus: "50% 100%",
    author: ANDRE,
    ...BY_SA_4,
    sourceUrl: `${COMMONS}Genesee_River_and_downtown_skyline_from_Ford_Street_bridge,_Rochester,_New_York_-_20190914.jpg`,
  }),
} satisfies Readonly<Record<string, PlacePhoto>>;

export type LandmarkKey = keyof typeof LANDMARK_PHOTOS;

/** A venue's or district's photo, by its key. */
export function landmarkPhoto(key: LandmarkKey): PlacePhoto {
  return LANDMARK_PHOTOS[key];
}

const BY_PLACE: ReadonlyMap<string, PlacePhoto> = new Map(
  Object.entries(PLACE_PHOTOS),
);

/** The photo for a town's pages, by its slug; null shows none. */
export function placePhoto(slug: string): PlacePhoto | null {
  return BY_PLACE.get(slug) ?? null;
}
