/**
 * Plain /jobs is a cached page, and so is each chip on it: /jobs?show=pay is
 * served by /jobs/show/pay. A search (`?q=`) is read from the address by
 * /jobs/search. Both sit behind the same public address, so what a visitor
 * shares stays /jobs?show=… or /jobs?q=….
 */
export const JOBS_PATH = "/jobs";
export const JOBS_SEARCH_PATH = "/jobs/search";
export const JOBS_SHOW_PATH = "/jobs/show";

/** The chips on /jobs, each a cached page of its own. */
export const JOBS_SHOWS = [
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

const JOBS_PARAMS = ["q", "show"] as const;

export type JobsRoute =
  | { readonly kind: "rewrite"; readonly url: URL }
  | { readonly kind: "redirect"; readonly url: URL };

function said(url: URL, param: string): string {
  return (url.searchParams.get(param) ?? "").trim();
}

/**
 * Where a request for the jobs list goes: /jobs with a search is rewritten
 * to /jobs/search, /jobs with only a chip to that chip's cached page, and
 * /jobs with only empty ones (a cleared search) or an unknown chip, a direct
 * /jobs/search and a direct /jobs/show/… all redirect to the one public
 * address.
 */
export function jobsRoute(url: URL): JobsRoute | null {
  const query = said(url, "q");
  const show = said(url, "show");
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
    if (!query && !show) {
      destination.search = "";
    }
    return { kind: "redirect", url: destination };
  }
  const named = JOBS_PARAMS.some((param) => url.searchParams.has(param));
  if (url.pathname !== JOBS_PATH || !named) {
    return null;
  }
  if (query) {
    const destination = new URL(url.href);
    destination.pathname = JOBS_SEARCH_PATH;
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
