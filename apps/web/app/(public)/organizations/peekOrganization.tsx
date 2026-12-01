"use server";

import type { ReactNode } from "react";

import { OrganizationPeek } from "./OrganizationPeek";

import { ensureOrganizationRecord } from "@/lib/organizationRecordSync";

/** The pages beside Organizations that share their `/organizations/<x>` shape. */
const NOT_ORGANIZATIONS = new Set(["add"]);

/** Only an Organization's own page, never a claim, correction or other site. */
const ORGANIZATION_PAGE = /^\/organizations\/([a-z0-9][a-z0-9-]{0,200})$/u;

/**
 * The Organization a row in the directory opens beside it. Public data only;
 * the path comes from the browser, so anything but an Organization's page is
 * refused.
 */
export async function peekOrganization(href: string): Promise<ReactNode> {
  const slug = ORGANIZATION_PAGE.exec(href)?.[1];
  if (!slug || NOT_ORGANIZATIONS.has(slug)) {
    throw new Error("Only an Organization's own page opens beside the grid.");
  }
  // As on the directory: roles a team posted count only once loaded.
  await ensureOrganizationRecord();
  return <OrganizationPeek slug={slug} />;
}
