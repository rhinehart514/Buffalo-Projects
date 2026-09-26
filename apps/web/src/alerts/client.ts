import { z } from "zod";

import {
  AlertsViewSchema,
  type AlertsMutation,
  type AlertsView,
} from "./contracts";

const errorSchema = z.object({ error: z.string() });

/** GET or PUT /api/alerts as the signed-in person. */
export async function alertsRequest(
  mutation?: AlertsMutation,
): Promise<AlertsView> {
  const { getAuth } = await import("firebase/auth");
  const user = getAuth().currentUser;
  if (!user) {
    throw new Error("Sign in to manage alerts.");
  }
  const init: RequestInit = {
    method: mutation ? "PUT" : "GET",
    headers: {
      Authorization: `Bearer ${await user.getIdToken()}`,
      "Content-Type": "application/json",
    },
    signal: AbortSignal.timeout(20000),
  };
  if (mutation) {
    init.body = JSON.stringify(mutation);
  }
  const response = await fetch("/api/alerts", init);
  const data: unknown = await response.json();
  if (!response.ok) {
    const parsed = errorSchema.safeParse(data);
    throw new Error(
      parsed.success
        ? parsed.data.error
        : "Could not save your alerts. Try again.",
    );
  }
  return AlertsViewSchema.parse(data);
}
