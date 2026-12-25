import { z } from "zod";

/** How a sign-in at a service went, as the address the person lands on says it. */
export const signInOutcomeSchema = z.enum([
  "connected",
  "cancelled",
  "taken",
  "failed",
]);
export type SignInOutcome = z.infer<typeof signInOutcomeSchema>;
