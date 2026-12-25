import type { Metadata } from "next";

import { Link } from "@/components/common/Link";
import {
  IndexFacts,
  IndexGroup,
  IndexPage,
  IndexRow,
} from "@/components/patterns/IndexPage";
import { JOBS_EDITION_INDEX } from "@/data/reports/jobsEditionIndex";
import { readJobsSnapshot } from "@/jobs/jobsSnapshot";
import { collectionPageJsonLd } from "@/lib/jsonLd";
import { publicPageMetadata } from "@/lib/publicPages";
import { SITE_SHARE_IMAGE } from "@/lib/shareImage";
import { PUBLIC_SITE_URL } from "@/lib/siteOrigin";
import { jobsEditionPath } from "@/reports/jobsEditionPaths";
import { type PublishedReport, PUBLISHED_REPORTS } from "@/reports/published";
import { publishedRegionalCoverage } from "@/reports/regionalCoverageLive";
import { formatBuffaloDate } from "@/time/buffaloDate";

const SITE_URL = PUBLIC_SITE_URL;
const TITLE = "Buffalo and WNY jobs reports | Buffalo Projects";
const DESCRIPTION =
  "Published reports on Buffalo and Western New York job postings, with open data and method.";

export const metadata: Metadata = publicPageMetadata({
  title: { absolute: TITLE },
  description: DESCRIPTION,
  path: "/reports",
  share: {
    title: TITLE,
    description: DESCRIPTION,
    image: SITE_SHARE_IMAGE,
    locale: "en_US",
  },
});

/** Current openings each monthly edition counted, by its path. */
const OPENINGS_BY_PATH = new Map(
  JOBS_EDITION_INDEX.map((edition) => [
    jobsEditionPath(edition.edition),
    edition.openings,
  ]),
);

const underline = "underline underline-offset-4";

function Published({ report }: { report: PublishedReport }) {
  return (
    <>
      Published{" "}
      <time dateTime={report.publishedOn}>
        {formatBuffaloDate(report.publishedOn)}
      </time>
    </>
  );
}

/**
 * The newest report leads the page: its name, the one figure it counts and
 * where to read or download it.
 */
function Latest({ report }: { report: PublishedReport }) {
  const openings = OPENINGS_BY_PATH.get(report.path);
  return (
    <section
      aria-labelledby="latest-title"
      className="grid gap-5 rounded-card border border-transparent bg-card p-6 shadow-card sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end"
    >
      <div className="grid min-w-0 gap-2">
        <p className="text-control font-medium text-ink-2">
          Latest · <Published report={report} />
        </p>
        <h2
          id="latest-title"
          className="font-display text-title leading-snug tracking-display text-ink"
        >
          <Link href={report.path} className="hover:underline">
            {report.title}
          </Link>
        </h2>
        <p className="max-w-(--page-measure) text-read text-ink-2">
          {report.summary}
        </p>
        <p className="flex flex-wrap gap-x-5 text-body font-medium">
          <Link
            className="inline-flex min-h-10 items-center text-link"
            href={report.path}
          >
            Read the report
          </Link>
          <a
            className="inline-flex min-h-10 items-center text-link"
            href={report.csvPath}
            download
          >
            Download the CSV
          </a>
        </p>
      </div>
      {openings === undefined ? null : (
        <p className="grid gap-1 sm:text-right">
          <span className="font-display text-number leading-tight text-ink">
            {openings.toLocaleString("en-US")}
          </span>
          <span className="text-control text-ink-2">current openings</span>
        </p>
      )}
    </section>
  );
}

export default async function ReportsPage() {
  const coverage = publishedRegionalCoverage(
    new Date(),
    await readJobsSnapshot(),
  );
  const structuredData = collectionPageJsonLd({
    url: `${SITE_URL}/reports`,
    name: "Buffalo jobs reports",
    description: DESCRIPTION,
    entries: PUBLISHED_REPORTS.map((report) => ({
      name: report.title,
      url: report.path,
    })),
  });
  const [latest, ...earlier] = PUBLISHED_REPORTS;
  return (
    <IndexPage
      crumbs={[{ label: "Buffalo Projects", href: "/" }]}
      title="Buffalo jobs reports"
      summary={
        <>
          What Buffalo and Western New York employers are posting, read from
          their own career systems. Each report links its data and{" "}
          <Link className={underline} href="/methodology/jobs-and-events">
            method
          </Link>
          . For every posting since August, updated daily, see{" "}
          <Link className={underline} href="/data/jobs">
            Buffalo Jobs Data
          </Link>
          .
        </>
      }
      structuredData={structuredData}
      aside={
        <IndexFacts
          title="What we read"
          facts={[
            [
              "Employers read",
              `${coverage.employers.read.toLocaleString("en-US")} of ${coverage.employers.filed.toLocaleString("en-US")}`,
            ],
            ["Reports", PUBLISHED_REPORTS.length.toLocaleString("en-US")],
          ]}
        >
          <p className="mt-3 text-meta leading-body text-ink-2">
            Of the Western New York employers that filed a{" "}
            {coverage.employers.planYear} Form 5500 for a plan with{" "}
            {coverage.employers.minimumParticipants}+ active participants, read
            today.{" "}
            <Link className={underline} href="/data/jobs#coverage">
              How we count
            </Link>
            .
          </p>
        </IndexFacts>
      }
    >
      {latest ? <Latest report={latest} /> : null}
      {earlier.length > 0 ? (
        <IndexGroup
          id="earlier"
          title="Earlier reports"
          count={earlier.length}
          rows={earlier.map((report) => {
            const openings = OPENINGS_BY_PATH.get(report.path);
            return (
              <IndexRow
                key={report.path}
                href={report.path}
                title={report.title}
                meta={<Published report={report} />}
                detail={openings === undefined ? report.summary : null}
                side={
                  openings === undefined ? null : (
                    <span>
                      <span className="text-ink">
                        {openings.toLocaleString("en-US")}
                      </span>{" "}
                      openings
                    </span>
                  )
                }
              />
            );
          })}
        />
      ) : null}
    </IndexPage>
  );
}
