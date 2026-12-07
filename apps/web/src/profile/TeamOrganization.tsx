"use client";

import o from "./TeamOrganization.module.css";

import { Link } from "@/components/common/Link";
import type { TeamOrganization } from "@/teams/contracts";

/** Who stands behind the public page, in a word. */
const STANDING: Record<TeamOrganization["stewardship"], string> = {
  unclaimed: "not confirmed yet",
  pending: "being confirmed",
  stewarded: "confirmed",
  disputed: "its page is under review",
};

/** The line under the team's name: which Organization it speaks for. */
export function SpeaksFor({
  organization,
}: {
  organization: TeamOrganization;
}) {
  return (
    <p className={o["speaks"]}>
      This team runs the page for{" "}
      <Link href={organization.pageHref} className={o["orgLink"]}>
        {organization.name}
      </Link>{" "}
      · {STANDING[organization.stewardship]}
      {organization.interest.followers > 0
        ? ` · ${organization.interest.followers} following`
        : ""}
    </p>
  );
}

/**
 * Where the team's work on its Organization happens: on the Organization's
 * own page, where its roles, events and words already are. This screen keeps
 * only who is on the team.
 */
export function WorkOnThePage({
  organization,
}: {
  organization: TeamOrganization;
}) {
  return (
    <p className={o["speaks"]}>
      Answer for its roles, post new ones and change what it says on{" "}
      <Link href={organization.pageHref} className={o["orgLink"]}>
        {organization.name}’s page
      </Link>
      . Visitors see the same page without the controls.
    </p>
  );
}
