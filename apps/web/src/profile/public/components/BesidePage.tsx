import { OrganizationCreditsTile } from "./OrganizationCreditsTile";
import { ShownSkillsTile } from "./ShownSkillsTile";

import type { PublicBuilderRecordProjection } from "@/composition/publicBuilderReads";
import type { PresenceMark } from "@/presence/model";
import { ProfileNights } from "@/presence/ProfileNights";

interface BesidePageInput {
  projection: Pick<
    PublicBuilderRecordProjection,
    "shownSkills" | "organizationCredits"
  >;
  nights: PresenceMark[];
}

/** Whether a visitor has anything to read beside the page. */
export function visitorHasBesidePage({
  projection,
  nights,
}: BesidePageInput): boolean {
  return (
    (projection.shownSkills?.length ?? 0) > 0 ||
    projection.organizationCredits.length > 0 ||
    nights.length > 0
  );
}

/**
 * What sits beside a builder's page: skills, Organization credits, nights.
 * Passing `ownHandle` is for the page's owner only. It lets them see and
 * answer credits that are still waiting for an Organization, which nobody
 * else is ever shown; for everyone else the tile draws the confirmed credits
 * and nothing more.
 */
export function BesidePage({
  projection,
  nights,
  handle,
  token,
  ownHandle,
}: BesidePageInput & {
  handle: string;
  token: string | undefined;
  ownHandle?: string;
}) {
  return (
    <>
      <ShownSkillsTile
        skills={projection.shownSkills ?? []}
        handle={handle}
        {...(token ? { token } : {})}
      />
      <OrganizationCreditsTile
        credits={projection.organizationCredits}
        {...(token ? { token } : {})}
        {...(ownHandle ? { handle: ownHandle } : {})}
      />
      <ProfileNights marks={nights} />
    </>
  );
}
