import { WNY_COUNTIES, type WnyCounty } from "@/places/wnyMunicipalities";

/**
 * The public datasets this module reads. Both are New York State open data on
 * data.ny.gov (Socrata), read without a key. An optional free app token
 * (`SOCRATA_APP_TOKEN`) only raises the anonymous rate limit.
 */
export const SOCRATA_HOST = "https://data.ny.gov";

export interface PublicDataset {
  id: string;
  name: string;
  publisher: string;
  /** The dataset's human page. */
  url: string;
  /** How often the publisher says it updates. */
  cadence: string;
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
function soqlString(value: string): string {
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
): string {
  return `${SOCRATA_HOST}/resource/${datasetId}.json?${new URLSearchParams(filters).toString()}`;
}
