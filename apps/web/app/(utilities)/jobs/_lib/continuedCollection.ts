import "server-only";

import {
  getFacetPage,
  getFullTimeTown,
  getPartTimeTown,
} from "../_facets/FacetJobsPage";

import { collectionHeading, getJobCollection } from "./collections";

import { readBuffaloNowProjection } from "@/queries/buffaloNow";
import {
  employerLocationPath,
  getEmployerLocationCollection,
} from "@/queries/employerCareers";
import type { JobCollectionProjection } from "@/queries/jobCollections";
import {
  JOB_FACETS,
  type JobFacet,
  type JobFacetPage,
  jobFacetHeading,
} from "@/queries/jobFacets";

/** A collection page's list, for the pages after its first. */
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

async function facetPage(
  facet: JobFacet,
  town: string,
): Promise<JobFacetPage | null> {
  if (!town) {
    return getFacetPage(facet);
  }
  return facet === "part-time"
    ? getPartTimeTown(town)
    : facet === "full-time"
      ? getFullTimeTown(town)
      : null;
}

/**
 * The collection an address after `/jobs/` names ("tech", "location/buffalo",
 * "employer/tops/amherst"), or null when it has no openings.
 */
export async function continuedCollection(
  address: string,
): Promise<ContinuedCollection | null> {
  const [kind = "", slug = "", town = ""] = address.split("/");
  if (isFacet(kind)) {
    const page = await facetPage(kind, slug);
    return page
      ? {
          title: jobFacetHeading(page),
          projection: page.projection,
          path: page.path,
          town: page.town?.slug ?? null,
        }
      : null;
  }
  if (kind === "employer" && town) {
    const found = getEmployerLocationCollection(
      slug,
      town,
      await readBuffaloNowProjection(),
    );
    return found
      ? {
          title: `${found.employer.data.collection.label} jobs in ${found.town.place}`,
          projection: found.projection,
          path: employerLocationPath(slug, town),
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
