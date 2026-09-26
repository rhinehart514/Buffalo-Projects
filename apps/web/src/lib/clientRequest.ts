import { z } from "zod";

import { getIdToken } from "@/lib/getIdToken";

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
  const token = suppliedToken ?? (await getIdToken());
  if (!token) {
    throw new ClientRequestError("Sign in again to continue.", 401);
  }

  const headers = new Headers(requestInit.headers);
  headers.set("Authorization", `Bearer ${token}`);
  if (requestInit.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  const response = await fetch(input, { ...requestInit, headers });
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
