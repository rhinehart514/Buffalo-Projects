import { z } from "zod";

import type { ProjectInviteKind } from "@/domain/projectContract";
import { coOwnedRowId, projectPath } from "@/profile/paths";

const refusalSchema = z.object({ code: z.string().optional() });

/** Where someone signed out goes to accept: /beta, and back here after. */
export function inviteDoorHref(token: string): string {
  return `/beta?redirect=${encodeURIComponent(`/invite/${token}`)}`;
}

/** Where an accepted invite lands: a co-owner on the project's own page. */
export function acceptedLanding(
  kind: ProjectInviteKind,
  projectId: string,
): string {
  return kind === "co_owner"
    ? projectPath({ id: coOwnedRowId(projectId) })
    : "/app";
}

/** What accepting says, naming the project they joined. */
export function acceptedSaying(kind: ProjectInviteKind, title: string): string {
  return kind === "co_owner"
    ? `You co-own ${title} now.`
    : `You joined ${title}.`;
}

/**
 * Send the answer. A signed-in account with no Builder yet is refused with
 * `profile_required`; make its Builder in place and send once more.
 */
export async function answerInvite(
  send: () => Promise<Response>,
  ensureBuilder: () => Promise<boolean>,
): Promise<Response> {
  const first = await send();
  if (first.status !== 409) {
    return first;
  }
  const body = refusalSchema.safeParse(
    await first
      .clone()
      .json()
      .catch(() => null),
  );
  if (!body.success || body.data.code !== "profile_required") {
    return first;
  }
  return (await ensureBuilder()) ? send() : first;
}
