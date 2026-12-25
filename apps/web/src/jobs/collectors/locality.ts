import type { RawLocation } from "../types";

import { isWnyLocationText } from "@/places/geography";

export function conflictingWnyPlaces(
  location: string,
  descriptionText: string,
  detailCity?: string | null,
): string[] {
  const places = [
    ...descriptionText.matchAll(
      /\b([A-Z][a-z]+(?: [A-Z][a-z]+)?),\s*(?:NY|New York)\b/gu,
    ),
  ].map((match) => match[0]);
  const city = location.split(",")[0]?.trim().toLowerCase();
  const conflicts = places.filter(
    (place) =>
      isWnyLocationText(place) && place.split(",")[0]?.toLowerCase() !== city,
  );
  if (detailCity && detailCity.toLowerCase() !== city) {
    conflicts.push(detailCity);
  }
  return conflicts;
}

export function regionalFallbackLocation(location: string): RawLocation {
  return {
    raw: location,
    display: "Western New York",
    region: "NY",
    country: "US",
    city: null,
  };
}
