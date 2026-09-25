import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";

import {
  OrganizationPublicView,
  organizationDescription,
} from "./OrganizationPublicView";

import { PublicCohortList } from "@/cohorts/PublicCohortList";
import { listOrganizationPublicSpaceLinks } from "@/composition/publicSpaces";
import { INDEXABLE_EVENTS } from "@/events/publicIndex";
import { buffaloToday } from "@/incubator/weeklyNight";
import { getPublicJobs } from "@/jobs/publicIndex";
import { serializeJsonLd } from "@/lib/jsonLd";
import { organizationBenchmarks } from "@/organizations/benchmarks";
import {
  findPublicOrganization,
  type FindOrganizationResult,
} from "@/organizations/capabilities";
import { publicOrganizationOffering } from "@/organizations/offeringContracts";
import { createOrganizationOfferings } from "@/organizations/offerings";
import { OrganizationTeamError } from "@/organizations/team";

const SITE_URL = "https://buffaloprojects.com";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";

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

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const projection = await loadOrganization(slug);
  if (!projection) {
    return {
      title: "Organization not found",
      robots: { index: false, follow: false },
    };
  }
  const { organization } = projection;
  const url = `${SITE_URL}/organizations/${organization.slug}`;
  const description = organizationDescription(projection);
  const title = `${organization.displayName} | Buffalo Projects`;
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: url },
    robots: { index: true, follow: true },
    openGraph: {
      title,
      description,
      url,
      siteName: "Buffalo Projects",
      type: "website",
      locale: "en_US",
    },
    twitter: { card: "summary", title, description },
  };
}

export default async function OrganizationPage({ params }: Props) {
  const { slug } = await params;
  const projection = await loadOrganization(slug);
  if (!projection) {
    notFound();
  }

  const { organization } = projection;
  const pageUrl = `${SITE_URL}/organizations/${organization.slug}`;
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
  const benchmarks = organizationBenchmarks(projection, {
    jobs: getPublicJobs(),
    events: INDEXABLE_EVENTS,
    today: buffaloToday(),
  });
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
        "@id": `${pageUrl}#organization`,
        name: organization.displayName,
        url: organization.canonicalWebsite ?? pageUrl,
        description,
        sameAs: [
          ...(organization.canonicalWebsite
            ? [organization.canonicalWebsite]
            : []),
          ...organization.authoredLinks.map((link) => link.url),
        ],
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Buffalo Projects",
            item: SITE_URL,
          },
          {
            "@type": "ListItem",
            position: 2,
            name: organization.displayName,
            item: pageUrl,
          },
        ],
      },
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
      />
      <div className="mx-auto max-w-5xl px-6">
        <PublicCohortList organizationId={organization.id} />
      </div>
    </>
  );
}
