import "server-only";

import { createHash } from "node:crypto";

import { RECORD_LIMITS } from "@buffalo/schema";
import type { Firestore } from "firebase-admin/firestore";
import { z } from "zod";

import { ideaName, isAddress } from "./keepWords";
import { addAddressProject } from "./read/claim";
import { createProject, personGrant } from "./store";

import type {
  DoorIntentContext,
  DoorIntentHandler,
} from "@/emailDoor/contracts";
import { adminDb } from "@/services/firebaseAdmin";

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

const keepDoorPayloadSchema = z.object({ said: keepSaidSchema });

/** Opening the emailed link keeps the project typed before it. */
export const keepProjectDoor: DoorIntentHandler = async (
  payload,
  { uid }: DoorIntentContext,
) => {
  const { said } = keepDoorPayloadSchema.parse(payload);
  await keepProject(adminDb, uid, said, new Date());
  return { said: "Kept. Only you see it." };
};
