import { listPublicOrganizationProjections } from "./capabilities";
import { isIndexableOrganization, organizationLastModified } from "./search";

import { FIRST_SEEN_LEDGER } from "@/changes/firstSeenLedger";
import { organizationPath } from "@/lib/pagePaths";
import type { PublicPageDescriptor } from "@/lib/publicPages";

export function organizationIndexPage(): PublicPageDescriptor {
  return {
    path: "/organizations",
    lastModified: "2026-10-19",
    changeFrequency: "monthly",
    priority: 0.7,
    discovery: {
      llms: {
        label: "Organization index",
        description:
          "Source-backed Organization pages at /organizations/{slug}, with JSON at /api/organizations/{idOrSlug}. Stewardship requests at /organizations/{slug}/claim are reviewed by a person, except where the page says a verified email on the organization's own website domain is approved at once.",
      },
      agents: { label: "Organization index" },
    },
  };
}

export function employersPage(): PublicPageDescriptor {
  return {
    path: "/employers",
    lastModified: "2026-12-21",
    changeFrequency: "monthly",
    priority: 0.7,
    discovery: {
      llms: {
        label: "Post a job",
        description:
          "Where a Buffalo or Western New York employer posts a job, free: paste a link or the posting's words, check what was read, and confirm by email. It goes live at once for an email on the employer's own website domain; otherwise a person checks first. Applications go to the employer's own link, email or phone, never through Buffalo Projects.",
      },
      agents: { label: "Post a job" },
    },
  };
}

export async function organizationPublicPages(): Promise<
  PublicPageDescriptor[]
> {
  const organizations = await listPublicOrganizationProjections().catch(
    () => [],
  );
  return organizations.filter(isIndexableOrganization).map((projection) => ({
    path: organizationPath(projection.organization.slug),
    lastModified: organizationLastModified(projection, FIRST_SEEN_LEDGER),
    changeFrequency: "weekly",
    priority: 0.6,
  }));
}
