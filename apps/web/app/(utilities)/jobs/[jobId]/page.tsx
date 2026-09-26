import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { sourceImageFor } from "../source-image";

import { PublicDetail } from "@/components/public/PublicDetail";
import styles from "@/components/public/PublicDetail.module.css";
import {
  findComposedJob,
  findComposedOrganization,
} from "@/composition/runtime";
import { jobPostingStructuredData } from "@/jobs/jobPostingStructuredData";
import {
  isIndexableJobPage,
  jobDescriptionHtml,
} from "@/jobs/publishedDescriptions";
import { jobOrganizationId } from "@/organizations/jobOrganizations";
import {
  organizationEntityId,
  organizationPageUrl,
} from "@/organizations/search";
import { getBuffaloNowProjection } from "@/queries/buffaloNow";
import { formatBuffaloDate } from "@/time/buffaloDate";

const SITE_URL = "https://buffaloprojects.com";

export const dynamicParams = false;
export const revalidate = 3600;

interface Props {
  params: Promise<{ jobId: string }>;
}

function formatDate(value: string | null): string {
  return value ? formatBuffaloDate(value) : "Not listed";
}

function descriptionFor(
  view: NonNullable<ReturnType<typeof findComposedJob>>["view"],
) {
  return `${view.title} at ${view.employer} in ${view.location}. Review source-checked facts and continue to the credited application source.`;
}

export function generateStaticParams() {
  return getBuffaloNowProjection().data.jobs.map((job) => ({
    jobId: job.detailPath.split("/").at(-1) ?? job.id,
  }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { jobId } = await params;
  const composed = findComposedJob(jobId);
  if (!composed) {
    return {
      title: "Opening not found",
      robots: { index: false, follow: false },
    };
  }
  const { view } = composed;
  const title = `${view.title} at ${view.employer}`;
  const description = descriptionFor(view);
  const url = `${SITE_URL}${view.detailPath}`;
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: url },
    robots: { index: isIndexableJobPage(composed.record), follow: true },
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

export default async function JobDetailPage({ params }: Props) {
  const { jobId } = await params;
  const composed = findComposedJob(jobId);
  if (!composed) {
    notFound();
  }
  const { view: compiledJob } = composed;

  const employer = compiledJob.employer;
  const organization = (
    await findComposedOrganization(jobOrganizationId(employer)).catch(
      () => null,
    )
  )?.projection.organization;
  const applyAt = compiledJob.continuationUrl;
  const pageUrl = `${SITE_URL}${compiledJob.detailPath}`;
  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        name: "Buffalo and WNY jobs",
        item: `${SITE_URL}/jobs`,
      },
      {
        "@type": "ListItem",
        position: 2,
        name: compiledJob.title,
        item: pageUrl,
      },
    ],
  };
  const descriptionHtml = jobDescriptionHtml(composed.record.id);
  const jobPostingSchema = jobPostingStructuredData(
    composed.record,
    pageUrl,
    descriptionHtml,
    organization
      ? {
          "@id": organizationEntityId(organization.slug),
          name: organization.displayName,
          url:
            organization.canonicalWebsite ??
            organizationPageUrl(organization.slug),
        }
      : null,
  );

  const facts = [
    ["Employer", employer],
    ["Location", compiledJob.location],
    ["Compensation", compiledJob.compensation],
    [
      "Employment type",
      compiledJob.employmentType === "Unknown"
        ? "Not listed"
        : compiledJob.employmentType,
    ],
    ["Work mode", compiledJob.workMode],
    ...(compiledJob.education === "Not listed"
      ? []
      : ([["Education", compiledJob.education]] as const)),
    ...(compiledJob.seniority === "Not listed"
      ? []
      : ([["Level", compiledJob.seniority]] as const)),
    ["Sector", compiledJob.sector],
    ["Posted", formatDate(compiledJob.postedAt)],
    ["Deadline", formatDate(compiledJob.deadline)],
    ["Last checked", formatDate(compiledJob.checkedAt)],
  ] as const;
  const missingFacts = facts
    .filter(([, value]) => value === "Not listed")
    .map(([label]) => label.toLowerCase());
  const sourceImage = sourceImageFor(compiledJob.sourceId, employer);

  return (
    <PublicDetail
      structuredData={[
        breadcrumbSchema,
        ...(jobPostingSchema ? [jobPostingSchema] : []),
      ]}
      backHref="/jobs"
      kind="job"
      backLabel="All jobs"
      eyebrow="Job opening"
      title={compiledJob.title}
      subtitle={`${employer} · ${compiledJob.location}`}
      summary={`Source: ${compiledJob.sourceLabel}. Checked ${formatDate(compiledJob.checkedAt)}.`}
      media={{
        src: sourceImage?.localPath,
        alt: sourceImage?.alt,
        monogram: employer.slice(0, 2).toUpperCase(),
        contain: Boolean(sourceImage),
      }}
      section={{
        id: "known-facts",
        title: "About this role",
        lead: "Details from the published listing. Values marked classified were read by a model with high confidence, not quoted from the posting.",
        facts,
        details: descriptionHtml ? (
          <div className={styles["description"]}>
            <h3 className={styles["descriptionTitle"]}>Full description</h3>
            <div dangerouslySetInnerHTML={{ __html: descriptionHtml }} />
          </div>
        ) : null,
        notices: [
          ...(missingFacts.length > 0
            ? [
                <span key="missing">
                  <strong>Not published:</strong> {missingFacts.join(", ")}. Ask
                  the employer about these details before applying.
                </span>,
              ]
            : []),
        ],
      }}
      aside={
        <aside className={`${styles["card"]} ${styles["aside"]}`}>
          <h2 className={styles["asideTitle"]}>Apply for this role</h2>
          <p className={styles["trust"]}>
            Applications go directly to the employer’s listing. Check the
            current requirements and availability there.
          </p>
          {applyAt ? (
            <a
              href={applyAt}
              target="_blank"
              rel="noreferrer"
              className={styles["primary"]}
            >
              Apply at source ↗
            </a>
          ) : null}
          <nav className={styles["links"]} aria-label="Related jobs">
            {organization ? (
              <Link
                href={`/organizations/${encodeURIComponent(organization.slug)}`}
                className="focus-blue"
              >
                About {organization.displayName}
              </Link>
            ) : null}
            <Link href={compiledJob.employerPath} className="focus-blue">
              Jobs at {employer}
            </Link>
            <Link href={compiledJob.sectorPath} className="focus-blue">
              {compiledJob.sector} jobs
            </Link>
            {compiledJob.locationPath && compiledJob.city ? (
              <Link href={compiledJob.locationPath} className="focus-blue">
                Jobs in {compiledJob.city}
              </Link>
            ) : null}
            <Link href="/jobs" className="focus-blue">
              All Buffalo and WNY jobs
            </Link>
          </nav>
        </aside>
      }
    />
  );
}
