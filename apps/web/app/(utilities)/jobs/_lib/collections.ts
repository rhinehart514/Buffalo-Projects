import "server-only";

import type { Metadata } from "next";
import { cache } from "react";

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
  title: string,
  description: string,
): Metadata {
  const { kind, slug, indexable } = projection.data.collection;
  const url = `https://buffaloprojects.com/jobs/${kind}/${slug}`;
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: url },
    robots: { index: indexable, follow: true },
    openGraph: {
      title,
      description,
      url,
      siteName: "Buffalo Projects",
      type: "website",
      locale: "en_US",
    },
    twitter: { card: "summary", title, description },
  };
}
