import type { Metadata } from "next";
import { connection } from "next/server";
import { NuqsAdapter } from "nuqs/adapters/next/app";

import { directoryFigures, directoryItem } from "./directoryItems";
import { OrganizationIndex } from "./OrganizationIndex";
import styles from "./Organizations.module.css";
import { peekOrganization } from "./peekOrganization";
import {
  ORGANIZATIONS_PAGE_URL,
  organizationsCollectionJsonLd,
} from "./structuredData";

import { MotionProvider } from "@/components/motion/MotionProvider";
import { IndexPage } from "@/components/patterns/IndexPage";
import { ensureOrganizationRecord } from "@/lib/organizationRecordSync";
import { publicPageMetadata } from "@/lib/publicPages";
import { listPublicOrganizationProjections } from "@/organizations/capabilities";

const DESCRIPTION =
  "Buffalo and Western New York employers, nonprofits, schools and groups, with the jobs and events each has open now, read from its own sources.";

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

/** The newest read behind any organization on the page. */
function latestGeneratedAt(
  projections: readonly { readonly generatedAt: string }[],
): string | null {
  let latest: string | null = null;
  for (const { generatedAt } of projections) {
    if (!latest || Date.parse(generatedAt) > Date.parse(latest)) {
      latest = generatedAt;
    }
  }
  return latest;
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
      figures={directoryFigures(organizations)}
      summary="Who’s here in Buffalo and WNY, and what each has open right now."
      stamp={{
        from: "the postings and events that name each one",
        checkedAt: latestGeneratedAt(projections),
        ask: true,
      }}
      structuredData={structuredData}
    >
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
