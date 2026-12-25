import type { EventAuditError } from "./auditErrors";
import type { CuratedCheckFlag } from "./refreshReport";
import type { PageEventFacts } from "./sourceFacts";
import {
  isOnlineVenue,
  isVenuePlaceholder,
  isVenueUnknown,
  REGISTERED_ONLY_SUFFIX,
} from "./venues";

/** A listed venue compared with what its own source page states. */

/**
 * The venue line the facts support: "Online", the place, or "Online and" the
 * place for a hybrid event. Null when the page states no location.
 */
export function pageFactsVenue(facts: PageEventFacts): string | null {
  if (facts.attendance === "online" || facts.status === "moved-online") {
    return "Online";
  }
  if (facts.attendance === "mixed") {
    return facts.place ? `Online and ${facts.place}` : "Online";
  }
  return facts.place;
}

const STOPWORDS = new Set([
  "buffalo",
  "ny",
  "new",
  "york",
  "the",
  "at",
  "and",
  "of",
  "usa",
  "suite",
  "floor",
]);

function venueWords(
  text: string,
  policy: "audit" | "curated" = "audit",
): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter(
        (word) =>
          word.length > 1 &&
          !STOPWORDS.has(word) &&
          (policy === "audit" || (word !== "us" && word !== "room")),
      ),
  );
}

/**
 * A room with no building ("Community Room", "Meeting Room B", "Auditorium"):
 * LibCal states only the room in its JSON-LD, so it cannot contradict a
 * branch name.
 */
const ROOM_ONLY =
  /^(?:the\s+)?(?:[a-z]+\s+)?(?:room|auditorium|lobby|classroom|lounge)(?:\s+[a-z0-9]{1,3})?$/i;

export function venueErrors(
  ours: string,
  facts: PageEventFacts,
): EventAuditError[] {
  const stated = pageFactsVenue(facts);
  if (!stated) {
    return [];
  }
  const oursTrimmed = ours.trim();
  const statedPlace = facts.attendance === "online" ? null : facts.place;
  if (!oursTrimmed) {
    return [
      {
        type: "wrong-venue",
        severity: statedPlace ? "material" : "minor",
        ours: "(blank)",
        source: stated,
      },
    ];
  }
  if (isVenuePlaceholder(oursTrimmed)) {
    return [
      {
        type: "wrong-venue",
        severity: "minor",
        ours: oursTrimmed,
        source: stated,
      },
    ];
  }
  const oursOnline = isOnlineVenue(oursTrimmed);
  const oursPlace = oursTrimmed
    .split(/\s+and\s+/i)
    .filter((part) => !isOnlineVenue(part))
    .join(" ");
  if (statedPlace && !oursPlace && oursOnline) {
    return [
      {
        type: "wrong-venue",
        severity: "material",
        ours: oursTrimmed,
        source: stated,
      },
    ];
  }
  if (
    !statedPlace &&
    facts.attendance === "online" &&
    oursPlace &&
    !oursOnline
  ) {
    return [
      {
        type: "wrong-venue",
        severity: "material",
        ours: oursTrimmed,
        source: stated,
      },
    ];
  }
  if (statedPlace && oursPlace && !ROOM_ONLY.test(statedPlace.trim())) {
    const theirs = venueWords(statedPlace);
    // "Buffalo, NY (address shared with registered participants)" states the
    // same city as a source that hides the street: both reduce to no words.
    const ourWords = [
      ...venueWords(oursPlace.replace(REGISTERED_ONLY_SUFFIX, "")),
    ];
    const sameCityOnly = theirs.size === 0 && ourWords.length === 0;
    if (!sameCityOnly && !ourWords.some((word) => theirs.has(word))) {
      return [
        {
          type: "wrong-venue",
          severity: "material",
          ours: oursTrimmed,
          source: stated,
        },
      ];
    }
  }
  return [];
}

export function venueFlag(
  ours: string,
  stated: string | null,
): CuratedCheckFlag | null {
  if (!stated || isVenueUnknown(ours)) {
    return null;
  }
  const oursOnline = isOnlineVenue(ours);
  const statedOnline = isOnlineVenue(stated);
  const oursPlace = ours
    .split(/\s+and\s+/i)
    .filter((part) => !isOnlineVenue(part))
    .join(" ");
  const statedPlace = stated
    .split(/\s+and\s+/i)
    .filter((part) => !isOnlineVenue(part))
    .join(" ");
  if (statedOnline && !statedPlace && oursPlace && !oursOnline) {
    return {
      kind: "venue-mismatch",
      detail: `listed at "${ours}"; the source says it is online`,
    };
  }
  if (statedPlace && !oursPlace && oursOnline) {
    return {
      kind: "venue-mismatch",
      detail: `listed as online; the source gives "${stated}"`,
    };
  }
  if (statedPlace && oursPlace) {
    const theirs = venueWords(statedPlace, "curated");
    const shared = [...venueWords(oursPlace, "curated")].some((word) =>
      theirs.has(word),
    );
    if (!shared) {
      return {
        kind: "venue-mismatch",
        detail: `listed at "${ours}"; the source gives "${stated}"`,
      };
    }
  }
  return null;
}
