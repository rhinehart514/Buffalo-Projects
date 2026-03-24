/**
 * Converts save state flags into a human-readable status label.
 */
export function getStatusLabel(opts: {
  isSaving: boolean;
  isAutosaving: boolean;
  isDirty: boolean;
  saveStatus: "idle" | "saved";
  lastSavedLabel: string | null;
}): string {
  if (opts.isSaving) {
    return "Saving…";
  }
  if (opts.isAutosaving) {
    return "Autosaving…";
  }
  if (opts.isDirty) {
    return "Unsaved changes";
  }
  if (opts.saveStatus === "saved") {
    return "All changes saved";
  }
  return opts.lastSavedLabel
    ? `Last saved ${opts.lastSavedLabel}`
    : "Never saved";
}
