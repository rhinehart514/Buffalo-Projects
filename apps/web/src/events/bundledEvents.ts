import artifact from "@/data/buffalo-events.json";
import { EventsArtifactSchema, type EventSourceRecord } from "@/events/schema";

export type { EventSourceRecord } from "@/events/schema";

const parsed = EventsArtifactSchema.parse(artifact);

export const EVENTS_SOURCE_GENERATED_AT = parsed.generatedAt;
export const EVENT_SOURCE_RECORDS: readonly EventSourceRecord[] =
  parsed.records;
