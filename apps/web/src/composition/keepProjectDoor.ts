import "server-only";

import { PROJECT_HEADINGS } from "@buffalo/schema";
import { z } from "zod";

import { WANTS } from "@/builders/wants";
import { readWants, writeWants } from "@/builders/wantsStore";
import { defineDoor, type DoorIntentContext } from "@/emailDoor/contracts";
import { addedPathSchema } from "@/listings/item";
import { PICKS_MAX } from "@/projectRecord/added";
import { addToProject } from "@/projectRecord/addedStore";
import { keepProject, keepSaidSchema } from "@/projectRecord/keep";
import { repoFullName } from "@/projectRecord/repoName";
import { changeBrief, loadProject, personGrant } from "@/projectRecord/store";
import { adminDb } from "@/services/firebaseAdmin";

/**
 * What the start flow sends with an emailed link: the sentence or the
 * repositories, where they're going, and the company answers tapped on the
 * way. Opening the link keeps all of it; nothing is asked again.
 */
const keepDoorPayloadSchema = z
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

async function finishKeepProjectDoor(
  {
    said,
    repos = [],
    heading,
    lines = [],
    picks = [],
    wants = [],
  }: z.output<typeof keepDoorPayloadSchema>,
  { uid }: DoorIntentContext,
): Promise<{ said: string }> {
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
    const notes = [
      ...(heading ? [{ section: "heading" as const, text: heading }] : []),
      ...lines.map((text) => ({ section: "company" as const, text })),
    ];
    let version = notes.length
      ? (await loadProject(adminDb, projectId)).brief.version
      : 1;
    for (const note of notes) {
      const changed = await changeBrief(
        adminDb,
        grant,
        projectId,
        { op: "write", ...note, expectedVersion: version },
        now,
      );
      ({ version } = changed.brief);
    }
  }
  // Theirs only, and never over what their account already holds.
  if (kept && wants.length && !(await readWants(adminDb, uid)).length) {
    await writeWants(adminDb, uid, wants, now);
  }
  return {
    said:
      kept === 1
        ? "Kept. Only you see it."
        : `Kept ${kept} projects. Only you see them.`,
  };
}

/** Opening the emailed link keeps the project (or projects) started before it. */
export const keepProjectDoor = defineDoor({
  kind: "keepProject",
  phrase: "keep your project",
  payload: keepDoorPayloadSchema,
  finish: finishKeepProjectDoor,
});
