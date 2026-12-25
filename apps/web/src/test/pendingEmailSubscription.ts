import type { EmailSubscription } from "@/alerts/emailSubscriptions";
import { normalizeEmail } from "@/alerts/emailSubscriptions";
import { buildLocalSearchIntent } from "@/search/publicSearch";

/**
 * A legacy email-only subscription as the retired sign-up left it: one
 * search, pending until its confirmation link is clicked.
 */
export function pendingEmailSubscription(
  input: {
    email?: string;
    queries?: readonly string[];
    frequency?: "daily" | "weekly";
    at?: Date;
  } = {},
): EmailSubscription {
  const at = (input.at ?? new Date("2026-10-19T12:00:00.000Z")).toISOString();
  const frequency = input.frequency ?? "weekly";
  return {
    email: normalizeEmail(input.email ?? "reader@example.com"),
    status: "pending",
    frequency,
    checkedThrough: null,
    searches: (input.queries ?? ["nurse jobs"]).map((query, index) => ({
      id: `s${index + 1}`,
      query,
      intent: buildLocalSearchIntent(query),
      mode: "local",
      layers: ["job"],
      createdAt: at,
      frequency,
      confirmedAt: null,
    })),
    confirmationSends: [],
    createdAt: at,
    updatedAt: at,
    unsubscribedAt: null,
  };
}
