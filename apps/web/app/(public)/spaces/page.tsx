import type { Metadata } from "next";
import Link from "next/link";

import styles from "./Spaces.module.css";

import { getPublicSpacesIndex } from "@/spaces/publicIndex";

const SITE_URL = "https://buffaloprojects.com";
const DESCRIPTION =
  "Learn how independently operated Spaces can publish current access, work with Cohorts, and use Buffalo Projects technology without giving up control.";

export const metadata: Metadata = {
  title: { absolute: "Spaces in Buffalo | Buffalo Projects" },
  description: DESCRIPTION,
  alternates: { canonical: `${SITE_URL}/spaces` },
};

const principles = [
  {
    title: "A real Place",
    detail:
      "Every Space starts with an independently operated physical place. A venue does not become a Space because an Event happens there.",
  },
  {
    title: "An explicit role",
    detail:
      "The operator decides who can manage the Space and names what every contributor is responsible for providing.",
  },
  {
    title: "Current operating facts",
    detail:
      "Access, responsibilities, participation, and source evidence must stay current. A planned Space is never presented as active.",
  },
] as const;

export default function SpacesPage() {
  const spaces = getPublicSpacesIndex();
  const exampleSpace = spaces[0];

  return (
    <article className={`${styles["page"]} bp-system`}>
      <header className={`${styles["frame"]} ${styles["hero"]}`}>
        <p className={styles["eyebrow"]}>Spaces / Physical capability</p>
        <h1 className={styles["title"]}>Places that can make more possible.</h1>
        <p className={styles["lede"]}>
          A Space is a real place whose operator chooses what it can support,
          who can use it, and how. Buffalo Projects provides open tools for
          publishing current access and coordinating with Cohorts. The operator
          keeps control.
        </p>
        <nav
          className={styles["actions"]}
          aria-label="Explore Spaces and Events"
        >
          {exampleSpace ? (
            <Link
              className={styles["primaryAction"]}
              href={exampleSpace.links.detail}
            >
              Visit 469 Franklin
            </Link>
          ) : null}
          <Link className={styles["secondaryAction"]} href="/events">
            Browse all events
          </Link>
        </nav>
      </header>

      {exampleSpace ? (
        <section className={styles["section"]} aria-labelledby="first-space">
          <div className={styles["frame"]}>
            <div className={styles["featured"]}>
              <div className={styles["featureMain"]}>
                <p className={styles["status"]}>{exampleSpace.statusLabel}</p>
                <h2 id="first-space" className={styles["spaceName"]}>
                  {exampleSpace.displayName}
                </h2>
                <p className={styles["spaceSummary"]}>
                  {exampleSpace.technology.summary}{" "}
                  {exampleSpace.operator.organization.name} remains
                  independently owned and operated. This draft is not operator
                  approval or a promise that a working room will happen.
                </p>
                {exampleSpace.currentSessions.length === 0 ? (
                  <p className={styles["spaceSummary"]}>
                    There is no active Space or recurring schedule yet. The
                    first working room and its operating details still need to
                    be confirmed.
                  </p>
                ) : null}
                <Link
                  className={styles["spaceLink"]}
                  href={exampleSpace.links.detail}
                >
                  See the planned Space
                </Link>
              </div>

              <dl className={styles["featureMeta"]}>
                <div className={styles["fact"]}>
                  <dt>Status</dt>
                  <dd>{exampleSpace.statusLabel}</dd>
                </div>
                <div className={styles["fact"]}>
                  <dt>Place</dt>
                  <dd>{exampleSpace.place.address}</dd>
                </div>
                <div className={styles["fact"]}>
                  <dt>Operator</dt>
                  <dd>{exampleSpace.operator.organization.name}</dd>
                </div>
                <div className={styles["fact"]}>
                  <dt>Honest next step</dt>
                  <dd>
                    <Link
                      className={styles["textLink"]}
                      href={exampleSpace.links.interest}
                    >
                      Register interest
                    </Link>
                  </dd>
                </div>
              </dl>
            </div>
          </div>
        </section>
      ) : null}

      <section className={styles["section"]} aria-labelledby="space-model">
        <div className={styles["frame"]}>
          <p className={styles["eyebrow"]}>The designation</p>
          <h2 id="space-model" className={styles["sectionHeading"]}>
            A Space is more than an address.
          </h2>
          <p className={styles["sectionIntro"]}>
            Space status records who operates the place, who may manage its
            information, what it can currently support, and what someone can
            expect. Buffalo Projects can provide the software without becoming
            the operator.
          </p>
          <ul className={styles["principles"]}>
            {principles.map((principle) => (
              <li className={styles["principle"]} key={principle.title}>
                <h3>{principle.title}</h3>
                <p>{principle.detail}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className={styles["section"]} aria-labelledby="events-stay-open">
        <div className={styles["frame"]}>
          <p className={styles["eyebrow"]}>Events remain independent</p>
          <h2 id="events-stay-open" className={styles["sectionHeading"]}>
            Every qualifying Event gets the same treatment.
          </h2>
          <p className={styles["sectionIntro"]}>
            An Event does not need to happen at a Space to be included. Space
            status does not buy publication, ranking, participant data, or
            endorsement. Each organizer keeps its own registration and
            attendance decisions.
          </p>
          <div className={styles["actions"]}>
            <Link className={styles["secondaryAction"]} href="/events">
              Open the Events map
            </Link>
          </div>
        </div>
      </section>
    </article>
  );
}
