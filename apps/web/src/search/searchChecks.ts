// Code checks each typed criterion of the interpreted request against what a
// posting or listing states (a posting fact, a hiring-system field, or a Jev
// classification past its gate). Soft criteria nobody stated stay "unknown"
// here; the search judges them with Jev afterward.

import {
  formatSearchValue,
  listingWelcomesBeginners,
  locationMatches,
  openingEntryLevel,
} from "./publicSearch";
import type { PublicSearchIntent } from "./searchContract";
import type { CriterionCheck } from "./searchContract";
import type { PublicMapItem, PublicMapOpening } from "./types";

const NOT_PUBLISHED = "Location not published";

function listLabel(values: readonly string[]): string {
  return values
    .map((value) => (value === "onsite" ? "On site" : formatSearchValue(value)))
    .join(" or ");
}

function titleCase(value: string): string {
  return value.replace(/\b[a-z]/g, (letter) => letter.toUpperCase());
}

function locationCheck(
  label: string,
  intent: PublicSearchIntent,
): CriterionCheck[] {
  if (!intent.locations.length) {
    return [];
  }
  const near = `Near ${titleCase(intent.locations.join(", "))}`;
  if (!label || label === NOT_PUBLISHED) {
    return [
      {
        criterion: "location",
        label: "Location not stated",
        status: "unknown",
        basis: null,
      },
    ];
  }
  return [
    {
      criterion: "location",
      label: near,
      status: locationMatches(label, intent.locations) ? "met" : "unmet",
      basis: "posting",
    },
  ];
}

/** The typed criteria a posting meets, misses, or does not state. */
export function postingChecks(
  opening: PublicMapOpening,
  intent: PublicSearchIntent,
): CriterionCheck[] {
  const checks: CriterionCheck[] = [];
  if (intent.sectors.length) {
    checks.push({
      criterion: "sector",
      label: listLabel(intent.sectors),
      status: intent.sectors.includes(opening.sector) ? "met" : "unmet",
      basis: "posting",
    });
  }
  if (intent.workModes.length) {
    const mode = opening.attributes.workMode;
    checks.push(
      mode
        ? {
            criterion: "work-mode",
            label: listLabel(intent.workModes),
            status: intent.workModes.includes(mode.value) ? "met" : "unmet",
            basis: mode.basis,
          }
        : {
            criterion: "work-mode",
            label: "Work style not stated",
            status: "unknown",
            basis: null,
          },
    );
  }
  if (intent.employmentTypes.length) {
    checks.push(
      opening.employmentType === "unknown"
        ? {
            criterion: "schedule",
            label: "Schedule not stated",
            status: "unknown",
            basis: null,
          }
        : {
            criterion: "schedule",
            label: listLabel(intent.employmentTypes),
            status: intent.employmentTypes.includes(opening.employmentType)
              ? "met"
              : "unmet",
            basis: "posting",
          },
    );
  }
  if (intent.noDegree) {
    const degree = opening.attributes.degree;
    checks.push(
      degree
        ? {
            criterion: "no-degree",
            label: "No degree",
            status: degree.value === "required" ? "unmet" : "met",
            basis: degree.basis,
          }
        : {
            criterion: "no-degree",
            label: "Degree not stated",
            status: "unknown",
            basis: null,
          },
    );
  }
  if (intent.entryLevel) {
    const level = openingEntryLevel(opening);
    checks.push(
      level
        ? {
            criterion: "entry-level",
            label: "Entry-level",
            status: level.entry ? "met" : "unmet",
            basis: level.basis,
          }
        : {
            criterion: "entry-level",
            label: "Level not stated",
            status: "unknown",
            basis: null,
          },
    );
  }
  if (intent.minimumAnnualPay !== null) {
    const floor = `Pay $${intent.minimumAnnualPay.toLocaleString("en-US")}+`;
    checks.push(
      opening.annualMinimumPay === null
        ? {
            criterion: "pay",
            label: "Pay not stated",
            status: "unknown",
            basis: null,
          }
        : {
            criterion: "pay",
            label: floor,
            status:
              opening.annualMinimumPay >= intent.minimumAnnualPay
                ? "met"
                : "unmet",
            basis: "posting",
          },
    );
  } else if (intent.payListed) {
    checks.push(
      opening.compensation === null
        ? {
            criterion: "pay",
            label: "Pay not stated",
            status: "unknown",
            basis: null,
          }
        : {
            criterion: "pay",
            label: "Pay listed",
            status: "met",
            basis: "posting",
          },
    );
  }
  return [...checks, ...locationCheck(opening.locationLabel, intent)];
}

/** The typed criteria an event or place meets, misses, or does not state. */
export function listingChecks(
  item: PublicMapItem,
  intent: PublicSearchIntent,
): CriterionCheck[] {
  const checks = locationCheck(item.locationLabel, intent);
  if (intent.beginnerFriendly) {
    checks.push(
      listingWelcomesBeginners(item)
        ? {
            criterion: "beginner",
            label: "Beginner-friendly",
            status: "met",
            basis: "posting",
          }
        : {
            criterion: "beginner",
            label: "Beginner-friendly",
            status: "unknown",
            basis: null,
          },
    );
  }
  return checks;
}

/** Criteria Jev may settle for one search when nothing published states them. */
export const JUDGEABLE_CRITERIA = {
  "entry-level": {
    label: "Entry-level",
    question:
      "Could someone at entry level, or new to this field, reasonably get this role? Answer yes only if the listing suggests it.",
  },
  beginner: {
    label: "Beginner-friendly",
    question:
      "Does this listing welcome beginners or people without prior experience?",
  },
  topic: {
    label: "Topic fit",
    question:
      "Is this result about the subject the person asked for, whatever its other details?",
  },
} as const satisfies Partial<
  Record<CriterionCheck["criterion"], { label: string; question: string }>
>;
export type JudgeableCriterion = keyof typeof JUDGEABLE_CRITERIA;
