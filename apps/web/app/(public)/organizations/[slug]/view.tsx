import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";

import { OrganizationPublicView } from "./OrganizationPublicView";

import { FIRST_SEEN_LEDGER } from "@/changes/firstSeenLedger";
import { jobHistory } from "@/changes/jobHistoryLedger";
import { PublicCohortList } from "@/cohorts/PublicCohortList";
import { listOrganizationPublicSpaceLinks } from "@/composition/publicSpaces";
import { getIndexableEvents } from "@/events/publicIndex";
import { getPublicJobs } from "@/jobs/publicIndex";
import { breadcrumbList, serializeJsonLd } from "@/lib/jsonLd";
import { metaDescription, pageTitle } from "@/lib/searchSnippet";
import { newRoleIds, organizationRecordEvents } from "@/organizations/activity";
import { organizationBenchmarks } from "@/organizations/benchmarks";
import {
  findPublicOrganization,
  type FindOrganizationResult,
} from "@/organizations/capabilities";
import {
  organizationChanges,
  type OrganizationChanges,
} from "@/organizations/changes";
import { publicOrganizationOffering } from "@/organizations/offeringContracts";
import { createOrganizationOfferings } from "@/organizations/offerings";
import {
  isIndexableOrganization,
  ORGANIZATION_SITE_URL,
  organizationEntityId,
  organizationPageUrl,
  organizationTitle,
} from "@/organizations/search";
import { organizationDescription } from "@/organizations/summary";
import { OrganizationTeamError } from "@/organizations/team";
import type { PublicEngagementCredit } from "@/projectEngagements/contracts";
import { listOrganizationCredits } from "@/projectEngagements/service";
import { getBuffaloNowProjection } from "@/queries/buffaloNow";
import { todayIso } from "@/time/buffaloDate";

interface Props {
  params: Promise<{ slug: string }>;
}

function organizationResult(
  result: FindOrganizationResult,
): NonNullable<FindOrganizationResult["projection"]> | null {
  return result.found ? result.projection : null;
}

const loadOrganization = cache(async (slug: string) => {
  return organizationResult(await findPublicOrganization({ idOrSlug: slug }));
});

const loadOrganizationSpaces = cache(listOrganizationPublicSpaceLinks);

/** The employer job collection that lists this organization's roles. */
function employerJobsHref(
  jobs: NonNullable<FindOrganizationResult["projection"]>["jobs"],
): string | null {
  const hrefs = new Set(jobs.map((job) => job.href));
  return (
    getBuffaloNowProjection().data.jobs.find((job) => hrefs.has(job.detailPath))
      ?.employerPath ?? null
  );
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const projection = await loadOrganization(slug);
  if (!projection) {
    return {
      title: "Organization not found",
      robots: { index: false, follow: false },
    };
  }
  const url = organizationPageUrl(projection.organization.slug);
  const description = metaDescription(organizationDescription(projection));
  const title = pageTitle(organizationTitle(projection));
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: url },
    robots: { index: isIndexableOrganization(projection), follow: true },
    openGraph: {
      title,
      description,
      url,
      siteName: "Buffalo Projects",
      type: "website",
      locale: "en_US",
    },
    twitter: { card: "summary_large_image", title, description },
  };
}

export function createOrganizationPage(
  readCredits: typeof listOrganizationCredits = listOrganizationCredits,
) {
  return async function OrganizationPage({ params }: Props) {
    const { slug } = await params;
    const projection = await loadOrganization(slug);
    if (!projection) {
      notFound();
    }

    const { organization } = projection;
    const pageUrl = organizationPageUrl(organization.slug);
    // Observed labels only, one place each; "Remote" describes a role, not a
    // place served.
    const places = [
      ...new Set(
        projection.observedLocations.flatMap((label) =>
          label.split(";").map((name) => name.trim()),
        ),
      ),
    ].filter((name) => name && !/\bremote\b/iu.test(name));
    const description = organizationDescription(projection);
    const spaces = await loadOrganizationSpaces(organization.id);
    const offerings = await createOrganizationOfferings()
      .list(organization.id)
      .catch((error) => {
        if (error instanceof OrganizationTeamError && error.status === 404) {
          return [];
        }
        throw error;
      });
    let credits: PublicEngagementCredit[] = [];
    try {
      credits = await readCredits(organization.id);
    } catch (error) {
      // Credits are additive; the Organization page renders without them.
      console.error("[organizations] project credits unavailable", error);
    }
    const benchmarks = organizationBenchmarks(projection, {
      jobs: getPublicJobs(),
      events: getIndexableEvents(),
      today: todayIso(),
    });
    // What changed is additive: the page reads the same without it.
    let changes: OrganizationChanges | null = null;
    try {
      changes = organizationChanges(jobHistory(), organization.id);
    } catch (error) {
      console.error("[organizations] job history unavailable", error);
    }
    const newRecordIds = [...newRoleIds(projection.jobs, FIRST_SEEN_LEDGER)];
    const sinceEvents = organizationRecordEvents(
      changes,
      projection.events,
      FIRST_SEEN_LEDGER,
    );
    const structuredData = {
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": "WebPage",
          "@id": `${pageUrl}#webpage`,
          url: pageUrl,
          name: organization.displayName,
          description,
          inLanguage: "en-US",
        },
        {
          "@type": "Organization",
          "@id": organizationEntityId(organization.slug),
          name: organization.displayName,
          url: organization.canonicalWebsite ?? pageUrl,
          description,
          mainEntityOfPage: { "@id": `${pageUrl}#webpage` },
          areaServed:
            places.length > 0
              ? places.map((name) => ({ "@type": "Place", name }))
              : undefined,
          sameAs: [
            ...(organization.canonicalWebsite
              ? [organization.canonicalWebsite]
              : []),
            ...organization.authoredLinks.map((link) => link.url),
          ],
        },
        breadcrumbList([
          { name: "Buffalo Projects", url: ORGANIZATION_SITE_URL },
          {
            name: "Organizations",
            url: `${ORGANIZATION_SITE_URL}/organizations`,
          },
          { name: organization.displayName, url: pageUrl },
        ]),
      ],
    };

    return (
      <>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serializeJsonLd(structuredData) }}
        />
        <OrganizationPublicView
          projection={projection}
          spaces={spaces}
          offerings={offerings.map(publicOrganizationOffering)}
          benchmarks={benchmarks}
          employerJobsHref={employerJobsHref(projection.jobs)}
          changes={changes}
          newRecordIds={newRecordIds}
          sinceEvents={sinceEvents}
          nowMs={Date.now()}
          credits={credits}
          connectHref={
            organization.stewardship === "stewarded"
              ? `/app/connect/${encodeURIComponent(organization.slug)}`
              : null
          }
        />
        <div className="mx-auto max-w-5xl px-6">
          <PublicCohortList organizationId={organization.id} />
        </div>
      </>
    );
  };
}
