// One-action entry from the landing: when a visitor types what they shipped
// into the hero demo, their words ride along to /join so the real flow
// starts with the work already extracted — nobody does the paste twice.
//
// sessionStorage on purpose (same tab only, gone when the tab closes), and
// consume-once: /join removes the seed as it reads it, so a re-mount or a
// later visit never re-parses stale text. Only VISITOR-TYPED text may be
// seeded — the landing demo's fictional example chips must never reach a
// real record.

const KEY = "bp-join-paste-seed-v1";

/** Store the visitor's own "what I shipped" text for /join to pick up. */
export function seedJoinPaste(text: string): void {
  try {
    sessionStorage.setItem(KEY, text);
  } catch {
    // Storage blocked — the visitor just pastes again on /join.
  }
}

/** Read and clear the seed. Returns null when there is nothing real. */
export function consumeJoinPaste(): string | null {
  try {
    const value = sessionStorage.getItem(KEY);
    if (value !== null) {
      sessionStorage.removeItem(KEY);
    }
    return value && value.trim() ? value : null;
  } catch {
    return null;
  }
}
