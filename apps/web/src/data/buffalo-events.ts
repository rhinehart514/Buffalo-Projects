import artifact from "./buffalo-events.json";

export interface EventSourceRecord {
  id: string;
  name: string;
  eventFamily: string;
  type: string;
  status: string;
  /** Original source cadence text; never replace it with a derived date. */
  dateOrCadence: string;
  host: string;
  venue: string;
  audience: string;
  sourceUrl: string;
  imagePath: string | null;
  imageAlt: string | null;
  imageSourceUrl: string | null;
  /** Derived sort key only. */
  startDate: string | null;
  isRecurring: boolean;
}

export const EVENTS_SOURCE_GENERATED_AT = artifact.generatedAt;
export const EVENT_SOURCE_RECORDS =
  artifact.records as unknown as EventSourceRecord[];
