import { z } from "zod";

import { shortDay } from "./employerAnswer";

/** Where a posted job stands. Client-safe: the team reads it on its page. */
export const postedJobStandingSchema = z.discriminatedUnion("state", [
  z.object({ state: z.literal("live"), confirmedAt: z.string() }),
  /** We asked and nobody has said. It is still listed until `downAt`. */
  z.object({
    state: z.literal("asked"),
    confirmedAt: z.string(),
    downAt: z.string(),
  }),
  /** Nobody said, so it left the listings. "Still hiring" puts it back. */
  z.object({ state: z.literal("down"), at: z.string() }),
  z.object({ state: z.literal("filled"), at: z.string() }),
]);
export type PostedJobStanding = z.infer<typeof postedJobStandingSchema>;

/** What the job's own team is told about it. */
export function standingLine(standing: PostedJobStanding): string {
  switch (standing.state) {
    case "live":
      return `live · confirmed ${shortDay(standing.confirmedAt)}`;
    case "asked":
      return `still open? It comes down ${shortDay(standing.downAt)} unless you say so`;
    case "down":
      return `came down ${shortDay(standing.at)}. Still hiring puts it back`;
    case "filled":
      return `filled ${shortDay(standing.at)}`;
  }
}
