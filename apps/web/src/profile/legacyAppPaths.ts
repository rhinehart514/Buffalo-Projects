/**
 * Old /app addresses still in emails, bookmarks and search results. Each one
 * folded into a screen that exists now; the middleware answers them before the
 * signed-in layout mounts, so they redirect with a real status instead of a
 * streamed page. Keyed by what follows /app/.
 */
const LEGACY_APP_PATHS: ReadonlyMap<
  string,
  { readonly to: string; readonly status: 307 | 308 }
> = new Map([
  // Saved items, the build workspace, intentions and opportunity projects
  // folded into Home.
  ["next", { to: "/app", status: 308 }],
  ["build", { to: "/app", status: 308 }],
  ["intelligence", { to: "/app", status: 308 }],
  ["actions", { to: "/app", status: 308 }],
  // Home is the project board. Its old views (This week, People, Jobs) and
  // the separate Projects and private lists folded into it.
  ["projects", { to: "/app", status: 308 }],
  ["private", { to: "/app", status: 308 }],
  ["people", { to: "/app", status: 308 }],
  ["calls", { to: "/app", status: 308 }],
  // Home opens New project for ?new=1, and on its GitHub choice for from=github.
  ["projects/new", { to: "/app?new=1", status: 307 }],
  ["import", { to: "/app?new=1&from=github", status: 308 }],
  // Name, handle, picture and vouches live in Settings.
  ["profile", { to: "/app/settings#account", status: 308 }],
  ["profile/vouches", { to: "/app/settings#vouches", status: 308 }],
]);

/**
 * Home's old ways of looking (`?view=`, `?display=`, and the board variants
 * under `?__variant=`) all became the one board. Their addresses land there.
 */
const RETIRED_HOME_PARAMS = ["view", "display", "__variant"] as const;

/**
 * Where an old /app address goes now, with the query it came with carried
 * over (the destination's own parameters win). Null for every live address.
 */
export function legacyAppRedirect(
  url: URL,
): { readonly location: URL; readonly status: 307 | 308 } | null {
  if (/^\/app\/?$/u.test(url.pathname)) {
    const retired = RETIRED_HOME_PARAMS.filter((key) =>
      url.searchParams.has(key),
    );
    if (retired.length === 0) {
      return null;
    }
    const location = new URL("/app", url);
    const params = new URLSearchParams(url.search);
    for (const key of retired) {
      params.delete(key);
    }
    location.search = params.toString();
    return { location, status: 308 };
  }
  const match = /^\/app\/(.+?)\/?$/u.exec(url.pathname);
  const legacy = match?.[1] ? LEGACY_APP_PATHS.get(match[1]) : undefined;
  if (!legacy) {
    return null;
  }
  const location = new URL(legacy.to, url);
  const params = new URLSearchParams(url.search);
  for (const [key, value] of location.searchParams) {
    params.set(key, value);
  }
  location.search = params.toString();
  return { location, status: legacy.status };
}
