import { authReturnPath } from "./authReturnPath";
import { PROJECTS_PATH } from "./pagePaths";
import { isResourceAccessRedirect } from "./resourceAccessRedirect";

/**
 * Every address that left the site and where it goes now: old links, printed
 * QR codes, emails, calendar subscriptions and search results still open them.
 * proxy.ts answers from this table. Addresses worked out from job data (a
 * closed posting, an old monthly report) stay with jobs/ and reports/.
 *
 * The first row that matches answers. `/*` at the end of `from` means the
 * address and everything under it. The old query is dropped unless the row
 * keeps it because the new page reads it; the new address's own parameters
 * win over an old one of the same name.
 */
export type RetiredAddress = {
  readonly from: string | RegExp;
  readonly status: 301 | 307 | 308;
  readonly query?: "keep";
  /** A kept query leaves this parameter behind: the row already acted on it. */
  readonly spends?: string;
  /** The CDN may answer it for a day. */
  readonly cached?: true;
} & (
  | { readonly to: string }
  /** Works the new address out; null when this one is live after all. */
  | { readonly find: (match: RegExpExecArray, url: URL) => string | null }
);

const TUESDAYS = "/tuesdays";
const ACCOUNT_SETTINGS = "/app/settings#account";

/** `/?saved=1` and `/map?saved=1` were the Saved list. */
const savedView = (_match: RegExpExecArray, url: URL) =>
  url.searchParams.get("saved") === "1" ? "/saved" : null;

/**
 * GitHub or an email link on /signin makes the account, so there is no
 * sign-up page. An Organization claim that started on /signup signs in on
 * /signin, where it gets an account without a Builder.
 */
function signUpDoor(_match: RegExpExecArray, url: URL): string {
  const returnTo = authReturnPath(url.searchParams.get("redirect"));
  return returnTo && isResourceAccessRedirect(returnTo)
    ? `/signin?${new URLSearchParams({ redirect: returnTo }).toString()}`
    : PROJECTS_PATH;
}

/** /app screens that became Your projects, which /app opens. */
const OLD_APP_SCREENS = new Set([
  "portfolio",
  "today",
  "sources",
  "import",
  "projects",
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

/**
 * Live under /app: /app itself and /app/settings. Everything else is old.
 * Only the browser knows the person's handle, so one project's room is found
 * by /app itself, from `?project=`.
 */
function oldAppScreen(match: RegExpExecArray): string | null {
  const [first, second, ...more] = (match[1] ?? "").split("/");
  if (!first || first === "settings") {
    return null;
  }
  if (OLD_APP_SCREENS.has(first)) {
    return "/app";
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
  return projectId && /^[\w-]{1,128}$/u.test(projectId)
    ? `/app?project=${projectId}`
    : "/app";
}

export const RETIRED_ADDRESSES: readonly RetiredAddress[] = [
  // Pages folded into another page (December 2026).
  { from: "/", find: savedView, status: 301, query: "keep", spends: "saved" },
  {
    from: "/map",
    find: savedView,
    status: 301,
    query: "keep",
    spends: "saved",
  },
  { from: "/field", to: "/", status: 301, query: "keep" },
  { from: "/events/this-week", to: "/events", status: 301, query: "keep" },
  {
    from: "/events/this-weekend",
    to: "/weekend",
    status: 301,
    query: "keep",
  },
  { from: "/tonight", to: "/events?when=today", status: 301, query: "keep" },
  {
    from: /^(\/events\/[^/]+)\/stage$/u,
    find: ([, event]) => event ?? null,
    status: 301,
  },
  {
    from: "/check",
    find: (_match, url) => {
      const address = url.searchParams.get("address");
      return address
        ? `${PROJECTS_PATH}?${new URLSearchParams({ start: address }).toString()}`
        : PROJECTS_PATH;
    },
    status: 301,
  },
  { from: "/check/card", to: PROJECTS_PATH, status: 301, query: "keep" },
  { from: "/check/badge.svg", to: PROJECTS_PATH, status: 301, query: "keep" },
  // Never a page: agents guessed it and read the 404 as the methodology.
  {
    from: "/methodology",
    to: "/about#how-we-check",
    status: 301,
    query: "keep",
  },
  { from: "/week", to: "/saved", status: 301, query: "keep" },
  {
    from: "/sources",
    to: `${PROJECTS_PATH}?view=sources`,
    status: 301,
    query: "keep",
  },
  {
    from: "/new-this-week",
    to: "/jobs?show=new",
    status: 301,
    query: "keep",
  },
  {
    from: "/guides/ai-events-buffalo",
    to: "/guides/learn-ai-buffalo",
    status: 301,
    query: "keep",
  },
  {
    from: "/guides/wny-ai-resources",
    to: "/guides/learn-ai-buffalo",
    status: 301,
    query: "keep",
  },
  { from: "/chatgpt", to: "/developers#chatgpt", status: 301, query: "keep" },
  // The holiday card, a door a day (ended December 25, 2026). The feeds stay
  // at /releases/feed.xml and .json.
  { from: "/releases", to: "/changelog", status: 301 },
  { from: "/releases/door.ics", to: "/changelog", status: 301 },
  { from: "/vision/*", to: "/", status: 301 },
  { from: "/build-season/*", to: "/", status: 301 },

  // Cohorts and Spaces (December 7, 2026): the weekly night is /tuesdays and
  // places are Organizations. Calendar feeds move too, so subscriptions keep
  // updating.
  {
    from: "/cohorts/october-13/calendar.ics",
    to: `${TUESDAYS}/calendar.ics`,
    status: 301,
    cached: true,
  },
  {
    from: "/cohorts/october-13/opening-night.ics",
    to: `${TUESDAYS}/calendar.ics`,
    status: 301,
    cached: true,
  },
  {
    from: `${TUESDAYS}/opening-night.ics`,
    to: `${TUESDAYS}/calendar.ics`,
    status: 301,
    cached: true,
  },
  {
    from: "/cohorts/interest",
    to: `${TUESDAYS}#interest`,
    status: 301,
    query: "keep",
    cached: true,
  },
  {
    from: "/cohorts/*",
    to: TUESDAYS,
    status: 301,
    query: "keep",
    cached: true,
  },
  {
    from: "/open-cohort/*",
    to: TUESDAYS,
    status: 301,
    query: "keep",
    cached: true,
  },
  // The one place on the old Spaces page; Tuesday nights happen there.
  {
    from: "/spaces/469-franklin",
    to: TUESDAYS,
    status: 301,
    query: "keep",
    cached: true,
  },
  { from: "/spaces/*", to: "/organizations", status: 301, cached: true },

  // Nothing about a builder is public, so every builder door is Your
  // projects. /b/{handle} answers the same for every handle, so it says
  // nothing about who exists.
  { from: "/builders", to: PROJECTS_PATH, status: 307 },
  { from: /^\/b\/[^/]+$/u, to: PROJECTS_PATH, status: 307, query: "keep" },
  { from: "/beta", to: PROJECTS_PATH, status: 308 },
  { from: "/join", to: PROJECTS_PATH, status: 308 },
  { from: "/signup", find: signUpDoor, status: 308 },
  { from: "/grid", to: PROJECTS_PATH, status: 308 },
  { from: "/asks/*", to: PROJECTS_PATH, status: 308 },

  // The Build area (November 29, 2026).
  { from: "/shipped", to: PROJECTS_PATH, status: 308 },
  { from: "/science-fair", to: PROJECTS_PATH, status: 308 },
  {
    from: /^\/(?:exhibits|production)(?:\/[^/]+)?$/u,
    to: PROJECTS_PATH,
    status: 308,
  },

  // The old /app screens and the /manage workspace (November 15, 2026).
  { from: "/app/profile", to: ACCOUNT_SETTINGS, status: 308, query: "keep" },
  {
    from: "/app/profile/vouches",
    to: ACCOUNT_SETTINGS,
    status: 308,
    query: "keep",
  },
  {
    from: /^\/app\/(.+)$/u,
    find: oldAppScreen,
    status: 308,
    query: "keep",
  },
  { from: "/manage/intelligence", to: "/admin", status: 308 },
  { from: "/manage/actions", to: "/admin", status: 308 },
  { from: "/manage/*", to: "/app", status: 308 },

  // The new app before it was home (December 27, 2026): its lists are the
  // site's own, and its working screens open on home.
  { from: "/new/jobs", to: "/jobs", status: 308 },
  { from: "/new/events", to: "/events", status: 308 },
  { from: "/new/money", to: "/funding", status: 308 },
  { from: "/new/places", to: "/places-to-sell", status: 308 },
  { from: "/new/agent", to: "/developers", status: 308 },
  { from: "/new/*", to: "/", status: 308 },

  // One page per employer (January 2027): its openings in one town are on it.
  {
    from: /^(\/jobs\/employer\/[^/]+)\/[^/]+$/u,
    find: ([, employer]) => employer ?? null,
    status: 301,
    query: "keep",
  },

  // One Cite page (January 2027). Published citations print the old address.
  {
    from: /^\/data\/jobs\/cite\/(\d{2}-\d{4})$/u,
    find: ([, soc]) => (soc ? `/data/jobs/cite?occupation=${soc}` : null),
    status: 301,
    query: "keep",
  },

  // Chips on /jobs, which list the same openings (January 2027).
  {
    from: /^\/jobs\/(full-time|part-time|remote)$/u,
    find: ([, show]) => `/jobs?show=${show}`,
    status: 301,
    query: "keep",
  },
  // The newest tech report's own address; its test names the
  // next one to put here.
  {
    from: "/reports/tech-hiring-pulse",
    to: "/reports/tech-hiring-pulse/2026-09",
    status: 307,
    query: "keep",
  },
  // One page per town (January 2027): full-time and part-time are its chips.
  {
    from: /^\/jobs\/(full-time|part-time)\/([^/]+)$/u,
    find: ([, show, town]) => `/jobs/location/${town}?show=${show}`,
    status: 301,
    query: "keep",
  },

  // One About page (January 2027). The methodology's own parts (#accuracy,
  // #corrections, #coverage) kept their names, and a browser carries the one
  // it was given, so this row names none.
  {
    from: "/methodology/jobs-and-events",
    to: "/about",
    status: 301,
    query: "keep",
  },
  { from: "/support", to: "/about#contact", status: 301, query: "keep" },
  { from: "/legal/credits", to: "/about#credits", status: 301, query: "keep" },
  // The jobs guide listed what /jobs lists.
  { from: "/guides/buffalo-jobs", to: "/jobs", status: 301, query: "keep" },

  // Short addresses people type and directory forms ask for.
  { from: "/data", to: "/data/jobs", status: 308, query: "keep" },
  { from: "/terms", to: "/legal/terms", status: 308 },
  { from: "/privacy", to: "/legal/privacy", status: 308 },
];

const PATTERNS = RETIRED_ADDRESSES.map((row) => ({ row, at: patternOf(row) }));

function patternOf({ from }: RetiredAddress): RegExp {
  if (from instanceof RegExp) {
    return from;
  }
  const under = from.endsWith("/*");
  const path = (under ? from.slice(0, -2) : from).replaceAll(".", "\\.");
  return new RegExp(`^${path}${under ? "(?:/.*)?" : ""}$`, "u");
}

/** Where a retired address goes now; null for every live one. */
export function retiredAddress(url: URL): {
  readonly location: URL;
  readonly row: RetiredAddress;
} | null {
  const pathname = url.pathname.replace(/(.)\/+$/u, "$1");
  for (const { row, at } of PATTERNS) {
    const match = at.exec(pathname);
    const to = match && ("find" in row ? row.find(match, url) : row.to);
    if (!to) {
      continue;
    }
    const location = new URL(to, url.origin);
    if (row.query === "keep") {
      const own = new Set(location.searchParams.keys());
      for (const [key, value] of url.searchParams) {
        if (!own.has(key) && key !== row.spends) {
          location.searchParams.append(key, value);
        }
      }
    }
    return { location, row };
  }
  return null;
}
