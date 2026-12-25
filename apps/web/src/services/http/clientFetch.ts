import { getIdToken } from "./getIdToken";

/** Raw authenticated transport; each feature owns decoding and its failure copy. */
export async function authenticatedFetch(
  input: RequestInfo | URL,
  init: RequestInit = {},
  options: { token?: string; fetcher?: typeof fetch; json?: boolean } = {},
): Promise<Response | null> {
  const token = options.token ?? (await getIdToken());
  if (!token) {
    return null;
  }
  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${token}`);
  if (options.json || (init.body && !headers.has("Content-Type"))) {
    headers.set("Content-Type", "application/json");
  }
  return (options.fetcher ?? fetch)(input, { ...init, headers });
}
