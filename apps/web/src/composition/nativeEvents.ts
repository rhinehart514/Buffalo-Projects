import "server-only";

import type { LineupEvent } from "@/events/lineup";
import { indexedEvent } from "@/events/lineupStore";
import { type HostRequestStore, personHostOf } from "@/inbox/hostRequestStore";

/**
 * A native event: one people sign up for on its own page. Either an
 * Organization's Team posted it with a lineup (ADR 0006), or a person's
 * request to host it was approved (ADR 0008). Only events the index lists
 * count, so a request waiting for review has no lineup and no stage.
 */
export interface NativeEventReads {
  readonly indexed: typeof indexedEvent;
  readonly personHost: HostRequestStore["personHost"];
}

const productionReads: NativeEventReads = {
  indexed: indexedEvent,
  personHost: personHostOf,
};

export async function nativeEventFor(
  eventId: string,
  reads: NativeEventReads = productionReads,
): Promise<{
  readonly name: string;
  readonly host: string;
  readonly lineup: LineupEvent;
} | null> {
  const event = await reads.indexed(eventId);
  if (!event) {
    return null;
  }
  if (event.lineup) {
    return { name: event.name, host: event.host, lineup: event.lineup };
  }
  const person = await reads.personHost(eventId);
  if (!person?.lineup) {
    return null;
  }
  const startsAt = Date.parse(person.lineup.startsAt);
  const endsAt = person.lineup.endsAt ? Date.parse(person.lineup.endsAt) : NaN;
  if (!Number.isFinite(startsAt)) {
    return null;
  }
  return {
    name: event.name,
    host: event.host,
    lineup: {
      host: { kind: "person", uid: person.uid },
      slotMinutes: person.lineup.slotMinutes,
      startsAt,
      endsAt: Number.isFinite(endsAt) ? endsAt : null,
    },
  };
}
