"use server";

import type { ReactNode } from "react";

const PROGRAM_PAGE = /^\/funding\/([a-z0-9][a-z0-9-]{1,80})$/u;

/** The program a row opens beside the list. The path comes from the browser, so only a program page is accepted. */
export async function peekFunding(href: string): Promise<ReactNode> {
  const id = PROGRAM_PAGE.exec(href)?.[1];
  if (!id) {
    throw new Error("Only a program's own page opens beside the list.");
  }
  // Loaded on first open, so the list page ships without the panel.
  const { FundingPeek } = await import("./FundingPeek");
  return <FundingPeek id={id} />;
}
