import type { Metadata } from "next";
import Link from "next/link";

import { directoryItem } from "./directoryItems";
import { OrganizationIndex } from "./OrganizationIndex";
import styles from "./Organizations.module.css";
import {
  ORGANIZATIONS_PAGE_URL,
  organizationsCollectionJsonLd,
} from "./structuredData";

import { serializeJsonLd } from "@/lib/jsonLd";
import { ensureOrganizationRecord } from "@/lib/organizationRecordSync";
import { publicPageMetadata } from "@/lib/publicPages";
import { listPublicOrganizationProjections } from "@/organizations/capabilities";
import { DirectorySwitch } from "@/record/DirectorySwitch";
import { todayIso } from "@/time/buffaloDate";

const DESCRIPTION =
  "Start with jobs and events. Build a foundation for more of what your organization can offer through Buffalo Projects.";

export const metadata: Metadata = publicPageMetadata({
  title: { absolute: "Organizations in Buffalo | Buffalo Projects" },
  description: DESCRIPTION,
  alternates: { canonical: ORGANIZATIONS_PAGE_URL },
});

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";

export default async function OrganizationsPage() {
  // Roles and events a team posted reach the jobs and events indexes only
  // once this instance has loaded what Organizations say (ADR 0006). Without
  // it, "Hiring" missed every role a team posted itself.
  await ensureOrganizationRecord();
  const projections = await listPublicOrganizationProjections();
  const today = todayIso();
  const organizations = projections.map((projection) =>
    directoryItem(projection, today),
  );

  const structuredData = organizationsCollectionJsonLd(
    projections,
    DESCRIPTION,
  );

  return (
    <article className={`${styles["page"]} bp-system`}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(structuredData) }}
      />
      <section
        id="directory"
        className={`${styles["frame"]} ${styles["directory"]}`}
        aria-labelledby="directory-title"
        tabIndex={-1}
      >
        <DirectorySwitch current="organizations" />
        <header className={styles["head"]}>
          <div>
            <h1 id="directory-title" className={styles["title"]}>
              Organizations
            </h1>
            <p className={styles["lede"]}>
              Buffalo employers, nonprofits and groups, with the roles and
              events they have open right now.
            </p>
          </div>
          <Link className={styles["quietLink"]} href="/organizations/add">
            Not listed? Register an organization
          </Link>
        </header>
        <OrganizationIndex organizations={organizations} />
        <p className={styles["sourceNote"]}>
          Information comes from organizations and credited public sources. Each
          page shows where its information came from.
        </p>
      </section>

      <section
        className={`${styles["frame"]} ${styles["foundation"]}`}
        aria-labelledby="foundation-title"
      >
        <div className={styles["foundationHeading"]}>
          <p className={styles["eyebrow"]}>The foundation</p>
          <h2 id="foundation-title">
            Jobs and events today.
            <br />
            More ways to participate next.
          </h2>
        </div>
        <div className={styles["offeringColumns"]}>
          <div>
            <p className={styles["eyebrow"]}>Available today</p>
            <h3>A job to apply for. An event to attend.</h3>
            <p>
              People can find your public jobs and events, see the organization
              behind them, and follow the original source to apply or attend.
            </p>
            <div className={styles["offeringLinks"]}>
              <Link href="/jobs">
                Explore jobs <span aria-hidden="true">→</span>
              </Link>
              <Link href="/events">
                Explore events <span aria-hidden="true">→</span>
              </Link>
            </div>
          </div>
          <div>
            <p className={styles["eyebrow"]}>What we’re building toward</p>
            <h3>More of what your organization makes possible.</h3>
            <p>
              A space someone can use. A program they can join. Expertise they
              can learn from. A project you can take on together. We want
              organizations to make these possibilities easier to find and act
              on, while keeping control of what they offer.
            </p>
          </div>
        </div>
      </section>

      <section
        className={`${styles["frame"]} ${styles["ownership"]}`}
        aria-labelledby="ownership-title"
      >
        <div className={styles["ownershipIntro"]}>
          <p className={styles["eyebrow"]}>Your organization. Your say.</p>
          <h2 id="ownership-title">You know your work best.</h2>
          <p>
            Shape how people meet your organization. You choose what to say and
            when it goes live.
          </p>
        </div>
        <ol className={styles["steps"]}>
          <li>
            <span className={styles["stepNumber"]}>01</span>
            <div>
              <h3>Find your page</h3>
              <p>
                We bring together public information from credited sources. Your
                organization may already be here.
              </p>
            </div>
          </li>
          <li>
            <span className={styles["stepNumber"]}>02</span>
            <div>
              <h3>Ask to manage it</h3>
              <p>
                We check your connection to the organization before you can
                change anything.
              </p>
            </div>
          </li>
          <li>
            <span className={styles["stepNumber"]}>03</span>
            <div>
              <h3>Make it yours</h3>
              <p>
                Edit your introduction and information, preview your page, and
                publish when you’re ready.
              </p>
            </div>
          </li>
        </ol>
      </section>
    </article>
  );
}
