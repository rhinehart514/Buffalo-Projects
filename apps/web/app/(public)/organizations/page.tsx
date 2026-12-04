import type { Metadata } from "next";
import { connection } from "next/server";
import { NuqsAdapter } from "nuqs/adapters/next/app";

import { directoryItem } from "./directoryItems";
import { OrganizationIndex } from "./OrganizationIndex";
import styles from "./Organizations.module.css";
import { peekOrganization } from "./peekOrganization";
import {
  ORGANIZATIONS_PAGE_URL,
  organizationsCollectionJsonLd,
} from "./structuredData";

import { MotionProvider } from "@/components/motion/MotionProvider";
import { IndexPage } from "@/components/patterns/IndexPage";
import { ButtonLink } from "@/components/ui/Button";
import { publicProfilesOpen } from "@/domain/publicProfiles";
import { ensureOrganizationRecord } from "@/lib/organizationRecordSync";
import { publicPageMetadata } from "@/lib/publicPages";
import { listPublicOrganizationProjections } from "@/organizations/capabilities";
import { DirectorySwitch } from "@/record/DirectorySwitch";

const DESCRIPTION =
  "Start with jobs and events. Build a foundation for more of what your organization can offer through Buffalo Projects.";

export const metadata: Metadata = publicPageMetadata({
  title: { absolute: "Organizations in Buffalo | Buffalo Projects" },
  description: DESCRIPTION,
  alternates: { canonical: ORGANIZATIONS_PAGE_URL },
});

/**
 * Rendered once and served from the cache, like /jobs and /events. An
 * Organization write revalidates this path (organizations/invalidation.ts),
 * and the Organization read it depends on is tagged, so a change shows on the
 * next request rather than at the end of the hour.
 */
export const revalidate = 3600;
export const runtime = "nodejs";

/**
 * The canonical Organization read fails closed: a failed read must not fall
 * back to source-derived Organizations a withdrawal may have removed. On a
 * revalidation that keeps the last good page. In a build that cannot reach
 * Firestore, the page renders on each request instead of failing the build.
 */
async function readProjections() {
  try {
    return await listPublicOrganizationProjections();
  } catch (error) {
    if (process.env["NEXT_PHASE"] === "phase-production-build") {
      console.error(
        "[organizations] read failed at build; /organizations renders per request",
        error instanceof Error ? error.name : "UnknownError",
      );
      await connection();
    }
    throw error;
  }
}

export default async function OrganizationsPage() {
  // Roles and events a team posted reach the jobs and events indexes only
  // once this instance has loaded what Organizations say (ADR 0006). Without
  // it, "Hiring" missed every role a team posted itself.
  await ensureOrganizationRecord();
  const projections = await readProjections();
  const organizations = projections.map((projection) =>
    directoryItem(projection),
  );

  const structuredData = organizationsCollectionJsonLd(
    projections,
    DESCRIPTION,
  );

  return (
    <IndexPage
      crumbs={[{ label: "Buffalo Projects", href: "/" }]}
      title="Organizations"
      summary="Buffalo employers, nonprofits and groups, with the roles and events they have open right now."
      structuredData={structuredData}
      more={
        <section className={styles["yours"]} aria-labelledby="yours-title">
          <div className={styles["yoursHead"]}>
            <h2 id="yours-title">Run one of these?</h2>
            <p>
              Each page is built from public listings, and each role and event
              links back to where it was posted. Once we confirm you work there,
              the page is yours to keep.
            </p>
          </div>
          <ol className={styles["yoursSteps"]}>
            <li>
              <h3>Confirm your page</h3>
              <p>
                Open it from the list and choose Confirm this page. We check
                that you work there before anything changes.
              </p>
            </li>
            <li>
              <h3>Post roles and events yourself</h3>
              <p>
                Your team posts them once. They show on your page and with
                Buffalo’s jobs and events.
              </p>
            </li>
            <li>
              <h3>Not listed yet?</h3>
              <p>Register it. We check every request before it goes public.</p>
              <ButtonLink
                className={styles["yoursLink"]}
                href="/organizations/add"
              >
                Register an organization
              </ButtonLink>
            </li>
          </ol>
        </section>
      }
    >
      {/* The switch keeps its own width; it is absent while profiles are closed. */}
      {publicProfilesOpen() ? (
        <div>
          <DirectorySwitch current="organizations" />
        </div>
      ) : null}
      {/* /organizations/add links back to #directory. */}
      <section
        id="directory"
        className={styles["directory"]}
        aria-label="Organizations"
        tabIndex={-1}
      >
        {/* The public layout carries neither: the grid keeps its sort in the
            address, and the record it opens slides in with Motion. */}
        <NuqsAdapter>
          <MotionProvider>
            <OrganizationIndex
              organizations={organizations}
              peek={peekOrganization}
            />
          </MotionProvider>
        </NuqsAdapter>
      </section>
    </IndexPage>
  );
}
