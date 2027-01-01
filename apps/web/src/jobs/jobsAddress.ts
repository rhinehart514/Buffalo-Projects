/**
 * Plain /jobs is a cached page, and so is each chip on it: /jobs?show=pay is
 * served by /jobs/show/pay. A search (`?q=`), every page of a list past its
 * first (`?page=2`, on /jobs or on a collection such as /jobs/tech) and a
 * chip on a collection (/jobs/location/amherst?show=part-time) are read from
 * the address by /jobs/search. All sit behind the same public address, so
 * what a visitor shares stays /jobs?show=… or /jobs?q=….
 */
export const JOBS_PATH = "/jobs";
const JOBS_SEARCH_PATH = "/jobs/search";
const JOBS_SHOW_PATH = "/jobs/show";

/** The chips on /jobs, each a cached page of its own. */
export const JOBS_SHOWS = [
  "new",
  "full-time",
  "part-time",
  "remote",
  "no-degree",
  "internships",
  "pay",
] as const;
export type JobsShow = (typeof JOBS_SHOWS)[number];

export function isJobsShow(value: string): value is JobsShow {
  return (JOBS_SHOWS as readonly string[]).includes(value);
}

/** A job list narrowed to one chip: "/jobs/location/amherst?show=part-time". */
export function shownAt(path: string, show: JobsShow | null): string {
  return show ? `${path}?show=${show}` : path;
}

const JOBS_PARAMS = ["q", "show", "page"] as const;

/** Which collection /jobs/search continues ("tech", "location/buffalo").
 * Only `jobsRoute` writes it; one typed into an address is dropped. */
export const JOBS_COLLECTION_PARAM = "in";

const COLLECTION =
  /^\/jobs\/((?:location|sector|role|employer)\/[^/]+|full-time|part-time|tech|remote|no-degree|internships)$/u;

/** The page an address asks for; anything but a whole number past 1 is 1. */
export function readPage(value: string): number {
  return /^[1-9]\d{0,4}$/u.test(value) ? Number(value) : 1;
}

type JobsRoute =
  | { readonly kind: "rewrite"; readonly url: URL }
  | { readonly kind: "redirect"; readonly url: URL };

function said(url: URL, param: string): string {
  return (url.searchParams.get(param) ?? "").trim();
}

/**
 * Where a request for the jobs list goes: /jobs with a search, or any list's
 * later page or a collection's chip, is rewritten to /jobs/search, /jobs with only a chip to that
 * chip's cached page, and /jobs with only empty ones (a cleared search) or an
 * unknown chip, a direct /jobs/search and a direct /jobs/show/… all redirect
 * to the one public address.
 */
export function jobsRoute(url: URL): JobsRoute | null {
  const query = said(url, "q");
  const show = said(url, "show");
  const later = readPage(said(url, "page")) > 1;
  if (url.pathname.startsWith(`${JOBS_SHOW_PATH}/`)) {
    const destination = new URL(url.href);
    destination.pathname = JOBS_PATH;
    const chip = url.pathname.slice(JOBS_SHOW_PATH.length + 1);
    if (isJobsShow(chip)) {
      destination.searchParams.set("show", chip);
    }
    return { kind: "redirect", url: destination };
  }
  if (url.pathname === JOBS_SEARCH_PATH) {
    const destination = new URL(url.href);
    destination.pathname = JOBS_PATH;
    destination.searchParams.delete(JOBS_COLLECTION_PARAM);
    if (!query && !show && !later) {
      destination.search = "";
    }
    return { kind: "redirect", url: destination };
  }
  const collection = COLLECTION.exec(url.pathname)?.[1];
  if (collection && (later || isJobsShow(show))) {
    const destination = new URL(url.href);
    destination.pathname = JOBS_SEARCH_PATH;
    destination.searchParams.set(JOBS_COLLECTION_PARAM, collection);
    return { kind: "rewrite", url: destination };
  }
  const named = JOBS_PARAMS.some((param) => url.searchParams.has(param));
  if (url.pathname !== JOBS_PATH || !named) {
    return null;
  }
  if (query || later) {
    const destination = new URL(url.href);
    destination.pathname = JOBS_SEARCH_PATH;
    destination.searchParams.delete(JOBS_COLLECTION_PARAM);
    return { kind: "rewrite", url: destination };
  }
  const destination = new URL(url.href);
  for (const param of JOBS_PARAMS) {
    destination.searchParams.delete(param);
  }
  if (isJobsShow(show)) {
    destination.pathname = `${JOBS_SHOW_PATH}/${show}`;
    return { kind: "rewrite", url: destination };
  }
  return { kind: "redirect", url: destination };
}
