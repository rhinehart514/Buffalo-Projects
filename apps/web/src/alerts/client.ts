import { z } from "zod";

import {
  AlertsViewSchema,
  type AlertLayer,
  type AlertsMutation,
  type AlertsView,
} from "./contracts";

const errorSchema = z.object({ error: z.string() });

/** A refused alerts request; 409 means the saved-search limit is reached. */
export class AlertsRequestError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "AlertsRequestError";
  }
}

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
    throw new AlertsRequestError(
      parsed.success
        ? parsed.data.error
        : "Could not save your alerts. Try again.",
      response.status,
    );
  }
  return AlertsViewSchema.parse(data);
}

/** POST /api/alerts/email: asks for a confirmation email, no account needed. */
export async function requestEmailAlert(input: {
  email: string;
  query: string;
  layers: AlertLayer[];
  frequency: "daily" | "weekly";
  website: string;
}): Promise<void> {
  const response = await fetch("/api/alerts/email", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
    signal: AbortSignal.timeout(20000),
  });
  if (!response.ok) {
    const data: unknown = await response.json().catch(() => null);
    const parsed = errorSchema.safeParse(data);
    throw new AlertsRequestError(
      response.status === 429
        ? "Too many requests from this network. Wait a while and try again."
        : parsed.success
          ? parsed.data.error
          : "Could not send the confirmation email. Try again.",
      response.status,
    );
  }
}
