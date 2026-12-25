"use server";

import type { ReactNode } from "react";

const PLACE_PAGE = /^\/places-to-sell\/([a-z0-9][a-z0-9-]{1,80})$/u;

/** The place a row opens beside the list. The path comes from the browser, so only a place's page is accepted. */
export async function peekPlace(href: string): Promise<ReactNode> {
  const id = PLACE_PAGE.exec(href)?.[1];
  if (!id) {
    throw new Error("Only a place's own page opens beside the list.");
  }
  // Loaded on first open, so the list page ships without the panel.
  const { PlacePeek } = await import("./PlacePeek");
  return <PlacePeek id={id} />;
}
