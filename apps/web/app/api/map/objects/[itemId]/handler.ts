import { NextResponse } from "next/server";

import type { PublicMapObjectInspectorProjection } from "@/map/projections";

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
      return NextResponse.json(
        { error: "Invalid public Map identity" },
        {
          status: 400,
          headers: { "Cache-Control": "private, no-store" },
        },
      );
    }
    const projection = await getProjection(itemId);
    if (!projection) {
      return NextResponse.json(
        { error: "Public Map object not found" },
        {
          status: 404,
          headers: { "Cache-Control": "private, no-store" },
        },
      );
    }
    return NextResponse.json(projection, {
      headers: {
        "Cache-Control":
          "public, max-age=300, s-maxage=300, stale-while-revalidate=3600",
        "X-Content-Type-Options": "nosniff",
      },
    });
  };
}
