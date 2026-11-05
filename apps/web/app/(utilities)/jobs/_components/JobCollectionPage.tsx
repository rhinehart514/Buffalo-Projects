import Link from "next/link";
import type { ReactNode } from "react";

import styles from "./JobCollectionPage.module.css";
import { SourceConfirmationBadge } from "./JobTrust";

import type { DaysListed } from "@/changes/listingTenure";
import { OutboundLink } from "@/components/common/OutboundLink";
import {
  type BreadcrumbStep,
  breadcrumbList,
  serializeJsonLd,
} from "@/lib/jsonLd";
import { outboundPathForDetail } from "@/lib/outboundLinks";
import { PUBLIC_SITE_URL as SITE_URL } from "@/lib/publicPages";
import { organizationEntityId } from "@/organizations/search";
import type { BuffaloNowJob } from "@/queries/buffaloNow";
import type {
  JobCollectionProjection,
  JobCollectionRelatedGroup,
} from "@/queries/jobCollections";
import {
  groupRequisitions,
  PAY_NOT_POSTED,
  type RequisitionGroup,
} from "@/queries/jobListingPresentation";
import { formatBuffaloDate } from "@/time/buffaloDate";

function formatCheckedAt(value: string): string {
  return formatBuffaloDate(value);
}

function ApplyLink({ job }: { job: BuffaloNowJob }) {
  return job.applicationUrl ? (
    <OutboundLink
      url={job.applicationUrl}
      goPath={outboundPathForDetail(job.detailPath)}
      className={styles["apply"]}
    >
      Apply at source ↗
    </OutboundLink>
  ) : null;
}

function JobFacts({ job }: { job: BuffaloNowJob }) {
  return (
    <>
      <span data-unstated={!job.pay || undefined}>
        {job.pay ?? PAY_NOT_POSTED}
      </span>
      {job.sourceConfirmation ? (
        <SourceConfirmationBadge confirmation={job.sourceConfirmation} />
      ) : null}
    </>
  );
}

function SingleJob({ job }: { job: BuffaloNowJob }) {
  return (
    <li>
      <div className={styles["jobCopy"]}>
        <span>{job.employer}</span>
        <Link href={job.detailPath}>{job.title}</Link>
        <p>{job.location}</p>
      </div>
      <div className={styles["jobAction"]}>
        <JobFacts job={job} />
        <Link href={job.detailPath}>
          View role <span aria-hidden>→</span>
        </Link>
        <ApplyLink job={job} />
      </div>
    </li>
  );
}

/**
 * Requisitions a reader cannot tell apart (same employer, title, and
 * location) share one card. Each keeps its own detail page inside it.
 */
function RequisitionCard({
  group,
}: {
  group: RequisitionGroup<BuffaloNowJob>;
}) {
  const first = group.jobs[0]!;
  return (
    <li className={styles["requisitions"]}>
      <details>
        <summary>
          <span className={styles["jobCopy"]}>
            <span>{first.employer}</span>
            <strong>
              {group.title} — {group.jobs.length} openings
            </strong>
            <span>{first.location}</span>
          </span>
          <span className={styles["expand"]}>Show openings</span>
        </summary>
        <ol>
          {group.jobs.map((job, index) => (
            <li key={job.detailPath}>
              <Link href={job.detailPath}>
                {job.postedAt
                  ? `Opening posted ${formatBuffaloDate(job.postedAt, { year: undefined })}`
                  : `Opening ${index + 1}`}
              </Link>
              <span className={styles["requisitionFacts"]}>
                <JobFacts job={job} />
              </span>
              <ApplyLink job={job} />
            </li>
          ))}
        </ol>
      </details>
    </li>
  );
}

// Full rows carry pay, the source check, and an apply link. Past FULL_ROWS,
// openings are listed as plain links, and past MORE_LINKS of those the list
// stops: Next sends the rendered tree twice (HTML plus the RSC payload), so
// Buffalo's town page, listing every opening, ran past a megabyte and Google
// left the large hubs unindexed. Every opening keeps its own page in the
// sitemap, and the tail links the narrower collections that list it.
const FULL_ROWS = 25;
const MORE_LINKS = 100;
// Always-hiring postings are listed as plain links only.
const ALWAYS_HIRING_LINKS = 40;
// A role page links every opening it lists, so each classified posting keeps
// one hub link however the town, field and employer pages are capped.
const ROLE_LINKS = Number.POSITIVE_INFINITY;
// Structured list entries; numberOfItems still counts every opening.
const ITEM_LIST_ENTRIES = 50;

/** Newest first, so the openings a hub still links are the ones just posted. */
function newestFirst(
  left: Pick<BuffaloNowJob, "postedAt" | "title">,
  right: Pick<BuffaloNowJob, "postedAt" | "title">,
): number {
  return (
    (right.postedAt ?? "").localeCompare(left.postedAt ?? "") ||
    left.title.localeCompare(right.title)
  );
}

function JobList({
  jobs,
  label,
  fullRows = FULL_ROWS,
  moreLinks = MORE_LINKS,
  narrower = [],
}: {
  jobs: readonly BuffaloNowJob[];
  label: string;
  fullRows?: number;
  moreLinks?: number;
  /** Narrower collections that list the openings this page leaves out. */
  narrower?: readonly JobCollectionRelatedGroup[];
}) {
  const groups = groupRequisitions(jobs);
  const full = groups.slice(0, fullRows);
  const rest = groups
    .slice(fullRows)
    .flatMap((group) => group.jobs)
    .sort(newestFirst);
  const linked = rest.slice(0, moreLinks);
  const unlisted = rest.length - linked.length;
  const narrowerLinks = narrower.flatMap((group) => group.links).slice(0, 12);
  return (
    <>
      {full.length ? (
        <ol className={styles["jobs"]} aria-label={label}>
          {full.map((group) =>
            group.jobs.length === 1 ? (
              <SingleJob key={group.key} job={group.jobs[0]!} />
            ) : (
              <RequisitionCard key={group.key} group={group} />
            ),
          )}
        </ol>
      ) : null}
      {linked.length ? (
        <ol
          className={styles["compactJobs"]}
          aria-label={
            full.length
              ? `${label}: ${rest.length.toLocaleString("en-US")} more`
              : label
          }
        >
          {linked.map((job) => (
            <li key={job.detailPath}>
              <Link href={job.detailPath}>{job.title}</Link>
              <span>{job.employer}</span>
            </li>
          ))}
        </ol>
      ) : null}
      {unlisted > 0 ? (
        <div className={styles["unlisted"]}>
          <p>
            {unlisted.toLocaleString("en-US")} more opening
            {unlisted === 1 ? " is" : "s are"} not listed here.
            {narrowerLinks.length ? " Narrow the list to find them:" : ""}
          </p>
          {narrowerLinks.length ? (
            <ul>
              {narrowerLinks.map((link) => (
                <li key={link.href}>
                  <Link href={link.href}>
                    {link.label}{" "}
                    <span>{link.count.toLocaleString("en-US")}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
    </>
  );
}

export function JobCollectionPage({
  eyebrow,
  title,
  description,
  projection,
  canonicalPath,
  organization = null,
  daysListed = null,
  intro = null,
  after = null,
  trail = [],
  structuredData: extraStructuredData = [],
}: {
  eyebrow: string;
  title: string;
  description: string;
  projection: JobCollectionProjection;
  canonicalPath: string;
  /** The organization profile these openings belong to, for employer pages. */
  organization?: { readonly slug: string; readonly displayName: string } | null;
  /** How long this employer's closed postings stayed listed; null hides it. */
  daysListed?: DaysListed | null;
  /** Answers shown between the heading and the list, such as hiring facts. */
  intro?: ReactNode;
  /** Sections after the list and its context. */
  after?: ReactNode;
  /** Breadcrumb steps between "/jobs" and this page. */
  trail?: readonly BreadcrumbStep[];
  /** More schema.org nodes for the page graph, describing visible content. */
  structuredData?: readonly object[];
}) {
  const { jobs, facts, relatedGroups: groups } = projection.data;
  const sortedJobs = [...jobs].sort(
    (left, right) =>
      left.employer.localeCompare(right.employer) ||
      left.title.localeCompare(right.title),
  );
  // Postings over 180 days old are listed apart, after the fresh ones.
  const fresh = sortedJobs.filter((job) => !job.alwaysHiring);
  const alwaysHiring = sortedJobs.filter((job) => job.alwaysHiring);
  const orderedJobs = [...fresh, ...alwaysHiring];
  const kind = projection.data.collection.kind;
  const scopeFacts =
    kind === "employer"
      ? [
          ["Published locations", facts.locations],
          ["Fields represented", facts.sectors],
        ]
      : kind === "location"
        ? [
            ["Employers hiring", facts.employers],
            ["Full-time", facts.fullTime],
            ["Part-time", facts.partTime],
            ["Fields represented", facts.sectors],
          ]
        : [
            ["Employers hiring", facts.employers],
            ["Published locations", facts.locations],
          ];
  const pageUrl = `${SITE_URL}${canonicalPath}`;
  const structuredData = {
    "@context": "https://schema.org",
    "@graph": [
      breadcrumbList([
        { name: "Buffalo and WNY jobs", url: `${SITE_URL}/jobs` },
        ...trail,
        { name: title, url: pageUrl },
      ]),
      {
        "@type": "ItemList",
        name: title,
        description,
        url: pageUrl,
        numberOfItems: orderedJobs.length,
        about: organization
          ? { "@id": organizationEntityId(organization.slug) }
          : undefined,
        dateModified: facts.latestCheck,
        itemListElement: orderedJobs
          .slice(0, ITEM_LIST_ENTRIES)
          .map((job, index) => ({
            "@type": "ListItem",
            position: index + 1,
            name: `${job.title} at ${job.employer}`,
            url: `${SITE_URL}${job.detailPath}`,
          })),
      },
      ...extraStructuredData,
    ],
  };

  return (
    <main className={`${styles["page"]} bp-system`}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(structuredData) }}
      />
      <div className={styles["wrap"]}>
        <Link href="/jobs" className={styles["back"]}>
          ← All jobs
        </Link>
        <header className={styles["heading"]}>
          <p className={styles["eyebrow"]}>{eyebrow}</p>
          <h1>{title}</h1>
          <p className={styles["description"]}>{description}</p>
          {organization ? (
            <Link
              href={`/organizations/${encodeURIComponent(organization.slug)}`}
              className={styles["organization"]}
            >
              About {organization.displayName} <span aria-hidden>→</span>
            </Link>
          ) : null}
        </header>
        {intro}
        <div className={styles["layout"]}>
          <section aria-label="Current openings">
            <div className={styles["listHeading"]}>
              <h2>
                {jobs.length.toLocaleString("en-US")} current opening
                {jobs.length === 1 ? "" : "s"}
              </h2>
              <span>By employer</span>
            </div>
            <JobList
              jobs={fresh}
              label={title}
              moreLinks={kind === "role" ? ROLE_LINKS : MORE_LINKS}
              narrower={groups}
            />
            {alwaysHiring.length ? (
              <section
                className={styles["alwaysHiring"]}
                aria-labelledby="always-hiring"
              >
                <div className={styles["listHeading"]}>
                  <h2 id="always-hiring">Always hiring</h2>
                  <span>
                    {alwaysHiring.length.toLocaleString("en-US")} posted over
                    180 days ago
                  </span>
                </div>
                <p className={styles["sourceNote"]}>
                  The employer posted these more than 180 days ago and still
                  lists them. Some roles stay open year-round.
                </p>
                <JobList
                  jobs={alwaysHiring}
                  label={`${title}: always hiring`}
                  fullRows={0}
                  moreLinks={kind === "role" ? ROLE_LINKS : ALWAYS_HIRING_LINKS}
                  narrower={groups}
                />
              </section>
            ) : null}
            <p className={styles["sourceNote"]}>
              Applications go to the credited listing source. Check the current
              requirements and availability there.
            </p>
          </section>
          <aside className={styles["context"]}>
            <section aria-labelledby="collection-facts">
              <h2 id="collection-facts">What the current sources show</h2>
              <dl className={styles["facts"]}>
                {[
                  ["Current openings", jobs.length],
                  ...scopeFacts,
                  ["Listings with pay", facts.listingsWithPay],
                ].map(([label, value]) => (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd>{Number(value).toLocaleString("en-US")}</dd>
                  </div>
                ))}
              </dl>
              <p className={styles["checked"]}>
                {facts.sources.toLocaleString("en-US")} credited source
                {facts.sources === 1 ? "" : "s"}
                {facts.latestCheck
                  ? ` · Most recently checked ${formatCheckedAt(facts.latestCheck)}`
                  : ""}
              </p>
            </section>
            {daysListed ? (
              <section
                className={styles["daysListed"]}
                aria-labelledby="days-listed"
              >
                <h2 id="days-listed">How long postings stay up</h2>
                <dl className={styles["facts"]}>
                  <div>
                    <dt>Median days listed</dt>
                    <dd>{daysListed.days.toLocaleString("en-US")}</dd>
                  </div>
                </dl>
                <p className={styles["checked"]}>
                  Across {daysListed.postings.toLocaleString("en-US")} postings
                  that came down since {formatBuffaloDate(daysListed.since)},
                  counted from the day Buffalo Projects first saw each one to
                  the day its source stopped listing it. Postings still up, and
                  postings already up when we started reading the source, are
                  left out.
                </p>
              </section>
            ) : null}
            {groups.length ? (
              <nav
                className={styles["related"]}
                aria-label="Related job collections"
              >
                {groups.map((group) => (
                  <section key={group.title}>
                    <h2>{group.title}</h2>
                    <ul>
                      {group.links.map((link) => (
                        <li key={link.href}>
                          <Link href={link.href}>
                            <span>{link.label}</span>
                            <span>{link.count.toLocaleString("en-US")}</span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </section>
                ))}
              </nav>
            ) : null}
          </aside>
        </div>
        {after}
      </div>
    </main>
  );
}
