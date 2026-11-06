import { z } from "zod";

import type { EventChangeKind, EventChangeSet, EventSummary } from "./events";

export type SavedEventAlertKind =
  | Exclude<EventChangeKind, "status-changed">
  | "withdrawn";

interface EventFacts {
  dateOrCadence: string;
  venue: string;
  status: string;
}

/**
 * What someone who saved an event needs to hear. `savedItemId` is the id the
 * map uses when saving (`builders/{uid}/savedOpportunities/{savedItemId}`), so
 * delivery is one lookup away:
 *
 *   collectionGroup("savedOpportunities").where("id", "in", savedItemIds)
 *
 * then send each owner one message through `services/mailer`.
 * Delivery is not wired yet; `pnpm data:changes` writes these payloads to
 * artifacts/data-changes.json.
 */
const eventFactsSchema = z.object({
  dateOrCadence: z.string(),
  venue: z.string(),
  status: z.string(),
});
export const SavedEventAlertSchema = z.object({
  kinds: z.array(z.enum(["moved", "venue-changed", "cancelled", "withdrawn"])),
  savedItemId: z.templateLiteral(["event:", z.string()]),
  currentEventId: z.string().nullable(),
  name: z.string(),
  before: eventFactsSchema.nullable(),
  after: eventFactsSchema.nullable(),
  sourceUrl: z.string(),
});

export type SavedEventAlert = z.infer<typeof SavedEventAlertSchema>;

function facts(event: EventSummary): EventFacts {
  return {
    dateOrCadence: event.dateOrCadence,
    venue: event.venue,
    status: event.status,
  };
}

function priorFacts(
  event: EventSummary,
  fields: EventChangeSet["changed"][number]["fields"],
): EventFacts {
  const prior = facts(event);
  for (const change of fields) {
    if (change.field === "dateOrCadence") {
      prior.dateOrCadence = change.before;
    } else if (change.field === "venue") {
      prior.venue = change.before;
    } else if (change.field === "status") {
      prior.status = change.before;
    }
  }
  return prior;
}

export function savedEventAlerts(changes: EventChangeSet): SavedEventAlert[] {
  const changed = changes.changed.flatMap((change): SavedEventAlert[] => {
    const kinds = change.kinds.filter(
      (kind): kind is Exclude<EventChangeKind, "status-changed"> =>
        kind !== "status-changed",
    );
    return kinds.length === 0
      ? []
      : [
          {
            kinds,
            savedItemId: `event:${change.previousId}`,
            currentEventId: change.event.id,
            name: change.event.name,
            before: priorFacts(change.event, change.fields),
            after: facts(change.event),
            sourceUrl: change.event.sourceUrl,
          },
        ];
  });
  const withdrawn = changes.removed
    .filter((removal) => removal.reason === "withdrawn")
    .map(
      ({ event }): SavedEventAlert => ({
        kinds: ["withdrawn"],
        savedItemId: `event:${event.id}`,
        currentEventId: null,
        name: event.name,
        before: facts(event),
        after: null,
        sourceUrl: event.sourceUrl,
      }),
    );
  return [...changed, ...withdrawn];
}
