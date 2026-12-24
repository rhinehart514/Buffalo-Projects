import { CACHE_CONTROL } from "@/lib/http/cache";
import { jsonResponse } from "@/lib/http/response";
import type { PublicMapObjectInspectorProjection } from "@/search/projections";

const PUBLIC_MAP_ID = /^[a-z0-9][a-z0-9:.-]{1,180}$/u;

interface PublicMapObjectDependencies {
  getProjection: (
    itemId: string,
  ) =>
    | PublicMapObjectInspectorProjection
    | null
    | Promise<PublicMapObjectInspectorProjection | null>;
}

export function createPublicMapObjectHandler({
  getProjection,
}: PublicMapObjectDependencies) {
  return async function getPublicMapObject(itemId: string): Promise<Response> {
    if (!PUBLIC_MAP_ID.test(itemId)) {
      return jsonResponse(
        { error: "Invalid public Map identity" },
        {
          status: 400,
          headers: { "Cache-Control": CACHE_CONTROL.privateNoStore },
        },
      );
    }
    const projection = await getProjection(itemId);
    if (!projection) {
      return jsonResponse(
        { error: "Public Map object not found" },
        {
          status: 404,
          headers: { "Cache-Control": CACHE_CONTROL.privateNoStore },
        },
      );
    }
    return jsonResponse(projection, {
      headers: {
        "Cache-Control":
          "public, max-age=300, s-maxage=300, stale-while-revalidate=3600",
        "X-Content-Type-Options": "nosniff",
      },
    });
  };
}
