import { isResourceAccessRedirect } from "@/lib/resourceAccessRedirect";

/** What the signed-in account's Builder read has established so far. */
export type BuilderPresence = "checking" | "present" | "absent" | "unknown";

/** Whether the account is on a Team that speaks for an Organization. */
export type OrganizationTeamAccess = "checking" | "none" | "some";

const ACCOUNT_PATH = /^\/(?:admin|app\/settings)(?:[/?#]|$)/u;

/**
 * Personal workspace routes need a Builder profile. Admin and account settings
 * stay reachable for identities that never create one, so
 * a person on an Organization's team is never forced through Builder onboarding and
 * every account can still reach deletion and sign-out.
 */
export function requiresBuilderProfile(destination: string): boolean {
  return (
    !isResourceAccessRedirect(destination) && !ACCOUNT_PATH.test(destination)
  );
}

/**
 * Whether the authenticated shell must make this account's Builder before
 * rendering `destination`. It makes it in place, the same minimal Builder an
 * emailed link makes, and never sends the person somewhere else to do it.
 *
 * Only an account confirmed to have no Builder and no Organization team
 * qualifies. A failed read (`unknown`) never does: the workspace keeps its
 * explicit "Add your builder profile" path rather than writing because a
 * request failed. People on an Organization's team keep that same explicit
 * path instead of being given a Builder they didn't ask for.
 */
export function builderProfileNeedsMaking(input: {
  readonly destination: string;
  readonly builder: BuilderPresence;
  readonly organizationTeam: OrganizationTeamAccess;
}): boolean {
  return (
    requiresBuilderProfile(input.destination) &&
    input.builder === "absent" &&
    input.organizationTeam === "none"
  );
}

/** Whether the shell should hold rendering until the decision settles. */
export function builderProfileDecisionPending(input: {
  readonly destination: string;
  readonly builder: BuilderPresence;
  readonly organizationTeam: OrganizationTeamAccess;
}): boolean {
  if (!requiresBuilderProfile(input.destination)) {
    return false;
  }
  return (
    input.builder === "checking" ||
    (input.builder === "absent" && input.organizationTeam === "checking")
  );
}
