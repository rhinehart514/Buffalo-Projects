"use server";

import type { ReactNode } from "react";

import { BuilderPeek, readBuilderPeek } from "./BuilderPeek";

/** Only a builder's own page: `/b/<handle>`, never a project or a share link. */
const BUILDER_PAGE = /^\/b\/([a-z0-9][a-z0-9-]{1,28}[a-z0-9])$/u;

/**
 * The builder a row in the directory opens beside it. Public data only; the
 * path comes from the browser, so anything but a builder's page is refused.
 */
export async function peekBuilder(href: string): Promise<ReactNode> {
  const handle = BUILDER_PAGE.exec(href)?.[1];
  if (!handle) {
    throw new Error("Only a builder's own page opens beside the grid.");
  }
  return <BuilderPeek handle={handle} record={await readBuilderPeek(handle)} />;
}
