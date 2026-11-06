import "server-only";

import type { Metadata } from "next";
import { cache } from "react";

import { collectionHoldsIndex } from "@/changes/jobHistoryLedger";
import { MIN_INDEXABLE_COLLECTION_JOBS } from "@/jobs/publicPresentation";
import { metaDescription, pageTitle } from "@/lib/searchSnippet";
import { SITE_SHARE_IMAGE } from "@/lib/shareImage";
import { getBuffaloNowProjection } from "@/queries/buffaloNow";
import {
  getJobCollectionProjection,
  type JobCollectionKind,
  type JobCollectionProjection,
} from "@/queries/jobCollections";

// Share computation between metadata and rendering, without caching across requests.
export const getJobCollection = cache((kind: JobCollectionKind, slug: string) =>
  getJobCollectionProjection(kind, slug, getBuffaloNowProjection()),
);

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
  const url = `https://buffaloprojects.com${canonicalPath ?? `/jobs/${kind}/${slug}`}`;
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
