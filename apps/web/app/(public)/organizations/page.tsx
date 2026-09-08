import type { Metadata } from "next";
import Link from "next/link";

import { OrganizationIndex } from "./OrganizationIndex";
import styles from "./Organizations.module.css";

import { listPublicOrganizationProjections } from "@/organizations/capabilities";

const DESCRIPTION =
  "Browse source-backed Organization records compiled from current public Jobs and Events in Buffalo and Western New York.";

export const metadata: Metadata = {
  title: { absolute: "Organizations in Buffalo | Buffalo Projects" },
  description: DESCRIPTION,
  alternates: { canonical: "https://buffaloprojects.com/organizations" },
};

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";

export default async function OrganizationsPage() {
  const projections = await listPublicOrganizationProjections();
  const organizations = projections.map((projection) => ({
    identityState: projection.organization.identityState,
    name: projection.organization.displayName,
    slug: projection.organization.slug,
    jobCount: projection.jobs.length,
    eventCount: projection.events.length,
    location: projection.observedLocations[0] ?? null,
  }));

  return (
    <article className={`${styles["page"]} bp-system`}>
      <header className={`${styles["frame"]} ${styles["hero"]}`}>
        <div>
          <p className={styles["eyebrow"]}>Organizations</p>
          <h1 className={styles["title"]}>Organizations in Buffalo</h1>
        </div>
        <p className={styles["lede"]}>
          Explore local organizations, see their jobs and events, and follow the
          connections that interest you. Information comes from each
          organization and credited public sources.
        </p>
      </header>

      <div className={`${styles["frame"]} ${styles["directoryLayout"]}`}>
        <aside className={styles["directoryGuide"]}>
          <p className={styles["eyebrow"]}>Find your way in</p>
          <h2>
            Who’s doing what
            <br />
            in Buffalo.
          </h2>
          <p>
            Start with an organization. Find its openings, meet people at an
            event, or explore a place it operates.
          </p>
          <div className={styles["stewardGuide"]}>
            <h3>Represent an organization?</h3>
            <p>
              Open its page to request stewardship or manage the information you
              publish.
            </p>
            <Link href="/manage">
              Your managed organizations <span aria-hidden="true">→</span>
            </Link>
          </div>
        </aside>
        <section
          id="directory"
          className={styles["directory"]}
          aria-label="Organization directory"
        >
          <OrganizationIndex organizations={organizations} />
        </section>
      </div>
    </article>
  );
}
