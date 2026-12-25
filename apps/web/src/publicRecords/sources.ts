import { WNY_COUNTIES, type WnyCounty } from "@/places/wnyMunicipalities";

/**
 * The public datasets this module reads: New York State open data on
 * data.ny.gov and the City of Buffalo's on data.buffalony.gov (both Socrata),
 * read without a key. An optional free app token (`SOCRATA_APP_TOKEN`) only
 * raises data.ny.gov's anonymous rate limit.
 */
export const SOCRATA_HOST = "https://data.ny.gov";
export const BUFFALO_HOST = "https://data.buffalony.gov";

export interface PublicDataset {
  id: string;
  name: string;
  publisher: string;
  /** The dataset's human page. */
  url: string;
  /** How often the publisher says it updates. */
  cadence: string;
  /** Where it is served; data.ny.gov unless it says otherwise. */
  host?: string;
}

/**
 * NYS Liquor Authority, Current SLA Pending Licenses: every license
 * application the Authority has received and not yet decided. Updated daily.
 */
export const SLA_PENDING_LICENSES = {
  id: "f8i8-k2gm",
  name: "Current SLA Pending Licenses",
  publisher: "New York State Liquor Authority",
  url: "https://data.ny.gov/d/f8i8-k2gm",
  cadence: "daily",
} as const satisfies PublicDataset;

/**
 * Authorities Budget Office, Industrial Development Agencies' Project Data:
 * what each IDA reports each fiscal year about the projects it assists,
 * including the jobs the applicant estimated it would create. Updated once a
 * year; the latest fiscal year is usually one to two years behind.
 */
export const IDA_PROJECTS = {
  id: "9rtk-3fkw",
  name: "Industrial Development Agencies' Project Data",
  publisher: "New York State Authorities Budget Office",
  url: "https://data.ny.gov/d/9rtk-3fkw",
  cadence: "annual",
} as const satisfies PublicDataset;

/** City of Buffalo permits issued since 2000. Applicant names stay unread. */
export const BUFFALO_PERMITS = {
  id: "9p2d-f3yt",
  name: "Permits",
  publisher: "City of Buffalo",
  url: "https://data.buffalony.gov/d/9p2d-f3yt",
  cadence: "daily",
  host: BUFFALO_HOST,
} as const satisfies PublicDataset;

/**
 * City of Buffalo business licenses. Every row says "Active", thousands with
 * an expiry date years past, and the city says renewals are not in it, so the
 * status is never repeated and the dates are.
 */
export const BUFFALO_LICENSES = {
  id: "qcyy-feh8",
  name: "Business Licenses",
  publisher: "City of Buffalo",
  url: "https://data.buffalony.gov/d/qcyy-feh8",
  cadence: "weekly",
  host: BUFFALO_HOST,
} as const satisfies PublicDataset;

/** Approvals only: the city says denied applications are not shown. */
export const BUFFALO_APPROVALS = {
  id: "ybhc-xhg4",
  name: "Planning, Zoning and Preservation approvals",
  publisher: "City of Buffalo",
  url: "https://data.buffalony.gov/d/ybhc-xhg4",
  cadence: "daily",
  host: BUFFALO_HOST,
} as const satisfies PublicDataset;

/** One row per parcel, with its zone under the city's Green Code. */
export const BUFFALO_ZONING = {
  id: "5843-jknb",
  name: "Zoning by parcel",
  publisher: "City of Buffalo",
  url: "https://data.buffalony.gov/d/5843-jknb",
  cadence: "as parcels change",
  host: BUFFALO_HOST,
} as const satisfies PublicDataset;

/** State arts council grants since 2003, one row per grant. */
export const ARTS_AWARDS = {
  id: "5q72-7g66",
  name: "New York State Council on the Arts Grant Awards",
  publisher: "New York State Council on the Arts",
  url: "https://data.ny.gov/d/5q72-7g66",
  cadence: "annual",
} as const satisfies PublicDataset;

export { WNY_COUNTIES, type WnyCounty };

const WNY_COUNTY_SET = new Set<string>(WNY_COUNTIES);

/** The county as the SLA spells it ("Erie"), when it is one of the eight. */
export function wnyCounty(value: string | undefined): WnyCounty | null {
  const county = value?.trim();
  if (!county) {
    return null;
  }
  const normalized = `${county.charAt(0).toUpperCase()}${county.slice(1).toLowerCase()}`;
  return WNY_COUNTY_SET.has(normalized) ? (normalized as WnyCounty) : null;
}

/**
 * The Western New York IDAs that report to the Authorities Budget Office, and
 * the county each one serves. Checked against the dataset's authority names
 * on November 17, 2026. Concord and Niagara Town last reported for 2018 and
 * 2020; the reader keeps only an authority's recent fiscal years, so they
 * drop out on their own.
 */
export const WNY_IDA_AUTHORITIES = new Map<string, WnyCounty>([
  ["Allegany Industrial Development Agency", "Allegany"],
  ["Amherst Industrial Development Agency", "Erie"],
  ["Cattaraugus Industrial Development Agency", "Cattaraugus"],
  ["Chautauqua Industrial Development Agency", "Chautauqua"],
  ["Clarence Industrial Development Agency", "Erie"],
  ["Concord Industrial Development Agency", "Erie"],
  ["Dunkirk Industrial Development Agency", "Chautauqua"],
  ["Erie County Industrial Development Agency", "Erie"],
  ["Genesee County Industrial Development Agency", "Genesee"],
  ["Hamburg Industrial Development Agency", "Erie"],
  ["Lancaster Industrial Development Agency", "Erie"],
  ["Niagara County Industrial Development Agency", "Niagara"],
  ["Niagara Town Industrial Development Agency", "Niagara"],
  ["Orleans County Industrial Development Agency", "Orleans"],
  ["Salamanca Industrial Development Agency", "Cattaraugus"],
  ["Town of Lockport Industrial Development Agency", "Niagara"],
  ["Wyoming County Industrial Development Agency", "Wyoming"],
]);

/** A Socrata string literal: single quotes doubled. */
export function soqlString(value: string): string {
  return `'${value.replaceAll("'", "''")}'`;
}

export function slaWnyWhere(): string {
  return `premises_county in(${WNY_COUNTIES.map(soqlString).join(",")})`;
}

export function idaWnyWhere(sinceFiscalYearEnd: string): string {
  return `authority_name in(${[...WNY_IDA_AUTHORITIES.keys()]
    .map(soqlString)
    .join(",")}) AND fiscal_year_end_date >= ${soqlString(
    `${sinceFiscalYearEnd}T00:00:00.000`,
  )}`;
}

/** The API address of one source record, so anyone can reread it. */
export function socrataRecordUrl(
  datasetId: string,
  filters: Readonly<Record<string, string>>,
  host: string = SOCRATA_HOST,
): string {
  return `${host}/resource/${datasetId}.json?${new URLSearchParams(filters).toString()}`;
}
