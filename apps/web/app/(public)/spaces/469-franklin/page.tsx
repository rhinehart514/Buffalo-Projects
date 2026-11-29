import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { cache } from "react";

import { loadSpaceRecordConnections } from "../spaceConnections";
import { SpacePublicView } from "../SpacePublicView";
import styles from "../SpaceRecord.module.css";

import { readPublishedBuffalo } from "@/composition/publicReads";
import {
  resolveEvidenceBackedSpacePlace,
  resolvePublicSpaceProjection,
} from "@/composition/publicSpaces";
import { OPEN_COHORT_INTEREST } from "@/incubator/openCohort";
import { publicPageMetadata, PUBLIC_SITE_URL } from "@/lib/publicPages";
import { cn } from "@/lib/utils";
import { LEGACY_469_SPACE_RECORD } from "@/spaces/publicIndex";
import { todayIso } from "@/time/buffaloDate";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const SITE_URL = PUBLIC_SITE_URL;
const OPERATOR_SITE = OPEN_COHORT_INTEREST.operatorSite;
const SPACE_SLUG = "469-franklin";
const DRAFT_DESCRIPTION =
  "Buffalo Projects is planning in-person cohorts at 469 Franklin: startup people and business leaders. Spaces is in beta.";

const DRAFT_SPACE_NAME = "469 Franklin";

// One read per request serves both the metadata and the page body.
const loadSpace = cache(() => resolvePublicSpaceProjection(SPACE_SLUG));

export async function generateMetadata(): Promise<Metadata> {
  const published = await loadSpace();
  if (published) {
    const title = `${published.displayName} | Buffalo Projects`;
    return publicPageMetadata({
      title: { absolute: title },
      description:
        published.authoredDescription ??
        "An operator-approved Space connected to local activity.",
      alternates: { canonical: `${SITE_URL}/spaces/${published.slug}` },
      robots: { index: true, follow: true },
    });
  }
  return publicPageMetadata({
    title: { absolute: "469 Franklin Space" },
    description: DRAFT_DESCRIPTION,
    alternates: { canonical: `${SITE_URL}/spaces/${SPACE_SLUG}` },
    robots: { index: false, follow: false },
  });
}

function fallbackEvents(placeId: string) {
  return readPublishedBuffalo(todayIso()).events.filter(
    (event) => event.placeId === placeId,
  );
}

function draftPage() {
  const place = resolveEvidenceBackedSpacePlace(
    LEGACY_469_SPACE_RECORD.placeId,
  );
  const events = place ? fallbackEvents(place.id) : [];
  return (
    <article className={cn(styles["recordPage"], "bp-system")}>
      <div className={styles["frame"]}>
        <nav className={styles["breadcrumb"]} aria-label="Breadcrumb">
          <Link href="/spaces">Spaces</Link>
          <span aria-hidden="true">/</span>
          <span>469 Franklin</span>
        </nav>
        <div className={styles["franklinOpening"]}>
          <header className={styles["header"]}>
            <p className={styles["status"]}>Spaces · Beta</p>
            <h1 className={styles["title"]}>{DRAFT_SPACE_NAME}</h1>
            <p className={styles["lede"]}>
              Buffalo Projects is planning in-person cohorts here: startup
              people and business leaders. Bring a bottleneck. No selling.
            </p>
            <p className={styles["preparationStatus"]}>
              Planned Buffalo Projects cohorts · In person
            </p>
            <nav className={styles["actions"]} aria-label="469 Franklin links">
              <a
                className={styles["primaryAction"]}
                href={OPERATOR_SITE}
                rel="noreferrer"
                target="_blank"
              >
                Visit 469 Franklin ↗
              </a>
              <Link
                className={styles["secondaryAction"]}
                href="/cohorts/interest"
              >
                Cohort interest
              </Link>
            </nav>
          </header>
          <figure className={styles["franklinImage"]}>
            <Image
              src="/places/469-franklin/building.webp"
              alt="Illustration of the building at 469 Franklin"
              width={1672}
              height={941}
              priority
              sizes="(max-width: 768px) 100vw, 60vw"
            />
            <figcaption>469 Franklin · Allentown, Buffalo</figcaption>
          </figure>
        </div>

        <section className={styles["section"]} aria-labelledby="franklin-place">
          <p className={styles["eyebrow"]}>At this address</p>
          <h2 id="franklin-place" className={styles["sectionHeading"]}>
            469 Franklin
          </h2>
          <p className={styles["sectionIntro"]}>
            469 Franklin controls what happens in the building. Its operator
            will publish what the Space offers and how to participate. For
            current access and activities, visit 469 Franklin’s own website.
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
              <dd>Planned Buffalo Projects cohorts · In person</dd>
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
            Check the operator’s website for current activities and ways to
            participate. Access, equipment, and availability will appear here
            when the operator publishes them.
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
            Cohort interest
          </h2>
          <div className={styles["activityGrid"]}>
            <div className={styles["activityBlock"]}>
              <p className={styles["eyebrow"]}>Buffalo Projects</p>
              <p className={styles["sectionIntro"]}>
                Buffalo Projects is planning in-person cohorts here, for startup
                people and business leaders. Bring a bottleneck. No selling.
              </p>
              <Link className={styles["textLink"]} href="/cohorts/interest">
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
            469 Franklin is the initial flagship Space for Buffalo Projects. The
            operator retains authority over access, capabilities, and
            participation. Spaces is in beta.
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
  const published = await loadSpace();
  if (published) {
    const connections = await loadSpaceRecordConnections(published);
    return <SpacePublicView space={published} connections={connections} />;
  }

  return draftPage();
}
