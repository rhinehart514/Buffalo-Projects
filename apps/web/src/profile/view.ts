"use client";

// Which way of looking at the same days /app shows: Projects, People or
// Calls. It lives in the address (?view=people) so it can be linked, and
// changes without leaving the page.

import { useSearchParams } from "next/navigation";

export const VIEWS = ["projects", "people", "calls"] as const;
export type View = (typeof VIEWS)[number];

/** The key that shows each view, as the control's hint says. */
export const VIEW_KEYS: Readonly<Record<View, string>> = {
  projects: "1",
  people: "2",
  calls: "3",
};

export function parseView(value: string | null | undefined): View {
  return VIEWS.find((view) => view === value) ?? "projects";
}

/** Where /app shows a view: the bare address for Projects. */
export function viewHref(view: View): string {
  return view === "projects" ? "/app" : `/app?view=${view}`;
}

/**
 * Shows a view on /app now, as a history entry so Back returns. Next keeps
 * its own router in step with a pushed address, so `useView` follows it.
 */
export function showView(view: View): void {
  if (
    parseView(new URLSearchParams(window.location.search).get("view")) === view
  ) {
    return;
  }
  window.history.pushState(null, "", viewHref(view));
}

/** The view the address names. Needs a Suspense boundary above it. */
export function useView(): View {
  return parseView(useSearchParams().get("view"));
}
