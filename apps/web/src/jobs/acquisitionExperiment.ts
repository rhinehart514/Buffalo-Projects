export function compareSourceObservation(
  first: { observedAt: string; ids: readonly string[] },
  later: {
    observedAt: string;
    ids: readonly string[];
    status: "complete" | "partial" | "failed";
  },
) {
  const before = Date.parse(first.observedAt);
  const after = Date.parse(later.observedAt);
  if (!Number.isFinite(before) || !Number.isFinite(after) || after < before) {
    throw new Error("Invalid observation chronology");
  }
  const ids = new Set(first.ids);
  const current = new Set(later.ids);
  const present = [...ids].filter((id) => current.has(id)).length;
  const complete = later.status === "complete";
  return {
    elapsedMs: after - before,
    present,
    missingFromCompleteInventory: complete ? ids.size - present : null,
    unobservedWithUnavailableInventory: complete ? 0 : ids.size - present,
    // Even a complete listing's absence is not independent proof of closure.
    provenClosed: null,
    sevenDayLiveFraction:
      complete && after - before >= 7 * 86_400_000 && ids.size
        ? present / ids.size
        : null,
  };
}
