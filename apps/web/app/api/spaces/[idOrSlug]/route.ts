import { NextResponse } from "next/server";

import { resolvePublicSpaceProjection } from "@/spaces/publicResolver";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";

interface Params {
  params: Promise<{ idOrSlug: string }>;
}

/**
 * Public-safe Space reads intentionally use the published projection. Draft,
 * paused, and withdrawn records are not exposed as a public API resource;
 * the legacy 469 page remains a compatibility narrative until its operator
 * explicitly accepts and authors the record.
 */
export async function GET(_request: Request, { params }: Params) {
  const { idOrSlug } = await params;
  const identifier = decodeURIComponent(idOrSlug).trim();
  const space = await resolvePublicSpaceProjection(identifier);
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
}
