import type { CohortGroup } from "@buffalo/schema";
import type { Metadata } from "next";
import Link from "next/link";

import styles from "./CohortSignup.module.css";

import { FormPage } from "@/components/patterns/FormPage";
import { NextNightDate } from "@/components/public/cohort/NextNightDate";
import { isCohortInterestEnabled } from "@/incubator/interestAvailability";
import { publicPageMetadata } from "@/lib/publicPages";
import { cn } from "@/lib/utils";
import { CohortInterestForm } from "@/map/CohortInterestForm";

export const metadata: Metadata = publicPageMetadata({
  title: { absolute: "Register interest in Cohorts | Buffalo Projects" },
  description:
    "Buffalo Projects cohorts meet every Tuesday, 6–9 pm, at 469 Franklin. Free; just come. Register interest for updates.",
  alternates: { canonical: "/cohorts/interest" },
});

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
    <FormPage variant="band" align="top" maxWidth={720}>
      <article className={cn("bp-system", styles["page"])}>
        <Link href="/?cohorts" className={styles["back"]}>
          Back to cohorts
        </Link>
        <header className={styles["header"]}>
          <h1 className={styles["title"]}>Find your people.</h1>
          <div className={styles["intro"]}>
            <p>
              In-person cohorts every Tuesday, 6–9 pm, at{" "}
              <Link href="/spaces/469-franklin">469 Franklin</Link>. Bring a
              challenge to work through together. Groups form around interests
              and availability; more than one group can form for each audience.
              No selling.
            </p>
            <p>
              Free; just come.
              <NextNightDate /> Register interest to hear about new groups.
            </p>
          </div>
        </header>
        <section aria-label="Register cohort interest">
          {enabled ? (
            <CohortInterestForm key={group ?? "all"} cohortGroups={groups} />
          ) : (
            <p role="status">
              We’re not accepting new signups right now. Please check back
              later.
            </p>
          )}
        </section>
      </article>
    </FormPage>
  );
}
