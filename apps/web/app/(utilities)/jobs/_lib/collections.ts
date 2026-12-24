import "server-only";

import type { Metadata } from "next";
import { cache } from "react";

import { getJobRoles, roleSearchName } from "./roles";

import { collectionHoldsIndex } from "@/jobs/history/jobHistoryLedger";
import { MIN_INDEXABLE_COLLECTION_JOBS } from "@/jobs/publicPresentation";
import { publicPageUrl } from "@/lib/publicPages";
import { metaDescription, pageTitle } from "@/lib/searchSnippet";
import { SITE_SHARE_IMAGE } from "@/lib/shareImage";
import {
  type BuffaloNowJob,
  readBuffaloNowProjection,
} from "@/queries/buffaloNow";
import { placeName } from "@/queries/employerCareers";
import {
  getJobCollectionProjection,
  type JobCollectionKind,
  type JobCollectionProjection,
} from "@/queries/jobCollections";

// Share computation between metadata and rendering, without caching across requests.
export const getJobCollection = cache(
  async (kind: JobCollectionKind, slug: string) =>
    getJobCollectionProjection(kind, slug, await readBuffaloNowProjection()),
);

/** A collection's h1, the same on its own page and on the pages after it. */
export async function collectionHeading(
  projection: JobCollectionProjection,
): Promise<string> {
  const { collection, jobs } = projection.data;
  switch (collection.kind) {
    case "location":
      return `Jobs in ${placeName(collection.label, jobs)}`;
    case "employer":
      return `${collection.label} careers`;
    case "sector":
      return `${collection.label} jobs in Buffalo and WNY`;
    case "role": {
      const role = (await getJobRoles()).roles.find(
        ({ slug }) => slug === collection.slug,
      );
      const name = role?.name ?? collection.label;
      const searched = role ? roleSearchName(role) : null;
      return `${searched ? `${searched} (${name})` : name} jobs in Buffalo and WNY`;
    }
  }
}

export function jobCollectionMetadata(
  projection: JobCollectionProjection,
  titleCore: string,
  fullDescription: string,
  /** Defaults to the collection's own page, `/jobs/{kind}/{slug}`. */
  canonicalPath?: string,
): Metadata {
  const title = pageTitle(titleCore);
  const description = metaDescription(fullDescription);
  const { kind, slug, indexable } = projection.data.collection;
  const url = publicPageUrl(canonicalPath ?? `/jobs/${kind}/${slug}`);
  const index =
    indexable ||
    collectionHoldsIndex(
      kind,
      slug,
      projection.data.jobs.length,
      MIN_INDEXABLE_COLLECTION_JOBS,
    );
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: url },
    robots: { index, follow: true },
    openGraph: {
      images: [SITE_SHARE_IMAGE],
      title,
      description,
      url,
      siteName: "Buffalo Projects",
      type: "website",
      locale: "en_US",
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [SITE_SHARE_IMAGE.url],
    },
  };
}

/**
 * Links to employers' job lists, pointed at each one's Organization page
 * instead: one page per employer for a reader. The /jobs/employer pages stay
 * for searches, linked from the folded lists on /jobs.
 */
export function toOrganizationPages<
  T extends { readonly href?: string | null },
>(links: readonly T[], jobs: readonly BuffaloNowJob[]): readonly T[] {
  const pages = new Map(
    jobs.map((job) => [job.employerPath, job.organizationPath]),
  );
  return links.map((link) => ({
    ...link,
    href: (link.href && pages.get(link.href)) || link.href,
  }));
}

/** The employers with the most openings in a collection, most first. */
export function topEmployers(projection: JobCollectionProjection): string[] {
  const counts = new Map<string, number>();
  for (const job of projection.data.jobs) {
    counts.set(job.employer, (counts.get(job.employer) ?? 0) + 1);
  }
  return [...counts.entries()]
    .sort(
      (left, right) => right[1] - left[1] || left[0].localeCompare(right[0]),
    )
    .slice(0, 3)
    .map(([employer]) => employer);
}
