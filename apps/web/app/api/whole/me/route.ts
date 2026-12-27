import { buildJson } from "@/lib/http/response";
import { readRecordBody, recordRoute } from "@/projectRecord/http";
import { adminDb } from "@/services/firebaseAdmin";
import { wholeOpen, wholeOpenFor } from "@/whole/gate";
import { readMine, saveMine } from "@/whole/saved";
import { saveRequestSchema } from "@/whole/savedContract";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const closed = () => buildJson({ error: "Not found" }, 404);

/** GET /api/whole/me: what this person kept in the new app, and their projects. */
export async function GET(request: Request) {
  if (!wholeOpen()) {
    return closed();
  }
  return recordRoute(
    request,
    async (grant) =>
      wholeOpenFor(grant.principalId)
        ? buildJson(await readMine(adminDb, grant))
        : closed(),
    { personOnly: true },
  );
}

/** PUT /api/whole/me { from, state }: keep it. 409 when another window saved first. */
export async function PUT(request: Request) {
  if (!wholeOpen()) {
    return closed();
  }
  return recordRoute(
    request,
    async (grant) => {
      if (!wholeOpenFor(grant.principalId)) {
        return closed();
      }
      const input = await readRecordBody(request, saveRequestSchema);
      return buildJson(
        await saveMine(adminDb, grant.principalId, input, new Date()),
      );
    },
    { personOnly: true },
  );
}
