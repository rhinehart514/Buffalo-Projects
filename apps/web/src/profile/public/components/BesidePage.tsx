import { CreditsOnOthersProjects, CreditsTile } from "./CreditsTile";
import { OwnPartyEngagements } from "./OwnPartyEngagements";
import { ShownSkillsTile } from "./ShownSkillsTile";

import type { PublicBuilderRecordProjection } from "@/composition/publicBuilderReads";
import type { PresenceMark } from "@/presence/model";
import { ProfileNights } from "@/presence/ProfileNights";
import type { PublicEngagementCredit } from "@/projectEngagements/contracts";

interface BesidePageInput {
  projection: Pick<
    PublicBuilderRecordProjection,
    "shownSkills" | "organizationCredits" | "personCredits" | "partyCredits"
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
    projection.personCredits.length > 0 ||
    projection.partyCredits.length > 0 ||
    nights.length > 0
  );
}

/** Credits on this person's own projects, whoever gave them, newest first. */
function creditsOnProjects(
  projection: BesidePageInput["projection"],
): PublicEngagementCredit[] {
  return [...projection.organizationCredits, ...projection.personCredits].sort(
    (a, b) => b.creditedAt.localeCompare(a.creditedAt),
  );
}

/**
 * What sits beside a builder's page: skills, credits from Organizations and
 * people, what they are credited for on others' projects, nights.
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
      <CreditsTile
        credits={creditsOnProjects(projection)}
        {...(token ? { token } : {})}
        {...(ownHandle ? { handle: ownHandle } : {})}
      />
      <CreditsOnOthersProjects
        credits={projection.partyCredits}
        {...(token ? { token } : {})}
      />
      {ownHandle ? <OwnPartyEngagements handle={ownHandle} /> : null}
      <ProfileNights marks={nights} />
    </>
  );
}
