/**
 * Old /app addresses still in emails, bookmarks and search results. A
 * builder works from Your projects, so every old screen lands on /app, which
 * opens /projects (and one project's room, /b/{handle}/{id}, with
 * ?project=); signed out, a project asks for sign in first. Only the browser
 * knows the handle, so a project's room is found there; the middleware
 * answers everything it can decide alone, with a real status.
 *
 * Live under /app: /app itself and /app/settings. Everything else is old.
 */

const OWN_PAGE = "/app";
const PROJECTS = "/projects";
const SETTINGS = "/app/settings";

/** The query /app reads to land on one project of the signed-in builder. */
export const LEGACY_PROJECT_PARAM = "project";

const LEGACY_APP_PATHS: ReadonlyMap<string, string> = new Map([
  // Name, handle and picture live in Settings.
  ["profile", `${SETTINGS}#account`],
  ["profile/vouches", `${SETTINGS}#account`],
]);

// Old screens that each became the builder's own page.
const OWN_PAGE_PATHS = new Set([
  "portfolio",
  "today",
  "sources",
  "import",
  "projects",
  "projects/new",
  "private",
  "profile-preview",
  "team",
  "next",
  "build",
  "intelligence",
  "actions",
  "people",
  "calls",
]);

const PROJECT_ID = /^[\w-]{1,128}$/u;

function destination(rest: string): string | null {
  if (rest === "settings" || rest.startsWith("settings/")) {
    return null;
  }
  const named = LEGACY_APP_PATHS.get(rest);
  if (named) {
    return named;
  }
  const [first, second, ...more] = rest.split("/");
  if (!first) {
    return null;
  }
  if (OWN_PAGE_PATHS.has(rest) || OWN_PAGE_PATHS.has(first)) {
    return OWN_PAGE;
  }
  // /app/connect/:org: the organization's own page holds its claim.
  if (first === "connect" && second && more.length === 0) {
    return `/organizations/${second}`;
  }
  // /app/p/:id and /app/:id were one project.
  const projectId =
    first === "p" && more.length === 0
      ? second
      : second === undefined
        ? first
        : undefined;
  return projectId && PROJECT_ID.test(projectId)
    ? `${OWN_PAGE}?${LEGACY_PROJECT_PARAM}=${encodeURIComponent(projectId)}`
    : OWN_PAGE;
}

/**
 * Where an old /app address goes now, with the query it came with carried
 * over (the destination's own parameters win). Null for every live address.
 */
export function legacyAppRedirect(
  url: URL,
): { readonly location: URL; readonly status: 307 | 308 } | null {
  const match = /^\/app\/(.+?)\/?$/u.exec(url.pathname);
  const rest = match?.[1];
  if (!rest) {
    return null;
  }
  const to = destination(rest);
  if (!to) {
    return null;
  }
  const location = new URL(to, url);
  const params = new URLSearchParams(url.search);
  for (const [key, value] of location.searchParams) {
    params.set(key, value);
  }
  location.search = params.toString();
  return { location, status: 308 };
}

/**
 * Where /app sends someone: one of their projects, or Your projects; signed
 * out, sign in first and come back here.
 */
export function ownPageDestination(input: {
  readonly handle: string | null;
  readonly project: string | null;
  readonly here: string;
  /** An address pasted before signing in, offered on the page to add. */
  readonly add?: string | null;
}): string {
  if (!input.handle) {
    return `/signin?redirect=${encodeURIComponent(input.here)}`;
  }
  if (input.project && PROJECT_ID.test(input.project)) {
    return `/b/${encodeURIComponent(input.handle)}/${encodeURIComponent(input.project)}`;
  }
  return input.add
    ? `${PROJECTS}?add=${encodeURIComponent(input.add)}`
    : PROJECTS;
}
