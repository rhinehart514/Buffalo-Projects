import type { z } from "zod";

import type { NextStepsData, nextStepMutationSchema } from "./contracts";

export async function nextStepsRequest(
  mutation?: z.infer<typeof nextStepMutationSchema>,
): Promise<NextStepsData> {
  const { getAuth } = await import("firebase/auth");
  const user = getAuth().currentUser;
  if (!user) {
    throw new Error("Sign in to keep your next steps.");
  }
  const response = await fetch("/api/builder/next-steps", {
    method: mutation ? "PUT" : "GET",
    headers: {
      Authorization: `Bearer ${await user.getIdToken()}`,
      "Content-Type": "application/json",
    },
    ...(mutation ? { body: JSON.stringify(mutation) } : {}),
    signal: AbortSignal.timeout(20000),
  });
  const data = (await response.json()) as NextStepsData & { error?: string };
  if (!response.ok) {
    throw new Error(data.error ?? "Could not save your changes. Try again.");
  }
  if (mutation) {
    window.dispatchEvent(new Event("bp:next-steps"));
  }
  return data;
}
