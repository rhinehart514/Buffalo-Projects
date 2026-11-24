import { z } from "zod";

import { readBuildBody } from "@/lib/http/body";
import { buildJson } from "@/lib/http/response";
import { projectImportRequest } from "@/projectImport/http";
import { githubRepoOf, normalizeAddress } from "@/projectImport/linkAddress";
import { readLinkedProject } from "@/projectImport/links";
import { LINKED_OWNER } from "@/projectImport/model";
import { addLinkedProject, removeLinkedProject } from "@/projectImport/store";
import { ensureWorkProjectQuietly } from "@/projectImport/workProject";
import { markWaitlistProject } from "@/waitlist/store";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const addSchema = z.object({ url: z.string().trim().min(4).max(500) });
const removeSchema = z.object({
  id: z.string().regex(new RegExp(`^${LINKED_OWNER}/[\\w.-]+$`)),
});

const PROBLEMS = {
  "not-public":
    "That isn’t an address we can read. It needs to be a public page.",
  "no-answer": "That page didn’t answer. Check the address and try again.",
} as const;

/** POST /api/project-import/links: add something you made by its address. */
export function POST(request: Request) {
  return projectImportRequest(request, async (uid) => {
    const { url } = await readBuildBody(request, addSchema);
    const read = await readLinkedProject(url, new Date());
    if ("problem" in read) {
      return buildJson({ error: PROBLEMS[read.problem] }, 422);
    }
    const address = normalizeAddress(url);
    const repo = address ? githubRepoOf(address) : null;
    const { existing } = await addLinkedProject(
      uid,
      read.project,
      undefined,
      repo ? [`${repo.owner}/${repo.repo}`] : [],
    );
    await ensureWorkProjectQuietly(uid, existing?.id ?? read.project.fullName);
    await markWaitlistProject(uid);
    return existing
      ? buildJson({ ...existing, existing: true }, 200)
      : buildJson(
          {
            id: read.project.fullName,
            name: read.project.name,
            // The page hid behind a wall: the person names it themselves.
            walled: read.walled === true,
          },
          201,
        );
  });
}

/** DELETE /api/project-import/links: take one back off the table. */
export function DELETE(request: Request) {
  return projectImportRequest(request, async (uid) => {
    const { id } = await readBuildBody(request, removeSchema);
    await removeLinkedProject(uid, id);
    return buildJson({ ok: true });
  });
}
