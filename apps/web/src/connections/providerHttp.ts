// One way to ask an outside system for something and fail in words. The
// credential goes only in the request header; nothing here logs, throws or
// returns it.

import { z } from "zod";

export type ProviderFetch = typeof fetch;

/**
 * rejected: the system refused the credential or its access, so the person
 * has to do something. unavailable: it could not be reached or answered badly.
 */
export class ProviderError extends Error {
  constructor(
    readonly kind: "rejected" | "unavailable" | "missing",
    message: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = "ProviderError";
  }
}

const jsonSchema = z.json();

/** What a provider's JSON can hold; callers parse it with a schema. */
export type JsonValue = z.infer<typeof jsonSchema>;

export async function getJson(
  fetchImpl: ProviderFetch,
  url: string,
  headers: Record<string, string>,
): Promise<JsonValue> {
  let response: Response;
  try {
    response = await fetchImpl(url, {
      headers: { Accept: "application/json", ...headers },
      signal: AbortSignal.timeout(15_000),
    });
  } catch {
    throw new ProviderError("unavailable", "could not be reached");
  }
  if (response.status === 401 || response.status === 403) {
    throw new ProviderError(
      "rejected",
      "did not accept the credential",
      response.status,
    );
  }
  if (response.status === 404) {
    throw new ProviderError("missing", "could not find it", 404);
  }
  if (!response.ok) {
    throw new ProviderError(
      "unavailable",
      `answered with an error (${response.status})`,
      response.status,
    );
  }
  try {
    return jsonSchema.parse(await response.json());
  } catch {
    throw new ProviderError(
      "unavailable",
      "answered with something unreadable",
    );
  }
}
