import type { Metadata } from "next";
import Link from "next/link";

import styles from "./Spaces.module.css";

import { listPublicSpaceProjections } from "@/composition/publicSpaces";

const SITE_URL = "https://buffaloprojects.com";
const DESCRIPTION =
  "Learn how independently operated Spaces can publish current access, work with Cohorts, and use Buffalo Projects technology without giving up control.";

export const metadata: Metadata = {
  title: { absolute: "Spaces in Buffalo | Buffalo Projects" },
  description: DESCRIPTION,
  alternates: { canonical: `${SITE_URL}/spaces` },
};

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";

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

export default async function SpacesPage() {
  const spaces = await listPublicSpaceProjections();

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
      </header>

      <section className={styles["section"]} aria-labelledby="current-spaces">
        <div className={styles["frame"]}>
          {spaces.length === 0 ? (
            <div className={styles["emptyState"]}>
              <p className={styles["eyebrow"]}>Current Spaces</p>
              <h2 id="current-spaces" className={styles["sectionHeading"]}>
                No active Spaces are published yet.
              </h2>
              <p className={styles["sectionIntro"]}>
                A Space appears here only after its independent operator has
                confirmed the relationship, authored its public facts, and
                chosen to publish them. Events remain independent of this
                designation.
              </p>
              <Link className={styles["primaryAction"]} href="/events">
                Browse current Events
              </Link>
            </div>
          ) : (
            <div className={styles["spaceDirectory"]}>
              <div>
                <p className={styles["eyebrow"]}>Current Spaces</p>
                <h2 id="current-spaces" className={styles["sectionHeading"]}>
                  Operator-approved and active.
                </h2>
              </div>
              <ul className={styles["activeSpaces"]}>
                {spaces.map((space) => (
                  <li className={styles["activeSpace"]} key={space.id}>
                    <div>
                      <p className={styles["status"]}>Active Space</p>
                      <h3>{space.displayName}</h3>
                      <p>
                        {space.authoredDescription ??
                          space.publicAccessSummary ??
                          "See the operator-authored record for current access and capabilities."}
                      </p>
                    </div>
                    <Link
                      className={styles["spaceLink"]}
                      href={space.links.detail}
                    >
                      View Space
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </section>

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
    </article>
  );
}
