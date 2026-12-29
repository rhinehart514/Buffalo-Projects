import { buildJson } from "@/lib/http/response";
import { readRecordBody, recordRoute } from "@/projectRecord/http";
import { adminDb } from "@/services/firebaseAdmin";
import { readMine, saveMine } from "@/whole/saved";
import { saveRequestSchema } from "@/whole/savedContract";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** GET /api/whole/me: what this person keeps on home, and their projects. */
export async function GET(request: Request) {
  return recordRoute(
    request,
    async (grant) => buildJson(await readMine(adminDb, grant)),
    { personOnly: true },
  );
}

/** PUT /api/whole/me { from, state }: keep it. 409 when another window saved first. */
export async function PUT(request: Request) {
  return recordRoute(
    request,
    async (grant) => {
      const input = await readRecordBody(request, saveRequestSchema);
      return buildJson(
        await saveMine(adminDb, grant.principalId, input, new Date()),
      );
    },
    { personOnly: true },
  );
}
