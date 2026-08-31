import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { sourceImageFor } from "../source-image";

import styles from "@/components/public/PublicDetail.module.css";
import { findComposedJob } from "@/composition/runtime";
import { serializeJsonLd } from "@/lib/jsonLd";
import { getBuffaloNowProjection } from "@/queries/buffaloNow";

const SITE_URL = "https://buffaloprojects.com";

export const dynamicParams = false;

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
    robots: { index: view.indexable, follow: true },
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
  const jobPostingSchema =
    compiledJob.description && compiledJob.description.trim().length >= 80
      ? {
          "@context": "https://schema.org",
          "@type": "JobPosting",
          title: compiledJob.title,
          description: compiledJob.description,
          datePosted: compiledJob.postedAt ?? undefined,
          validThrough: compiledJob.deadline ?? undefined,
          employmentType:
            compiledJob.employmentType === "Unknown"
              ? undefined
              : compiledJob.employmentType.toUpperCase().replaceAll(" ", "_"),
          hiringOrganization: {
            "@type": "Organization",
            name: employer,
          },
          jobLocation:
            compiledJob.city || compiledJob.region
              ? {
                  "@type": "Place",
                  address: {
                    "@type": "PostalAddress",
                    addressLocality: compiledJob.city ?? undefined,
                    addressRegion: compiledJob.region ?? undefined,
                    addressCountry: compiledJob.country ?? "US",
                  },
                }
              : undefined,
          url: pageUrl,
        }
      : null;

  const facts = [
    ["Employer", employer],
    ["Location", compiledJob.location],
    ["Compensation", compiledJob.compensation],
    ["Employment type", compiledJob.employmentType],
    ["Work mode", compiledJob.workMode],
    ["Sector", compiledJob.sector],
    ["Posted", formatDate(compiledJob.postedAt)],
    ["Deadline", formatDate(compiledJob.deadline)],
    ["Last checked", formatDate(compiledJob.checkedAt)],
  ] as const;
  const confirmedFacts = facts.filter(([, value]) => value !== "Not listed");
  const missingFacts = facts
    .filter(([, value]) => value === "Not listed")
    .map(([label]) => label.toLowerCase());
  const sourceImage = sourceImageFor(compiledJob.sourceId, employer);

  return (
    <main className={styles["page"]}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: serializeJsonLd(breadcrumbSchema),
        }}
      />
      {jobPostingSchema ? (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: serializeJsonLd(jobPostingSchema),
          }}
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
              data-long-title={compiledJob.title.length > 52 || undefined}
            >
              {compiledJob.title}
            </h1>
            <p className={styles["subtitle"]}>
              {employer} · {compiledJob.location}
            </p>
            <p className={styles["summary"]}>
              This source currently confirms {confirmedFacts.length} practical
              facts, including{" "}
              {confirmedFacts
                .slice(0, 3)
                .map(([label]) => label.toLowerCase())
                .join(", ")}
              . Buffalo Projects checked the listing on{" "}
              {formatDate(compiledJob.checkedAt)}.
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
                Apply at source ↗
              </a>
            ) : null}
            <nav className={styles["links"]} aria-label="Related jobs">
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
        </div>
      </div>
    </main>
  );
}
