import "server-only";

import { linkProject } from "./sharedProjectView";

import type { Exchange, LinkView } from "@/exchanges/contracts";
import {
  readSharedProject,
  type ProjectView,
} from "@/projectRecord/publicRead";
import { adminDb } from "@/services/firebaseAdmin";

/**
 * What a person sees of one project that was shared with them: the project's
 * record as a link reader reads it (its name, where it lives, and what its
 * sources said, each with the source that said it). One Project, one place:
 * this is the record, never a copy. Nothing about the owner's other projects
 * is read.
 */

async function sharedWith(
  uid: string,
  exchange: Pick<Exchange, "about">,
): Promise<ProjectView | null> {
  const projectId = exchange.about?.projectId;
  // A Grid entry's name ("owner/repo") never names a Project record.
  if (!projectId || projectId.includes("/")) {
    return null;
  }
  const page = await readSharedProject(adminDb, { projectId, ownerUid: uid });
  return page?.project ?? null;
}

/** The picture this reader may load, when there is one. */
export async function sharedPicture(
  uid: string,
  exchange: Pick<Exchange, "about">,
): Promise<string | null> {
  return (await sharedWith(uid, exchange))?.picture ?? null;
}

/** Whether this reader may pass the project on: anyone holding a live link may. */
export async function canPassOn(
  uid: string,
  exchange: Pick<Exchange, "about">,
): Promise<boolean> {
  return (await sharedWith(uid, exchange)) !== null;
}

/** The shared project, or null once it is gone or its sender no longer owns it. */
export async function sharedProject(
  uid: string,
  exchange: Pick<Exchange, "about">,
  nowMs: number,
): Promise<NonNullable<LinkView["project"]> | null> {
  const view = await sharedWith(uid, exchange);
  return view ? linkProject(view, nowMs) : null;
}
