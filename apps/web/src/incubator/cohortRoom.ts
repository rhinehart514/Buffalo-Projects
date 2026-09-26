import { z } from "zod";

/**
 * The wire shape of `/api/cohort-interest/me`: whether you are on the weekly
 * night's list, and how many people are — a count, never who.
 */
export const cohortRoomSchema = z.object({
  joined: z.boolean(),
  members: z.number().int().nonnegative(),
});
export type CohortRoom = z.infer<typeof cohortRoomSchema>;
