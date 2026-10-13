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

/** Five decimals is about one meter, well below what the map can draw. */
function roundCoordinates(value: unknown): unknown {
  if (typeof value === "number") {
    return Math.round(value * 1e5) / 1e5;
  }
  return Array.isArray(value) ? value.map(roundCoordinates) : value;
}

/** The map labels neighborhoods by name; the source's other fields go unused. */
function projectFeature(feature: unknown) {
  const { properties, geometry } = (feature ?? {}) as {
    properties?: Record<string, unknown> | null;
    geometry?: { type?: unknown; coordinates?: unknown } | null;
  };
  return {
    type: "Feature",
    properties: { nbhdname: properties?.["nbhdname"] ?? null },
    geometry: geometry
      ? {
          type: geometry.type,
          coordinates: roundCoordinates(geometry.coordinates),
        }
      : null,
  };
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

    return NextResponse.json(
      {
        type: "FeatureCollection",
        features: data.features.map(projectFeature),
      },
      {
        headers: {
          "Cache-Control":
            "public, max-age=86400, s-maxage=86400, stale-while-revalidate=604800",
          "X-Data-Source": "Open Data Buffalo",
        },
      },
    );
  } catch {
    return NextResponse.json(EMPTY_FEATURE_COLLECTION, {
      headers: { "Cache-Control": "no-store" },
    });
  }
}
