import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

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

  return (
    <main className="min-h-screen bg-black text-foreground">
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
      <header className="border-b border-border">
        <div className="mx-auto w-full max-w-[1080px] px-5 py-10 sm:px-8 sm:py-16">
          <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-foreground-tertiary">
            Buffalo Projects / Jobs / Source-checked opening
          </p>
          <h1 className="mt-5 max-w-[850px] text-[38px] font-semibold leading-[0.98] tracking-[-0.045em] text-foreground sm:text-[56px]">
            {job.title}
          </h1>
          <p className="mt-4 text-[17px] text-foreground-secondary">
            {employer} · {locationName(job)}
          </p>
          <p className="mt-5 max-w-[760px] text-[14px] leading-6 text-foreground-secondary">
            This source currently confirms {confirmedFacts.length} practical
            facts, including{" "}
            {confirmedFacts
              .slice(0, 3)
              .map(([label]) => label.toLowerCase())
              .join(", ")}
            . Buffalo Projects checked the listing on{" "}
            {formatDate(job.checkedAt)}.
          </p>
          {applyAt ? (
            <a
              href={applyAt}
              target="_blank"
              rel="noreferrer"
              className="focus-blue mt-8 inline-flex min-h-11 items-center border border-blue-400 px-5 text-[12px] font-medium text-blue-300 hover:bg-blue-400/10"
            >
              Apply at the official source ↗
            </a>
          ) : null}
        </div>
      </header>

      <div className="mx-auto grid w-full max-w-[1080px] gap-10 px-5 py-10 sm:px-8 sm:py-14 lg:grid-cols-[minmax(0,1fr)_300px] lg:gap-16">
        <section aria-labelledby="known-facts">
          <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-foreground-tertiary">
            What the published source tells us
          </p>
          <h2 id="known-facts" className="mt-3 text-[24px] font-medium">
            Known facts
          </h2>
          <dl className="mt-6 border-t border-border">
            {facts.map(([label, value]) => (
              <div
                key={label}
                className="grid grid-cols-[130px_minmax(0,1fr)] gap-5 border-b border-border py-4 text-[12px] leading-5"
              >
                <dt className="text-foreground-tertiary">{label}</dt>
                <dd className="text-foreground">{value}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-8 border border-border p-5 text-[12px] leading-6 text-foreground-secondary">
            Buffalo Projects indexes this opening and credits its source. It
            does not accept the application, represent the employer, or fill in
            facts that were not published. Confirm every detail at the source
            before applying.
          </div>
          {missingFacts.length > 0 ? (
            <div className="mt-5 border border-border p-5 text-[12px] leading-6 text-foreground-secondary">
              <h3 className="text-[14px] font-medium text-foreground">
                Verify before applying
              </h3>
              <p className="mt-2">
                The published source did not give Buffalo Projects a reliable{" "}
                {missingFacts.join(", ")}. Check those details on the employer’s
                listing before you apply.
              </p>
            </div>
          ) : null}
        </section>

        <aside className="lg:border-l lg:border-border lg:pl-8">
          <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-foreground-tertiary">
            Browse related openings
          </p>
          <nav
            className="mt-4 flex flex-col text-[12px]"
            aria-label="Related jobs"
          >
            <Link
              href={`/jobs/employer/${collectionSlug(employer)}`}
              className="focus-blue min-h-11 border-b border-border py-3 text-foreground underline decoration-transparent underline-offset-4 hover:text-blue-300 hover:decoration-blue-300"
            >
              Jobs at {employer}
            </Link>
            <Link
              href={`/jobs/sector/${collectionSlug(job.sector)}`}
              className="focus-blue min-h-11 border-b border-border py-3 text-foreground underline decoration-transparent underline-offset-4 hover:text-blue-300 hover:decoration-blue-300"
            >
              {formatJobValue(job.sector)} jobs
            </Link>
            {publicCity ? (
              <Link
                href={`/jobs/location/${collectionSlug(publicCity)}`}
                className="focus-blue min-h-11 border-b border-border py-3 text-foreground underline decoration-transparent underline-offset-4 hover:text-blue-300 hover:decoration-blue-300"
              >
                Jobs in {publicCity}
              </Link>
            ) : null}
            <Link
              href="/jobs"
              className="focus-blue min-h-11 py-3 text-foreground underline decoration-transparent underline-offset-4 hover:text-blue-300 hover:decoration-blue-300"
            >
              All Buffalo and WNY jobs
            </Link>
          </nav>
        </aside>
      </div>
    </main>
  );
}
