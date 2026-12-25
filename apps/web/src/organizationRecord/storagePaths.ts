export const ORGANIZATIONS_COLLECTION = "organizationsV2" as const;
export const ORGANIZATION_IDENTITY_RESOLUTIONS_COLLECTION =
  "identityResolutionsV1" as const;
export const ORGANIZATION_GRANTS_SUBCOLLECTION = "grants" as const;
export const ORGANIZATION_INVITATIONS_SUBCOLLECTION = "invitations" as const;
export const ORGANIZATION_SOURCES_SUBCOLLECTION = "sources" as const;
export const ORGANIZATION_REVISIONS_SUBCOLLECTION = "revisions" as const;
export const ORGANIZATION_SLUG_CLAIMS_COLLECTION =
  "organizationSlugClaims" as const;
/** Private links an employer replies from, keyed by the SHA-256 of the link token. */
export const EMPLOYER_READS_COLLECTION = "employerReads" as const;
/** When an Organization's people were last emailed about its jobs, and whether they said stop. */
export const EMPLOYER_EMAILS_COLLECTION = "employerEmails" as const;
