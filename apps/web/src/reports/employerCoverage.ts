import {
  filedOrganizationName,
  type EmployerFiling,
  type EmployerFilings,
} from "@/organizations/employerFilings";
import { LEGAL_FORMS } from "@/publicData/employerNames";
import { canonicalIdentityKey } from "@/publicData/identity";

/**
 * How many of Western New York's filed employers Buffalo Projects reads:
 * each employer in the Department of Labor filings set against the names
 * registered Job Sources read. It answers "which employers are we missing",
 * where market coverage answers "how many openings".
 *
 * An employer counts as read when a Job Source names it. Boards that carry
 * many employers under one name (school districts, state agencies, a
 * portfolio board) are not expanded, so employers read only through them
 * count as unread here.
 */

/**
 * A filed legal name whose Job Source uses a different name for the same
 * employer. Each pair was read against the filing and the source's board.
 */
export const FILED_NAME_ALIASES = new Map([
  ["MANUFACTURERS AND TRADERS TRUST CO.", "M&T Bank"],
  ["M&T BANK CORPORATION", "M&T Bank"],
  ["ELDERWOOD ADMINISTRATIVE SERVICES, LLC", "Elderwood"],
  ["INDEPENDENT HEALTH ASSOCIATION, INC.", "Independent Health"],
  ["WEST HERR FORD, INC.", "West Herr Automotive Group"],
  ["LACTALIS AMERICAN GROUP INC.", "Lactalis USA"],
  ["UNIFRAX I LLC", "Alkegen"],
  ["ALKEGEN, A UNIFRAX HOLDING COMPANY", "Alkegen"],
  ["TOPS MARKETS, LLC", "Tops Friendly Markets"],
  ["FEEDMORE OF WESTERN NEW YORK,", "FeedMore WNY"],
  ["THE CANNON CORPORATION", "CannonDesign"],
  ["ASPIRE OF WESTERN NEW YORK, INC.", "Aspire of WNY"],
]);

export const EMPLOYER_SIZE_BANDS = [
  { label: "1,000 or more", minimum: 1000 },
  { label: "250 to 999", minimum: 250 },
  { label: "50 to 249", minimum: 50 },
] as const;

export interface EmployerCoverageBand {
  label: string;
  employers: number;
  read: number;
}

export interface EmployerCoverage {
  planYear: number;
  total: EmployerCoverageBand;
  bands: EmployerCoverageBand[];
  /** Unread employers, largest plan first. */
  unread: EmployerFiling[];
}

const LEGAL_FORM_WORDS = new RegExp(`\\b(?:${LEGAL_FORMS})\\b`, "gu");

/**
 * The key a filed or registered employer name resolves to. A plan is often
 * filed under more than the name ("ALLIENT INC. (F/K/A …)"), so a legal form
 * drops wherever it stands, not only at the end.
 */
export function employerIdentityKey(name: string): string {
  return canonicalIdentityKey(filedOrganizationName(name))
    .replace(LEGAL_FORM_WORDS, " ")
    .replace(/\s+/gu, " ")
    .trim();
}

/** The key a filing resolves to, through its alias when it has one. */
export function filingIdentityKey(filing: EmployerFiling): string {
  return employerIdentityKey(
    FILED_NAME_ALIASES.get(filing.name) ?? filing.name,
  );
}

export function employerCoverage(
  filings: EmployerFilings,
  readNames: readonly string[],
): EmployerCoverage {
  const read = new Set(readNames.map(employerIdentityKey));
  const isRead = (filing: EmployerFiling) =>
    read.has(filingIdentityKey(filing));
  const band = (label: string, members: readonly EmployerFiling[]) => ({
    label,
    employers: members.length,
    read: members.filter(isRead).length,
  });
  const bands = EMPLOYER_SIZE_BANDS.map(({ label, minimum }, index) => {
    const ceiling = EMPLOYER_SIZE_BANDS[index - 1]?.minimum ?? Infinity;
    return band(
      label,
      filings.filings.filter(
        (filing) =>
          filing.activeParticipants >= minimum &&
          filing.activeParticipants < ceiling,
      ),
    );
  });
  return {
    planYear: filings.planYear,
    total: band("All filed employers", filings.filings),
    bands,
    unread: filings.filings
      .filter((filing) => !isRead(filing))
      .sort(
        (left, right) =>
          right.activeParticipants - left.activeParticipants ||
          left.name.localeCompare(right.name),
      ),
  };
}
