import type { Metadata } from "next";
import Link from "next/link";

import {
  loadSpaceRecordConnections,
  SpacePublicView,
} from "../SpacePublicView";
import styles from "../SpaceRecord.module.css";

import { readPublishedBuffalo } from "@/composition/publicReads";
import {
  resolveEvidenceBackedSpacePlace,
  resolvePublicSpaceProjection,
} from "@/composition/publicSpaces";
import { OPEN_COHORT_INTEREST } from "@/incubator/openCohort";

const SITE_URL = "https://buffaloprojects.com";
const OPERATOR_SITE = OPEN_COHORT_INTEREST.operatorSite;
const SPACE_SLUG = "469-franklin";
const DRAFT_DESCRIPTION =
  "469 Franklin is an independently operated place in Allentown. Its operator controls its own website and operations. Buffalo Projects carries a planning reference while that relationship remains unconfirmed.";

const DRAFT_SPACE_NAME = "469 Franklin";

export async function generateMetadata(): Promise<Metadata> {
  const published = await resolvePublicSpaceProjection(SPACE_SLUG);
  if (published) {
    const title = `${published.displayName} | Buffalo Projects`;
    return {
      title: { absolute: title },
      description:
        published.authoredDescription ??
        "An operator-approved Space connected to local activity.",
      alternates: { canonical: `${SITE_URL}/spaces/${published.slug}` },
      robots: { index: true, follow: true },
    };
  }
  return {
    title: { absolute: "469 Franklin Space" },
    description: DRAFT_DESCRIPTION,
    alternates: { canonical: `${SITE_URL}/spaces/${SPACE_SLUG}` },
    robots: { index: false, follow: false },
  };
}

function fallbackEvents(placeId: string) {
  return readPublishedBuffalo(
    new Date().toISOString().slice(0, 10),
  ).events.filter((event) => event.placeId === placeId);
}

function draftPage() {
  const place = resolveEvidenceBackedSpacePlace(OPEN_COHORT_INTEREST.place);
  const events = place ? fallbackEvents(place.id) : [];
  return (
    <article className={`${styles["recordPage"]} bp-system`}>
      <div className={styles["frame"]}>
        <header className={styles["header"]}>
          <p className={styles["status"]}>Planning connection</p>
          <h1 className={styles["title"]}>{DRAFT_SPACE_NAME}</h1>
          <p className={styles["lede"]}>{DRAFT_DESCRIPTION}</p>
          <nav className={styles["actions"]} aria-label="469 Franklin links">
            <a
              className={styles["primaryAction"]}
              href={OPERATOR_SITE}
              rel="noreferrer"
              target="_blank"
            >
              Visit 469 Franklin ↗
            </a>
            <Link className={styles["secondaryAction"]} href="/open-cohort">
              Working-room interest
            </Link>
          </nav>
        </header>

        <section className={styles["section"]} aria-labelledby="franklin-place">
          <p className={styles["eyebrow"]}>At this address</p>
          <h2 id="franklin-place" className={styles["sectionHeading"]}>
            469 Franklin
          </h2>
          <p className={styles["sectionIntro"]}>
            469 Franklin controls what happens in the building. Buffalo Projects
            can point people toward it and offer its own working-room interest
            path, but it does not set the place&apos;s access or schedule.
          </p>
          <dl className={styles["facts"]}>
            <div className={styles["fact"]}>
              <dt>Place</dt>
              <dd>{place?.address ?? OPEN_COHORT_INTEREST.place}</dd>
            </div>
            <div className={styles["fact"]}>
              <dt>Operator</dt>
              <dd>{OPEN_COHORT_INTEREST.place}</dd>
            </div>
            <div className={styles["fact"]}>
              <dt>Record</dt>
              <dd>Planning reference · not an active Space</dd>
            </div>
            <div className={styles["fact"]}>
              <dt>Operator site</dt>
              <dd>
                <a
                  className={styles["factLink"]}
                  href={OPERATOR_SITE}
                  target="_blank"
                  rel="noreferrer"
                >
                  469franklin.com ↗
                </a>
              </dd>
            </div>
          </dl>
        </section>

        <section
          className={styles["section"]}
          aria-labelledby="franklin-operator"
        >
          <p className={styles["eyebrow"]}>Operator&apos;s own site</p>
          <h2 id="franklin-operator" className={styles["sectionHeading"]}>
            Visit the operator&apos;s website
          </h2>
          <p className={styles["sectionIntro"]}>
            The operator&apos;s site is the place to check its rooms, calendar,
            desk access, and any current way to participate. Those details can
            change without this planning reference becoming an active Space.
          </p>
          <a
            className={styles["textLink"]}
            href={OPERATOR_SITE}
            target="_blank"
            rel="noreferrer"
          >
            Open the 469 Franklin site ↗
          </a>
        </section>

        <section
          className={styles["section"]}
          aria-labelledby="franklin-connections"
        >
          <p className={styles["eyebrow"]}>Connected paths</p>
          <h2 id="franklin-connections" className={styles["sectionHeading"]}>
            Working-room interest
          </h2>
          <div className={styles["activityGrid"]}>
            <div className={styles["activityBlock"]}>
              <p className={styles["eyebrow"]}>Buffalo Projects</p>
              <p className={styles["sectionIntro"]}>
                Share interest in a possible Buffalo Projects working room. It
                does not reserve a place or create membership.
              </p>
              <Link className={styles["textLink"]} href="/open-cohort">
                Register interest
              </Link>
            </div>
            <div className={styles["activityBlock"]} data-kind="operator">
              <p className={styles["eyebrow"]}>Events</p>
              <h3 className={styles["blockHeading"]}>Events at this address</h3>
              {events.length > 0 ? (
                <ul className={styles["eventList"]}>
                  {events.map((event) => (
                    <li className={styles["eventRow"]} key={event.id}>
                      <Link
                        className={styles["eventName"]}
                        href={event.detailPath}
                      >
                        {event.name}
                      </Link>
                      <span className={styles["eventMeta"]}>
                        {event.upcomingDate ?? event.dateOrCadence} ·{" "}
                        {event.host}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className={styles["sectionIntro"]}>
                  No current Event is linked to this Place. Browse source-backed
                  activity across Buffalo.
                </p>
              )}
              <Link className={styles["textLink"]} href="/events">
                Browse all Events
              </Link>
            </div>
          </div>
        </section>

        <footer className={styles["footer"]}>
          <p>
            This page is a Buffalo Projects planning reference. 469 Franklin
            retains authority over its site, operations, access, capabilities,
            and participation.
          </p>
          <Link className={styles["textLink"]} href="/spaces">
            All Spaces
          </Link>
        </footer>
      </div>
    </article>
  );
}

export default async function FranklinSpacePage() {
  const published = await resolvePublicSpaceProjection(SPACE_SLUG);
  if (published) {
    const connections = await loadSpaceRecordConnections(published);
    return <SpacePublicView space={published} connections={connections} />;
  }

  return draftPage();
}
