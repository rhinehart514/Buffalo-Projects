import type { Metadata } from "next";

import { loadPublishedMapContext } from "@/composition/publicMap";
import { publicProfilesOpen } from "@/domain/publicProfiles";
import { PUBLISHED_JOBS_SNAPSHOT } from "@/jobs/publishedSnapshot";
import {
  BUFFALO_PROJECTS_ORGANIZATION,
  JOBS_DATA_LICENSE_URL,
  serializeJsonLd,
  WESTERN_NEW_YORK,
} from "@/lib/jsonLd";
import { ensureOrganizationRecord } from "@/lib/organizationRecordSync";
import {
  PUBLIC_SITE_URL as SITE_URL,
  publicPageMetadata,
} from "@/lib/publicPages";
import { SITE_SHARE_IMAGE } from "@/lib/shareImage";
import { jobsQuestions, mapFaqPage } from "@/map/mapQuestions";
import { PublicMapPage } from "@/map/PublicMapPage";
import { listJobBrowseLinks } from "@/queries/jobCollections";
import {
  jobFacetHeading,
  listIndexableJobFacetPages,
} from "@/queries/jobFacets";

export const revalidate = 3600;

const TITLE = "Buffalo NY Jobs & WNY Careers | Buffalo Projects";
const DESCRIPTION =
  "Find jobs in Buffalo, NY and Western New York. Explore openings by employer, location, and field, then apply directly through the original job listing.";

export const metadata: Metadata = publicPageMetadata({
  title: { absolute: TITLE },
  description: DESCRIPTION,
  alternates: { canonical: `${SITE_URL}/jobs` },
  openGraph: {
    images: [SITE_SHARE_IMAGE],
    title: TITLE,
    description: DESCRIPTION,
    url: `${SITE_URL}/jobs`,
    siteName: "Buffalo Projects",
    type: "website",
    locale: "en_US",
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESCRIPTION,
    images: [SITE_SHARE_IMAGE.url],
  },
  robots: { index: true, follow: true },
});

/** The live index behind this page, for Google Dataset Search. */
const DATASET = {
  "@type": "Dataset",
  "@id": `${SITE_URL}/jobs#dataset`,
  name: "Buffalo and Western New York job openings",
  description:
    "Current job openings in Buffalo and Western New York, collected from employer career pages, public agencies, and local boards and checked against each source. Every record names its employer, location, pay when published, dates, and the credited source to apply at.",
  url: `${SITE_URL}/jobs`,
  keywords: ["Buffalo jobs", "Western New York jobs", "job openings"],
  license: JOBS_DATA_LICENSE_URL,
  isAccessibleForFree: true,
  spatialCoverage: WESTERN_NEW_YORK,
  dateModified: PUBLISHED_JOBS_SNAPSHOT.generatedAt,
  creator: BUFFALO_PROJECTS_ORGANIZATION,
  measurementTechnique: `${SITE_URL}/methodology/jobs-and-events`,
  distribution: {
    "@type": "DataDownload",
    encodingFormat: "application/json",
    contentUrl: `${SITE_URL}/api/jobs`,
  },
};

export default async function JobsMapPage() {
  await ensureOrganizationRecord();
  const context = await loadPublishedMapContext();
  const jobsProjection = context.sourceProjection;
  const ITEM_LIST = {
    "@type": "ItemList",
    "@id": `${SITE_URL}/jobs#list`,
    url: `${SITE_URL}/jobs`,
    name: TITLE,
    description: DESCRIPTION,
    numberOfItems: jobsProjection.data.jobs.length,
    itemListElement: jobsProjection.data.jobs
      .slice(0, 50)
      .map((job, index) => ({
        "@type": "ListItem",
        position: index + 1,
        name: job.title,
        url: `${SITE_URL}${job.detailPath}`,
      })),
  };

  const QUESTIONS = jobsQuestions(jobsProjection);

  const JSON_LD = {
    "@context": "https://schema.org",
    "@graph": [ITEM_LIST, DATASET, mapFaqPage(QUESTIONS, `${SITE_URL}/jobs`)],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: serializeJsonLd(JSON_LD),
        }}
      />
      <PublicMapPage
        builders={publicProfilesOpen()}
        field={context.field()}
        browseLabel="Browse Buffalo jobs by field, town, employer and role"
        browseLinks={[
          { href: "/new-this-week", label: "New jobs this week" },
          { href: "/jobs/pay", label: "Pay by role" },
          ...listIndexableJobFacetPages(jobsProjection).map((page) => ({
            href: page.path,
            label: jobFacetHeading(page),
          })),
          ...listJobBrowseLinks(jobsProjection),
        ]}
        questions={QUESTIONS}
      />
    </>
  );
}
