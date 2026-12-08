import { boundedRead } from "@/lib/boundedRead";
import { CACHE_CONTROL } from "@/lib/http/cache";
import { jsonResponse } from "@/lib/http/response";
import { adminDb, isFirebaseAdminConfigured } from "@/services/firebaseAdmin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const FIRESTORE_DEADLINE_MS = 1_500;

/**
 * GET /api/health reports that the app is serving and the commit it was built
 * from (the repository is public, so the commit is too; deploy.yml waits for
 * it). GET /api/health?deep=1 also reads one document with a short deadline.
 * Neither exposes configuration or error detail. The deep result is CDN-cached
 * briefly so the public check cannot be used to run up Firestore reads.
 */
export async function GET(request: Request): Promise<Response> {
  const deep = new URL(request.url).searchParams.get("deep") === "1";
  if (!deep) {
    return jsonResponse(
      { status: "ok", sha: process.env.BUILD_SHA || null },
      { headers: { "Cache-Control": CACHE_CONTROL.noStore } },
    );
  }

  const firestore = isFirebaseAdminConfigured()
    ? (
        await boundedRead(
          adminDb.collection("health").doc("ping").get(),
          FIRESTORE_DEADLINE_MS,
        )
      ).status
    : "unconfigured";
  const healthy = firestore === "resolved";
  return jsonResponse(
    {
      status: healthy ? "ok" : "degraded",
      firestore: healthy ? "ok" : firestore,
    },
    {
      status: healthy ? 200 : 503,
      headers: {
        "Cache-Control": "public, max-age=0, s-maxage=15",
      },
    },
  );
}
