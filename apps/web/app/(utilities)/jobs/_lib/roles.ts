import "server-only";

import { cache } from "react";

import { counted } from "@/lib/counted";
import { TITLE_LIMIT } from "@/lib/searchSnippet";
import { readBuffaloNowProjection } from "@/queries/buffaloNow";
import { listJobRoles, type JobRoleSummary } from "@/queries/jobRoles";
import { formatBuffaloDate } from "@/time/buffaloDate";

// Share one role list between metadata and rendering within a request.
export const getJobRoles = cache(async () => {
  const projection = await readBuffaloNowProjection();
  let newestCheck: string | undefined;
  for (const job of projection.data.jobs) {
    if (newestCheck === undefined || job.checkedAt > newestCheck) {
      newestCheck = job.checkedAt;
    }
  }
  return {
    roles: listJobRoles(projection),
    /** The newest source check behind the figures. */
    checkedAt: newestCheck ?? projection.generatedAt,
  };
});

/**
 * What people type into a search box for a role whose standard name they
 * don't use: "lpn jobs buffalo ny", not "licensed practical nurse jobs".
 * Keyed by role slug; only short forms that mean exactly this role.
 */
const SEARCH_NAMES = {
  "registered-nurses": "RN",
  "licensed-practical-and-licensed-vocational-nurses": "LPN",
  "nursing-assistants": "CNA",
  "nurse-anesthetists": "CRNA",
  "accountants-and-auditors": "Accounting",
  "software-developers": "Software Engineer",
  "computer-user-support-specialists": "IT Support",
  "network-and-computer-systems-administrators": "Systems Administrator",
  "customer-service-representatives": "Customer Service",
  "laborers-and-freight-stock-and-material-movers-hand": "Warehouse Worker",
  "maids-and-housekeeping-cleaners": "Housekeeper",
  "receptionists-and-information-clerks": "Receptionist",
  "radiologic-technologists-and-technicians": "Radiology Tech",
  "medical-and-clinical-laboratory-technologists": "Medical Lab Technologist",
  "medical-and-clinical-laboratory-technicians": "Medical Lab Technician",
  "medical-and-health-services-managers": "Healthcare Administrator",
  "human-resources-specialists": "HR Specialist",
  "human-resources-managers": "HR Manager",
  "heavy-and-tractor-trailer-truck-drivers": "CDL Truck Driver",
  "bus-and-truck-mechanics-and-diesel-engine-specialists": "Diesel Mechanic",
  "heating-air-conditioning-and-refrigeration-mechanics-and-installers":
    "HVAC Technician",
  "plumbers-pipefitters-and-steamfitters": "Plumber",
  "financial-and-investment-analysts": "Financial Analyst",
  "treasurers-and-controllers": "Controller",
  "secondary-school-teachers-except-special-and-career-technical-education":
    "High School Teacher",
} as const satisfies Record<string, string>;

/** The searched short form when it differs from the role's name, else null. */
export function roleSearchName(
  role: Pick<JobRoleSummary, "name"> & { readonly slug?: string },
): string | null {
  const searchName =
    role.slug && Object.hasOwn(SEARCH_NAMES, role.slug)
      ? SEARCH_NAMES[role.slug as keyof typeof SEARCH_NAMES]
      : undefined;
  return searchName && searchName !== role.name ? searchName : null;
}

/**
 * "Registered Nurse Jobs in Buffalo, NY: 44 openings", shortened until it
 * fits a search result: the count goes first, then the state, then "Jobs".
 * A role with a searched short form leads with it and keeps the full name:
 * "LPN (Licensed Practical Nurse) Jobs in Buffalo: 61 openings".
 */
export function roleTitle(
  role: Pick<JobRoleSummary, "name" | "openings"> & { readonly slug?: string },
) {
  const count = `${counted(role.openings, "opening")}`;
  const searchName = roleSearchName(role);
  const lead = searchName ?? role.name;
  const candidates = [
    ...(searchName
      ? [
          `${searchName} (${role.name}) Jobs in Buffalo, NY: ${count}`,
          `${searchName} (${role.name}) Jobs in Buffalo: ${count}`,
          `${searchName} (${role.name}) Jobs in Buffalo, NY`,
        ]
      : []),
    `${lead} Jobs in Buffalo, NY: ${count}`,
    `${lead} Jobs in Buffalo, NY`,
    `${lead} Jobs in Buffalo`,
    `${lead} Jobs`,
    lead,
  ];
  return (
    candidates.find((candidate) => candidate.length <= TITLE_LIMIT) ??
    shortenToWord(lead, TITLE_LIMIT)
  );
}

/** Cuts at the last whole word that fits, with an ellipsis. */
function shortenToWord(text: string, limit: number): string {
  let kept = "";
  for (const word of text.split(" ")) {
    const next = kept ? `${kept} ${word}` : word;
    if (next.length + 1 > limit) {
      break;
    }
    kept = next;
  }
  const trimmed = (kept || text.slice(0, limit - 1))
    .replace(/(?:\s+(?:and|or|of|the|for|in|to))+$/iu, "")
    .replace(/[,;:]$/u, "");
  return `${trimmed}…`;
}

export const PAY_CSV_PATH = "/jobs/pay/pay-by-role.csv";

/** "October 2026", in Buffalo time. */
export function monthLabel(value: string): string {
  return formatBuffaloDate(value, { day: undefined });
}
