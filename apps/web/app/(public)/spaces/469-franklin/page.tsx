import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import styles from "../Spaces.module.css";

import { getPublicSpaceBySlug } from "@/spaces/publicIndex";

const SITE_URL = "https://buffaloprojects.com";
const SPACE_SLUG = "469-franklin";
const DESCRIPTION =
  "Buffalo Projects at 469 Franklin is the planned flagship Space for in-person access to Buffalo Projects technology. It is not active yet.";

export const metadata: Metadata = {
  title: { absolute: "Buffalo Projects at 469 Franklin" },
  description: DESCRIPTION,
  alternates: { canonical: `${SITE_URL}/spaces/${SPACE_SLUG}` },
};

export default function FranklinSpacePage() {
  const space = getPublicSpaceBySlug(SPACE_SLUG);

  if (!space) {
    notFound();
  }

  return (
    <article className={`${styles["page"]} bp-system`}>
      <header className={`${styles["frame"]} ${styles["hero"]}`}>
        <p className={styles["status"]}>Planned Space</p>
        <h1 className={styles["detailTitle"]}>{space.displayName}</h1>
        <p className={styles["lede"]}>
          The intended flagship for working with Buffalo Projects technology in
          person. 469 Franklin remains independently owned and operated. Buffalo
          Projects does not own or operate the building.
        </p>
        <nav className={styles["actions"]} aria-label="Space next steps">
          <Link className={styles["primaryAction"]} href={space.links.interest}>
            Register interest in the working room
          </Link>
          <Link className={styles["secondaryAction"]} href="/events">
            Browse all events
          </Link>
        </nav>
      </header>

      <section className={styles["section"]} aria-labelledby="responsibility">
        <div className={styles["frame"]}>
          <p className={styles["eyebrow"]}>One place / two responsibilities</p>
          <h2 id="responsibility" className={styles["sectionHeading"]}>
            The building stays theirs. The technology stays ours.
          </h2>
          <p className={styles["sectionIntro"]}>
            Space status makes the boundary visible. It does not turn 469
            Franklin into a Buffalo Projects property or transfer authority over
            independently hosted Events.
          </p>
          <dl className={styles["featureMeta"]}>
            <div className={styles["fact"]}>
              <dt>{space.operator.organization.name}</dt>
              <dd>{space.operator.owns.join(", ")}.</dd>
            </div>
            <div className={styles["fact"]}>
              <dt>{space.buffaloProjects.organization.name}</dt>
              <dd>{space.buffaloProjects.owns.join(", ")}.</dd>
            </div>
            <div className={styles["fact"]}>
              <dt>Not owned by Buffalo Projects</dt>
              <dd>{space.buffaloProjects.doesNotOwn.join(", ")}.</dd>
            </div>
            <div className={styles["fact"]}>
              <dt>Current status</dt>
              <dd>{space.statusLabel}. Not active.</dd>
            </div>
          </dl>
        </div>
      </section>

      <section className={styles["section"]} aria-labelledby="technology">
        <div className={styles["frame"]}>
          <p className={styles["eyebrow"]}>
            Planned Buffalo Projects capability
          </p>
          <h2 id="technology" className={styles["sectionHeading"]}>
            Technology that helps the room work.
          </h2>
          <p className={styles["sectionIntro"]}>
            Buffalo Projects intends to provide technology for understanding the
            Project someone owns, finding useful local opportunities, preparing
            work and next steps, and preserving enough context to continue after
            the room.
          </p>
          <ul className={styles["capabilities"]}>
            {space.technology.capabilities.map((capability) => (
              <li className={styles["capability"]} key={capability.id}>
                <div className={styles["capabilityHeader"]}>
                  <h3>{capability.name}</h3>
                  <span className={styles["availability"]}>
                    {capability.availability}
                  </span>
                </div>
                <p>{capability.description}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className={styles["section"]} aria-labelledby="activation">
        <div className={styles["frame"]}>
          <p className={styles["eyebrow"]}>Activation is earned</p>
          <h2 id="activation" className={styles["sectionHeading"]}>
            What still has to be confirmed.
          </h2>
          <p className={styles["sectionIntro"]}>
            The exact schedule and availability, capacity and accessibility,
            equipment, participation terms, and responsibility for safety,
            conduct, and cancellation are not confirmed. The Space becomes
            active only after these facts and a first Session are real.
          </p>
          <ol className={styles["requirements"]}>
            {space.activationRequirements.map((requirement, index) => (
              <li className={styles["requirement"]} key={requirement}>
                <span
                  className={styles["requirementNumber"]}
                  aria-hidden="true"
                >
                  {String(index + 1).padStart(2, "0")}
                </span>
                <span>{requirement}</span>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section
        className={styles["section"]}
        aria-label="Activity at 469 Franklin"
      >
        <div className={`${styles["frame"]} ${styles["split"]}`}>
          <div className={styles["stream"]}>
            <p className={styles["eyebrow"]}>Buffalo Projects at this Space</p>
            <h2>No active Sessions yet.</h2>
            <p>
              The first working room is still being planned. Registering
              interest does not reserve a place, confirm a schedule, or create a
              membership.
            </p>
            <Link className={styles["textLink"]} href={space.links.interest}>
              Keep me updated on the working room
            </Link>
          </div>
          <div className={styles["stream"]}>
            <p className={styles["eyebrow"]}>Happening at this Place</p>
            <h2>Events keep their own hosts.</h2>
            <p>
              Buffalo Projects helps people find source-backed local Events
              whether or not they happen at a Space. Each organizer controls its
              event, registration, schedule, capacity, and attendance decisions.
            </p>
            <Link className={styles["textLink"]} href="/events">
              Open the Events map
            </Link>
          </div>
        </div>
      </section>
    </article>
  );
}
