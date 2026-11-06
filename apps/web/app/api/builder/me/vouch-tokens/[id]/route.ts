import { selectBuilderIdentity } from "@/builders/requestIdentity";
import { CACHE_CONTROL } from "@/lib/http/cache";
import { jsonResponse, nextResponse } from "@/lib/http/response";
import { revokeVouchToken } from "@/vouches/vouchService";

interface Params {
  params: Promise<{ id: string }>;
}

type RevokeResponse = { error: string };

function privateJson(body: RevokeResponse, status = 200) {
  return jsonResponse(body, {
    status,
    headers: { "Cache-Control": CACHE_CONTROL.privateNoStore },
  });
}

export async function DELETE(request: Request, { params }: Params) {
  const decoded = await selectBuilderIdentity(request, "session-or-key", {
    requireBuilder: true,
  });
  if (!decoded) {
    return privateJson({ error: "Unauthorized" }, 401);
  }

  const { id } = await params;
  try {
    const result = await revokeVouchToken(decoded.uid, id);
    if (!result.ok) {
      if (result.reason === "not_found") {
        return privateJson({ error: "Token not found" }, 404);
      }
      return privateJson({ error: "Not authorized" }, 403);
    }
  } catch {
    return privateJson({ error: "Failed to revoke vouch token" }, 500);
  }

  return nextResponse(null, {
    status: 204,
    headers: { "Cache-Control": CACHE_CONTROL.privateNoStore },
  });
}
