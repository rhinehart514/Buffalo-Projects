"use server";

import { recordIdSchema } from "@buffalo/schema";
import type { ReactNode } from "react";

import { AskPeek, readAskPeek } from "./AskPeek";

const ASK_PAGE = /^\/asks\/([^/?#]+)$/u;

/**
 * The ask a row in the asks list opens beside it. Public data only; the path
 * comes from the browser, so anything but an ask's own page is refused.
 */
export async function peekAsk(href: string): Promise<ReactNode> {
  const id = ASK_PAGE.exec(href)?.[1];
  if (!id || !recordIdSchema.safeParse(id).success) {
    throw new Error("Only an ask's own page opens beside the grid.");
  }
  return <AskPeek id={id} found={await readAskPeek(id)} />;
}
