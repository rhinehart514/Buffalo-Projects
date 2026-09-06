import type { Metadata } from "next";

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

      <section
        className={`${styles["frame"]} ${styles["directory"]}`}
        aria-label="Organization directory"
      >
        <OrganizationIndex organizations={organizations} />
      </section>
    </article>
  );
}
