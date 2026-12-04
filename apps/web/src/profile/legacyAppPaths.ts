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
  // Projects and its private list are Home; a project is kept private by its
  // sharing level.
  ["projects", { to: "/app", status: 307 }],
  ["private", { to: "/app", status: 307 }],
  // Home opens New project for ?new=1.
  ["projects/new", { to: "/app?new=1", status: 307 }],
  // People and Calls (later Jobs) were views of Home until 2 Dec 2026.
  ["people", { to: "/app", status: 307 }],
  ["calls", { to: "/app", status: 307 }],
  // Name, handle, picture and vouches live in Settings.
  ["profile", { to: "/app/settings#account", status: 308 }],
  ["profile/vouches", { to: "/app/settings#vouches", status: 308 }],
  // From GitHub and Settings' Connections became Sources on 2 Dec 2026. The
  // GitHub callback's ?github= rides along.
  ["import", { to: "/app/sources", status: 308 }],
]);

/**
 * Where an old /app address goes now, with the query it came with carried
 * over (the destination's own parameters win). Null for every live address.
 */
export function legacyAppRedirect(
  url: URL,
): { readonly location: URL; readonly status: 307 | 308 } | null {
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
