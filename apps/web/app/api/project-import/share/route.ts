import { buildJson } from "@/lib/http/response";
import { createShare, revokeShare } from "@/projectImport/store";
import { siteUrl } from "@/agentDelegation/repositoryTasks";
import { projectImportRequest } from "@/projectImport/http";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** POST /api/project-import/share: make (or replace) the public read-only link. */
export function POST(request: Request) {
  return projectImportRequest(request, async (uid) => {
    const token = await createShare(uid);
    return buildJson({ token, url: `${siteUrl()}/grid/${token}` });
  });
}

/** DELETE /api/project-import/share: turn the link off. */
export function DELETE(request: Request) {
  return projectImportRequest(request, async (uid) => {
    await revokeShare(uid);
    return buildJson({ ok: true });
  });
}
