import { buildJson } from "@/lib/http/response";
import { projectImportRequest } from "@/projectImport/http";
import { runImport } from "@/projectImport/store";
import { ensureShownWorkProjects } from "@/projectImport/workProject";
import { markWaitlistProject } from "@/waitlist/store";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 120;

/** POST /api/project-import/run: read GitHub again with the stored token. */
export function POST(request: Request) {
  return projectImportRequest(request, async (uid) => {
    const result = await runImport(uid);
    if ("error" in result) {
      return buildJson(
        {
          error:
            result.error === "not_connected"
              ? "Connect GitHub first"
              : "GitHub turned the token down; connect again",
        },
        result.error === "not_connected" ? 409 : 502,
      );
    }
    await ensureShownWorkProjects(uid);
    await markWaitlistProject(uid);
    return buildJson(result);
  });
}
