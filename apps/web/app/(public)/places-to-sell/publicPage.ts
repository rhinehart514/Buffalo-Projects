import type { PublicPageDescriptor } from "@/lib/publicPages";
import {
  listSellingPlaces,
  SELLING_PATH,
  sellingCheckedAt,
  sellingPlacePath,
} from "@/selling/catalog";

const LLMS_DESCRIPTION =
  "Markets, shops, shared kitchens and studios around Buffalo and Western New York for people who make food, crafts or art: who is taking new makers, how to apply and by when. Every fact is quoted from the place's own page and checked against it; where a page doesn't say, it says so. MCP: find_places_to_sell (one place by its placeId).";

/** The list and one page per place. */
export function sellingPublicPages(today?: string): PublicPageDescriptor[] {
  const places = listSellingPlaces(today);
  return [
    {
      path: SELLING_PATH,
      discovery: {
        llms: {
          label: "Places to sell what you make in Buffalo and WNY",
          description: LLMS_DESCRIPTION,
        },
        agents: { label: "Places to sell what you make in Buffalo and WNY" },
      },
      lastModified: sellingCheckedAt(places) ?? "2026-12-25",
      changeFrequency: "daily",
      priority: 0.8,
    },
    ...places.map(
      (place): PublicPageDescriptor => ({
        path: sellingPlacePath(place.id),
        lastModified: place.checkedAt,
        changeFrequency: "weekly",
        priority: 0.5,
      }),
    ),
  ];
}
