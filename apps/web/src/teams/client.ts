// Which teams you are on, for the signed-in shell. Client-safe: only contracts
// and the request helper.

import { z } from "zod";

import { teamRoleSchema, teamSchema } from "./contracts";

import { clientRequest } from "@/services/http/clientRequest";

const myTeamsSchema = z.object({
  teams: z.array(
    teamSchema.extend({
      role: teamRoleSchema,
      /** Whether they can download what its projects asked for and got. */
      results: z.boolean().default(false),
    }),
  ),
});

export type MyTeam = z.infer<typeof myTeamsSchema>["teams"][number];

export const teamClient = {
  async mine(): Promise<MyTeam[]> {
    const raw = await clientRequest<unknown>("/api/teams", {
      cache: "no-store",
    });
    return myTeamsSchema.parse(raw).teams;
  },
};
