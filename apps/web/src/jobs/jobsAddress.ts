/**
 * Plain /jobs is a cached page. A search or a chip (`?q=`, `?show=`) is the
 * same list read from the address, served by /jobs/search behind the same
 * public address, so what a visitor shares stays /jobs?q=….
 */
export const JOBS_PATH = "/jobs";
export const JOBS_SEARCH_PATH = "/jobs/search";

const JOBS_PARAMS = ["q", "show"] as const;

export type JobsRoute =
  | { readonly kind: "rewrite"; readonly url: URL }
  | { readonly kind: "redirect"; readonly url: URL };

/**
 * Where a request for the jobs list goes: /jobs with a search or chip is
 * rewritten to /jobs/search; /jobs with only empty ones (a cleared search)
 * and a direct /jobs/search both redirect to the one public address.
 */
export function jobsRoute(url: URL): JobsRoute | null {
  const asked = JOBS_PARAMS.some(
    (param) => (url.searchParams.get(param) ?? "").trim() !== "",
  );
  const named = JOBS_PARAMS.some((param) => url.searchParams.has(param));
  if (url.pathname === JOBS_SEARCH_PATH) {
    const destination = new URL(url.href);
    destination.pathname = JOBS_PATH;
    if (!asked) {
      destination.search = "";
    }
    return { kind: "redirect", url: destination };
  }
  if (url.pathname !== JOBS_PATH || !named) {
    return null;
  }
  if (!asked) {
    const destination = new URL(url.href);
    for (const param of JOBS_PARAMS) {
      destination.searchParams.delete(param);
    }
    return { kind: "redirect", url: destination };
  }
  const destination = new URL(url.href);
  destination.pathname = JOBS_SEARCH_PATH;
  return { kind: "rewrite", url: destination };
}
