import type { Metadata } from "next";

import { OrganizationIndex } from "./OrganizationIndex";
import styles from "./Organizations.module.css";

import { getPublicOrganizations } from "@/organizations/publicIndex";

const DESCRIPTION =
  "Browse source-backed Organization records compiled from current public Jobs and Events in Buffalo and Western New York.";

export const metadata: Metadata = {
  title: { absolute: "Organizations in Buffalo | Buffalo Projects" },
  description: DESCRIPTION,
  alternates: { canonical: "https://buffaloprojects.com/organizations" },
};

export default function OrganizationsPage() {
  const organizations = getPublicOrganizations().map((organization) => ({
    identityState: organization.identityState,
    name: organization.displayName,
    slug: organization.slug,
    updatedAt: organization.updatedAt,
  }));

  return (
    <article className={`${styles["page"]} bp-system`}>
      <header className={`${styles["frame"]} ${styles["hero"]}`}>
        <div>
          <p className={styles["eyebrow"]}>Organizations / Public record</p>
          <h1 className={styles["title"]}>Who is shaping current work.</h1>
        </div>
        <p className={styles["lede"]}>
          Each record is compiled from credited public sources. Organization
          stewards can maintain authored information after their authority is
          reviewed; source owners keep control of their Jobs, Events,
          applications, and decisions.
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
