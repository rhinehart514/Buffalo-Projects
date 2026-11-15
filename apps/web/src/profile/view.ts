"use client";

// Which way of looking at the same days /app shows: This week (the home),
// Projects, People or Jobs. It lives in the address (?view=people) so it can
// be linked, and changes without leaving the page.

import { useSearchParams } from "next/navigation";

export const VIEWS = ["week", "projects", "people", "jobs"] as const;
export type View = (typeof VIEWS)[number];

/** The key that shows each view, as the control's hint says. */
export const VIEW_KEYS: Readonly<Record<View, string>> = {
  week: "1",
  projects: "2",
  people: "3",
  jobs: "4",
};

export function parseView(value: string | null | undefined): View {
  return VIEWS.find((view) => view === value) ?? "week";
}

/** Where /app shows a view: the bare address for the week, the home. */
export function viewHref(view: View): string {
  return view === "week" ? "/app" : `/app?view=${view}`;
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

/**
 * The view the address names. An address that names a Display layout
 * (`/app?display=results`) is about the table, so it opens Projects. Needs a
 * Suspense boundary above it.
 */
export function useView(): View {
  const params = useSearchParams();
  const named = params.get("view");
  // Calls was split on 14 Nov 2026: its events live on the week, its roles on Jobs.
  if (named === "calls") {
    return "week";
  }
  return named || !params.get("display") ? parseView(named) : "projects";
}
