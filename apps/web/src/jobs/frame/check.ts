import { z } from "zod";

import { EmployerCheckSchema, type EmployerTarget } from "../finder/types";

import { siteOwner, type FrameEmployer } from "./link";

/** What a visit to one frame employer's website found. */
export const FrameCheckSchema = z.object({
  id: z.string(),
  site: z.string(),
  check: EmployerCheckSchema,
});
export type FrameCheck = z.infer<typeof FrameCheckSchema>;

/** A store finder is no front door: "locations.timhortons.com". */
const STORE_FINDER =
  /^(?:locations?|locators?|stores?|restaurants?|local|find|agents?|offices?|branches|providers?|doctors?|order|menu|shop)\./iu;

/** Fewer people than this and no jobs link: only the usual page is tried. */
const BRIEF_BELOW = 20;

export function frameTarget(employer: FrameEmployer): EmployerTarget {
  const host = new URL(employer.site!).hostname;
  return {
    name: employer.name,
    city: employer.city ?? "Buffalo",
    businessCode: null,
    website: STORE_FINDER.test(host)
      ? `https://www.${siteOwner(employer.site)}/`
      : employer.site!,
    placed: {
      names: employer.names.slice(1),
      sector: employer.sector,
      brief: (employer.people ?? 0) < BRIEF_BELOW && employer.workplaces < 3,
    },
  };
}
