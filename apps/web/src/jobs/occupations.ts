/**
 * Occupation codes come from the public O*NET-SOC 2019 taxonomy (O*NET 31.0
 * Database), so a posting's code joins BLS OEWS wages and projections at the
 * six-digit 2018 SOC level. The vendored titles that proposals match against
 * are in `onetOccupations.json` (see apps/web/scripts/generate-onet-occupations.ts);
 * this module holds only what readers need, so pages never load that file.
 */

export const ONET_RELEASE = "O*NET 31.0 Database";
export const ONET_SOURCE_URL = "https://www.onetcenter.org/database.html";
export const ONET_LICENSE_URL = "https://creativecommons.org/licenses/by/4.0/";

/**
 * The credit the CC BY 4.0 license requires wherever occupation data is
 * shown or redistributed. The second sentence is required because the
 * vendored file trims and reformats the source.
 */
export const ONET_ATTRIBUTION =
  "Includes information from the O*NET 31.0 Database by the U.S. Department of Labor, Employment and Training Administration (USDOL/ETA). Used under the CC BY 4.0 license. O*NET® is a trademark of USDOL/ETA. Buffalo Projects has modified all or some of this information. USDOL/ETA has not approved, endorsed, or tested these modifications.";

/** An O*NET-SOC 2019 code, e.g. "15-1252.00". */
export const ONET_SOC_CODE = /^\d{2}-\d{4}\.\d{2}$/;

/** The 2018 SOC detailed occupation an O*NET-SOC code belongs to: "15-1252.00" -> "15-1252". */
export function socCode(onetSocCode: string): string {
  return onetSocCode.slice(0, 7);
}

/** The 2018 SOC major group: "15-1252.00" -> "15" (Computer and Mathematical). */
export function majorGroup(onetSocCode: string): string {
  return onetSocCode.slice(0, 2);
}

/**
 * Tech jobs are the 2018 SOC computer occupations (15-1200: analysts,
 * security, research, support, network, database, and software and web
 * occupations) plus the tech-enabled occupations below, each named at the
 * six-digit SOC level so a count joins OEWS directly.
 *
 * Deliberately left out: 27-1024 Graphic Designers (web and digital
 * interface designers are 15-1255, already a computer occupation), 25-1021
 * Computer Science Teachers, Postsecondary (teaching, not practice), and
 * engineering outside computing (17-2071, 17-2072).
 */
export const TECH_ENABLED_SOC_CODES = {
  "11-3021": "Computer and Information Systems Managers",
  "15-2051":
    "Data Scientists (O*NET adds business intelligence analysts and clinical data managers)",
  "17-2061": "Computer Hardware Engineers",
  "43-9011": "Computer Operators",
  "49-2011": "Computer, Automated Teller, and Office Machine Repairers",
} as const;

/** The 2018 SOC computer occupations (minor group 15-1200), by title. */
export const COMPUTER_OCCUPATION_SOC_CODES = {
  "15-1211": "Computer Systems Analysts",
  "15-1212": "Information Security Analysts",
  "15-1221": "Computer and Information Research Scientists",
  "15-1231": "Computer Network Support Specialists",
  "15-1232": "Computer User Support Specialists",
  "15-1241": "Computer Network Architects",
  "15-1242": "Database Administrators",
  "15-1243": "Database Architects",
  "15-1244": "Network and Computer Systems Administrators",
  "15-1251": "Computer Programmers",
  "15-1252": "Software Developers",
  "15-1253": "Software Quality Assurance Analysts and Testers",
  "15-1254": "Web Developers",
  "15-1255": "Web and Digital Interface Designers",
  "15-1299": "Computer Occupations, All Other",
} as const;

export function isTechOccupation(onetSocCode: string): boolean {
  const soc = socCode(onetSocCode);
  return (
    Object.hasOwn(COMPUTER_OCCUPATION_SOC_CODES, soc) ||
    Object.hasOwn(TECH_ENABLED_SOC_CODES, soc)
  );
}

/** A retail front end can be miscoded as web development. Apply the same
 * exclusion to published listings on the site, REST and MCP. */
export function isTechOpening(
  code: string,
  title: string | null | undefined,
): boolean {
  return (
    isTechOccupation(code) &&
    !/\b(?:cashier|checkout|team captain|store associate)\b.*\bfront[ -]end\b/iu.test(
      title ?? "",
    )
  );
}
