import { NextResponse } from "next/server";

const BUFFALO_NEIGHBORHOODS_SOURCE =
  "https://data.buffalony.gov/resource/ekfg-mtu8.geojson?$limit=100";

const EMPTY_FEATURE_COLLECTION = {
  type: "FeatureCollection",
  features: [],
} as const;

export const revalidate = 86_400;

function isFeatureCollection(
  value: unknown,
): value is { type: "FeatureCollection"; features: unknown[] } {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  const candidate = value as Record<string, unknown>;
  return (
    candidate["type"] === "FeatureCollection" &&
    Array.isArray(candidate["features"])
  );
}

export async function GET(): Promise<NextResponse> {
  try {
    const response = await fetch(BUFFALO_NEIGHBORHOODS_SOURCE, {
      next: { revalidate },
    });

    if (!response.ok) {
      return NextResponse.json(EMPTY_FEATURE_COLLECTION, {
        headers: { "Cache-Control": "no-store" },
      });
    }

    const data: unknown = await response.json();
    if (!isFeatureCollection(data)) {
      return NextResponse.json(EMPTY_FEATURE_COLLECTION, {
        headers: { "Cache-Control": "no-store" },
      });
    }

    return NextResponse.json(data, {
      headers: {
        "Cache-Control":
          "public, s-maxage=86400, stale-while-revalidate=604800",
        "X-Data-Source": "Open Data Buffalo",
      },
    });
  } catch {
    return NextResponse.json(EMPTY_FEATURE_COLLECTION, {
      headers: { "Cache-Control": "no-store" },
    });
  }
}
