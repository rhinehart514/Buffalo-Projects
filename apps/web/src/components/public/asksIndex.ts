/**
 * Open asks and offers are a view of Builders (/builders?show=asks); /asks
 * redirects there. Each ask's own page is its Project's page with that ask
 * leading (/asks/[id]).
 *
 * The Build area that used to hold asks (/shipped, with the ship log,
 * exhibits, the science fair and production) is off the public site. Its
 * addresses redirect here with a 308, and the old hub's ask search and
 * cursor carry over.
 */
export const ASKS_PATH = "/asks";

/** Query parameters the index reads. */
export const ASKS_PARAMS = {
  query: "query",
  cursor: "cursor",
} as const;

type AsksParam = keyof typeof ASKS_PARAMS;

export function asksHref(
  params: Partial<Record<AsksParam, string | null>> = {},
): string {
  const search = new URLSearchParams();
  for (const key of ["query", "cursor"] as const) {
    const value = params[key];
    if (value) {
      search.set(ASKS_PARAMS[key], value);
    }
  }
  return `/builders?show=asks${search.size > 0 ? `&${search.toString()}` : ""}`;
}

const RETIRED_PATH =
  /^\/(?:shipped|science-fair|exhibits(?:\/[^/]+)?|production(?:\/[^/]+)?)\/?$/u;

/** The old hub's ask parameters, by their names on the index. */
const HUB_ASK_PARAMS: ReadonlyArray<readonly [string, AsksParam]> = [
  ["askQuery", "query"],
  ["askCursor", "cursor"],
];

/** Where a retired Build-area URL now lives, or null for every other path. */
export function retiredBuildAreaRedirect(url: URL): URL | null {
  if (!RETIRED_PATH.test(url.pathname)) {
    return null;
  }
  const params: Partial<Record<AsksParam, string>> = {};
  if (url.pathname.startsWith("/shipped")) {
    for (const [from, to] of HUB_ASK_PARAMS) {
      const value = url.searchParams.get(from);
      if (value) {
        params[to] = value;
      }
    }
  }
  return new URL(asksHref(params), url);
}

/** The index and each ask's own page, for navigation state. */
export function isAsksPath(pathname: string): boolean {
  return pathname === ASKS_PATH || pathname.startsWith(`${ASKS_PATH}/`);
}
