import type { Metadata } from "next";
import Image from "next/image";

import { spaceIndexPage } from "./publicPages";
import { RegisterSpaceSheet } from "./register/screen";
import { SpaceDirectory, type SpaceDirectoryItem } from "./SpaceDirectory";
import styles from "./Spaces.module.css";

import { Link } from "@/components/common/Link";
import { IndexPage } from "@/components/patterns/IndexPage";
import { listPublicSpaceProjections } from "@/composition/publicSpaces";
import { OPEN_COHORT_INTEREST } from "@/incubator/openCohort";
import { collectionPageJsonLd } from "@/lib/jsonLd";
import { publicPageMetadata, PUBLIC_SITE_URL } from "@/lib/publicPages";
import type { PublicSpaceProjection } from "@/spaces/projections";

const SITE_URL = PUBLIC_SITE_URL;
const OPERATOR_SITE = OPEN_COHORT_INTEREST.operatorSite;
const DESCRIPTION =
  "Browse operator-published Spaces in Buffalo and Western New York, with the capabilities, access, and participation routes each place chooses to share.";

/** Only what a directory row shows crosses to the client. */
function directoryItem(space: PublicSpaceProjection): SpaceDirectoryItem {
  return {
    id: space.id,
    displayName: space.displayName,
    place: space.place,
    links: space.links,
    authoredDescription: space.authoredDescription,
    publicAccessSummary: space.publicAccessSummary,
    publicCapabilities: space.publicCapabilities,
    cohortRequests: space.cohortRequests,
  };
}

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
    <IndexPage
      crumbs={[{ label: "Buffalo Projects", href: "/" }]}
      title="Spaces in Buffalo"
      summary="Register a place you operate. Spaces is in beta, starting with Buffalo Projects’ planned in-person cohorts at 469 Franklin."
      actions={
        <nav
          aria-label="Choose a Space path"
          className="flex flex-wrap gap-x-5"
        >
          <a href={spaces.length ? "#current-spaces" : "#planned-space"}>
            Find a place <span aria-hidden="true">↓</span>
          </a>
          <RegisterSpaceSheet />
        </nav>
      }
      structuredData={structuredData}
    >
      {spaces.length > 0 ? (
        <section aria-labelledby="current-spaces">
          <h2 id="current-spaces" className="sr-only">
            Spaces
          </h2>
          <SpaceDirectory spaces={spaces.map(directoryItem)} />
        </section>
      ) : null}

      {!spaces.some((space) => space.slug === "469-franklin") ? (
        <section aria-labelledby="planned-space">
          <div className={styles["planned"]}>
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
    </IndexPage>
  );
}
