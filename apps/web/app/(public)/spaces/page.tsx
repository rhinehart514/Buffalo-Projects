import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";

import { spaceIndexPage } from "./publicPages";
import { SpaceDirectory } from "./SpaceDirectory";
import styles from "./Spaces.module.css";

import { listPublicSpaceProjections } from "@/composition/publicSpaces";
import { OPEN_COHORT_INTEREST } from "@/incubator/openCohort";
import { collectionPageJsonLd, serializeJsonLd } from "@/lib/jsonLd";
import { publicPageMetadata, PUBLIC_SITE_URL } from "@/lib/publicPages";

const SITE_URL = PUBLIC_SITE_URL;
const OPERATOR_SITE = OPEN_COHORT_INTEREST.operatorSite;
const DESCRIPTION =
  "Browse operator-published Spaces in Buffalo and Western New York, with the capabilities, access, and participation routes each place chooses to share.";

export const metadata: Metadata = publicPageMetadata({
  title: { absolute: "Spaces in Buffalo | Buffalo Projects" },
  description: DESCRIPTION,
  path: spaceIndexPage.path,
});

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";

export default async function SpacesPage() {
  const spaces = await listPublicSpaceProjections();
  const structuredData = collectionPageJsonLd({
    url: `${SITE_URL}/spaces`,
    name: "Spaces in Buffalo",
    description: DESCRIPTION,
    entries: spaces.map((space) => ({
      name: space.displayName,
      url: space.links.detail,
    })),
  });

  return (
    <article className={`${styles["page"]} bp-system`}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(structuredData) }}
      />
      <header className={`${styles["frame"]} ${styles["hero"]}`}>
        <p className={styles["eyebrow"]}>Spaces · Beta</p>
        <h1 className={styles["title"]}>Spaces in Buffalo</h1>
        <p className={styles["lede"]}>
          Register a place you operate. Spaces is in beta, starting with Buffalo
          Projects’ planned in-person cohorts at 469 Franklin.
        </p>
        <nav
          className={styles["audienceLinks"]}
          aria-label="Choose a Space path"
        >
          <a href={spaces.length ? "#current-spaces" : "#planned-space"}>
            Find a place <span aria-hidden="true">↓</span>
          </a>
          <Link href="/manage/cohorts">
            Bring a group <span aria-hidden="true">→</span>
          </Link>
          <Link href="/spaces/register">
            Register your space <span aria-hidden="true">→</span>
          </Link>
        </nav>
      </header>

      {spaces.length > 0 ? (
        <section className={styles["section"]} aria-labelledby="current-spaces">
          <div className={styles["frame"]}>
            <h2 id="current-spaces" className="sr-only">
              Spaces
            </h2>
            <SpaceDirectory spaces={spaces} />
          </div>
        </section>
      ) : null}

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
              <p className={styles["eyebrow"]}>469 Franklin · Spaces beta</p>
              <h2 id="planned-space" className={styles["sectionHeading"]}>
                469 Franklin
              </h2>
              <p className={styles["sectionIntro"]}>
                Buffalo Projects is planning in-person cohorts here: for startup
                people and business leaders. Bring a bottleneck. No selling.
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
