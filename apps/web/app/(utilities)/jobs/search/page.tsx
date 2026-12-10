import type { Metadata } from "next";

import {
  type JobsAddress,
  JobsIndex,
  jobsMetadata,
} from "../_components/JobsIndex";

// /jobs?q=… and /jobs?show=… land here through the proxy, so the address a
// visitor sees and shares stays /jobs. A searched list is one view of /jobs,
// never a page of its own in search results.
export const metadata: Metadata = {
  ...jobsMetadata,
  robots: { index: false, follow: true },
};

export default async function JobsSearchPage({
  searchParams,
}: {
  searchParams: Promise<JobsAddress>;
}) {
  return <JobsIndex params={await searchParams} />;
}
