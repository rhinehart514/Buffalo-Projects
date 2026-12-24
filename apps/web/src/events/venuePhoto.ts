import { PHOTOGRAPHED_PLACES } from "./knownVenues";
import { eventVenueLabel, findKnownVenue } from "./venues";

import { landmarkPhoto, type PlacePhoto } from "@/places/photos";

/** The venue fields an event really carries, as its source stated them. */
export interface VenueFacts {
  readonly name: string;
  readonly venue: string;
  readonly host: string;
  /** The resolved place, when identity resolution found one. */
  readonly place?: { readonly label: string } | null;
}

/**
 * The photo of where an event happens, matched only on the venue its source
 * named. A venue we have no photo of gets none, since a picture of its town
 * isn't a picture of the event.
 */
export function venuePhoto(event: VenueFacts): PlacePhoto | null {
  const label = eventVenueLabel(event.venue, event.name);
  if (!label || label === "Online") {
    return null;
  }
  const texts = [label, event.place?.label ?? ""].filter(Boolean);
  const known = texts
    .map((text) => findKnownVenue(text, event.host))
    .find(Boolean);
  const photo =
    known?.photo ??
    PHOTOGRAPHED_PLACES.find(({ named }) =>
      texts.some((text) => named.test(text)),
    )?.photo;
  return photo ? landmarkPhoto(photo) : null;
}

export { eventDayLabel } from "./eventLabels";
