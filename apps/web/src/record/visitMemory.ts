/** One dated thing that happened on a Record, from public evidence only. */
export interface RecordEvent {
  readonly id: string;
  /** Milliseconds since the epoch. */
  readonly at: number;
  readonly label: string;
}

/**
 * Per-browser memory of when a Record was last opened. It lives in this
 * browser's localStorage and is never sent anywhere: Buffalo Projects does
 * not learn who looked at what. A second store, sessionStorage, keeps the
 * list stable across reloads inside one visit, so the changes a person came
 * back for do not vanish the moment the page remembers them.
 */
const PREFIX = "bp:since:";

export interface SinceStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface SinceVisitResult {
  /** When this browser last opened the Record before this visit; null on a first visit. */
  readonly since: number | null;
  /** Events newer than `since`, newest first. Empty on a first visit. */
  readonly fresh: readonly RecordEvent[];
}

/**
 * Reads the previous visit, stamps this one, and returns what changed. A
 * first visit reports nothing: there is no "since" to compare against, and a
 * list of "everything" would not be news.
 */
export function visitRecord(
  recordKey: string,
  events: readonly RecordEvent[],
  nowMs: number,
  local: SinceStorage,
  session: SinceStorage,
): SinceVisitResult {
  const seenKey = `${PREFIX}${recordKey}`;
  const viewKey = `${PREFIX}view:${recordKey}`;
  let since: number | null;
  const inVisit = session.getItem(viewKey);
  if (inVisit !== null) {
    since = inVisit === "" ? null : Number(inVisit);
  } else {
    const previous = local.getItem(seenKey);
    since = previous === null ? null : Number(previous);
    session.setItem(viewKey, since === null ? "" : String(since));
    local.setItem(seenKey, String(nowMs));
  }
  if (since === null || !Number.isFinite(since)) {
    return { since: null, fresh: [] };
  }
  return {
    since,
    fresh: events
      .filter((event) => event.at > since)
      .sort((a, b) => b.at - a.at),
  };
}
