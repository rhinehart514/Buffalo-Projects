/**
 * The Build area (/shipped, exhibits, the science fair, production) left the
 * public site on 11/29, and the asks it pointed to were cut on 12/8. Its old
 * addresses land on Your projects (/projects) with a 308.
 */
const RETIRED_PATH =
  /^\/(?:shipped|science-fair|exhibits(?:\/[^/]+)?|production(?:\/[^/]+)?)\/?$/u;

/** Where a retired Build-area URL now lives, or null for every other path. */
export function retiredBuildAreaRedirect(url: URL): URL | null {
  return RETIRED_PATH.test(url.pathname) ? new URL("/projects", url) : null;
}
