import type { PersonalData } from "@/domain/personalData";

/** Requests to keep an Organization's page. */
export const ORGANIZATION_CLAIM_REQUESTS_COLLECTION =
  "organizationClaimRequestsV1";

/** `forgetSubject` withdraws and deletes them first; this catches one made in between. */
export const ORGANIZATIONS_PERSONAL_DATA: PersonalData = {
  // Which Organizations' agent records name them. Read, then deleted, by
  // `forgetAgentPosting` before the account's documents go.
  documents: ["agentPostingPeople"],
  linked: [
    {
      collection: ORGANIZATION_CLAIM_REQUESTS_COLLECTION,
      fields: ["claimantSubjectId"],
      shownAs: "organizationRequests",
    },
  ],
};
