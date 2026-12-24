import { OPEN_WIDGET_PATHS, widgetSnippet } from "./snippets";

/** The line of HTML that puts one Organization's open jobs on its own site. */
export function jobsWidgetSnippet(slug: string): string {
  return widgetSnippet(
    `${OPEN_WIDGET_PATHS.jobs}?org=${encodeURIComponent(slug)}`,
    "Our open jobs",
  );
}
