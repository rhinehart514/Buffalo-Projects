/**
 * Western New York, defined as its eight counties, as the places a job posting
 * names in its city field. The repository has no geocoder or county dataset,
 * so this is a reviewed allowlist: each county's cities, towns and villages
 * (New York's municipal units), plus the hamlets and postal names employers
 * commonly write instead, such as Getzville or Clarence Center.
 *
 * A place belongs to the first county it is listed under; Gowanda and
 * Middleport straddle county lines and are listed once.
 */
export const WNY_COUNTIES = [
  "Erie",
  "Niagara",
  "Chautauqua",
  "Cattaraugus",
  "Allegany",
  "Wyoming",
  "Genesee",
  "Orleans",
] as const;

export type WnyCounty = (typeof WNY_COUNTIES)[number];

const PLACES_BY_COUNTY: Record<WnyCounty, readonly string[]> = {
  Erie: [
    "Akron",
    "Alden",
    "Amherst",
    "Angola",
    "Aurora",
    "Blasdell",
    "Boston",
    "Bowmansville",
    "Brant",
    "Buffalo",
    "Cheektowaga",
    "Clarence",
    "Clarence Center",
    "Colden",
    "Collins",
    "Concord",
    "Depew",
    "Derby",
    "East Amherst",
    "East Aurora",
    "Eden",
    "Eggertsville",
    "Elma",
    "Evans",
    "Farnham",
    "Getzville",
    "Gowanda",
    "Grand Island",
    "Hamburg",
    "Holland",
    "Kenmore",
    "Lackawanna",
    "Lake View",
    "Lancaster",
    "Marilla",
    "Newstead",
    "North Collins",
    "Orchard Park",
    "Sardinia",
    "Sloan",
    "Snyder",
    "Springville",
    "Tonawanda",
    "Wales",
    "West Seneca",
    "Williamsville",
  ],
  Niagara: [
    "Barker",
    "Burt",
    "Cambria",
    "Gasport",
    "Hartland",
    "Lewiston",
    "Lockport",
    "Middleport",
    "Newfane",
    "Niagara",
    "Niagara Falls",
    "North Tonawanda",
    "Olcott",
    "Pendleton",
    "Porter",
    "Ransomville",
    "Royalton",
    "Sanborn",
    "Somerset",
    "Wheatfield",
    "Wilson",
    "Youngstown",
  ],
  Chautauqua: [
    "Arkwright",
    "Bemus Point",
    "Brocton",
    "Busti",
    "Carroll",
    "Cassadaga",
    "Celoron",
    "Charlotte",
    "Chautauqua",
    "Cherry Creek",
    "Clymer",
    "Dunkirk",
    "Ellery",
    "Ellicott",
    "Ellington",
    "Falconer",
    "Forestville",
    "Fredonia",
    "French Creek",
    "Frewsburg",
    "Gerry",
    "Hanover",
    "Harmony",
    "Jamestown",
    "Kiantone",
    "Lakewood",
    "Mayville",
    "Mina",
    "North Harmony",
    "Panama",
    "Poland",
    "Pomfret",
    "Portland",
    "Ripley",
    "Sheridan",
    "Sherman",
    "Silver Creek",
    "Sinclairville",
    "Stockton",
    "Villenova",
    "Westfield",
  ],
  Cattaraugus: [
    "Allegany",
    "Ashford",
    "Carrollton",
    "Cattaraugus",
    "Cold Spring",
    "Conewango",
    "Dayton",
    "Delevan",
    "East Otto",
    "Ellicottville",
    "Farmersville",
    "Franklinville",
    "Freedom",
    "Great Valley",
    "Hinsdale",
    "Humphrey",
    "Ischua",
    "Leon",
    "Little Valley",
    "Lyndon",
    "Machias",
    "Mansfield",
    "Napoli",
    "New Albion",
    "Olean",
    "Otto",
    "Perrysburg",
    "Persia",
    "Portville",
    "Randolph",
    "Red House",
    "Salamanca",
    "South Dayton",
    "South Valley",
    "St. Bonaventure",
    "West Valley",
    "Yorkshire",
  ],
  Allegany: [
    "Alfred",
    "Allen",
    "Alma",
    "Almond",
    "Amity",
    "Andover",
    "Angelica",
    "Belfast",
    "Belmont",
    "Birdsall",
    "Bolivar",
    "Burns",
    "Canaseraga",
    "Caneadea",
    "Centerville",
    "Clarksville",
    "Cuba",
    "Fillmore",
    "Friendship",
    "Genesee",
    "Granger",
    "Grove",
    "Houghton",
    "Hume",
    "Independence",
    "New Hudson",
    "Richburg",
    "Rushford",
    "Scio",
    "Ward",
    "Wellsville",
    "West Almond",
    "Willing",
    "Wirt",
  ],
  Wyoming: [
    "Arcade",
    "Attica",
    "Bennington",
    "Bliss",
    "Castile",
    "Covington",
    "Eagle",
    "Gainesville",
    "Genesee Falls",
    "Java",
    "Java Center",
    "Middlebury",
    "Orangeville",
    "Perry",
    "Pike",
    "Sheldon",
    "Silver Springs",
    "Strykersville",
    "Varysburg",
    "Warsaw",
    "Wethersfield",
    "Wyoming",
  ],
  Genesee: [
    "Alabama",
    "Alexander",
    "Batavia",
    "Bergen",
    "Bethany",
    "Byron",
    "Corfu",
    "Darien",
    "Darien Center",
    "Elba",
    "Le Roy",
    "Oakfield",
    "Pavilion",
    "Pembroke",
    "Stafford",
  ],
  Orleans: [
    "Albion",
    "Barre",
    "Carlton",
    "Clarendon",
    "Gaines",
    "Holley",
    "Kendall",
    "Lyndonville",
    "Medina",
    "Murray",
    "Ridgeway",
    "Shelby",
    "Yates",
  ],
};

export interface WnyMunicipality {
  readonly name: string;
  readonly county: WnyCounty;
}

/** "ST BONAVENTURE" and "St. Bonaventure" read as the same place. */
function placeKey(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[̀-ͯ.]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

const MUNICIPALITIES = new Map<string, WnyMunicipality>();
for (const county of WNY_COUNTIES) {
  for (const name of PLACES_BY_COUNTY[county]) {
    const key = placeKey(name);
    if (!MUNICIPALITIES.has(key)) {
      MUNICIPALITIES.set(key, { name, county });
    }
  }
}
/** Common spellings of listed places. */
const SPELLINGS = [
  ["LeRoy", "Le Roy"],
  ["Saint Bonaventure", "St. Bonaventure"],
] as const;
for (const [spelling, name] of SPELLINGS) {
  MUNICIPALITIES.set(placeKey(spelling), MUNICIPALITIES.get(placeKey(name))!);
}

/** The listed WNY place a city field names, in its canonical spelling. */
export function findWnyMunicipality(city: string): WnyMunicipality | null {
  return MUNICIPALITIES.get(placeKey(city)) ?? null;
}

export function listWnyMunicipalities(): readonly WnyMunicipality[] {
  return [...new Set(MUNICIPALITIES.values())];
}

/** Every way a listed place is written, for reading one out of a request. */
export function listWnyPlaceSpellings(): readonly string[] {
  return [
    ...listWnyMunicipalities().map(({ name }) => name),
    ...SPELLINGS.map(([spelling]) => spelling),
  ];
}
