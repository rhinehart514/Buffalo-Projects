// What one person asked to keep, and what came of it. Client-safe.

import { z } from "zod";

export const claimOutcomeSchema = z.object({
  organizationName: z.string(),
  pageHref: z.string(),
  status: z.enum(["pending", "approved", "rejected", "withdrawn"]),
  /** When it was asked, or when it was decided. */
  at: z.string(),
  /** Taken at once by a work email on the Organization's own domain. */
  atOnce: z.boolean(),
});
export type ClaimOutcome = z.infer<typeof claimOutcomeSchema>;

export const claimOutcomesSchema = z.object({
  claims: z.array(claimOutcomeSchema),
});

const DAY = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  timeZone: "America/New_York",
});

/** The outcome as the person reads it: one sentence, in our words. */
export function claimOutcomeLine(claim: ClaimOutcome): string {
  const day = DAY.format(new Date(claim.at));
  switch (claim.status) {
    case "pending":
      return `You asked to keep ${claim.organizationName}'s page on ${day}. A person is checking it, usually within a day.`;
    case "approved":
      return claim.atOnce
        ? `${claim.organizationName}'s page is yours since ${day}: your work email is on its domain.`
        : `Confirmed ${day}: you keep ${claim.organizationName}'s page.`;
    case "rejected":
      return `We couldn't confirm you keep ${claim.organizationName}'s page (${day}). A work email on its own domain takes it at once.`;
    case "withdrawn":
      return `Your request for ${claim.organizationName}'s page was withdrawn on ${day}.`;
  }
}
