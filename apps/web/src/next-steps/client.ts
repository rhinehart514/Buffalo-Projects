import type { z } from "zod";

import {
  type NextStepsData,
  nextStepsDataSchema,
  nextStepsAcknowledgementSchema,
  type SavedOpportunityImportResult,
  type nextStepMutationSchema,
  savedOpportunityImportResultSchema,
} from "./contracts";

import { withOwnBuilder } from "@/builders/ensureBuilder";
import { clientRequest } from "@/services/http/clientRequest";
import { getIdToken } from "@/services/http/getIdToken";

type NextStepMutation = z.infer<typeof nextStepMutationSchema>;
/** Every change but the import, which has its own request and answer. */
export type NextStepChange = Exclude<
  NextStepMutation,
  { action: "import-saves" }
>;

const SIGN_IN = "Sign in to keep your next steps.";
const NOT_SAVED = "Could not save your changes. Try again.";

async function request<T>(
  answer: z.ZodType<T>,
  mutation: NextStepMutation | null,
  fallback = NOT_SAVED,
  expectedUid?: string,
): Promise<T> {
  const options = {
    requiredMessage: SIGN_IN,
    changedMessage: "Your signed-in account changed. Try again.",
  };
  const token = await getIdToken(
    expectedUid ? { ...options, expectedUid } : options,
  );
  if (!token) {
    throw new Error(SIGN_IN);
  }
  const body = await withOwnBuilder(() =>
    clientRequest<unknown>(
      "/api/builder/next-steps",
      {
        token,
        method: mutation ? "PUT" : "GET",
        body: mutation ? JSON.stringify(mutation) : null,
        signal: AbortSignal.timeout(20000),
      },
      fallback,
    ),
  );
  return answer.parse(body);
}

export const loadNextStepsRequest = (): Promise<NextStepsData> =>
  request(nextStepsDataSchema, null);

export const nextStepsRequest = (mutation: NextStepChange) =>
  request(nextStepsAcknowledgementSchema, mutation);

export const importGuestSavesRequest = (
  ids: string[],
  expectedUid: string,
): Promise<SavedOpportunityImportResult> =>
  request(
    savedOpportunityImportResultSchema,
    { action: "import-saves", ids },
    "Could not add these saves to your account.",
    expectedUid,
  );
