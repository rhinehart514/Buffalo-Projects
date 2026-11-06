import Link from "next/link";

import styles from "../_components/JobCollectionPage.module.css";

import local from "./EntryLevelItView.module.css";

import { CREDENTIALS } from "@/jobs/credentials";
import { formatPay } from "@/jobs/listingTrust";
import { MAX_TRAINEE_EXPERIENCE_YEARS } from "@/jobs/traineeReady";
import { serializeJsonLd } from "@/lib/jsonLd";
import { PUBLIC_SITE_URL as SITE_URL } from "@/lib/publicPages";
import {
  type EntryLevelItJobs,
  type EntryLevelItOpening,
} from "@/queries/entryLevelItJobs";
import { formatBuffaloDate } from "@/time/buffaloDate";

export const ENTRY_LEVEL_IT_PATH = "/jobs/entry-level-it";
/** Below this many openings the page says the list is thin. */
const LOW_COUNT = 5;

function listedAt(opening: EntryLevelItOpening): string | null {
  if (!opening.listedAt) {
    return null;
  }
  const date = formatBuffaloDate(opening.listedAt.date);
  return opening.listedAt.basis === "posted"
    ? `Posted ${date}`
    : `First seen ${date}`;
}

function whyListed(opening: EntryLevelItOpening): string {
  const reasons = [
    ...(opening.supportTitle ? ["IT support title"] : []),
    ...(opening.matchedSkills.length
      ? [`asks for ${opening.matchedSkills.join(", ")}`]
      : []),
  ];
  return `Listed for: ${reasons.join("; ")}`;
}

function plural(count: number, noun: string): string {
  return `${count.toLocaleString("en-US")} ${noun}${count === 1 ? "" : "s"}`;
}

export function EntryLevelItView({
  title,
  description,
  data,
  checkedAt,
}: {
  title: string;
  description: string;
  data: EntryLevelItJobs;
  /** The published snapshot's refresh time. */
  checkedAt: string;
}) {
  const { openings, employers, credential } = data;
  const csvPath = `${ENTRY_LEVEL_IT_PATH}/employers.csv${credential ? `?credential=${credential.slug}` : ""}`;
  const pageUrl = `${SITE_URL}${ENTRY_LEVEL_IT_PATH}`;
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
        numberOfItems: openings.length,
        dateModified: checkedAt,
        itemListElement: openings.slice(0, 100).map((opening, index) => ({
          "@type": "ListItem",
          position: index + 1,
          name: `${opening.title} at ${opening.employer}`,
          url: `${SITE_URL}${opening.detailPath}`,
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
          <p className={styles["eyebrow"]}>
            Buffalo Projects / Jobs / Entry-level IT
          </p>
          <h1>{title}</h1>
          <p className={styles["description"]}>{description}</p>
          <nav className={local["jump"]} aria-label="On this page">
            <a href="#openings">Openings for graduates</a>
            <a href="#employers">Employers hiring now, for job developers</a>
          </nav>
        </header>

        <nav className={local["filters"]} aria-label="Filter by credential">
          <Link
            href={ENTRY_LEVEL_IT_PATH}
            aria-current={credential ? undefined : "page"}
          >
            Any credential <span>{data.total}</span>
          </Link>
          {CREDENTIALS.map(({ slug, label }) => (
            <Link
              key={slug}
              href={`${ENTRY_LEVEL_IT_PATH}?credential=${slug}`}
              aria-current={credential?.slug === slug ? "page" : undefined}
            >
              {label} <span>{data.credentialCounts.get(slug) ?? 0}</span>
            </Link>
          ))}
        </nav>

        <div className={styles["layout"]}>
          <section aria-labelledby="openings">
            <div className={styles["listHeading"]}>
              <h2 id="openings">
                {plural(openings.length, "opening")}
                {credential ? ` for ${credential.label}` : ""}
              </h2>
              <span>Newest first</span>
            </div>
            {openings.length === 0 ? (
              <p className={local["empty"]}>
                No current opening in the index fits
                {credential
                  ? ` ${credential.label}`
                  : " these credentials"}{" "}
                right now. Browse{" "}
                <Link href="/jobs/sector/technology">technology jobs</Link> or{" "}
                <Link href="/new-this-week">what is new this week</Link>.
              </p>
            ) : (
              <>
                {openings.length < LOW_COUNT ? (
                  <p className={local["empty"]}>
                    Only {plural(openings.length, "opening")} fit today. This
                    index covers the employers and job boards Buffalo Projects
                    reads, not every local employer.
                  </p>
                ) : null}
                <ol className={styles["jobs"]} aria-label="Openings">
                  {openings.map((opening) => (
                    <li key={opening.id}>
                      <div className={styles["jobCopy"]}>
                        <span>
                          {[opening.employer, listedAt(opening)]
                            .filter(Boolean)
                            .join(" · ")}
                        </span>
                        <Link href={opening.detailPath}>{opening.title}</Link>
                        <p>{opening.location}</p>
                        <p>{whyListed(opening)}</p>
                      </div>
                      <div className={styles["jobAction"]}>
                        <span>
                          {opening.pay
                            ? formatPay(opening.pay)
                            : "Pay not posted by employer"}
                        </span>
                        <Link href={opening.detailPath}>
                          View role <span aria-hidden>→</span>
                        </Link>
                        {opening.applicationUrl ? (
                          <a
                            href={opening.applicationUrl}
                            target="_blank"
                            rel="noreferrer"
                          >
                            Apply at employer ↗
                          </a>
                        ) : null}
                      </div>
                    </li>
                  ))}
                </ol>
              </>
            )}
            <p className={styles["sourceNote"]}>
              Applications go to the employer&apos;s own listing. Check the
              current requirements there.
            </p>
          </section>
          <aside className={styles["context"]}>
            <section aria-labelledby="entry-level-rule">
              <h2 id="entry-level-rule">What counts as entry-level IT</h2>
              <ul className={local["rule"]}>
                <li>The level is intern, entry, or not stated.</li>
                <li>
                  A degree is not required, only preferred, or not stated.
                </li>
                <li>
                  Any stated experience is {MAX_TRAINEE_EXPERIENCE_YEARS} years
                  or less.
                </li>
                <li>
                  The posting names a skill a credential teaches, such as help
                  desk, Active Directory, or TCP/IP, or the title is a help
                  desk, desktop support, or systems support role.
                </li>
              </ul>
              <p className={styles["checked"]}>
                Levels, degrees, and skills are read from each posting by a
                model and shown only when it is confident. Last refreshed{" "}
                {formatBuffaloDate(checkedAt)}.
              </p>
            </section>
          </aside>
        </div>

        <section aria-labelledby="employers" className={local["employers"]}>
          <div className={styles["listHeading"]}>
            <h2 id="employers">Employers hiring now</h2>
            <a href={csvPath} className={local["download"]} download>
              Download CSV
            </a>
          </div>
          <p className={local["note"]}>
            For job developers: every employer with a current opening on this
            page{credential ? ` for ${credential.label}` : ""}, with disclosed
            pay and a link to each listing.
          </p>
          {employers.length === 0 ? (
            <p className={local["empty"]}>No employers to list right now.</p>
          ) : (
            <table className={local["table"]}>
              <caption className="sr-only">
                Employers with entry-level IT openings
              </caption>
              <thead>
                <tr>
                  <th scope="col">Employer</th>
                  <th scope="col">Open roles</th>
                  <th scope="col">Disclosed pay</th>
                  <th scope="col">Listings</th>
                </tr>
              </thead>
              <tbody>
                {employers.map((employer) => (
                  <tr key={employer.employerPath}>
                    <th scope="row">
                      <Link href={employer.employerPath}>
                        {employer.employer}
                      </Link>
                    </th>
                    <td>{employer.openings.length}</td>
                    <td>
                      {employer.payRanges.length
                        ? employer.payRanges.map(formatPay).join("; ")
                        : "Not listed"}
                    </td>
                    <td>
                      <ul>
                        {employer.openings.map((opening) => (
                          <li key={opening.id}>
                            {opening.applicationUrl ? (
                              <a
                                href={opening.applicationUrl}
                                target="_blank"
                                rel="noreferrer"
                              >
                                {opening.title} ↗
                              </a>
                            ) : (
                              <Link href={opening.detailPath}>
                                {opening.title}
                              </Link>
                            )}
                          </li>
                        ))}
                      </ul>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      </div>
    </main>
  );
}
