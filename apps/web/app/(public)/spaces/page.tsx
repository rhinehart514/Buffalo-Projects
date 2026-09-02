import type { Metadata } from "next";
import Link from "next/link";

import styles from "./Spaces.module.css";

import { getPublicSpacesIndex } from "@/spaces/publicIndex";

const SITE_URL = "https://buffaloprojects.com";
const DESCRIPTION =
  "Learn about Spaces and the planned first Space at 469 Franklin, where Buffalo Projects intends to make its technology available in person.";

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
      "Buffalo Projects names the technology, working format, facilitation, or follow-through it is responsible for providing.",
  },
  {
    title: "Current operating facts",
    detail:
      "Access, responsibilities, participation, and source evidence must stay current. A planned Space is never presented as active.",
  },
] as const;

export default function SpacesPage() {
  const spaces = getPublicSpacesIndex();
  const flagship = spaces.find((space) => space.flagship) ?? spaces[0];

  return (
    <article className={`${styles["page"]} bp-system`}>
      <header className={`${styles["frame"]} ${styles["hero"]}`}>
        <p className={styles["eyebrow"]}>Spaces / Physical capability</p>
        <h1 className={styles["title"]}>
          Places to build with Buffalo Projects.
        </h1>
        <p className={styles["lede"]}>
          Events are things people can attend. Spaces are places where people
          can build with Buffalo Projects technology. They are deliberately few,
          independently operated, and earned through a real continuing role.
        </p>
        <nav
          className={styles["actions"]}
          aria-label="Explore Spaces and Events"
        >
          {flagship ? (
            <Link
              className={styles["primaryAction"]}
              href={flagship.links.detail}
            >
              Visit 469 Franklin
            </Link>
          ) : null}
          <Link className={styles["secondaryAction"]} href="/events">
            Browse all events
          </Link>
        </nav>
      </header>

      {flagship ? (
        <section className={styles["section"]} aria-labelledby="first-space">
          <div className={styles["frame"]}>
            <div className={styles["featured"]}>
              <div className={styles["featureMain"]}>
                <p className={styles["status"]}>
                  {flagship.status === "planned"
                    ? "Planned flagship"
                    : flagship.statusLabel}
                </p>
                <h2 id="first-space" className={styles["spaceName"]}>
                  {flagship.displayName}
                </h2>
                <p className={styles["spaceSummary"]}>
                  {flagship.technology.summary}{" "}
                  {flagship.operator.organization.name} remains independently
                  owned and operated. Buffalo Projects would provide the
                  technology and working-session layer—not operate the building.
                </p>
                {flagship.currentSessions.length === 0 ? (
                  <p className={styles["spaceSummary"]}>
                    There is no active Space or recurring schedule yet. The
                    first working room and its operating details still need to
                    be confirmed.
                  </p>
                ) : null}
                <Link
                  className={styles["spaceLink"]}
                  href={flagship.links.detail}
                >
                  See the planned Space
                </Link>
              </div>

              <dl className={styles["featureMeta"]}>
                <div className={styles["fact"]}>
                  <dt>Status</dt>
                  <dd>{flagship.statusLabel}</dd>
                </div>
                <div className={styles["fact"]}>
                  <dt>Place</dt>
                  <dd>{flagship.place.address}</dd>
                </div>
                <div className={styles["fact"]}>
                  <dt>Operator</dt>
                  <dd>{flagship.operator.organization.name}</dd>
                </div>
                <div className={styles["fact"]}>
                  <dt>Honest next step</dt>
                  <dd>
                    <Link
                      className={styles["textLink"]}
                      href={flagship.links.interest}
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
            Space status records a dependable relationship: who operates the
            place, what Buffalo Projects provides there, and what someone can
            actually expect when they arrive.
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
