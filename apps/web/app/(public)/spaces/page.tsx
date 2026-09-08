import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";

import { SpaceDirectory } from "./SpaceDirectory";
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
        <p className={styles["eyebrow"]}>Places to work, make, and meet</p>
        <h1 className={styles["title"]}>Spaces in Buffalo</h1>
        <p className={styles["lede"]}>
          Find a place for what you want to do. Explore what each Space offers
          and how to get involved.
        </p>
        <nav
          className={styles["audienceLinks"]}
          aria-label="Choose a Space path"
        >
          <a href="#current-spaces">
            Find a place <span aria-hidden="true">↓</span>
          </a>
          <Link href="/manage/cohorts">
            Bring a group <span aria-hidden="true">→</span>
          </Link>
          <Link href="/manage">
            Manage a Space <span aria-hidden="true">→</span>
          </Link>
        </nav>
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
              meantime, explore current events or our first flagship Space, 469
              Franklin, below.
            </p>
          ) : null}
          {spaces.length > 0 ? (
            <SpaceDirectory spaces={spaces} />
          ) : (
            <Link className={styles["textLink"]} href="/events">
              Browse current Events
            </Link>
          )}
        </div>
      </section>

      {!spaces.some((space) => space.slug === "469-franklin") ? (
        <section className={styles["section"]} aria-labelledby="planned-space">
          <div className={`${styles["frame"]} ${styles["planned"]}`}>
            <div className={styles["plannedImage"]}>
              <Image
                src="/places/469-franklin/building.webp"
                alt="Illustration of the building at 469 Franklin"
                width={1672}
                height={941}
                sizes="(max-width: 768px) 100vw, 55vw"
              />
            </div>
            <div className={styles["plannedCopy"]}>
              <p className={styles["eyebrow"]}>
                Our first flagship Space · In preparation
              </p>
              <h2 id="planned-space" className={styles["sectionHeading"]}>
                469 Franklin
              </h2>
              <p className={styles["sectionIntro"]}>
                469 Franklin will be the first flagship Space on Buffalo
                Projects. Its operator keeps control of access and activities.
                Explore 469 Franklin while its Space details are being prepared.
              </p>
              <div className={styles["plannedActions"]}>
                <Link
                  className={styles["spaceLink"]}
                  href="/spaces/469-franklin"
                >
                  Explore 469 Franklin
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
          </div>
        </section>
      ) : null}
    </article>
  );
}
