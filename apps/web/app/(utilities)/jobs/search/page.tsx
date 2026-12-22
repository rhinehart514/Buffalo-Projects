import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { JobCollectionPage } from "../_components/JobCollectionPage";
import {
  first,
  type JobsAddress,
  JobsIndex,
  jobsMetadata,
} from "../_components/JobsIndex";
import { continuedCollection } from "../_lib/continuedCollection";

import { JOBS_COLLECTION_PARAM, readPage } from "@/jobs/jobsAddress";
import { ensureOrganizationRecord } from "@/lib/organizationRecordSync";
import { publicPageMetadata } from "@/lib/publicPages";
import { PlacePhoto } from "@/places/PlacePhoto";

interface Props {
  searchParams: Promise<JobsAddress>;
}

const NOINDEX = { index: false, follow: true } as const;

// /jobs?q=… and every list's later pages (/jobs?page=2, /jobs/tech?page=2)
// land here through the proxy, so the address a visitor sees and shares stays
// the list's own. Each is one view of that list, never a page of its own in
// search results.
export async function generateMetadata({
  searchParams,
}: Props): Promise<Metadata> {
  const [, params] = await Promise.all([
    ensureOrganizationRecord(),
    searchParams,
  ]);
  const collection = continuedCollection(first(params[JOBS_COLLECTION_PARAM]));
  return collection
    ? publicPageMetadata({ title: collection.title, robots: NOINDEX })
    : { ...jobsMetadata, robots: NOINDEX };
}

export default async function JobsSearchPage({ searchParams }: Props) {
  const [, params] = await Promise.all([
    ensureOrganizationRecord(),
    searchParams,
  ]);
  const address = first(params[JOBS_COLLECTION_PARAM]);
  if (!address) {
    return <JobsIndex params={params} />;
  }
  const collection = continuedCollection(address);
  if (!collection) {
    notFound();
  }
  return (
    <JobCollectionPage
      title={collection.title}
      projection={collection.projection}
      canonicalPath={collection.path}
      page={readPage(first(params["page"]))}
      photo={collection.town ? <PlacePhoto place={collection.town} /> : null}
    />
  );
}
