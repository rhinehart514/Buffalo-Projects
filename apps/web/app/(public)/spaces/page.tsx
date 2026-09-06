import type { Metadata } from "next";
import Link from "next/link";

import styles from "./Spaces.module.css";

import { listPublicSpaceProjections } from "@/composition/publicSpaces";
import { OPEN_COHORT_INTEREST } from "@/incubator/openCohort";

const SITE_URL = "https://buffaloprojects.com";
const OPERATOR_SITE = OPEN_COHORT_INTEREST.operatorSite;
const DESCRIPTION =
  "Browse operator-published Spaces in Buffalo and Western New York, with the capabilities, access, and participation routes each place chooses to share.";

export const metadata: Metadata = {
  title: { absolute: "Spaces in Buffalo | Buffalo Projects" },
  description: DESCRIPTION,
  alternates: { canonical: `${SITE_URL}/spaces` },
};

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";

export default async function SpacesPage() {
  const spaces = await listPublicSpaceProjections();

  return (
    <article className={`${styles["page"]} bp-system`}>
      <header className={`${styles["frame"]} ${styles["hero"]}`}>
        <h1 className={styles["title"]}>Spaces in Buffalo</h1>
        <p className={styles["lede"]}>
          Find a place for what you want to do. Explore what each Space offers
          and how to get involved.
        </p>
      </header>

      <section className={styles["section"]} aria-labelledby="current-spaces">
        <div className={styles["frame"]}>
          <h2
            id="current-spaces"
            className={spaces.length > 0 ? "sr-only" : styles["sectionHeading"]}
          >
            {spaces.length > 0
              ? "Find a place to get involved."
              : "No active Spaces are published yet."}
          </h2>
          {spaces.length === 0 ? (
            <p className={styles["sectionIntro"]}>
              Each operator chooses when to publish their Space. In the
              meantime, explore current events or the plans for 469 Franklin
              below.
            </p>
          ) : null}
          {spaces.length > 0 ? (
            <ul className={styles["activeSpaces"]}>
              {spaces.map((space) => (
                <li className={styles["activeSpace"]} key={space.id}>
                  <div>
                    <h3>{space.displayName}</h3>
                    <p>
                      {space.authoredDescription ??
                        space.publicAccessSummary ??
                        "See what you can do here and how to visit."}
                    </p>
                    <p className={styles["spaceMeta"]}>
                      {space.place.label} ·{" "}
                      {space.operatorOrganizations
                        .map((operator) => operator.name)
                        .join(", ")}
                    </p>
                  </div>
                  <Link
                    className={styles["spaceLink"]}
                    href={space.links.detail}
                  >
                    Explore {space.displayName} →
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <Link className={styles["textLink"]} href="/events">
              Browse current Events
            </Link>
          )}
        </div>
      </section>

      {spaces.length === 0 ? (
        <section className={styles["section"]} aria-labelledby="planned-space">
          <div className={`${styles["frame"]} ${styles["planned"]}`}>
            <p className={styles["eyebrow"]}>One planned connection</p>
            <h2 id="planned-space" className={styles["sectionHeading"]}>
              469 Franklin
            </h2>
            <p className={styles["sectionIntro"]}>
              469 Franklin controls its own website and operations. Buffalo
              Projects keeps a planning reference for a possible working-room
              connection; the record is not an active Space.
            </p>
            <div className={styles["plannedActions"]}>
              <Link className={styles["spaceLink"]} href="/spaces/469-franklin">
                Open the planning reference
              </Link>
              <a
                className={styles["textLink"]}
                href={OPERATOR_SITE}
                target="_blank"
                rel="noreferrer"
              >
                Visit 469 Franklin ↗
              </a>
            </div>
          </div>
        </section>
      ) : null}
    </article>
  );
}
