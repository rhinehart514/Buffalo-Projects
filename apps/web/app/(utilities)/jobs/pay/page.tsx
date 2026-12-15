import type { Metadata } from "next";

import styles from "../_components/RoleFindings.module.css";
import { getJobRoles, monthLabel, PAY_CSV_PATH } from "../_lib/roles";

import { Link } from "@/components/common/Link";
import { DetailHead, DetailPage } from "@/components/patterns/Detail";
import { IndexTableScroller } from "@/components/patterns/IndexPage";
import { ONET_ATTRIBUTION } from "@/jobs/occupations";
import { counted } from "@/lib/counted";
import {
  breadcrumbList,
  BUFFALO_PROJECTS_ORGANIZATION,
  JOBS_DATA_LICENSE_URL,
  serializeJsonLd,
  WESTERN_NEW_YORK,
} from "@/lib/jsonLd";
import {
  PUBLIC_SITE_URL as SITE_URL,
  publicPageMetadata,
} from "@/lib/publicPages";
import { metaDescription, pageTitle, TITLE_LIMIT } from "@/lib/searchSnippet";
import { SITE_SHARE_IMAGE } from "@/lib/shareImage";
import {
  formatPostedAmount,
  MIN_PAY_SAMPLE,
  payByRole,
  SUMMARIZED_PAY_PERIODS,
  type PayByRoleRow,
  type SummarizedPayPeriod,
} from "@/queries/jobRoles";
import { formatBuffaloDate } from "@/time/buffaloDate";

// A day: jobs come from the deploy's snapshot, and an Organization's edit
// clears every job page (organizationProjectionPaths).
export const revalidate = 86400;

const PATH = "/jobs/pay";

const PERIOD_HEADINGS: Record<SummarizedPayPeriod, string> = {
  hour: "Hourly pay",
  year: "Yearly pay",
};

function readPayPage() {
  const { roles, checkedAt } = getJobRoles();
  return { rows: payByRole(roles), checkedAt, month: monthLabel(checkedAt) };
}

function headline(month: string): string {
  const full = `What Buffalo employers pay: posted pay by role, ${month}`;
  return full.length <= TITLE_LIMIT
    ? full
    : `Posted pay by role in Buffalo, ${month}`;
}

export function generateMetadata(): Metadata {
  const { rows, month } = readPayPage();
  const title = pageTitle(headline(month));
  const description = metaDescription(
    `Pay Buffalo and WNY employers posted in current openings, for ${new Set(rows.map((row) => row.role.slug)).size} roles. Hourly and yearly pay kept apart; nothing estimated. Download the CSV.`,
  );
  const url = `${SITE_URL}${PATH}`;
  return publicPageMetadata({
    title: { absolute: title },
    description,
    alternates: { canonical: url },
    robots: { index: rows.length > 0, follow: true },
    openGraph: {
      images: [SITE_SHARE_IMAGE],
      title,
      description,
      url,
      siteName: "Buffalo Projects",
      type: "website",
      locale: "en_US",
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [SITE_SHARE_IMAGE.url],
    },
  });
}

function PayTable({
  period,
  rows,
}: {
  period: SummarizedPayPeriod;
  rows: readonly PayByRoleRow[];
}) {
  return (
    <section aria-labelledby={`pay-${period}`} className={styles["findings"]}>
      <h2 id={`pay-${period}`}>{PERIOD_HEADINGS[period]}</h2>
      <IndexTableScroller label={PERIOD_HEADINGS[period]}>
        <table className={styles["table"]}>
          <thead>
            <tr>
              <th scope="col">Role</th>
              <th scope="col" className={styles["number"]}>
                Postings with pay
              </th>
              <th scope="col" className={styles["number"]}>
                Lowest posted
              </th>
              <th scope="col" className={styles["number"]}>
                Typical posted range
              </th>
              <th scope="col" className={styles["number"]}>
                Highest posted
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ role, pay }) => (
              <tr key={role.slug}>
                <th scope="row">
                  <Link href={role.path}>{role.title}</Link>
                </th>
                <td className={styles["number"]}>
                  {pay.postings} from {counted(pay.employers, "employer")}
                </td>
                <td className={styles["number"]}>
                  {formatPostedAmount(pay.low, period)}
                </td>
                <td className={styles["number"]}>
                  {formatPostedAmount(pay.medianLow, period)}–
                  {formatPostedAmount(pay.medianHigh, period)}
                </td>
                <td className={styles["number"]}>
                  {formatPostedAmount(pay.high, period)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </IndexTableScroller>
    </section>
  );
}

export default function PostedPayPage() {
  const { rows, checkedAt, month } = readPayPage();
  const asOf = formatBuffaloDate(checkedAt);
  const url = `${SITE_URL}${PATH}`;
  const title = `What Buffalo employers pay: posted pay by role, ${month}`;
  const roleCount = new Set(rows.map((row) => row.role.slug)).size;
  const structuredData = {
    "@context": "https://schema.org",
    "@graph": [
      breadcrumbList([
        { name: "Buffalo and WNY jobs", url: `${SITE_URL}/jobs` },
        { name: "Jobs by role", url: `${SITE_URL}/jobs/role` },
        { name: "Posted pay by role", url },
      ]),
      {
        "@type": "Dataset",
        name: `Posted pay by role in Buffalo and Western New York, ${month}`,
        description: `Pay that Buffalo and Western New York employers posted in current job openings, for ${roleCount} O*NET-SOC occupations with at least ${MIN_PAY_SAMPLE} postings that list pay. Hourly and yearly pay are reported separately. Only employer-posted figures; nothing is estimated.`,
        url,
        keywords: [
          "Buffalo salaries",
          "Buffalo pay",
          "Western New York wages",
          "posted pay",
        ],
        license: JOBS_DATA_LICENSE_URL,
        isAccessibleForFree: true,
        dateModified: checkedAt,
        spatialCoverage: WESTERN_NEW_YORK,
        creator: BUFFALO_PROJECTS_ORGANIZATION,
        measurementTechnique: `${SITE_URL}/methodology/jobs-and-events`,
        distribution: {
          "@type": "DataDownload",
          encodingFormat: "text/csv",
          contentUrl: `${SITE_URL}${PAY_CSV_PATH}`,
        },
      },
    ],
  };
  return (
    <DetailPage
      trail={[
        { label: "Jobs", href: "/jobs" },
        { label: "Jobs by role", href: "/jobs/role" },
        { label: "Posted pay by role" },
      ]}
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(structuredData) }}
      />
      <DetailHead
        title={title}
        lede={`${roleCount.toLocaleString("en-US")} roles with at least ${MIN_PAY_SAMPLE} current openings that list pay, as of ${asOf}.`}
      >
        <p className="flex flex-wrap gap-x-5 gap-y-1">
          <a
            className="text-link underline underline-offset-4"
            href={PAY_CSV_PATH}
            download
          >
            Download the table (CSV)
          </a>
          <Link
            className="text-link underline underline-offset-4"
            href="/jobs/role"
          >
            All roles
          </Link>
        </p>
      </DetailHead>
      <div className="grid gap-10">
        {SUMMARIZED_PAY_PERIODS.map((period) => {
          const periodRows = rows.filter((row) => row.pay.period === period);
          return periodRows.length ? (
            <PayTable key={period} period={period} rows={periodRows} />
          ) : null;
        })}
        {rows.length === 0 ? (
          <p className="text-ink-2">
            No role has {MIN_PAY_SAMPLE} current postings that list pay right
            now.
          </p>
        ) : null}
        <div className="grid gap-3 border-t border-line pt-6 text-meta text-ink-2">
          <p>
            The pay Buffalo and WNY employers wrote into their current postings.
            These are the employers&rsquo; own figures: hourly and yearly pay
            are kept apart, and nothing is estimated or converted. The typical
            range runs from the median of each posting&rsquo;s low end to the
            median of its high end. Each posting counts once, so an employer
            with many openings for the same role weighs more. Postings that
            state no pay, or state it by the day, week, month, or course, are
            left out. Roles come from the O*NET-SOC occupation a model coded
            from each posting, and only part of the index is coded.{" "}
            <Link
              className="text-link underline underline-offset-4"
              href="/methodology/jobs-and-events"
            >
              How the index works
            </Link>
          </p>
          <p>{ONET_ATTRIBUTION}</p>
        </div>
      </div>
    </DetailPage>
  );
}
