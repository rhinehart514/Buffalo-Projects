import { NextResponse } from "next/server";

import { resolvePublicSpaceProjection } from "@/composition/publicSpaces";

interface Params {
  params: Promise<{ idOrSlug: string }>;
}

/**
 * Public-safe Space reads intentionally use the published projection. Draft,
 * paused, and withdrawn records are not exposed as a public API resource;
 * the legacy 469 page remains a compatibility narrative until its operator
 * explicitly accepts and authors the record.
 */
export function createGetSpace(
  resolveSpace: typeof resolvePublicSpaceProjection = resolvePublicSpaceProjection,
) {
  return async function getSpace(_request: Request, { params }: Params) {
    const { idOrSlug } = await params;
    let identifier: string;
    try {
      identifier = decodeURIComponent(idOrSlug).trim();
    } catch {
      return NextResponse.json(
        { error: "Invalid Space identifier" },
        { status: 400 },
      );
    }
    const space = await resolveSpace(identifier);
    if (!space) {
      return NextResponse.json({ error: "Space not found" }, { status: 404 });
    }

    return NextResponse.json(
      { space },
      {
        headers: {
          "Cache-Control":
            "public, max-age=60, s-maxage=300, stale-while-revalidate=600",
        },
      },
    );
  };
}
