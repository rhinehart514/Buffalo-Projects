import { cache } from "react";

import { findPublicOrganization } from "./capabilities";

/** The Organization and its open roles, the ones its team posted included. */
export const loadOrganizationPage = cache(async (slug: string) => {
  const result = await findPublicOrganization({ idOrSlug: slug });
  return result.found ? result.projection : null;
});
