import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";

import styles from "../Spaces.module.css";

import { resolvePublicSpaceProjection } from "@/composition/publicSpaces";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";

const SITE_URL = "https://buffaloprojects.com";

interface Params {
  params: Promise<{ slug: string }>;
}

const loadSpace = cache((slug: string) => resolvePublicSpaceProjection(slug));

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  const space = await loadSpace(slug);
  if (!space) {
    return {
      title: "Space not found | Buffalo Projects",
      robots: { index: false, follow: false },
    };
  }
  return {
    title: { absolute: `${space.displayName} | Buffalo Projects` },
    description:
      space.authoredDescription ??
      `${space.displayName} is an active Space in the Buffalo Projects network.`,
    alternates: { canonical: `${SITE_URL}/spaces/${space.slug}` },
  };
}

/** Public route for operator-approved active Spaces. */
export default async function PublicSpacePage({ params }: Params) {
  const { slug } = await params;
  const space = await loadSpace(slug);
  if (!space) {
    notFound();
  }

  const description =
    space.authoredDescription ??
    "An operator-approved Space connected to Buffalo Projects technology and local activity.";
  const placeLabel = space.place.address
    ? `${space.place.label}, ${space.place.address}`
    : space.place.label;

  return (
    <article className={`${styles["page"]} bp-system`}>
      <header className={`${styles["frame"]} ${styles["hero"]}`}>
        <p className={styles["status"]}>Active Space</p>
        <h1 className={styles["detailTitle"]}>{space.displayName}</h1>
        <p className={styles["lede"]}>{description}</p>
        <nav className={styles["actions"]} aria-label="Space links">
          {space.canonicalWebsite ? (
            <a
              className={styles["primaryAction"]}
              href={space.canonicalWebsite}
              rel="noreferrer"
              target="_blank"
            >
              Visit the operator
            </a>
          ) : null}
          {space.links.request ? (
            <Link
              className={styles["secondaryAction"]}
              href={space.links.request}
            >
              Ask to use this Space
            </Link>
          ) : null}
        </nav>
      </header>

      <section className={styles["section"]} aria-labelledby="facts">
        <div className={styles["frame"]}>
          <p className={styles["eyebrow"]}>Operator-approved facts</p>
          <h2 id="facts" className={styles["sectionHeading"]}>
            Space details
          </h2>
          <dl className={styles["featureMeta"]}>
            <div className={styles["fact"]}>
              <dt>Place</dt>
              <dd>{placeLabel}</dd>
            </div>
            <div className={styles["fact"]}>
              <dt>Operator</dt>
              <dd>
                {space.operatorOrganizations
                  .map((organization) => organization.name)
                  .join(", ")}
              </dd>
            </div>
            <div className={styles["fact"]}>
              <dt>Access</dt>
              <dd>
                {space.publicAccessSummary ??
                  "Access details are available from the operator."}
              </dd>
            </div>
            <div className={styles["fact"]}>
              <dt>Cohort requests</dt>
              <dd>{space.cohortRequests}</dd>
            </div>
          </dl>
        </div>
      </section>

      {space.publicCapabilities.length > 0 ? (
        <section className={styles["section"]} aria-labelledby="capabilities">
          <div className={styles["frame"]}>
            <p className={styles["eyebrow"]}>Available capabilities</p>
            <h2 id="capabilities" className={styles["sectionHeading"]}>
              What is available here
            </h2>
            <ul className={styles["capabilities"]}>
              {space.publicCapabilities.map((capability) => (
                <li className={styles["capability"]} key={capability.id}>
                  <h3>{capability.name}</h3>
                  <p>{capability.description}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>
      ) : null}

      {space.publicAvailability ? (
        <section className={styles["section"]} aria-labelledby="availability">
          <div className={styles["frame"]}>
            <p className={styles["eyebrow"]}>Availability</p>
            <h2 id="availability" className={styles["sectionHeading"]}>
              Published availability
            </h2>
            <p className={styles["sectionIntro"]}>
              {space.publicAvailability.summary}
              {space.publicAvailability.timezone
                ? ` Times are shown in ${space.publicAvailability.timezone}.`
                : ""}
            </p>
          </div>
        </section>
      ) : null}

      <section className={styles["section"]} aria-labelledby="sources">
        <div className={styles["frame"]}>
          <p className={styles["eyebrow"]}>Sources and corrections</p>
          <h2 id="sources" className={styles["sectionHeading"]}>
            Check details with the operator
          </h2>
          <p className={styles["sectionIntro"]}>
            Buffalo Projects maintains this public reference. The operator
            controls access, rules, and availability.
          </p>
          {space.links.correction ? (
            <a className={styles["textLink"]} href={space.links.correction}>
              Suggest a correction
            </a>
          ) : null}
        </div>
      </section>
    </article>
  );
}
