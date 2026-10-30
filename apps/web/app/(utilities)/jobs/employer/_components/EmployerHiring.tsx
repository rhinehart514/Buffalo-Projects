import Link from "next/link";

import styles from "./EmployerHiring.module.css";

import { OutboundLink } from "@/components/common/OutboundLink";
import type {
  EmployerHiringFacts,
  EmployerTown,
  HiringAnswer,
  StoreBreakdown,
} from "@/queries/employerCareers";

/**
 * The towns an employer page lists: all of them when there are several, and
 * a lone town too when it has its own page. That page exists only while the
 * town holds at most 90% of the employer's openings (the rest name no town),
 * so it differs from the employer page and needs this link to be found.
 */
export function employerPageTowns(
  towns: readonly EmployerTown[],
): readonly EmployerTown[] {
  return towns.length > 1 || towns.some((town) => town.employerTownPath)
    ? towns
    : [];
}

/** The searcher's questions about an employer, answered from current listings. */
export function EmployerHiring({
  facts,
  answers,
  towns,
  townsTitle,
  links = [],
}: {
  facts: EmployerHiringFacts;
  answers: readonly HiringAnswer[];
  /** Towns to list beside the answers; empty hides the list. */
  towns: readonly EmployerTown[];
  townsTitle: string;
  /** Links back up to the employer and town pages. */
  links?: readonly { readonly href: string; readonly label: string }[];
}) {
  return (
    <section className={styles["hiring"]} aria-labelledby="hiring-answers">
      <div>
        <h2 id="hiring-answers">Hiring at {facts.employer}</h2>
        <dl className={styles["answers"]}>
          {answers.map((entry) => (
            <div key={entry.question}>
              <dt>{entry.question}</dt>
              <dd>{entry.answer}</dd>
            </div>
          ))}
        </dl>
        {facts.apply.careersUrl ? (
          <OutboundLink
            url={facts.apply.careersUrl}
            goPath={null}
            className={styles["careers"]}
          >
            {facts.employer} careers page ↗
          </OutboundLink>
        ) : null}
        {links.length ? (
          <nav className={styles["links"]} aria-label="Related pages">
            {links.map((link) => (
              <Link key={link.href} href={link.href}>
                {link.label} <span aria-hidden>→</span>
              </Link>
            ))}
          </nav>
        ) : null}
      </div>
      {towns.length ? (
        <nav className={styles["towns"]} aria-labelledby="hiring-towns">
          <h2 id="hiring-towns">{townsTitle}</h2>
          <ul>
            {towns.map((town) => (
              <li key={town.slug}>
                {town.employerTownPath ? (
                  <Link href={town.employerTownPath}>{town.label}</Link>
                ) : (
                  <span>{town.label}</span>
                )}
                <span>{town.count.toLocaleString("en-US")}</span>
              </li>
            ))}
          </ul>
        </nav>
      ) : null}
    </section>
  );
}

/** Openings grouped by the store or branch each listing names. */
export function OpeningsByStore({
  employer,
  breakdown,
}: {
  employer: string;
  breakdown: StoreBreakdown;
}) {
  const named = breakdown.stores.reduce(
    (sum, store) => sum + store.jobs.length,
    0,
  );
  return (
    <section className={styles["stores"]} aria-labelledby="openings-by-store">
      <h2 id="openings-by-store">Openings by store</h2>
      <p>
        {named.toLocaleString("en-US")}{" "}
        {named === 1 ? "opening names" : "openings name"} one of{" "}
        {breakdown.stores.length.toLocaleString("en-US")} {employer} locations
        in the listing title or application link.
        {breakdown.unassigned
          ? ` ${breakdown.unassigned.toLocaleString("en-US")} more name no store, such as office, warehouse and district roles.`
          : ""}
      </p>
      <ol className={styles["storeGrid"]}>
        {breakdown.stores.map((store) => (
          <li key={store.key}>
            <div className={styles["storeName"]}>
              <span>{store.label}</span>
              <span className={styles["storeMeta"]}>
                {store.town ? `${store.town} · ` : ""}
                {store.jobs.length.toLocaleString("en-US")}
              </span>
            </div>
            <ul className={styles["storeJobs"]}>
              {store.jobs.map((job) => (
                <li key={job.id}>
                  <Link href={job.detailPath}>{job.title}</Link>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ol>
    </section>
  );
}
