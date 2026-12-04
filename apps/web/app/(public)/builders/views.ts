import { ASKS_PARAMS } from "@/components/public/asksIndex";

export const BUILDERS_PATH = "/builders";

/** The two lists on /builders: the builders, or their open asks. */
export type BuilderView = "builders" | "asks";

export function readBuilderView(
  show: string | string[] | undefined,
): BuilderView {
  return show === "asks" ? "asks" : "builders";
}

/** The asks view, with its search and page cursor when there are any. */
export function asksViewHref(
  params: { query?: string | null; cursor?: string | null } = {},
): string {
  const search = new URLSearchParams({ show: "asks" });
  if (params.query) {
    search.set(ASKS_PARAMS.query, params.query);
  }
  if (params.cursor) {
    search.set(ASKS_PARAMS.cursor, params.cursor);
  }
  return `${BUILDERS_PATH}?${search.toString()}`;
}

export function builderViewHref(view: BuilderView): string {
  return view === "asks" ? asksViewHref() : BUILDERS_PATH;
}
