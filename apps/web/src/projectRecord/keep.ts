import "server-only";

import { createHash } from "node:crypto";

import { PROJECT_HEADINGS, RECORD_LIMITS } from "@buffalo/schema";
import type { Firestore } from "firebase-admin/firestore";
import { z } from "zod";

import { PICKS_MAX } from "./added";
import { addToProject } from "./addedStore";
import { ideaName, isAddress } from "./keepWords";
import { addAddressProject } from "./read/claim";
import { repoFullName } from "./repoName";
import { changeBrief, createProject, personGrant } from "./store";

import type {
  DoorIntentContext,
  DoorIntentHandler,
} from "@/emailDoor/contracts";
import { addedPathSchema } from "@/listings/item";
import { adminDb } from "@/services/firebaseAdmin";
import { readWants, mutateWeek } from "@/week/service";
import { WANTS } from "@/week/wants";

/**
 * What someone typed into "What are you building?": an address of something
 * made, or an idea in their own words. Both become a private Project.
 */
export const keepSaidSchema = z.string().trim().min(3).max(500);

/**
 * Keep what was typed as the person's own private Project. An address is read
 * as /check reads it and checked nightly; an idea is its owner's words and
 * stays at Idea until a source shows more. Keeping the same idea twice
 * returns the first.
 */
export async function keepProject(
  db: Firestore,
  uid: string,
  said_: string,
  now: Date,
): Promise<{ projectId: string }> {
  const said = keepSaidSchema.parse(said_);
  if (isAddress(said)) {
    return addAddressProject(db, uid, said, now);
  }
  const words = said.replace(/\s+/gu, " ");
  const project = await createProject(
    db,
    personGrant(uid),
    {
      name: ideaName(words).slice(0, RECORD_LIMITS.nameLength),
      line: words.slice(0, RECORD_LIMITS.lineLength),
      status: "active",
      clientId: `idea:${createHash("sha256").update(words.toLowerCase()).digest("hex").slice(0, 24)}`,
    },
    now,
  );
  return { projectId: project.id };
}

/**
 * What the start flow sends with an emailed link: the sentence or the
 * repositories, where they're going, and the company answers tapped on the
 * way. Opening the link keeps all of it; nothing is asked again.
 */
export const keepDoorPayloadSchema = z
  .object({
    said: keepSaidSchema.optional(),
    repos: z.array(z.string().trim().min(3).max(200)).max(10).optional(),
    heading: z.enum(PROJECT_HEADINGS).optional(),
    lines: z.array(z.string().trim().min(1).max(400)).max(6).optional(),
    /** Pages picked on the way in, added to the first project kept. */
    picks: z.array(addedPathSchema).max(PICKS_MAX).optional(),
    /** What they want from Buffalo; links sent before this have none. */
    wants: z.array(z.enum(WANTS)).max(WANTS.length).optional(),
  })
  .refine((p) => Boolean(p.said) || Boolean(p.repos?.length), {
    message: "Nothing to keep.",
  });

/** Opening the emailed link keeps the project (or projects) started before it. */
export const keepProjectDoor: DoorIntentHandler = async (
  payload,
  { uid }: DoorIntentContext,
) => {
  const {
    said,
    repos = [],
    heading,
    lines = [],
    picks = [],
    wants = [],
  } = keepDoorPayloadSchema.parse(payload);
  const now = new Date();
  const grant = personGrant(uid);
  const words = said
    ? [said]
    : repos.flatMap((repo) => {
        const name = repoFullName(repo);
        return name ? [`https://github.com/${name}`] : [];
      });
  let kept = 0;
  for (const text of words) {
    const { projectId } = await keepProject(adminDb, uid, text, now);
    if (kept === 0) {
      for (const path of picks) {
        // One taken down since it was picked never stops the project.
        await addToProject(adminDb, grant, projectId, path, now).catch(
          () => undefined,
        );
      }
    }
    kept += 1;
    if (heading) {
      await changeBrief(
        adminDb,
        grant,
        projectId,
        { op: "write", section: "heading", text: heading },
        now,
      );
    }
    for (const line of lines) {
      await changeBrief(
        adminDb,
        grant,
        projectId,
        { op: "write", section: "company", text: line },
        now,
      );
    }
  }
  // Theirs only, and never over what their account already holds.
  if (kept && wants.length && !(await readWants(adminDb, uid)).length) {
    await mutateWeek(adminDb, uid, { action: "wants", wants }, now);
  }
  return {
    said:
      kept === 1
        ? "Kept. Only you see it."
        : `Kept ${kept} projects. Only you see them.`,
  };
};
