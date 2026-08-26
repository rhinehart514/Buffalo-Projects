import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { sourceImageFor } from "../source-image";

import styles from "@/components/public/PublicDetail.module.css";
import {
  applicationUrl,
  collectionSlug,
  employerName,
  findPublicJob,
  formatCompensation,
  formatJobValue,
  jobPath,
  isIndexableJob,
  jobSlug,
  locationName,
  publicCityName,
  PUBLIC_JOBS,
} from "@/jobs/publicIndex";

const SITE_URL = "https://buffaloprojects.com";

interface Props {
  params: Promise<{ jobId: string }>;
}

function formatDate(value: string | null): string {
  if (!value) {
    return "Not listed";
  }
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return value;
  }
  return new Intl.DateTimeFormat("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(parsed);
}

function descriptionFor(job: NonNullable<ReturnType<typeof findPublicJob>>) {
  return `${job.title} at ${employerName(job)} in ${locationName(job)}. Review source-checked facts and continue to the official listing from Buffalo Projects.`;
}

export function generateStaticParams() {
  return PUBLIC_JOBS.map((job) => ({ jobId: jobSlug(job) }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { jobId } = await params;
  const job = findPublicJob(jobId);
  if (!job) {
    return { title: "Opening not found" };
  }
  const title = `${job.title} at ${employerName(job)}`;
  const description = descriptionFor(job);
  const url = `${SITE_URL}${jobPath(job)}`;
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: url },
    robots: { index: isIndexableJob(job), follow: true },
    openGraph: {
      title,
      description,
      url,
      siteName: "Buffalo Projects Jobs",
      type: "website",
      locale: "en_US",
    },
    twitter: { card: "summary", title, description },
  };
}

export default async function JobDetailPage({ params }: Props) {
  const { jobId } = await params;
  const job = findPublicJob(jobId);
  if (!job) {
    notFound();
  }

  const employer = employerName(job);
  const publicCity = publicCityName(job);
  const applyAt = applicationUrl(job);
  const pageUrl = `${SITE_URL}${jobPath(job)}`;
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
      { "@type": "ListItem", position: 2, name: job.title, item: pageUrl },
    ],
  };
  const jobPostingSchema =
    job.description && job.description.trim().length >= 80
      ? {
          "@context": "https://schema.org",
          "@type": "JobPosting",
          title: job.title,
          description: job.description,
          datePosted: job.postedAt ?? undefined,
          validThrough: job.deadline ?? undefined,
          employmentType:
            job.employmentType === "unknown"
              ? undefined
              : job.employmentType.toUpperCase(),
          hiringOrganization: {
            "@type": "Organization",
            name: employer,
            sameAs: job.source.sourceUrl ?? undefined,
          },
          jobLocation:
            job.location.city || job.location.region
              ? {
                  "@type": "Place",
                  address: {
                    "@type": "PostalAddress",
                    addressLocality: job.location.city ?? undefined,
                    addressRegion: job.location.region ?? undefined,
                    postalCode: job.location.postalCode ?? undefined,
                    addressCountry: job.location.country ?? "US",
                  },
                }
              : undefined,
          url: pageUrl,
        }
      : null;

  const facts = [
    ["Employer", employer],
    ["Location", locationName(job)],
    ["Compensation", formatCompensation(job)],
    ["Employment type", formatJobValue(job.employmentType)],
    ["Work mode", formatJobValue(job.workMode)],
    ["Sector", formatJobValue(job.sector)],
    ["Posted", formatDate(job.postedAt)],
    ["Deadline", formatDate(job.deadline)],
    ["Last checked", formatDate(job.checkedAt)],
  ] as const;
  const confirmedFacts = facts.filter(([, value]) => value !== "Not listed");
  const missingFacts = facts
    .filter(([, value]) => value === "Not listed")
    .map(([label]) => label.toLowerCase());
  const sourceImage = sourceImageFor(job.sourceId, employer);

  return (
    <main className={styles["page"]}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }}
      />
      {jobPostingSchema ? (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jobPostingSchema) }}
        />
      ) : null}
      <div className={styles["wrap"]}>
        <Link href="/jobs" className={styles["back"]}>
          ← Back to jobs on the map
        </Link>
        <div className={styles["hero"]}>
          <header className={`${styles["card"]} ${styles["copy"]}`}>
            <p className={styles["eyebrow"]}>Source-checked opening</p>
            <h1
              className={styles["title"]}
              data-long-title={(job.title ?? "").length > 52 || undefined}
            >
              {job.title}
            </h1>
            <p className={styles["subtitle"]}>
              {employer} · {locationName(job)}
            </p>
            <p className={styles["summary"]}>
              This source currently confirms {confirmedFacts.length} practical
              facts, including{" "}
              {confirmedFacts
                .slice(0, 3)
                .map(([label]) => label.toLowerCase())
                .join(", ")}
              . Buffalo Projects checked the listing on{" "}
              {formatDate(job.checkedAt)}.
            </p>
          </header>
          <div
            className={`${styles["card"]} ${styles["media"]}`}
            data-contain={sourceImage ? "true" : "false"}
          >
            {sourceImage ? (
              <img src={sourceImage.localPath} alt={sourceImage.alt} />
            ) : (
              <div className={styles["monogram"]}>
                {employer.slice(0, 2).toUpperCase()}
              </div>
            )}
          </div>
        </div>

        <div className={styles["body"]}>
          <section
            className={`${styles["card"]} ${styles["section"]}`}
            aria-labelledby="known-facts"
          >
            <h2 id="known-facts">Known facts</h2>
            <p className={styles["sectionLead"]}>
              What the published source tells us. Unknown details stay unknown.
            </p>
            <dl className={styles["facts"]}>
              {facts.map(([label, value]) => (
                <div key={label} className={styles["fact"]}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
            <div className={styles["notice"]}>
              Buffalo Projects indexes this opening and credits its source. It
              does not accept the application, represent the employer, or fill
              in facts that were not published. Confirm every detail at the
              source before applying.
            </div>
            {missingFacts.length > 0 ? (
              <div className={styles["notice"]}>
                <strong>Verify before applying.</strong> The published source
                did not give Buffalo Projects a reliable{" "}
                {missingFacts.join(", ")}. Check those details on the employer’s
                listing before you apply.
              </div>
            ) : null}
          </section>
          <aside className={`${styles["card"]} ${styles["aside"]}`}>
            <h2 className={styles["asideTitle"]}>Continue at the source</h2>
            <p className={styles["trust"]}>
              Buffalo Projects helps you inspect the listing. The employer owns
              the application and remains final authority.
            </p>
            {applyAt ? (
              <a
                href={applyAt}
                target="_blank"
                rel="noreferrer"
                className={styles["primary"]}
              >
                Apply at the official source ↗
              </a>
            ) : null}
            <nav className={styles["links"]} aria-label="Related jobs">
              <Link
                href={`/jobs/employer/${collectionSlug(employer)}`}
                className="focus-blue"
              >
                Jobs at {employer}
              </Link>
              <Link
                href={`/jobs/sector/${collectionSlug(job.sector)}`}
                className="focus-blue"
              >
                {formatJobValue(job.sector)} jobs
              </Link>
              {publicCity ? (
                <Link
                  href={`/jobs/location/${collectionSlug(publicCity)}`}
                  className="focus-blue"
                >
                  Jobs in {publicCity}
                </Link>
              ) : null}
              <Link href="/jobs" className="focus-blue">
                All Buffalo and WNY jobs
              </Link>
            </nav>
          </aside>
        </div>
      </div>
    </main>
  );
}
