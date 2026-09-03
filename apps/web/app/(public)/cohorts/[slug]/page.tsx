import type { Metadata } from "next";
import { notFound } from "next/navigation";

import styles from "../../spaces/Spaces.module.css";

import { getPublicCohortProjection } from "@/cohorts/capabilities";
import { createFirestoreCohortRepository } from "@/cohorts/repository";

const SITE_URL = "https://buffaloprojects.com";

export const dynamic = "force-dynamic";
export const revalidate = 0;

interface Params {
  params: Promise<{ slug: string }>;
}

async function getSummary(slug: string) {
  let decodedSlug: string;
  try {
    decodedSlug = decodeURIComponent(slug);
  } catch {
    return null;
  }
  return getPublicCohortProjection(
    createFirestoreCohortRepository(),
    decodedSlug,
  );
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  const summary = await getSummary(slug);
  if (!summary) {
    return { title: "Cohort unavailable — Buffalo Projects" };
  }
  return {
    title: `${summary.name} — Buffalo Projects`,
    description:
      summary.purpose ??
      "An intentional continuing Cohort connected through Buffalo Projects.",
    alternates: { canonical: `${SITE_URL}/cohorts/${summary.slug ?? slug}` },
  };
}

/**
 * Public Cohort pages are summaries only. Roster, contact, grant, invitation,
 * revision, and meeting-link data never crosses into this route.
 */
export default async function PublicCohortPage({ params }: Params) {
  const { slug } = await params;
  const summary = await getSummary(slug);
  if (!summary) {
    notFound();
  }

  return (
    <article className={`${styles["page"]} bp-system`}>
      <header className={`${styles["frame"]} ${styles["hero"]}`}>
        <p className={styles["eyebrow"]}>Cohort / continuing together</p>
        <p className={styles["status"]}>{summary.lifecycle}</p>
        <h1 className={styles["detailTitle"]}>{summary.name}</h1>
        <p className={styles["lede"]}>
          {summary.purpose ??
            "A group that has chosen to continue around a shared reason, rhythm, or responsibility."}
        </p>
      </header>

      <section className={styles["section"]} aria-labelledby="cohort-context">
        <div className={styles["frame"]}>
          <p className={styles["eyebrow"]}>What is public</p>
          <h2 id="cohort-context" className={styles["sectionHeading"]}>
            A signal that this group chose to keep going.
          </h2>
          <p className={styles["sectionIntro"]}>
            This page is an authored summary. Participation, invitations,
            private meetings, and the group&apos;s working context stay with the
            people who have been granted access.
          </p>
          <dl className={styles["featureMeta"]}>
            <div className={styles["fact"]}>
              <dt>Cadence</dt>
              <dd>{summary.cadence ?? "Set by the Cohort"}</dd>
            </div>
            <div className={styles["fact"]}>
              <dt>Current state</dt>
              <dd>{summary.lifecycle}</dd>
            </div>
            <div className={styles["fact"]}>
              <dt>Next meeting</dt>
              <dd>
                {summary.nextMeeting
                  ? new Date(summary.nextMeeting.startsAt).toLocaleString()
                  : "Not published"}
              </dd>
            </div>
          </dl>
        </div>
      </section>

      <section className={styles["section"]} aria-labelledby="cohort-boundary">
        <div className={styles["frame"]}>
          <p className={styles["eyebrow"]}>The boundary</p>
          <h2 id="cohort-boundary" className={styles["sectionHeading"]}>
            Public enough to orient. Private enough to trust.
          </h2>
          <p className={styles["sectionIntro"]}>
            A Cohort is not a public roster or a new Project. It is a private
            continuation record that may choose to work with an independently
            operated Space when the people and operators agree.
          </p>
        </div>
      </section>
    </article>
  );
}
