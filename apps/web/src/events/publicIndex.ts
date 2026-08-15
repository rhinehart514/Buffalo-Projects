import { ROOMS, type Room } from "@/data/buffalo-events";

export const PUBLIC_EVENTS = ROOMS.filter((room) => {
  if (room.isRecurring) {
    return true;
  }
  return Boolean(
    room.startDate && room.startDate >= new Date().toISOString().slice(0, 10),
  );
}).sort((left, right) => {
  if (left.startDate && right.startDate) {
    return left.startDate.localeCompare(right.startDate);
  }
  if (left.startDate) {
    return -1;
  }
  if (right.startDate) {
    return 1;
  }
  return left.name.localeCompare(right.name);
});

const EVENTS_BY_ID = new Map(PUBLIC_EVENTS.map((event) => [event.id, event]));

export function findPublicEvent(id: string): Room | null {
  return EVENTS_BY_ID.get(id) ?? null;
}

export function eventPath(event: Room): string {
  return `/events/${event.id}`;
}

export function eventUpcomingDate(event: Room): string | null {
  const today = new Date().toISOString().slice(0, 10);
  const candidates = [
    event.startDate,
    ...event.dateOrCadence.matchAll(/\b\d{4}-\d{2}-\d{2}\b/g),
  ]
    .map((value) =>
      value === null ? null : typeof value === "string" ? value : value[0],
    )
    .filter(
      (value): value is string =>
        typeof value === "string" && value.length > 0 && value >= today,
    )
    .sort();
  return candidates[0] ?? null;
}

export function isIndexableEvent(event: Room): boolean {
  return eventUpcomingDate(event) !== null;
}

export const INDEXABLE_EVENTS = PUBLIC_EVENTS.filter(isIndexableEvent);
