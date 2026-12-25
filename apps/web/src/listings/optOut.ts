import { isEmployerNameOptedOut } from "@/jobs/employerOptOuts";

/** The map writes an event's host this way, and a save keeps the map's words. */
const HOSTED_BY = /^hosted by\s+/iu;

/**
 * Whether a listing belongs to someone who asked to be left out, by any name
 * it carries: a hiring item's title is its employer, an event's organization
 * its host. The one place Saved, projects and applications decide it.
 */
export const staysOut = (listing: {
  readonly title: string;
  readonly organization: string;
}): boolean =>
  [
    listing.title,
    listing.organization,
    listing.organization.replace(HOSTED_BY, ""),
  ].some(isEmployerNameOptedOut);
