import type { Metadata } from "next";
import Link from "next/link";

import { collectionPageJsonLd, serializeJsonLd } from "@/lib/jsonLd";
import { SITE_SHARE_IMAGE } from "@/lib/shareImage";
import { PUBLISHED_REPORTS } from "@/reports/published";
import { formatBuffaloDate } from "@/time/buffaloDate";

const SITE_URL = "https://buffaloprojects.com";
const TITLE = "Buffalo and WNY jobs reports | Buffalo Projects";
const DESCRIPTION =
  "Published reports on Buffalo and Western New York job postings, with open data and method.";

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  alternates: { canonical: `${SITE_URL}/reports` },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESCRIPTION,
    images: [SITE_SHARE_IMAGE.url],
  },
  openGraph: {
    images: [SITE_SHARE_IMAGE],
    title: TITLE,
    description: DESCRIPTION,
    url: `${SITE_URL}/reports`,
    siteName: "Buffalo Projects",
    type: "website",
    locale: "en_US",
  },
};

export default function ReportsPage() {
  const structuredData = collectionPageJsonLd({
    url: `${SITE_URL}/reports`,
    name: "Buffalo jobs reports",
    description: DESCRIPTION,
    entries: PUBLISHED_REPORTS.map((report) => ({
      name: report.title,
      url: report.path,
    })),
  });
  return (
    <article className="bp-system mx-auto w-full max-w-[860px] px-5 py-16 sm:px-8 sm:py-24">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(structuredData) }}
      />
      <p className="text-sm text-[var(--bp-signal-ink)]">Reports</p>
      <h1 className="mt-4 text-[40px] font-semibold leading-[1] tracking-[-0.04em] text-[var(--bp-text)] sm:text-[54px]">
        Buffalo jobs reports
      </h1>
      <p className="mt-6 max-w-[60ch] text-[15px] leading-7 text-[var(--bp-text-muted)]">
        What Buffalo and Western New York employers are posting, read from their
        own career systems. Each report links its data and{" "}
        <Link
          className="underline underline-offset-4"
          href="/methodology/jobs-and-events"
        >
          method
        </Link>
        . For every posting since August, updated daily, see{" "}
        <Link className="underline underline-offset-4" href="/data/jobs">
          Buffalo Jobs Data
        </Link>
        .
      </p>
      <ol className="mt-12 border-t border-[var(--bp-border)]">
        {PUBLISHED_REPORTS.map((report) => (
          <li
            key={report.path}
            className="border-b border-[var(--bp-border)] py-6"
          >
            <p className="text-[12px] text-[var(--bp-text-muted)]">
              Published{" "}
              <time dateTime={report.publishedOn}>
                {formatBuffaloDate(report.publishedOn)}
              </time>
            </p>
            <h2 className="mt-2 text-[22px] font-medium tracking-[-0.02em] text-[var(--bp-text)]">
              <Link
                className="underline-offset-4 hover:underline"
                href={report.path}
              >
                {report.title}
              </Link>
            </h2>
            <p className="mt-2 max-w-[60ch] text-[14px] leading-6 text-[var(--bp-text-muted)]">
              {report.summary}
            </p>
          </li>
        ))}
      </ol>
    </article>
  );
}
