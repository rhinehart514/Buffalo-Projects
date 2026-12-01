"use server";

import type { ReactNode } from "react";

import { JobPeek } from "./JobPeek";

import { ensureOrganizationRecord } from "@/lib/organizationRecordSync";

/** Only a role's own page: `/jobs/<slug>`, never a hub or another site. */
const JOB_PAGE = /^\/jobs\/([a-z0-9][a-z0-9-]{0,200})$/u;

/**
 * The role a row in the jobs grid opens beside it. Public data only; the
 * path comes from the browser, so anything but a role's page is refused.
 */
export async function peekJob(href: string): Promise<ReactNode> {
  const slug = JOB_PAGE.exec(href)?.[1];
  if (!slug) {
    throw new Error("Only a role's own page opens beside the grid.");
  }
  await ensureOrganizationRecord();
  return <JobPeek jobId={slug} />;
}
