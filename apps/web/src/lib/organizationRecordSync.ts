/**
 * Keeps this instance's copy of what Organizations say about jobs and events
 * fresh. Jobs and Events read it synchronously (like their source snapshots),
 * so a server entry point that shows either awaits this first.
 *
 * It is a gate, not a read: within the window it returns at once. When the
 * window has passed it asks Composition to reload, and that load goes through
 * the public read cache (`organizationRecord`), so saving an Offering or an
 * Adjustment (which invalidates that cache) is what makes the next window
 * pick it up, and a quiet site costs one cached read a minute per instance.
 *
 * Composition is imported when first needed because Jobs and Events may not
 * import it at build time (the architecture boundary), and so a build or test
 * that never reaches Firestore never loads it.
 */

/** How long this instance keeps what it loaded before asking the cache again. */
export const ORGANIZATION_RECORD_WINDOW_MS = 60_000;
/** After a failed load, try again soon; the previous record keeps serving. */
const RETRY_AFTER_FAILURE_MS = 10_000;

let freshUntil = 0;
let inflight: Promise<void> | null = null;

export type OrganizationRecordLoader = () => Promise<void>;

async function defaultLoader(): Promise<void> {
  const { loadOrganizationRecord } =
    await import("@/composition/organizationRecord");
  await loadOrganizationRecord();
}

export async function ensureOrganizationRecord(
  now: number = Date.now(),
  load: OrganizationRecordLoader = defaultLoader,
): Promise<void> {
  if (now < freshUntil) {
    return;
  }
  inflight ??= (async () => {
    try {
      await load();
      freshUntil = Date.now() + ORGANIZATION_RECORD_WINDOW_MS;
    } catch (error) {
      freshUntil = Date.now() + RETRY_AFTER_FAILURE_MS;
      console.error(
        "[organization-record] load failed; serving the last record",
        error instanceof Error ? error.name : "UnknownError",
      );
    } finally {
      inflight = null;
    }
  })();
  await inflight;
}

/**
 * The instance that saved an Offering or an Adjustment reads it on its next
 * request instead of at the end of the window, so the team that posted an
 * event can open its page at once. Other instances catch up within the window.
 */
export function expireOrganizationRecordWindow(): void {
  freshUntil = 0;
}

export function resetOrganizationRecordSyncForTests(): void {
  freshUntil = 0;
  inflight = null;
}
