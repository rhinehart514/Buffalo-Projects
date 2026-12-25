import { z } from "zod";

/** Firebase Admin errors carry a string `code`; anything else fails this. */
export const authErrorSchema = z.object({ code: z.string() });

/** What Firebase Auth throws for an account that isn't there. */
export const authUserNotFoundSchema = z.object({
  code: z.literal("auth/user-not-found"),
});
