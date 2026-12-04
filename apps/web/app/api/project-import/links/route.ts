import { z } from "zod";

import { readBuildBody } from "@/lib/http/body";
import { buildJson } from "@/lib/http/response";
import { projectImportRequest } from "@/projectImport/http";
import { githubRepoOf, normalizeAddress } from "@/projectImport/linkAddress";
import { readLinkedProject } from "@/projectImport/links";
import { findProject, LINKED_OWNER } from "@/projectImport/model";
import {
  addLinkedProject,
  readImportState,
  removeLinkedProject,
  setProjectSite,
} from "@/projectImport/store";
import { ensureWorkProjectQuietly } from "@/projectImport/workProject";
import { markWaitlistProject } from "@/waitlist/store";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const addSchema = z.object({ url: z.string().trim().min(4).max(500) });
const removeSchema = z.object({
  id: z.string().regex(new RegExp(`^${LINKED_OWNER}/[\\w.-]+$`)),
});

const attachSchema = z.object({
  id: z.string().regex(/^[\w.-]+\/[\w.-]+$/),
  url: z.string().trim().min(4).max(500),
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

/**
 * PUT /api/project-import/links: give one of your projects its address. The
 * page is read now, and its Stage is what the row will show.
 */
export function PUT(request: Request) {
  return projectImportRequest(request, async (uid) => {
    const { id, url } = await readBuildBody(request, attachSchema);
    const state = await readImportState(uid);
    if (!state || !findProject(state, id)) {
      return buildJson({ error: "Not found" }, 404);
    }
    const address = normalizeAddress(url);
    if (address && githubRepoOf(address)) {
      return buildJson(
        {
          error: "That’s a repo. Connect GitHub to read it.",
          code: "github",
        },
        422,
      );
    }
    const now = new Date();
    const read = await readLinkedProject(url, now);
    if ("problem" in read) {
      return buildJson({ error: PROBLEMS[read.problem] }, 422);
    }
    const site = {
      url: read.project.liveUrl ?? address?.href ?? url,
      status: read.status,
      checkedAt: now.toISOString(),
    };
    const kept = await setProjectSite(uid, id, site, {
      description: read.project.description,
      pictureUrl: read.project.pictureUrl ?? null,
      iconUrl: read.project.iconUrl,
    });
    // The page reloads its rows, so the Stage it shows is the row's own.
    return kept
      ? buildJson({ ok: true })
      : buildJson({ error: "Not found" }, 404);
  });
}
