import type { Metadata } from "next";
import Link from "next/link";

import { OrganizationIndex } from "./OrganizationIndex";
import styles from "./Organizations.module.css";
import {
  ORGANIZATIONS_PAGE_URL,
  organizationsCollectionJsonLd,
} from "./structuredData";

import { ButtonLink } from "@/components/ui/Button";
import { serializeJsonLd } from "@/lib/jsonLd";
import { publicPageMetadata } from "@/lib/publicPages";
import { OrganizationIllustration } from "@/map/OrganizationIllustration";
import { listPublicOrganizationProjections } from "@/organizations/capabilities";
import { DirectorySwitch } from "@/record/DirectorySwitch";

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
  const projections = await listPublicOrganizationProjections();
  const organizations = projections.map((projection) => ({
    identityState: projection.organization.identityState,
    name: projection.organization.displayName,
    aliases: projection.organization.aliases,
    slug: projection.organization.slug,
    jobCount: projection.jobs.length,
    eventCount: projection.events.length,
    location: projection.observedLocations[0] ?? null,
  }));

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
      <header className={`${styles["frame"]} ${styles["hero"]}`}>
        <div className={styles["heroCopy"]}>
          <DirectorySwitch current="organizations" />
          <h1 className={styles["title"]}>Organizations</h1>
          <p className={styles["heroHeading"]}>
            Help people find what you offer.
          </p>
          <p className={styles["lede"]}>
            Request early access to manage your organization’s page, starting
            with public jobs and events.
          </p>
          <div className={styles["actions"]}>
            <ButtonLink href="#directory">
              Find your organization <span aria-hidden="true">↓</span>
            </ButtonLink>
          </div>
        </div>
        <div className={styles["heroArt"]}>
          <OrganizationIllustration composition="expanded" />
        </div>
      </header>

      <section
        id="directory"
        className={`${styles["frame"]} ${styles["directory"]}`}
        aria-labelledby="directory-title"
        tabIndex={-1}
      >
        <div className={styles["directoryHeading"]}>
          <h2 id="directory-title">Find your organization</h2>
          <ButtonLink variant="outline" href="/organizations/add">
            Organization not listed? <span aria-hidden="true">+</span>
          </ButtonLink>
        </div>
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
              <h3>Request early access</h3>
              <p>
                We review your connection to the organization before granting
                editing access.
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
