import "server-only";

import { getFacetPage } from "../_facets/FacetJobsPage";

import { collectionHeading, getJobCollection } from "./collections";

import type { JobCollectionProjection } from "@/queries/jobCollections";
import {
  JOB_FACETS,
  type JobFacet,
  jobFacetHeading,
} from "@/queries/jobFacets";

/** A collection page's list, for its chips and the pages after its first. */
export interface ContinuedCollection {
  readonly title: string;
  readonly projection: JobCollectionProjection;
  /** The collection's own address, where page 1 lives. */
  readonly path: string;
  /** The town whose photo heads the page, so the list keeps its place. */
  readonly town: string | null;
}

function isFacet(value: string): value is JobFacet {
  return Object.hasOwn(JOB_FACETS, value);
}

/**
 * The collection an address after `/jobs/` names ("tech", "location/buffalo"), or null when it has no openings.
 */
export async function continuedCollection(
  address: string,
): Promise<ContinuedCollection | null> {
  const [kind = "", slug = ""] = address.split("/");
  if (isFacet(kind)) {
    const page = slug ? null : await getFacetPage(kind);
    return page
      ? {
          title: jobFacetHeading(page),
          projection: page.projection,
          path: page.path,
          town: null,
        }
      : null;
  }
  if (
    kind !== "location" &&
    kind !== "sector" &&
    kind !== "role" &&
    kind !== "employer"
  ) {
    return null;
  }
  const projection = await getJobCollection(kind, slug);
  return projection
    ? {
        title: await collectionHeading(projection),
        projection,
        path: `/jobs/${kind}/${projection.data.collection.slug}`,
        town: kind === "location" ? projection.data.collection.slug : null,
      }
    : null;
}
