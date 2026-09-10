import type { CohortGroup } from "@buffalo/schema";
import type { Metadata } from "next";
import Link from "next/link";

import { CohortInterestForm } from "../../_components/CohortInterestForm";

import styles from "./CohortSignup.module.css";

import { isCohortInterestEnabled } from "@/incubator/interestAvailability";

export const metadata: Metadata = {
  title: { absolute: "Register interest in Cohorts | Buffalo Projects" },
  description:
    "Buffalo Projects cohorts start October 13, 2026 at 469 Franklin. Open houses begin in late September; dates and times to be announced.",
  alternates: { canonical: "/cohorts/interest" },
};

export default async function CohortSignupPage({
  searchParams,
}: {
  searchParams: Promise<{ group?: string }>;
}) {
  const { group } = await searchParams;
  const groups: CohortGroup[] =
    group === "startup" || group === "business" ? [group] : [];
  const enabled = isCohortInterestEnabled();
  return (
    <article className={`bp-system ${styles["page"]}`}>
      <Link href="/?cohorts" className={styles["back"]}>
        Back to cohorts
      </Link>
      <header className={styles["header"]}>
        <h1 className={styles["title"]}>Find your people.</h1>
        <div className={styles["intro"]}>
          <p>
            Our first in-person cohorts at{" "}
            <Link href="/spaces/469-franklin">469 Franklin</Link>, starting{" "}
            <time dateTime="2026-10-13">October 13, 2026</time>. Bring a
            challenge to work through together. Groups form around interests and
            availability; more than one group can form for each audience. No
            selling.
          </p>
          <p>
            Open houses begin in late September. Come use the space and meet the
            people building here. Dates and times to be announced. We’ll email
            confirmed registrants on September 29 with details for October 13.
          </p>
        </div>
      </header>
      <section aria-label="Register cohort interest" className={styles["form"]}>
        {enabled ? (
          <CohortInterestForm key={group ?? "all"} cohortGroups={groups} />
        ) : (
          <p role="status">
            We’re not accepting new signups right now. Please check back later.
          </p>
        )}
      </section>
    </article>
  );
}
