import { mapIdentity } from "./contracts";
import { openingSavedAs } from "./openingSaves";

import { addedPathSchema } from "@/listings/item";
import {
  LISTING_KINDS,
  listingAt,
  listingSavedAs,
  NIGHT,
} from "@/listings/kinds";

/*
 * One saved thing, one id. The map saves an item by its map id
 * (`event:<id>`, `organization:<id>`); a page saves by its own address. An
 * event's page and its map item spell the same id, so an event saved from
 * both is one save. The map has no item for a single job or a program, so
 * `job:` and `funding:` belong to pages alone. Any other opening is saved
 * under its key (`openingSaves.ts`), which names no listing and no map item.
 */

/** The id a page is saved under, or null when it isn't something to save. */
export function savedIdOf(path: string): string | null {
  const listing = addedPathSchema.safeParse(path).success
    ? listingAt(path)
    : null;
  if (!listing) {
    return null;
  }
  const id =
    listing.id === null
      ? NIGHT.saved
      : LISTING_KINDS[listing.kind].saved + listing.id;
  return mapIdentity.safeParse(id).success ? id : null;
}

/** The page a saved id names, or null for an item only the map has. */
export function savedPathOf(id: string): string | null {
  const listing = listingSavedAs(id);
  if (!listing) {
    return null;
  }
  const path =
    listing.id === null
      ? NIGHT.path
      : LISTING_KINDS[listing.kind].pages + listing.id;
  return addedPathSchema.safeParse(path).success ? path : null;
}

/** Whether the map can hold this id: not a single job or program, or an opening. */
export function onMap(id: string): boolean {
  if (openingSavedAs(id)) {
    return false;
  }
  const listing = listingSavedAs(id);
  return !listing || (listing.id !== null && LISTING_KINDS[listing.kind].onMap);
}
