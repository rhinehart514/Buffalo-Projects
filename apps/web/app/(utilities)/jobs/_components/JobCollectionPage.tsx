import Link from "next/link";

import {
  applicationUrl,
  employerName,
  formatCompensation,
  formatJobValue,
  INDEXABLE_CITY_COLLECTIONS,
  INDEXABLE_EMPLOYER_COLLECTIONS,
  INDEXABLE_SECTOR_COLLECTIONS,
  jobPath,
  locationName,
} from "@/jobs/publicIndex";
import type { PublishedJob } from "@/jobs/publishedSnapshot";

const SITE_URL = "https://buffaloprojects.com";

type JobCollectionKind = "employer" | "location" | "sector";

interface RelatedLink {
  href: string;
  label: string;
  count: number;
}

interface RelatedGroup {
  title: string;
  links: RelatedLink[];
}

function formatCheckedAt(value: string): string {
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

function intersectingCollections(
  jobs: readonly PublishedJob[],
  collections: ReadonlyArray<{
    slug: string;
    label: string;
    jobs: PublishedJob[];
  }>,
  route: "employer" | "location" | "sector",
  formatLabel: (label: string) => string = (label) => label,
): RelatedLink[] {
  const paths = new Set(jobs.map(jobPath));

  return collections
    .map((collection) => ({
      href: `/jobs/${route}/${collection.slug}`,
      label: formatLabel(collection.label),
      count: collection.jobs.filter((job) => paths.has(jobPath(job))).length,
    }))
    .filter((collection) => collection.count > 0)
    .sort(
      (left, right) =>
        right.count - left.count || left.label.localeCompare(right.label),
    )
    .slice(0, 8);
}

function relatedGroups(
  kind: JobCollectionKind,
  jobs: readonly PublishedJob[],
): RelatedGroup[] {
  const employers = intersectingCollections(
    jobs,
    INDEXABLE_EMPLOYER_COLLECTIONS,
    "employer",
  );
  const locations = intersectingCollections(
    jobs,
    INDEXABLE_CITY_COLLECTIONS,
    "location",
  );
  const sectors = intersectingCollections(
    jobs,
    INDEXABLE_SECTOR_COLLECTIONS,
    "sector",
    formatJobValue,
  );

  if (kind === "employer") {
    return [
      { title: "Places represented", links: locations },
      { title: "Fields represented", links: sectors },
    ].filter((group) => group.links.length > 0);
  }
  if (kind === "location") {
    return [
      { title: "Employers hiring here", links: employers },
      { title: "Fields represented", links: sectors },
    ].filter((group) => group.links.length > 0);
  }
  return [
    { title: "Employers hiring", links: employers },
    { title: "Places represented", links: locations },
  ].filter((group) => group.links.length > 0);
}

export function JobCollectionPage({
  eyebrow,
  title,
  description,
  jobs,
  kind,
  canonicalPath,
}: {
  eyebrow: string;
  title: string;
  description: string;
  jobs: readonly PublishedJob[];
  kind: JobCollectionKind;
  canonicalPath: string;
}) {
  const orderedJobs = [...jobs].sort(
    (left, right) =>
      employerName(left).localeCompare(employerName(right)) ||
      (left.title ?? "").localeCompare(right.title ?? ""),
  );
  const employers = new Set(jobs.map(employerName));
  const locations = new Set(
    jobs
      .map(locationName)
      .filter((location) => location !== "Location not listed"),
  );
  const sectors = new Set(jobs.map((job) => job.sector));
  const sources = new Set(jobs.map((job) => job.sourceId));
  const compensationCount = jobs.filter((job) => job.compensation).length;
  const latestCheck = jobs
    .map((job) => job.checkedAt)
    .filter((value): value is string => Boolean(value))
    .sort()
    .at(-1);
  const groups = relatedGroups(kind, jobs);
  const scopeFacts =
    kind === "employer"
      ? [
          ["Published locations", locations.size],
          ["Fields represented", sectors.size],
        ]
      : kind === "location"
        ? [
            ["Employers hiring", employers.size],
            ["Fields represented", sectors.size],
          ]
        : [
            ["Employers hiring", employers.size],
            ["Published locations", locations.size],
          ];
  const pageUrl = `${SITE_URL}${canonicalPath}`;
  const structuredData = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Buffalo and WNY jobs",
            item: `${SITE_URL}/jobs`,
          },
          { "@type": "ListItem", position: 2, name: title, item: pageUrl },
        ],
      },
      {
        "@type": "ItemList",
        name: title,
        description,
        url: pageUrl,
        numberOfItems: orderedJobs.length,
        dateModified: latestCheck,
        itemListElement: orderedJobs.slice(0, 100).map((job, index) => ({
          "@type": "ListItem",
          position: index + 1,
          name: `${job.title} at ${employerName(job)}`,
          url: `${SITE_URL}${jobPath(job)}`,
        })),
      },
    ],
  };

  return (
    <main className="bp-system min-h-screen bg-[var(--bp-field)] text-[var(--bp-text)]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
      />
      <header className="border-b border-[var(--bp-border)]">
        <div className="mx-auto w-full max-w-[1180px] border-t-4 border-[var(--bp-signal-active)] px-5 py-10 sm:px-8 sm:py-16">
          <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--bp-text-faint)]">
            {eyebrow}
          </p>
          <h1 className="mt-5 max-w-[850px] text-[38px] font-semibold leading-[0.98] tracking-[-0.045em] text-[var(--bp-text)] sm:text-[56px]">
            {title}
          </h1>
          <p className="mt-5 max-w-[720px] text-[14px] leading-6 text-[var(--bp-text-muted)] sm:text-[15px]">
            {description}
          </p>
          <p className="mt-7 font-mono text-[10px] uppercase tracking-[0.12em] text-[var(--bp-text-faint)]">
            {jobs.length.toLocaleString("en-US")} current opening
            {jobs.length === 1 ? "" : "s"}
          </p>
        </div>
      </header>

      <section className="mx-auto w-full max-w-[1180px] px-5 pb-16 sm:px-8">
        <div className="border-b border-[var(--bp-border)] py-4 text-[11px] text-[var(--bp-text-muted)]">
          Buffalo Projects credits the listing source and sends applications
          there. Missing facts stay unknown; the source is final authority.
        </div>

        <section
          className="border-b border-[var(--bp-border)] py-8"
          aria-labelledby="collection-facts"
        >
          <h2
            id="collection-facts"
            className="text-[20px] font-semibold tracking-[-0.02em] text-[var(--bp-text)]"
          >
            What the current sources show
          </h2>
          <dl className="mt-5 grid border-y border-[var(--bp-border)] sm:grid-cols-2 lg:grid-cols-4">
            {[
              ["Current openings", jobs.length],
              ...scopeFacts,
              ["Listings with pay", compensationCount],
            ].map(([label, value]) => (
              <div
                key={label}
                className="border-b border-[var(--bp-border)] py-5 sm:px-5 sm:first:pl-0 lg:border-b-0 lg:border-r lg:last:border-r-0"
              >
                <dt className="font-mono text-[10px] uppercase tracking-[0.12em] text-[var(--bp-text-faint)]">
                  {label}
                </dt>
                <dd className="mt-2 text-[28px] font-semibold tracking-[-0.04em] text-[var(--bp-text)]">
                  {Number(value).toLocaleString("en-US")}
                </dd>
              </div>
            ))}
          </dl>
          <p className="mt-4 text-[11px] leading-5 text-[var(--bp-text-muted)]">
            {sources.size.toLocaleString("en-US")} credited source
            {sources.size === 1 ? "" : "s"}
            {latestCheck
              ? ` · Most recently checked ${formatCheckedAt(latestCheck)}`
              : ""}
          </p>
        </section>

        {groups.length > 0 ? (
          <nav
            className="grid gap-8 border-b border-[var(--bp-border)] py-8 md:grid-cols-2"
            aria-label="Related job collections"
          >
            {groups.map((group) => (
              <div key={group.title}>
                <h2 className="text-[14px] font-semibold text-[var(--bp-text)]">
                  {group.title}
                </h2>
                <ul className="mt-3 border-t border-[var(--bp-border)]">
                  {group.links.map((link) => (
                    <li
                      key={link.href}
                      className="border-b border-[var(--bp-border)]"
                    >
                      <Link
                        href={link.href}
                        className="focus-blue flex min-h-11 items-center justify-between gap-5 py-2 text-[12px] text-[var(--bp-text)] hover:text-[var(--bp-signal-ink)]"
                      >
                        <span>{link.label}</span>
                        <span className="font-mono text-[10px] text-[var(--bp-text-faint)]">
                          {link.count.toLocaleString("en-US")}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        ) : null}

        <ol
          className="m-0 list-none border-t border-[var(--bp-border)] py-4"
          aria-label={title}
        >
          {orderedJobs.map((job) => {
            const applyAt = applicationUrl(job);
            return (
              <li
                key={jobPath(job)}
                className="grid gap-3 border-b border-[var(--bp-border)] py-5 sm:grid-cols-[minmax(0,1.5fr)_minmax(160px,0.7fr)_auto] sm:items-center sm:gap-6"
              >
                <div className="min-w-0">
                  <Link
                    href={jobPath(job)}
                    className="focus-blue text-[14px] font-semibold text-[var(--bp-text)] underline decoration-transparent underline-offset-4 hover:text-[var(--bp-signal-ink)] hover:decoration-[var(--bp-signal-active)]"
                  >
                    {job.title}
                  </Link>
                  <p className="mt-1 text-[11px] leading-5 text-[var(--bp-text-muted)]">
                    {employerName(job)} · {locationName(job)}
                  </p>
                </div>
                <p className="text-[11px] text-[var(--bp-text-muted)]">
                  {formatCompensation(job)}
                </p>
                {applyAt ? (
                  <a
                    href={applyAt}
                    target="_blank"
                    rel="noreferrer"
                    className="focus-blue inline-flex min-h-11 items-center justify-start text-[12px] font-semibold text-[var(--bp-signal-ink)] underline decoration-[var(--bp-border-signal)] underline-offset-4 hover:decoration-[var(--bp-signal-active)] sm:justify-end"
                  >
                    Apply at source ↗
                  </a>
                ) : null}
              </li>
            );
          })}
        </ol>
        <div className="py-8">
          <Link
            href="/jobs"
            className="focus-blue inline-flex min-h-11 items-center text-[12px] font-semibold text-[var(--bp-signal-ink)] underline decoration-[var(--bp-border-signal)] underline-offset-4 hover:decoration-[var(--bp-signal-active)]"
          >
            Browse all Buffalo and WNY jobs
          </Link>
        </div>
      </section>
    </main>
  );
}
