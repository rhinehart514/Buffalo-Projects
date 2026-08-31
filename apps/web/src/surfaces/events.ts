import type {
  CompiledSurface,
  GrantedProjectionPermission,
  SurfaceProjectionInput,
} from "@buffalo/surface-runtime";

import type { PublishedEvent } from "@/events/pipeline";

interface EventViewFields {
  readonly name: string;
  readonly host: string;
  readonly venue: string;
  readonly dateOrCadence: string;
  readonly audience: string;
  readonly type: string;
  readonly status: string;
  readonly checkedAt: string;
  readonly occurrenceDates: readonly string[];
  readonly detailPath: string;
  readonly imagePath: string | null;
  readonly imageAlt: string | null;
  readonly sourceLabel: string;
  readonly sourceUrl: string;
  readonly continuationUrl: string | null;
}

export interface EventObjectViewModel extends EventViewFields {
  readonly kind: "event-object";
}

/** Adapt an already-published Event while preserving host and source authority. */
export function projectEvent(
  event: PublishedEvent,
  permission: GrantedProjectionPermission,
): SurfaceProjectionInput {
  return {
    id: event.id,
    recordType: "events.event",
    state: "first_use",
    allowedSurfaces: ["object"],
    minimumSurface: "object",
    source: {
      id: event.source.id,
      label: event.source.ownerName,
      url: event.source.canonicalUrl,
    },
    observation: { observedAt: event.checkedAt },
    uncertainty: { level: "source-reported" },
    authority: {
      kind: "host",
      id: event.organization.id,
      label: event.organization.name,
    },
    nextAction: {
      id: "source-continuation",
      label: "View event source",
      href: event.sourceUrl,
    },
    permission,
    data: {
      name: event.name,
      host: event.host,
      venue: event.venue,
      dateOrCadence: event.dateOrCadence,
      audience: event.audience,
      type: event.type,
      status: event.status,
      checkedAt: event.checkedAt,
      occurrenceDates: event.occurrenceDates,
      detailPath: `/events/${event.id}`,
      imagePath: event.imagePath,
      imageAlt: event.imageAlt,
      seriesId: event.seriesId,
    },
  };
}

function hasEventViewFields(
  value: unknown,
): value is EventViewFields & { kind: unknown } {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate["name"] === "string" &&
    typeof candidate["host"] === "string" &&
    typeof candidate["venue"] === "string" &&
    typeof candidate["dateOrCadence"] === "string" &&
    typeof candidate["audience"] === "string" &&
    typeof candidate["type"] === "string" &&
    typeof candidate["status"] === "string" &&
    typeof candidate["checkedAt"] === "string" &&
    Array.isArray(candidate["occurrenceDates"]) &&
    candidate["occurrenceDates"].every((date) => typeof date === "string") &&
    typeof candidate["detailPath"] === "string" &&
    (candidate["imagePath"] === null ||
      typeof candidate["imagePath"] === "string") &&
    (candidate["imageAlt"] === null ||
      typeof candidate["imageAlt"] === "string") &&
    typeof candidate["sourceLabel"] === "string" &&
    typeof candidate["sourceUrl"] === "string" &&
    (candidate["continuationUrl"] === null ||
      typeof candidate["continuationUrl"] === "string")
  );
}

function eventViewFields(surface: CompiledSurface): EventViewFields {
  const data = surface.projection.data ?? {};
  return {
    name: typeof data["name"] === "string" ? data["name"] : "Untitled event",
    host:
      typeof data["host"] === "string"
        ? data["host"]
        : surface.slots.authority.label,
    venue:
      typeof data["venue"] === "string" ? data["venue"] : "Venue unavailable",
    dateOrCadence:
      typeof data["dateOrCadence"] === "string"
        ? data["dateOrCadence"]
        : "Date unavailable",
    audience:
      typeof data["audience"] === "string" ? data["audience"] : "Unknown",
    type: typeof data["type"] === "string" ? data["type"] : "Event",
    status: typeof data["status"] === "string" ? data["status"] : "Unknown",
    checkedAt:
      typeof data["checkedAt"] === "string"
        ? data["checkedAt"]
        : surface.slots.observation.observedAt,
    occurrenceDates: Array.isArray(data["occurrenceDates"])
      ? data["occurrenceDates"].filter(
          (date): date is string => typeof date === "string",
        )
      : [],
    detailPath:
      typeof data["detailPath"] === "string" ? data["detailPath"] : "/events",
    imagePath: typeof data["imagePath"] === "string" ? data["imagePath"] : null,
    imageAlt: typeof data["imageAlt"] === "string" ? data["imageAlt"] : null,
    sourceLabel: surface.slots.source.label,
    sourceUrl: surface.slots.source.url,
    continuationUrl: surface.slots.nextAction.href ?? null,
  };
}

export function renderEventObject(
  surface: CompiledSurface,
): EventObjectViewModel {
  return { kind: "event-object", ...eventViewFields(surface) };
}

export function isEventObjectViewModel(
  value: unknown,
): value is EventObjectViewModel {
  return (
    hasEventViewFields(value) &&
    (value as { kind: unknown }).kind === "event-object"
  );
}
