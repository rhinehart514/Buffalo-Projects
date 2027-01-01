import styles from "./EmployerHiring.module.css";

import { Link } from "@/components/common/Link";
import { OutboundLink } from "@/components/common/OutboundLink";
import { IndexAnswers } from "@/components/patterns/IndexPage";
import type { DaysListed } from "@/jobs/history/listingTenure";
import { HowLongListed } from "@/jobs/HowLongListed";
import { counted } from "@/lib/counted";
import {
  employerHiringFacts,
  hiringAnswers,
  storeBreakdown,
  type StoreBreakdown,
} from "@/queries/employerCareers";
import type { JobCollectionProjection } from "@/queries/jobCollections";

/** The answers name this many towns; only a longer list needs its own. */
const TOWNS_IN_ANSWER = 5;

/**
 * What a searcher asks about an employer, answered from its current listings:
 * who, where, pay, how to apply, which store, and how long postings stay up.
 * It stands on the employer's Organization page, or on its own jobs page when
 * it has no Organization that lists every opening.
 */
export function EmployerHiring({
  projection,
  daysListed = null,
}: {
  projection: JobCollectionProjection;
  /** How long its closed postings stayed listed; null hides it. */
  daysListed?: DaysListed | null;
}) {
  const facts = employerHiringFacts(projection);
  const stores = storeBreakdown(projection.data.jobs);
  const { employer, towns } = facts;
  return (
    <div className={styles["hiring"]}>
      <IndexAnswers
        title={`Hiring at ${employer}`}
        answers={hiringAnswers(facts)}
      >
        {facts.apply.careersUrl ? (
          <p className={styles["links"]}>
            <OutboundLink url={facts.apply.careersUrl} goPath={null}>
              {employer} careers page ↗
            </OutboundLink>
          </p>
        ) : null}
      </IndexAnswers>
      {towns.length > TOWNS_IN_ANSWER ? (
        <section className={styles["towns"]} aria-labelledby="openings-by-town">
          <h2 id="openings-by-town">Openings by town</h2>
          <ul>
            {towns.map((town) => (
              <li key={town.slug}>
                <span>{town.label}</span>
                <span>{town.count.toLocaleString("en-US")}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {stores ? (
        <OpeningsByStore employer={employer} breakdown={stores} />
      ) : null}
      {daysListed ? <HowLongListed daysListed={daysListed} /> : null}
    </div>
  );
}

/** Openings grouped by the store or branch each listing names. */
function OpeningsByStore({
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
    <details className={styles["stores"]}>
      <summary>Openings by store</summary>
      <p>
        {counted(named, "opening names", "openings name")} one of{" "}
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
    </details>
  );
}
