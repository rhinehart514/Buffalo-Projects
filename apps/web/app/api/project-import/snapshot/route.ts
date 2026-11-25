import { z } from "zod";

import { readTextWithinLimit } from "@/lib/http/body";
import { buildJson } from "@/lib/http/response";
import { importedProjectSchema } from "@/projectImport/github";
import { projectImportRequest } from "@/projectImport/http";
import { saveImport } from "@/projectImport/store";
import { ensureShownWorkProjects } from "@/projectImport/workProject";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const MAX_BYTES = 768 * 1024;

const bodySchema = z.object({
  login: z.string().min(1).max(39),
  projects: z.array(importedProjectSchema).max(200),
});

/**
 * POST /api/project-import/snapshot: the same import, read on the builder's
 * own machine with their `gh` login and pushed with their API key. Lets the
 * grid work before a read-only GitHub App exists.
 */
export function POST(request: Request) {
  return projectImportRequest(request, async (uid) => {
    const length = Number(request.headers.get("Content-Length") ?? "0");
    if (length > MAX_BYTES) {
      return buildJson({ error: "Snapshot is too large" }, 413);
    }
    const text = await readTextWithinLimit(request, MAX_BYTES);
    if (text === null) {
      return buildJson({ error: "Snapshot is too large" }, 413);
    }
    const parsed = bodySchema.safeParse(JSON.parse(text));
    if (!parsed.success) {
      return buildJson(
        { error: "Snapshot does not match the import format" },
        400,
      );
    }
    await saveImport(uid, {
      login: parsed.data.login,
      source: "push",
      projects: parsed.data.projects,
    });
    await ensureShownWorkProjects(uid);
    return buildJson({ count: parsed.data.projects.length });
  });
}
