// One-action entry from the landing: when a visitor builds up a stack of
// sources in the hero composer (a repo, a link, a sentence), their RAW inputs
// ride along to /join so the real flow starts with the work already in hand —
// nobody pastes twice. The landing does NO network; /join parses each seed
// through its existing rate-limited path, so the record materializes there,
// where synthesis (BECOME) lives.
//
// sessionStorage on purpose (same tab only, gone when the tab closes), and
// consume-once: /join removes the seeds as it reads them, so a re-mount or a
// later visit never re-parses stale input. Only VISITOR-PROVIDED text may be
// seeded — the landing's guide affordances inject no fictional content, so
// nothing canned can ever reach a real record.

const KEY = "bp-join-seeds-v1";

/** Store the visitor's raw source inputs for /join to pick up and parse. */
export function seedJoinInputs(inputs: string[]): void {
  const clean = inputs.map((s) => s.trim()).filter(Boolean);
  if (clean.length === 0) {
    return;
  }
  try {
    sessionStorage.setItem(KEY, JSON.stringify(clean));
  } catch {
    // Storage blocked — the visitor just adds their sources again on /join.
  }
}

/** Read and clear the seeds. Returns [] when there is nothing real. */
export function consumeJoinInputs(): string[] {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (raw === null) {
      return [];
    }
    sessionStorage.removeItem(KEY);
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed.filter(
      (s): s is string => typeof s === "string" && s.trim().length > 0,
    );
  } catch {
    return [];
  }
}
