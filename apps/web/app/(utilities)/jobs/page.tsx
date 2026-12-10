import type { Metadata } from "next";

import { JobsIndex, jobsMetadata } from "./_components/JobsIndex";

// The same hour as the home: plain /jobs is served from the cache. A search
// or a chip (`?q=`, `?show=`) is rewritten by the proxy to /jobs/search,
// which reads the address on every request.
export const revalidate = 3600;

export const metadata: Metadata = jobsMetadata;

export default function JobsPage() {
  return <JobsIndex params={{}} />;
}
