// The Profile's read, kept once for the tab. Every screen of the Profile
// (Projects and its views, one project, Settings) draws from the same
// snapshot, so moving between them never reads again. A read happens when
// there is nothing yet, after something was written, and when the tab comes
// back after a while. A failed read keeps what is on screen and tries again,
// a little later each time.

import type { ProfileApi, ProfileRead } from "./profileApi";

import { ClientRequestError } from "@/lib/http/clientRequest";

/** How long a read waits for anything else that is about to ask for one. */
export const RELOAD_AFTER_MS = 160;

/** How long a read is trusted before coming back to the tab reads again. */
export const STALE_MS = 60_000;

/** The wait before each retry of a failed read; then it waits to be asked. */
export const RETRY_AFTER_MS: readonly number[] = [2_000, 5_000, 12_000, 30_000];

export type ProfileSnapshot =
  | { readonly status: "loading"; readonly problem: null }
  | {
      readonly status: "error" | "no-profile";
      readonly problem: string | null;
    }
  | {
      readonly status: "ready";
      readonly read: ProfileRead;
      /** When this read arrived: what "today" is on the tracks. */
      readonly nowMs: number;
      /** Set when the latest refresh failed; `read` is the last good one. */
      readonly problem: string | null;
    };

/** One line for what went wrong, in words a person can act on. */
export function problemLine(cause: unknown): string {
  if (cause instanceof ClientRequestError && cause.status === 429) {
    return "Too many reads just now.";
  }
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    return "You’re offline.";
  }
  return "Couldn’t reach Buffalo Projects.";
}

export interface ProfileStore {
  readonly getSnapshot: () => ProfileSnapshot;
  readonly subscribe: (listener: () => void) => () => void;
  /** Read now unless there is a read or one is on its way. */
  readonly ensure: () => void;
  /** Read now, even over a good read. Reads that overlap are one read. */
  readonly refresh: () => void;
  /** Something was written: read soon, once, however many ask. */
  readonly invalidate: () => void;
  /** The tab came back: read again only if the last read is old. */
  readonly refreshIfStale: () => void;
  /** Show a change now; the next read confirms or replaces it. */
  readonly change: (to: (read: ProfileRead) => ProfileRead) => void;
}

/** All the store needs of the API: the one read. */
export type ProfileReader = Pick<ProfileApi, "read">;

export function createProfileStore(api: ProfileReader): ProfileStore {
  let snapshot: ProfileSnapshot = { status: "loading", problem: null };
  let readAt = 0;
  let inflight = false;
  // A write landed while a read was on its way: that read may predate it.
  let dirty = false;
  let failures = 0;
  let retry: ReturnType<typeof setTimeout> | null = null;
  let soon: ReturnType<typeof setTimeout> | null = null;
  const listeners = new Set<() => void>();

  function set(next: ProfileSnapshot) {
    snapshot = next;
    for (const listener of [...listeners]) {
      listener();
    }
  }
  function clearTimers() {
    if (retry !== null) {
      clearTimeout(retry);
      retry = null;
    }
    if (soon !== null) {
      clearTimeout(soon);
      soon = null;
    }
  }

  async function run(): Promise<void> {
    clearTimers();
    if (inflight) {
      dirty = true;
      return;
    }
    inflight = true;
    try {
      do {
        dirty = false;
        try {
          const read = await api.read();
          failures = 0;
          readAt = Date.now();
          set({
            status: "ready",
            read,
            nowMs: readAt,
            problem: null,
          });
        } catch (cause) {
          fail(cause);
          // The retry reads again, and so covers anything written meanwhile.
          if (retry !== null) {
            dirty = false;
          }
        }
      } while (dirty);
    } finally {
      inflight = false;
    }
  }

  function fail(cause: unknown) {
    // The owner routes refuse an account with no builder profile. The shell
    // only lets such an account this far when it stewards something.
    const noProfile =
      cause instanceof ClientRequestError && cause.status === 401;
    const problem = problemLine(cause);
    if (snapshot.status === "ready") {
      // A failed refresh keeps what is already on screen.
      set({ ...snapshot, problem });
    } else {
      set({ status: noProfile ? "no-profile" : "error", problem });
    }
    if (noProfile && snapshot.status !== "ready") {
      return;
    }
    const wait = RETRY_AFTER_MS[failures];
    failures += 1;
    if (wait !== undefined) {
      retry = setTimeout(() => {
        retry = null;
        void run();
      }, wait);
    }
  }

  return {
    getSnapshot: () => snapshot,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    ensure() {
      if (snapshot.status !== "ready" && !inflight && retry === null) {
        void run();
      }
    },
    refresh() {
      // Asked for by a person: start the retries over.
      failures = 0;
      void run();
    },
    invalidate() {
      if (soon !== null) {
        clearTimeout(soon);
      }
      soon = setTimeout(() => {
        soon = null;
        failures = 0;
        void run();
      }, RELOAD_AFTER_MS);
    },
    refreshIfStale() {
      if (
        snapshot.status === "ready" &&
        !inflight &&
        retry === null &&
        Date.now() - readAt > STALE_MS
      ) {
        void run();
      }
    },
    change(to) {
      if (snapshot.status === "ready") {
        set({ ...snapshot, read: to(snapshot.read) });
      }
    },
  };
}

/** One store per api and signed-in person: nobody sees the last person's read. */
const stores = new WeakMap<
  ProfileReader,
  { readonly uid: string; readonly store: ProfileStore }
>();

export function profileStoreFor(api: ProfileReader, uid: string): ProfileStore {
  const kept = stores.get(api);
  if (kept && kept.uid === uid) {
    return kept.store;
  }
  const store = createProfileStore(api);
  stores.set(api, { uid, store });
  return store;
}
