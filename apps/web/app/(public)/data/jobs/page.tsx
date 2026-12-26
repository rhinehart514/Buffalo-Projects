import type { Metadata } from "next";

import { JobsDataPage } from "./JobsDataPage";
import { DATA_LICENSE } from "./publicPage";

import { readJobsSnapshot } from "@/jobs/jobsSnapshot";
import {
  BUFFALO_PROJECTS_ORGANIZATION,
  breadcrumbList,
  serializeJsonLd,
  WESTERN_NEW_YORK,
} from "@/lib/jsonLd";
import { publicPageMetadata } from "@/lib/publicPages";
import { metaDescription } from "@/lib/searchSnippet";
import { PUBLIC_SITE_URL } from "@/lib/siteOrigin";
import { PUBLIC_RECORDS_CSV_PATH } from "@/publicRecords/counts";
import { publishedPublicRecordCounts } from "@/publicRecords/read";
import { IDA_PROJECTS, SLA_PENDING_LICENSES } from "@/publicRecords/sources";
import { JOBS_ACCURACY_HISTORY } from "@/reports/accuracyHistory";
import { COVERAGE_CSV_PATH } from "@/reports/coverageCsv";
import { latestPublishedWeek } from "@/reports/jobsAccuracy";
import {
  DATA_JOBS_PATH,
  JOB_HISTORY_CSV_PATH,
  LIVE_JOBS_CSV_PATH,
  previewRows,
} from "@/reports/openJobsData";
import { liveOpenJobs, liveOpenJobsSummary } from "@/reports/openJobsDataLive";
import { PUBLISHED_REPORTS } from "@/reports/published";
import {
  EMPLOYER_FRAME,
  publishedRegionalCoverage,
} from "@/reports/regionalCoverageLive";
import { publishedSourceScorecard } from "@/reports/sourceScorecardLive";

/** Rebuilt with each deploy; the daily refresh deploys new data. */
export const dynamic = "force-static";

const SITE_URL = PUBLIC_SITE_URL;
const URL = `${SITE_URL}${DATA_JOBS_PATH}`;
const TITLE = "Buffalo Jobs Data: every WNY job posting, open";

function description(summary: ReturnType<typeof liveOpenJobsSummary>): string {
  return metaDescription(
    `Download every Buffalo and Western New York job posting since ${summary.history.since}: ${summary.live.jobs.toLocaleString("en-US")} jobs listed today from ${summary.live.employers} employers, with full history. Free CSV and API, updated daily.`,
  );
}

export async function generateMetadata(): Promise<Metadata> {
  const text = description(liveOpenJobsSummary(await readJobsSnapshot()));
  return publicPageMetadata({
    title: { absolute: TITLE },
    description: text,
    alternates: { canonical: URL },
    openGraph: {
      title: "Buffalo Jobs Data",
      description: text,
      url: URL,
      siteName: "Buffalo Projects",
      type: "website",
      locale: "en_US",
    },
    twitter: {
      card: "summary_large_image",
      title: "Buffalo Jobs Data",
      description: text,
    },
  });
}

export default async function Page() {
  const jobs = await readJobsSnapshot();
  const summary = liveOpenJobsSummary(jobs);
  const dataset = {
    "@type": "Dataset",
    name: "Buffalo Jobs Data",
    description: description(summary),
    url: URL,
    license: DATA_LICENSE.url,
    isAccessibleForFree: true,
    creator: BUFFALO_PROJECTS_ORGANIZATION,
    publisher: BUFFALO_PROJECTS_ORGANIZATION,
    spatialCoverage: WESTERN_NEW_YORK,
    temporalCoverage: `${summary.history.since}/..`,
    dateModified: summary.asOf,
    keywords: [
      "Buffalo jobs",
      "Western New York labor market",
      "job postings",
      "pay transparency",
      "open data",
    ],
    distribution: [
      {
        "@type": "DataDownload",
        name: "Jobs listed today",
        encodingFormat: "text/csv",
        contentUrl: `${SITE_URL}${LIVE_JOBS_CSV_PATH}`,
      },
      {
        "@type": "DataDownload",
        name: "Full job posting history",
        encodingFormat: "text/csv",
        contentUrl: `${SITE_URL}${JOB_HISTORY_CSV_PATH}`,
      },
      {
        "@type": "DataDownload",
        name: "Coverage by county and industry",
        encodingFormat: "text/csv",
        contentUrl: `${SITE_URL}${COVERAGE_CSV_PATH}`,
      },
      {
        "@type": "DataDownload",
        name: "Jobs API",
        encodingFormat: "application/json",
        contentUrl: `${SITE_URL}/api/jobs`,
      },
    ],
  };
  const records = publishedPublicRecordCounts();
  // Counts of public records, published as their own Dataset so nobody reads
  // them as job postings.
  const recordsDataset = records
    ? {
        "@type": "Dataset",
        name: "Western New York public records before job postings",
        description:
          "Daily counts, by county, of NYS Liquor Authority pending license applications (on-premises and all) and of IDA project approvals with the IDAs' reported job estimates. Counts of public records, not of jobs.",
        url: `${URL}#opening-soon`,
        license: DATA_LICENSE.url,
        isAccessibleForFree: true,
        creator: BUFFALO_PROJECTS_ORGANIZATION,
        publisher: BUFFALO_PROJECTS_ORGANIZATION,
        spatialCoverage: WESTERN_NEW_YORK,
        dateModified: records.liquor.retrievedAt,
        isBasedOn: [SLA_PENDING_LICENSES.url, IDA_PROJECTS.url],
        distribution: [
          {
            "@type": "DataDownload",
            name: "Public-record counts",
            encodingFormat: "text/csv",
            contentUrl: `${SITE_URL}${PUBLIC_RECORDS_CSV_PATH}`,
          },
        ],
      }
    : null;
  const breadcrumbs = breadcrumbList([
    { name: "Buffalo Projects", url: SITE_URL },
    { name: "Buffalo Jobs Data", url: URL },
  ]);
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: serializeJsonLd({
            "@context": "https://schema.org",
            "@graph": recordsDataset
              ? [dataset, recordsDataset, breadcrumbs]
              : [dataset, breadcrumbs],
          }),
        }}
      />
      <JobsDataPage
        summary={summary}
        preview={previewRows(liveOpenJobs(jobs), 10)}
        reports={PUBLISHED_REPORTS}
        accuracy={latestPublishedWeek(JOBS_ACCURACY_HISTORY)}
        scorecard={publishedSourceScorecard()}
        coverage={publishedRegionalCoverage(new Date(), jobs)}
        frame={EMPLOYER_FRAME}
        publicRecords={records}
      />
    </>
  );
}
