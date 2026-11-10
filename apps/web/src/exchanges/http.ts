import "server-only";

import { builderRequest } from "@/builders/request";
import { getBuilder } from "@/builders/service";

/** A signed-in session or the person's own agent key: both act as the owner. */
export function recordRequest(
  request: Request,
  operation: (uid: string) => Promise<Response>,
): Promise<Response> {
  return builderRequest(request, operation, {
    credentials: "session-or-key",
    discloseForbidden: true,
    invalidMessage: "Invalid request",
    unavailableMessage: "Unable to complete this operation.",
    logPrefix: "[record] operation failed",
  });
}

/**
 * The name the other side is shown. A link must still open when the sender's
 * stored record can't be read, so any failure falls back to a plain phrase.
 */
export async function senderName(uid: string): Promise<string> {
  try {
    return (await getBuilder(uid))?.name?.trim() || "Someone in Buffalo";
  } catch {
    return "Someone in Buffalo";
  }
}
