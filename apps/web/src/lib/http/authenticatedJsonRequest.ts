import { z } from "zod";

import { authenticatedFetch } from "./clientFetch";

const failureSchema = z.object({ error: z.string().optional() });
export type AuthenticatedJsonFetch = (
  url: string,
  init?: RequestInit,
) => Promise<Response>;

export async function authenticatedJsonRequest<T>(
  url: string,
  schema: z.ZodType<T>,
  body?: string,
  method = "POST",
  fetcher: AuthenticatedJsonFetch = fetch,
  signal?: AbortSignal,
): Promise<T> {
  const response = await authenticatedFetch(
    url,
    {
      method: body === undefined ? "GET" : method,
      body,
      signal,
      cache: "no-store",
    },
    { json: true, fetcher: (_input, init) => fetcher(url, init) },
  );
  if (!response) {
    throw new Error("Sign in again to continue. Your saved work is unchanged.");
  }
  const payload: unknown = await response.json();
  if (!response.ok) {
    const failure = failureSchema.safeParse(payload);
    throw new Error(
      failure.success && failure.data.error
        ? failure.data.error
        : `Request failed (${response.status})`,
    );
  }
  return schema.parse(payload);
}
