import { z } from "zod";

import {
  CitationKitViewSchema,
  type CitationKitMutation,
  type CitationKitView,
} from "./contracts";

import { getIdToken } from "@/services/http/getIdToken";

const errorSchema = z.object({ error: z.string() });

/** GET or PUT /api/citation-kit as the signed-in person. */
export async function citationKitRequest(
  mutation?: CitationKitMutation,
): Promise<CitationKitView> {
  const token = await getIdToken();
  if (!token) {
    throw new Error("Sign in to keep occupations.");
  }
  const init: RequestInit = {
    method: mutation ? "PUT" : "GET",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    signal: AbortSignal.timeout(20000),
  };
  if (mutation) {
    init.body = JSON.stringify(mutation);
  }
  const response = await fetch("/api/citation-kit", init);
  const data: unknown = await response.json();
  if (!response.ok) {
    const parsed = errorSchema.safeParse(data);
    throw new Error(
      parsed.success
        ? parsed.data.error
        : "Could not save your occupations. Try again.",
    );
  }
  return CitationKitViewSchema.parse(data);
}
