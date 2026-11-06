import { cache } from "react";

import { findPublicOrganization } from "./capabilities";

export const loadOrganizationPage = cache(async (slug: string) => {
  const result = await findPublicOrganization({ idOrSlug: slug });
  return result.found ? result.projection : null;
});
