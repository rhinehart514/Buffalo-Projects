import { z } from "zod";

import { readBuildBody } from "@/lib/http/body";
import { buildJson } from "@/lib/http/response";
import { projectImportRequest } from "@/projectImport/http";
import { namedProject } from "@/projectImport/named";
import { addLinkedProject } from "@/projectImport/store";
import { ensureWorkProjectQuietly } from "@/projectImport/workProject";
import { markWaitlistProject } from "@/waitlist/store";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const addSchema = z.object({
  name: z.string().trim().min(1).max(120),
  line: z.string().trim().max(500).optional(),
  address: z.string().trim().max(500).optional(),
});

/**
 * POST /api/project-import/named: add something by its name: an idea with no
 * address yet, or a shop whose page we can't read. Nothing is fetched.
 */
export function POST(request: Request) {
  return projectImportRequest(request, async (uid) => {
    const input = await readBuildBody(request, addSchema);
    const project = namedProject(input, new Date());
    const { existing } = await addLinkedProject(uid, project);
    await ensureWorkProjectQuietly(uid, existing?.id ?? project.fullName);
    await markWaitlistProject(uid);
    return existing
      ? buildJson({ ...existing, existing: true }, 200)
      : buildJson({ id: project.fullName, name: project.name }, 201);
  });
}
