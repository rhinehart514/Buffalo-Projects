import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";

import styles from "../../spaces/Spaces.module.css";

import { getPublicCohortProjection } from "@/cohorts/capabilities";
import { createFirestoreCohortRepository } from "@/cohorts/repository";

const SITE_URL = "https://buffaloprojects.com";

export const dynamic = "force-dynamic";
export const revalidate = 0;

interface Params {
  params: Promise<{ slug: string }>;
}

const getSummary = cache(async (slug: string) => {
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
});

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  const summary = await getSummary(slug);
  if (!summary) {
    return {
      title: "Cohort unavailable — Buffalo Projects",
      robots: { index: false, follow: false },
    };
  }
  return {
    title: `${summary.name} — Buffalo Projects`,
    description:
      summary.purpose ??
      "A Cohort that has chosen to publish a summary through Buffalo Projects.",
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
        <p className={styles["eyebrow"]}>Public Cohort summary</p>
        <p className={styles["status"]}>{summary.lifecycle}</p>
        <h1 className={styles["detailTitle"]}>{summary.name}</h1>
        <p className={styles["lede"]}>
          {summary.purpose ??
            "A group that has chosen to continue around a shared reason, rhythm, or responsibility."}
        </p>
      </header>

      <section className={styles["section"]} aria-labelledby="cohort-context">
        <div className={styles["frame"]}>
          <p className={styles["eyebrow"]}>Shared by this Cohort</p>
          <h2 id="cohort-context" className={styles["sectionHeading"]}>
            Only this summary is public
          </h2>
          <p className={styles["sectionIntro"]}>
            Participation, invitations, meetings, and working context remain
            visible only to people with access.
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
          <p className={styles["eyebrow"]}>Privacy</p>
          <h2 id="cohort-boundary" className={styles["sectionHeading"]}>
            What stays private
          </h2>
          <p className={styles["sectionIntro"]}>
            A Cohort is not a public roster or a Project. It can ask to use an
            independently operated Space when its participants and the Space
            operator agree.
          </p>
        </div>
      </section>
    </article>
  );
}
