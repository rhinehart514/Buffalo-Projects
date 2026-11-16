import { z } from "zod";

import type { OrganizationIdentityEvidence } from "./identityEvidence";

import { organizationIdentity } from "@/publicData/identity";

/**
 * Organizations known to employ people in Western New York because they
 * filed a benefit-plan annual report (Form 5500 or 5500-SF) with the U.S.
 * Department of Labor from a WNY address. The filings are public federal
 * records, read from the department's bulk files by `pnpm jobs:employers`.
 *
 * A filing says that an organization exists and how many active employees
 * its plan covers. The count is plan-wide: a national employer filing from
 * Buffalo reports its whole workforce, and an employer filing from elsewhere
 * is absent however many people it employs here. It ranks employers; it is
 * not local headcount.
 *
 * These organizations get no public page from a filing. Pages still come only
 * from published openings and events.
 */
export const EmployerFilingSchema = z.strictObject({
  /** The sponsor name as filed. */
  name: z.string().min(1),
  city: z.string().min(1),
  zip: z.string().regex(/^\d{5}$/u),
  /** The filer's own six-digit NAICS business code, when it gave one. */
  businessCode: z
    .string()
    .regex(/^\d{6}$/u)
    .nullable(),
  activeParticipants: z.number().int().positive(),
});
export type EmployerFiling = z.infer<typeof EmployerFilingSchema>;

export const EmployerFilingsSchema = z.strictObject({
  source: z.string().url(),
  planYear: z.number().int(),
  retrievedAt: z.string().datetime(),
  /** Filings below this many active participants are left out. */
  minimumParticipants: z.number().int().positive(),
  filings: z.array(EmployerFilingSchema),
});
export type EmployerFilings = z.infer<typeof EmployerFilingsSchema>;

const LEGAL_SUFFIX =
  /[,.]?\s+(?:incorporated|corporation|company|limited|inc|llc|l\.l\.c|corp|co|ltd|lp|llp|pllc|pc|p\.c)\.?$/iu;

/** "MOOG, INC." is the organization "MOOG": trailing legal forms drop. */
export function filedOrganizationName(name: string): string {
  let current = name.trim();
  for (;;) {
    const next = current.replace(LEGAL_SUFFIX, "").trim();
    if (next === current || next.length === 0) {
      return current;
    }
    current = next;
  }
}

/**
 * The same identity evidence openings and events give, so a filed employer and
 * an employer with published openings resolve to one Organization.
 */
export function employerFilingEvidence(
  filings: EmployerFilings,
): OrganizationIdentityEvidence[] {
  return filings.filings.map((filing) => {
    const identity = organizationIdentity(filedOrganizationName(filing.name));
    return {
      id: identity.id,
      name: identity.name,
      observedAt: filings.retrievedAt,
    };
  });
}
