"use client";

import type { CohortGroup } from "@buffalo/schema";

import type { COHORT_DOOR } from "../doorIntent";

import { forgetCohortMembership } from "./useCohortMembership";

import { doorIntent } from "@/emailDoor/contracts";
import { EmailDoorField } from "@/emailDoor/EmailDoorField";
import AnalyticsService from "@/services/analyticsService";

/**
 * What the email door carries to the link: consent and where it came from,
 * never the address. A group an older link named (?group=) rides along.
 * Pressing "Send me Tuesday nights" is the consent: it asks for exactly
 * those emails and nothing else.
 */
export function tuesdayNightsPayload(
  source: "landing" | "map",
  groups: readonly CohortGroup[],
) {
  const said = {
    communicationConsent: true as const,
    source:
      source === "map"
        ? ("map_search" as const)
        : ("open_cohorts_landing" as const),
  };
  return groups.length
    ? { ...said, groups: [...groups], participation: "in_person" as const }
    : said;
}

/**
 * One line: an email and "Send me Tuesday nights". Opening the emailed link
 * records the sign-up, the same stored interest the longer form wrote.
 */
export function TuesdayNightsSignup({
  source = "landing",
  groups = [],
}: {
  source?: "landing" | "map";
  groups?: readonly CohortGroup[];
}) {
  return (
    <EmailDoorField
      startOpen
      submitLabel="Send me Tuesday nights"
      intent={doorIntent<typeof COHORT_DOOR>(
        "cohortInterest",
        tuesdayNightsPayload(source, groups),
      )}
      sentNote="Open the link and you’ll get Tuesday night emails. Unsubscribe any time."
      onSent={() => {
        forgetCohortMembership();
        if (AnalyticsService.getConsentState() === "granted") {
          AnalyticsService.trackConversion(
            "cohort_interest_registered",
            undefined,
            { source },
          );
        }
      }}
    />
  );
}
