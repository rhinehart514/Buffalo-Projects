import Link from "next/link";

import styles from "./JobCollectionPage.module.css";

import { serializeJsonLd } from "@/lib/jsonLd";
import { organizationEntityId } from "@/organizations/search";
import type { JobCollectionProjection } from "@/queries/jobCollections";
import { formatBuffaloDate } from "@/time/buffaloDate";

const SITE_URL = "https://buffaloprojects.com";

function formatCheckedAt(value: string): string {
  return formatBuffaloDate(value);
}

export function JobCollectionPage({
  eyebrow,
  title,
  description,
  projection,
  canonicalPath,
  organization = null,
}: {
  eyebrow: string;
  title: string;
  description: string;
  projection: JobCollectionProjection;
  canonicalPath: string;
  /** The organization profile these openings belong to, for employer pages. */
  organization?: { readonly slug: string; readonly displayName: string } | null;
}) {
  const { jobs, facts, relatedGroups: groups } = projection.data;
  const orderedJobs = [...jobs].sort(
    (left, right) =>
      left.employer.localeCompare(right.employer) ||
      left.title.localeCompare(right.title),
  );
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
        about: organization
          ? { "@id": organizationEntityId(organization.slug) }
          : undefined,
        dateModified: facts.latestCheck,
        itemListElement: orderedJobs.slice(0, 100).map((job, index) => ({
          "@type": "ListItem",
          position: index + 1,
          name: `${job.title} at ${job.employer}`,
          url: `${SITE_URL}${job.detailPath}`,
        })),
      },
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
        <div className={styles["layout"]}>
          <section aria-label="Current openings">
            <div className={styles["listHeading"]}>
              <h2>
                {jobs.length.toLocaleString("en-US")} current opening
                {jobs.length === 1 ? "" : "s"}
              </h2>
              <span>By employer</span>
            </div>
            <ol className={styles["jobs"]} aria-label={title}>
              {orderedJobs.map((job) => (
                <li key={job.detailPath}>
                  <div className={styles["jobCopy"]}>
                    <span>{job.employer}</span>
                    <Link href={job.detailPath}>{job.title}</Link>
                    <p>{job.location}</p>
                  </div>
                  <div className={styles["jobAction"]}>
                    <span>{job.pay ?? "Pay not listed"}</span>
                    <Link href={job.detailPath}>
                      View role <span aria-hidden>→</span>
                    </Link>
                    {job.applicationUrl ? (
                      <a
                        href={job.applicationUrl}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Apply at source ↗
                      </a>
                    ) : null}
                  </div>
                </li>
              ))}
            </ol>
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
      </div>
    </main>
  );
}
