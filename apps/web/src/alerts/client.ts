import type { AlertsMutation, AlertsView } from "./contracts";

/** GET or PUT /api/alerts as the signed-in person. */
export async function alertsRequest(
  mutation?: AlertsMutation,
): Promise<AlertsView> {
  const { getAuth } = await import("firebase/auth");
  const user = getAuth().currentUser;
  if (!user) {
    throw new Error("Sign in to manage alerts.");
  }
  const response = await fetch("/api/alerts", {
    method: mutation ? "PUT" : "GET",
    headers: {
      Authorization: `Bearer ${await user.getIdToken()}`,
      "Content-Type": "application/json",
    },
    ...(mutation ? { body: JSON.stringify(mutation) } : {}),
    signal: AbortSignal.timeout(20000),
  });
  const data = (await response.json()) as AlertsView & { error?: string };
  if (!response.ok) {
    throw new Error(data.error ?? "Could not save your alerts. Try again.");
  }
  return data;
}
