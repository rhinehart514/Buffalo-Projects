import type { z } from "zod";

import type {
  NextStepsData,
  SavedOpportunityImportResult,
  nextStepMutationSchema,
} from "./contracts";

async function authenticatedRequest(
  body?: unknown,
  expectedUid?: string,
): Promise<Response> {
  const { getAuth } = await import("firebase/auth");
  const auth = getAuth();
  const user = auth.currentUser;
  if (!user || (expectedUid && user.uid !== expectedUid)) {
    throw new Error("Sign in to keep your next steps.");
  }
  const token = await user.getIdToken();
  if (expectedUid && auth.currentUser?.uid !== expectedUid) {
    throw new Error("Your signed-in account changed. Try again.");
  }
  return fetch("/api/builder/next-steps", {
    method: body ? "PUT" : "GET",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
    signal: AbortSignal.timeout(20000),
  });
}

export async function nextStepsRequest(
  mutation?: z.infer<typeof nextStepMutationSchema>,
): Promise<NextStepsData> {
  const response = await authenticatedRequest(mutation);
  const data = (await response.json()) as NextStepsData & { error?: string };
  if (!response.ok) {
    throw new Error(data.error ?? "Could not save your changes. Try again.");
  }
  if (mutation) {
    window.dispatchEvent(new Event("bp:next-steps"));
  }
  return data;
}

export async function importGuestSavesRequest(
  ids: string[],
  expectedUid: string,
): Promise<SavedOpportunityImportResult> {
  const response = await authenticatedRequest(
    { action: "import-saves", ids },
    expectedUid,
  );
  const data = (await response.json()) as SavedOpportunityImportResult & {
    error?: string;
  };
  if (!response.ok) {
    throw new Error(data.error ?? "Could not add these saves to your account.");
  }
  window.dispatchEvent(new Event("bp:next-steps"));
  return data;
}
