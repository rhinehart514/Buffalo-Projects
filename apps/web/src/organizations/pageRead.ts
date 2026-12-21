import { cache } from "react";

import { findPublicOrganization } from "./capabilities";

import { ensureOrganizationRecord } from "@/lib/organizationRecordSync";

/** The Organization and its open roles, the ones its team posted included. */
export const loadOrganizationPage = cache(async (slug: string) => {
  await ensureOrganizationRecord();
  const result = await findPublicOrganization({ idOrSlug: slug });
  return result.found ? result.projection : null;
});
