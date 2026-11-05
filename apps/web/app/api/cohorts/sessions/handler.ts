import type { PublishedEventRead } from "@/composition/publicReads";
import { CACHE_CONTROL } from "@/lib/http/cache";
import { jsonResponse } from "@/lib/http/response";

export async function handlePublicCohortSessions(
  list: () => Promise<readonly PublishedEventRead[]>,
): Promise<Response> {
  try {
    return jsonResponse(
      { data: await list() },
      {
        // Published sessions only; a short CDN window bounds unpublish delay.
        headers: {
          "Cache-Control":
            "public, max-age=60, s-maxage=60, stale-while-revalidate=300",
        },
      },
    );
  } catch {
    return jsonResponse(
      { error: "Sessions are unavailable" },
      {
        status: 503,
        headers: { "Cache-Control": CACHE_CONTROL.privateNoStore },
      },
    );
  }
}
