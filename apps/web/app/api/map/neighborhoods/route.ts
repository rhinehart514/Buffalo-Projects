import type { NextResponse } from "next/server";
import { z } from "zod";

import { CACHE_CONTROL } from "@/lib/http/cache";
import { jsonResponse } from "@/lib/http/response";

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

type Coordinates = number | Coordinates[];

const coordinatesSchema: z.ZodType<Coordinates> = z.lazy(() =>
  z.union([z.number(), z.array(coordinatesSchema)]),
);

/** The map labels neighborhoods by name; the source's other fields go unused. */
const featureSchema = z.object({
  properties: z.object({ nbhdname: z.string().nullish() }).nullish(),
  geometry: z
    .object({ type: z.string(), coordinates: coordinatesSchema })
    .nullish(),
});

/** Five decimals is about one meter, well below what the map can draw. */
function roundCoordinates(value: Coordinates): Coordinates {
  return Array.isArray(value)
    ? value.map(roundCoordinates)
    : Math.round(value * 1e5) / 1e5;
}

function projectFeature({
  properties,
  geometry,
}: z.infer<typeof featureSchema>) {
  return {
    type: "Feature",
    properties: { nbhdname: properties?.nbhdname ?? null },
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
      return jsonResponse(EMPTY_FEATURE_COLLECTION, {
        headers: { "Cache-Control": CACHE_CONTROL.noStore },
      });
    }

    const data: unknown = await response.json();
    if (!isFeatureCollection(data)) {
      return jsonResponse(EMPTY_FEATURE_COLLECTION, {
        headers: { "Cache-Control": CACHE_CONTROL.noStore },
      });
    }

    return jsonResponse(
      {
        type: "FeatureCollection",
        features: data.features.flatMap((feature) => {
          const parsed = featureSchema.safeParse(feature);
          return parsed.success ? [projectFeature(parsed.data)] : [];
        }),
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
    return jsonResponse(EMPTY_FEATURE_COLLECTION, {
      headers: { "Cache-Control": CACHE_CONTROL.noStore },
    });
  }
}
