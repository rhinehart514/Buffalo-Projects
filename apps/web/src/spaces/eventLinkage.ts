import { getPublicSpacesIndex, type PublicSpace } from "./publicIndex";

import type { PlaceIdentity } from "@/publicData/identity";

export interface PlaceLinkedEvent {
  readonly place: PlaceIdentity | null;
}

const PUBLIC_SPACE_BY_PLACE_ID = new Map(
  getPublicSpacesIndex().map((space) => [space.place.id, space]),
);

/** Resolves a Space only from the exact canonical Place identity. */
export function getPublicSpaceByPlaceId(placeId: string): PublicSpace | null {
  return PUBLIC_SPACE_BY_PLACE_ID.get(placeId) ?? null;
}

/** Keeps an Event source-owned while resolving the Space at its canonical Place. */
export function getPublicSpaceForEvent(
  event: PlaceLinkedEvent,
): PublicSpace | null {
  return event.place ? getPublicSpaceByPlaceId(event.place.id) : null;
}

/** Returns source-backed Events at a Space without matching on labels or addresses. */
export function eventsAtPublicSpace<Event extends PlaceLinkedEvent>(
  space: Pick<PublicSpace, "place">,
  events: readonly Event[],
): Event[] {
  return events.filter((event) => event.place?.id === space.place.id);
}
