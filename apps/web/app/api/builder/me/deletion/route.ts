import { accountDeletionPreview } from "@/builders/deletionPreview";
import { verifyBuilderSubject } from "@/builders/requestAuth";
import { CACHE_CONTROL } from "@/lib/http/cache";
import { jsonResponse } from "@/lib/http/response";
import { adminDb } from "@/services/firebaseAdmin";

const headers = { "Cache-Control": CACHE_CONTROL.privateNoStore };

/** What deleting your own account would remove, counted. Read only. */
export async function GET(request: Request) {
  const viewer = await verifyBuilderSubject(request, { requireBuilder: true });
  if (!viewer) {
    return jsonResponse({ error: "Unauthorized" }, { status: 401, headers });
  }
  try {
    return jsonResponse(
      await accountDeletionPreview(adminDb, viewer.uid, viewer.email ?? null),
      {
        headers,
      },
    );
  } catch {
    return jsonResponse(
      { error: "Could not count what deletion removes. Try again." },
      { status: 500, headers },
    );
  }
}
