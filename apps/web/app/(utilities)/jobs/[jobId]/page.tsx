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
import { isJobEvidenceCurrent } from "@/jobs/activeEvidence";
import { jobPostingStructuredData } from "@/jobs/jobPostingStructuredData";
import {
  collectionSlug,
  employerName,
  findKnownJob,
  getKnownJobSlugs,
  INDEXABLE_EMPLOYER_COLLECTIONS,
} from "@/jobs/publicIndex";
import {
  isIndexableJobPage,
  jobDescriptionHtml,
} from "@/jobs/publishedDescriptions";
import { breadcrumbList } from "@/lib/jsonLd";
import { metaDescription } from "@/lib/searchSnippet";
import { jobOrganizationId } from "@/organizations/jobOrganizations";
import {
  organizationEntityId,
  organizationPageUrl,
} from "@/organizations/search";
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
  // Searchers compare type and pay first, so those lead when the source has them.
  const facts = [
    view.employmentType === "Unknown"
      ? null
      : `${view.employmentType.slice(0, 1)}${view.employmentType.slice(1).toLowerCase().replace(" ", "-")} role.`,
    view.compensation === "Not listed" ? null : `Pay: ${view.compensation}.`,
  ].filter(Boolean);
  return metaDescription(
    `${view.title} at ${view.employer} in ${view.location}. ${facts.join(" ")} Apply through the credited source.`,
  );
}

export function generateStaticParams() {
  return getKnownJobSlugs().map((jobId) => ({ jobId }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { jobId } = await params;
  const composed = findComposedJob(jobId);
  if (!composed) {
    const known = findKnownJob(jobId);
    if (known && !isJobEvidenceCurrent(known.checkedAt)) {
      return {
        title: `${known.title ?? "Job listing"} — source check pending`,
        robots: { index: false, follow: true },
      };
    }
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

/** A known route whose source evidence aged out: explain it, never offer apply. */
function PausedJobListing({
  job,
}: {
  job: NonNullable<ReturnType<typeof findKnownJob>>;
}) {
  const lastChecked = formatDate(job.checkedAt);
  return (
    <PublicDetail
      structuredData={[]}
      backHref="/jobs"
      kind="job"
      backLabel="All jobs"
      eyebrow="Listing paused"
      title={job.title ?? "Job listing"}
      subtitle={employerName(job)}
      summary={`This listing needs a new source check. The last source check was ${lastChecked}. We paused it because that evidence is out of date.`}
      media={{ monogram: "BP" }}
      section={{
        id: "listing-status",
        title: "Source check pending",
        lead: "We cannot currently confirm that this opening is still available.",
        facts: [["Last checked", lastChecked]],
        notices: [
          <span key="status">
            The source may still list this role. Buffalo Projects will show it
            again after a current source check.
          </span>,
        ],
      }}
      aside={
        <aside className={`${styles["card"]} ${styles["aside"]}`}>
          <h2 className={styles["asideTitle"]}>Keep looking</h2>
          <p className={styles["trust"]}>
            Browse listings with current source checks.
          </p>
          <Link href="/jobs" className={styles["primary"]}>
            View current jobs
          </Link>
        </aside>
      }
    />
  );
}

export default async function JobDetailPage({ params }: Props) {
  const { jobId } = await params;
  const composed = findComposedJob(jobId);
  if (!composed) {
    const known = findKnownJob(jobId);
    if (known && !isJobEvidenceCurrent(known.checkedAt)) {
      return <PausedJobListing job={known} />;
    }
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
  const employerCollection = INDEXABLE_EMPLOYER_COLLECTIONS.find(
    (collection) =>
      collection.slug === collectionSlug(employerName(composed.record)),
  );
  const breadcrumbSchema = {
    "@context": "https://schema.org",
    ...breadcrumbList([
      { name: "Buffalo and WNY jobs", url: `${SITE_URL}/jobs` },
      ...(employerCollection
        ? [
            {
              name: `${employerCollection.label} jobs`,
              url: `${SITE_URL}/jobs/employer/${employerCollection.slug}`,
            },
          ]
        : []),
      { name: compiledJob.title, url: pageUrl },
    ]),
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
