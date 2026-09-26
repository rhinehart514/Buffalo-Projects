import { z } from "zod";

import {
  type NextStepsData,
  type SavedOpportunityImportResult,
  type nextStepMutationSchema,
  savedOpportunityImportResultSchema,
} from "./contracts";

type NextStepMutation = z.infer<typeof nextStepMutationSchema>;

const errorBodySchema = z.object({ error: z.string() });

async function authenticatedRequest(
  mutation: NextStepMutation | undefined,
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
    method: mutation ? "PUT" : "GET",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: mutation ? JSON.stringify(mutation) : null,
    signal: AbortSignal.timeout(20000),
  });
}

export async function nextStepsRequest(
  mutation?: NextStepMutation,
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
  const body: unknown = await response.json();
  if (!response.ok) {
    const failure = errorBodySchema.safeParse(body);
    throw new Error(
      failure.success
        ? failure.data.error
        : "Could not add these saves to your account.",
    );
  }
  const result = savedOpportunityImportResultSchema.parse(body);
  window.dispatchEvent(new Event("bp:next-steps"));
  return result;
}
