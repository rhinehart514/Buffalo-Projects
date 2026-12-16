/**
 * Coming soon (12/16): every page shows "Something fun is coming" while the
 * next Buffalo Projects is built. Set COMING_SOON to false and ship to bring
 * every page back. Agents and apps keep working the whole time: the API, the
 * MCP servers, their sign-in, files (robots.txt, sitemap.xml, llms.txt) and
 * anything that is not a page read pass through untouched.
 */
export const COMING_SOON = true;

export const COMING_SOON_PATH = "/coming-soon";

/** How long crawlers are told to wait before asking again, in seconds. */
export const COMING_SOON_RETRY_AFTER = "86400";

const OPEN_PREFIXES = [
  "/api",
  "/mcp",
  "/network-mcp",
  "/oauth",
  "/cli",
  "/.well-known",
  "/embed",
  "/_next",
  COMING_SOON_PATH,
] as const;

/** Files (robots.txt, sitemap.xml, agents.md, feeds) end in an extension. */
const FILE = /\.[a-z0-9]+$/iu;

export function showsComingSoon(
  method: string,
  pathname: string,
  enabled: boolean = COMING_SOON,
): boolean {
  if (!enabled) {
    return false;
  }
  if (method !== "GET" && method !== "HEAD") {
    return false;
  }
  if (FILE.test(pathname)) {
    return false;
  }
  return !OPEN_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}
