import type { Metadata } from "next";

import { JobsIndex, jobsMetadata } from "../../_components/JobsIndex";

import { JOBS_SHOWS } from "@/jobs/jobsAddress";

// /jobs?show=… lands here through the proxy, so a chip opens a cached list
// while the address a visitor sees and shares stays /jobs?show=…. One view
// of /jobs, never a page of its own in search results.
export const revalidate = 3600;
export const dynamicParams = false;

export function generateStaticParams() {
  return JOBS_SHOWS.map((show) => ({ show }));
}

export const metadata: Metadata = {
  ...jobsMetadata,
  robots: { index: false, follow: true },
};

export default async function JobsShowPage({
  params,
}: {
  params: Promise<{ show: string }>;
}) {
  const { show } = await params;
  return <JobsIndex params={{ show }} />;
}
