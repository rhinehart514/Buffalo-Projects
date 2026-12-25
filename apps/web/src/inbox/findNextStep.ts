import type { FindFact, FindRoute } from "./contracts";

import { FUNDING_FACT_FIELDS } from "@/funding/contracts";
import { slugify } from "@/jobs/jobSlugs";

export interface FindNextStep {
  readonly text: string;
  /** A record to finish by hand; blanks are what the page didn't answer. */
  readonly starter: string | null;
}

/**
 * What a person adds once they accept a find. No kind publishes from here:
 * each goes in by the way it already goes in. Client-safe.
 */
export function findNextStep(
  route: FindRoute,
  find: {
    readonly title: string;
    readonly facts: readonly FindFact[];
    readonly readOn: string;
  },
): FindNextStep {
  switch (route.find) {
    case "event":
      return {
        text: "Add it under One-off events, with this link as its source.",
        starter: null,
      };
    case "place-to-sell":
      return {
        text: "Add it to apps/web/src/selling/catalog.json, and ship it. Each quote must still be on the page.",
        starter: null,
      };
    case "organization":
      return {
        text: "Its own people add it at /organizations/add. It also gets a page when we read its jobs or events.",
        starter: null,
      };
    case "funding":
      return {
        text: "Finish this record, add it to apps/web/src/funding/catalog.json, and ship it. Each quote must still be on the page.",
        starter: JSON.stringify(
          {
            id: slugify(find.title),
            name: find.title,
            organizer: { name: "", url: "" },
            kind: "",
            summary: "",
            sourceUrl: route.url,
            applyUrl: null,
            status: "",
            deadline: null,
            opensAt: null,
            facts: find.facts
              .filter(({ field }) =>
                FUNDING_FACT_FIELDS.some((known) => known === field),
              )
              .map(({ field, quote }) => ({ field, text: "", quote })),
            rules: [],
            checkedAt: find.readOn,
          },
          null,
          2,
        ),
      };
  }
}
