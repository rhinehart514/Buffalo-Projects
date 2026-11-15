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

/** The account handoff that creates a Builder and returns to `destination`. */
export function builderProfileStartPath(destination: string): string {
  const query = new URLSearchParams({
    start: "account",
    redirect: destination,
  });
  return `/join?${query.toString()}`;
}

/**
 * Decide whether the authenticated shell must send this account to Builder
 * onboarding before rendering `destination`.
 *
 * Only an account confirmed to have no Builder and no Organization team is
 * redirected. A failed read (`unknown`) never redirects: the workspace keeps
 * its explicit "Add your builder profile" path rather than trapping a person
 * in onboarding because a request failed. People on an Organization's team keep
 * that same explicit path instead of being forced.
 */
export function builderProfileRedirect(input: {
  readonly destination: string;
  readonly builder: BuilderPresence;
  readonly organizationTeam: OrganizationTeamAccess;
}): string | null {
  if (!requiresBuilderProfile(input.destination)) {
    return null;
  }
  if (input.builder !== "absent" || input.organizationTeam !== "none") {
    return null;
  }
  return builderProfileStartPath(input.destination);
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
