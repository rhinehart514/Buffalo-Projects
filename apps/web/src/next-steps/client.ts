import { z } from "zod";

import {
  type NextStepsData,
  nextStepsDataSchema,
  nextStepsAcknowledgementSchema,
  type SavedOpportunityImportResult,
  type nextStepMutationSchema,
  savedOpportunityImportResultSchema,
} from "./contracts";

import { ensureOwnBuilder } from "@/builders/ensureBuilder";
import { authenticatedFetch } from "@/services/http/clientFetch";
import { getIdToken } from "@/services/http/getIdToken";

type NextStepMutation = z.infer<typeof nextStepMutationSchema>;
/** Every change but the import, which has its own request and answer. */
export type NextStepChange = Exclude<
  NextStepMutation,
  { action: "import-saves" }
>;

const errorBodySchema = z.object({ error: z.string() });

async function authenticatedRequest(
  mutation: NextStepMutation | undefined,
  expectedUid?: string,
): Promise<Response> {
  const tokenOptions = {
    requiredMessage: "Sign in to keep your next steps.",
    changedMessage: "Your signed-in account changed. Try again.",
  };
  const token = await getIdToken(
    expectedUid ? { ...tokenOptions, expectedUid } : tokenOptions,
  );
  if (!token) {
    throw new Error("Sign in to keep your next steps.");
  }
  const ask = () =>
    authenticatedFetch(
      "/api/builder/next-steps",
      {
        method: mutation ? "PUT" : "GET",
        body: mutation ? JSON.stringify(mutation) : null,
        signal: AbortSignal.timeout(20000),
      },
      { token, json: true },
    );
  let response = await ask();
  // A new account's record is made on the way, as Projects does.
  if (response?.status === 401 && (await ensureOwnBuilder())) {
    response = await ask();
  }
  if (!response) {
    throw new Error("Sign in to keep your next steps.");
  }
  return response;
}

export async function loadNextStepsRequest(): Promise<NextStepsData> {
  const response = await authenticatedRequest(undefined);
  const body: unknown = await response.json();
  if (!response.ok) {
    const failure = errorBodySchema.safeParse(body);
    throw new Error(
      failure.success
        ? failure.data.error
        : "Could not save your changes. Try again.",
    );
  }
  return nextStepsDataSchema.parse(body);
}

export async function nextStepsRequest(mutation: NextStepChange) {
  const response = await authenticatedRequest(mutation);
  const body: unknown = await response.json();
  if (!response.ok) {
    const failure = errorBodySchema.safeParse(body);
    throw new Error(
      failure.success
        ? failure.data.error
        : "Could not save your changes. Try again.",
    );
  }
  return nextStepsAcknowledgementSchema.parse(body);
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
  return savedOpportunityImportResultSchema.parse(body);
}
