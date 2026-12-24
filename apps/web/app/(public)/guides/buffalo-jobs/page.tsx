import type { Metadata } from "next";

import { GuidePage } from "../_components/GuidePage";
import { GUIDE_PATHS } from "../publicPages";

import { Link } from "@/components/common/Link";
import {
  formatPublicJobValue,
  readPublicJobPublication,
  type PublicJobCollectionSummary,
} from "@/composition/publicJobReads";
import { readEventContext } from "@/events/readContext";
import { readJobsSnapshot } from "@/jobs/jobsSnapshot";
import { counted } from "@/lib/counted";
import { employerJobsPath } from "@/lib/pagePaths";
import { publicPageMetadata } from "@/lib/publicPages";
import { buffaloNowProjection } from "@/queries/buffaloNow";
import { listJobRoles } from "@/queries/jobRoles";

const TITLE = "How to find current jobs across Buffalo and Western New York";
const DESCRIPTION =
  "Search source-checked Buffalo and Western New York openings by employer, location, and sector, then apply at the credited source.";

export const metadata: Metadata = publicPageMetadata({
  title: { absolute: TITLE },
  description: DESCRIPTION,
  path: GUIDE_PATHS.buffaloJobs,
});

function CollectionLinks({
  title,
  route,
  collections,
  formatLabel = (label: string) => label,
}: {
  title: string;
  route: "employer" | "location" | "sector" | "role";
  collections: readonly PublicJobCollectionSummary[];
  formatLabel?: (label: string) => string;
}) {
  // A heading with nothing under it reads as a broken page: skip it.
  if (collections.length === 0) {
    return null;
  }
  return (
    <section>
      <h3 className="text-read font-medium text-ink">{title}</h3>
      <ul className="mt-3 grid gap-x-6 sm:grid-cols-2">
        {collections.map((collection) => (
          <li key={collection.slug}>
            <Link
              href={`/jobs/${route}/${collection.slug}`}
              className="focus-blue inline-flex min-h-8 items-center text-body text-ink underline decoration-line-strong underline-offset-4 hover:text-link"
            >
              {formatLabel(collection.label)}
            </Link>{" "}
            <span className="text-meta tabular-nums text-ink-2">
              {collection.count.toLocaleString("en-US")}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default async function BuffaloJobsGuide() {
  const [jobs, events] = await Promise.all([
    readJobsSnapshot(),
    readEventContext(),
  ]);
  const publication = readPublicJobPublication(jobs);
  const roles = listJobRoles(buffaloNowProjection(jobs, events))
    .filter((role) => role.indexable)
    .map((role) => ({
      slug: role.slug,
      label: role.title,
      count: role.openings,
    }));
  const reviewedAt = publication.generatedAt.slice(0, 10);
  const checked = new Intl.DateTimeFormat("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(new Date(publication.generatedAt));
  return (
    <GuidePage
      eyebrow="Buffalo jobs guide / Current openings"
      title={TITLE}
      answer={`Buffalo Projects currently indexes ${publication.openingCount.toLocaleString("en-US")} active openings from ${publication.employerCount.toLocaleString("en-US")} employers and credited public sources. Search the free index, inspect known facts, and apply through the credited source.`}
      path={GUIDE_PATHS.buffaloJobs}
      reviewed={checked}
      reviewedAt={reviewedAt}
      publishedAt="2026-08-14"
      faqs={[
        {
          question: "Does Buffalo Projects accept job applications?",
          answer:
            "No. Buffalo Projects is a free index. Each opening links to the credited employer, public agency, program, staffing agency, or local source that owns the application path.",
        },
        {
          question: "Are salary and closing dates complete?",
          answer:
            "No. Pay, deadline, work mode, and location remain unknown when the published source did not provide them. Buffalo Projects does not estimate missing facts.",
        },
        {
          question: "Are listings ranked or promoted?",
          answer:
            "No. The public jobs index is free to use and does not sell promoted ranking.",
        },
      ]}
      sources={[
        {
          label: "Buffalo and WNY jobs index",
          href: "/jobs",
          note: "current index with source and freshness information",
        },
        ...publication.employerCollections.slice(0, 5).map((employer) => ({
          label: `Jobs at ${employer.label}`,
          href: employerJobsPath(employer.slug),
          note: counted(employer.count, "current source-attributed opening"),
        })),
      ]}
    >
      <section>
        <h2 className="font-display text-title leading-snug tracking-display text-ink">
          Search broadly, verify narrowly
        </h2>
        <p className="mt-4">
          Start in the regional index or an employer, location, or sector page.
          Open the source-checked detail page to compare the facts Buffalo
          Projects observed. Before applying, confirm the role on the credited
          source because employers can change or close openings independently.
        </p>
      </section>
      <section aria-labelledby="browse-current-jobs">
        <h2
          id="browse-current-jobs"
          className="font-display text-title leading-snug tracking-display text-ink"
        >
          Browse current openings
        </h2>
        <p className="mt-4">
          These pages are generated only from current, source-attributed
          openings. Small or incomplete collections remain available through the
          Map without being submitted for search indexing.
        </p>
        <div className="mt-8 space-y-10">
          <CollectionLinks
            title="By employer"
            route="employer"
            collections={publication.indexableEmployerCollections}
          />
          <CollectionLinks
            title="By place"
            route="location"
            collections={publication.indexableCityCollections}
          />
          <CollectionLinks
            title="By field"
            route="sector"
            collections={publication.indexableSectorCollections}
            formatLabel={formatPublicJobValue}
          />
          <CollectionLinks title="By role" route="role" collections={roles} />
        </div>
        <p className="mt-8">
          <Link
            href="/jobs/pay"
            className="focus-blue inline-flex min-h-8 items-center underline decoration-line-strong underline-offset-4"
          >
            See the pay Buffalo employers posted, by role
          </Link>
        </p>
      </section>
    </GuidePage>
  );
}
