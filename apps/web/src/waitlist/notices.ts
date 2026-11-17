// The two moments a person on the waitlist is told something: they joined,
// and they were let in. Today both do nothing. The emails (a confirmation
// and "you're in") are filled in here, behind their own off-by-default flag.
// The store calls each once per moment and never waits on a failure here.

import type { WaitlistEntry } from "./contracts";

/** A person joined the line for the first time, or came back after leaving it. */
export function onJoined(_entry: WaitlistEntry): Promise<void> {
  return Promise.resolve();
}

/**
 * The owner let a person in. Called on every admission, so an admission that
 * was undone and made again calls it again; dedupe sends here if that matters.
 */
export function onAdmitted(_entry: WaitlistEntry): Promise<void> {
  return Promise.resolve();
}

/** The hooks the store calls; tests pass their own. */
export interface WaitlistNotices {
  readonly onJoined: (entry: WaitlistEntry) => Promise<void>;
  readonly onAdmitted: (entry: WaitlistEntry) => Promise<void>;
}

export const waitlistNotices: WaitlistNotices = { onJoined, onAdmitted };
