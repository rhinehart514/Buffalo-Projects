import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";

import styles from "../../spaces/Spaces.module.css";

import { getPublicCohortProjection } from "@/cohorts/capabilities";
import { JoinCohort } from "@/cohorts/JoinCohort";
import { createFirestoreCohortRepository } from "@/cohorts/repository";
import { listPublishedCohortSessions } from "@/composition/publicCohortSessions";
import { serializeJsonLd } from "@/lib/jsonLd";
import { publicPageMetadata, PUBLIC_SITE_URL } from "@/lib/publicPages";
import { SITE_SHARE_IMAGE } from "@/lib/shareImage";

const SITE_URL = PUBLIC_SITE_URL;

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
    return publicPageMetadata({
      title: "Cohort unavailable",
      robots: { index: false, follow: false },
    });
  }
  const title = `${summary.name} | Buffalo Projects`;
  const description =
    summary.purpose ??
    "A public cohort for people building projects together through Buffalo Projects.";
  const url = `${SITE_URL}/cohorts/${summary.slug ?? slug}`;
  return publicPageMetadata({
    title: { absolute: title },
    description,
    alternates: { canonical: url },
    robots: { index: true, follow: true },
    openGraph: {
      images: [SITE_SHARE_IMAGE],
      title,
      description,
      url,
      siteName: "Buffalo Projects",
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [SITE_SHARE_IMAGE.url],
    },
  });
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

  const sessions = (await listPublishedCohortSessions()).filter(
    (event) => event.sourceId === `cohort:${summary.id}`,
  );
  return (
    <article className={`${styles["page"]} bp-system`}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: serializeJsonLd({
            "@context": "https://schema.org",
            "@type": "WebPage",
            "@id": `${SITE_URL}/cohorts/${summary.slug ?? slug}#webpage`,
            url: `${SITE_URL}/cohorts/${summary.slug ?? slug}`,
            name: summary.name,
            description: summary.purpose ?? undefined,
            isPartOf: { "@id": `${SITE_URL}/#website` },
            inLanguage: "en-US",
          }),
        }}
      />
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
            How the group works
          </h2>
          <p className={styles["sectionIntro"]}>
            Return to the group with current work, a useful question, or a next
            step. Working conversations stay inside the cohort.
          </p>
          {sessions.map((session) => (
            <section
              className="my-8"
              key={session.id}
              id={session.detailPath.split("#")[1]}
            >
              <h2 className="text-2xl font-semibold">{session.name}</h2>
              <p className="mt-3">
                {session.dateOrCadence} · {session.venue}
              </p>
              <p className="mt-3">{session.audience}</p>
              <a
                className="mt-4 inline-block underline underline-offset-4"
                href={session.sourceUrl}
              >
                Register for this session
              </a>
            </section>
          ))}
          <JoinCohort cohortId={summary.id} slug={summary.slug ?? slug} />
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
                  ? new Date(summary.nextMeeting.startsAt).toLocaleString(
                      "en-US",
                      {
                        timeZone: "America/New_York",
                        dateStyle: "medium",
                        timeStyle: "short",
                      },
                    ) + " Eastern"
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
            You choose what to share. Joining does not publish your profile or
            open your projects. Hosts publish session announcements separately.
          </p>
        </div>
      </section>
    </article>
  );
}
