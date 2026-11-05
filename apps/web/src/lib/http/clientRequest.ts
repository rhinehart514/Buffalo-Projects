import { z } from "zod";

import { authenticatedFetch } from "./clientFetch";

const errorEnvelope = z.object({
  error: z.string(),
  code: z.string().optional(),
});

export class ClientRequestError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string | null = null,
  ) {
    super(message);
  }
}

/** One authenticated JSON boundary for signed-in client screens. */
export async function authorizedRequest(
  input: RequestInfo | URL,
  init: RequestInit & { token?: string } = {},
  fallback = "Couldn’t complete the request. Try again.",
): Promise<Response> {
  const { token: suppliedToken, ...requestInit } = init;
  const response = await authenticatedFetch(
    input,
    requestInit,
    suppliedToken ? { token: suppliedToken } : {},
  );
  if (!response) {
    throw new ClientRequestError("Sign in again to continue.", 401);
  }
  if (!response.ok) {
    const payload: unknown = await response.json().catch(() => null);
    const parsed = errorEnvelope.safeParse(payload);
    const message = parsed.success ? parsed.data.error : fallback;
    throw new ClientRequestError(
      message,
      response.status,
      parsed.success ? (parsed.data.code ?? null) : null,
    );
  }
  return response;
}

export async function clientRequest<T>(
  input: RequestInfo | URL,
  init: RequestInit & { token?: string } = {},
  fallback = "Couldn’t complete the request. Try again.",
): Promise<T> {
  const response = await authorizedRequest(input, init, fallback);
  try {
    // SAFETY: the caller supplies the endpoint's response type; status and JSON
    // syntax have both been checked before the payload crosses this boundary.
    return (await response.json()) as T;
  } catch {
    throw new ClientRequestError(fallback, response.status);
  }
}
