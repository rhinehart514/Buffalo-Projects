// The calls an Organization's page makes for the people who answer for it.
// Client-safe: contracts and the request helper only.

import { z } from "zod";

import {
  teamOnPageRecordSchema,
  type TeamOnPageCommand,
  type TeamOnPageRecord,
} from "./teamOnPageContracts";

import { adjustmentSchema } from "@/organizationRecord/adjustmentContracts";
import { offeringSchema } from "@/organizationRecord/offeringContracts";
import {
  clientRequest,
  ClientRequestError,
} from "@/services/http/clientRequest";

const base = (organizationId: string) =>
  `/api/organizations/${encodeURIComponent(organizationId)}/team`;

const resultSchema = z.object({
  adjustment: adjustmentSchema.nullable().optional(),
  offering: offeringSchema.optional(),
  ok: z.boolean().optional(),
});

export const teamOnPageClient = {
  /** The team's view of its page, or null for anyone without a grant. */
  async read(organizationId: string): Promise<TeamOnPageRecord | null> {
    try {
      const body = z.object({ record: teamOnPageRecordSchema }).parse(
        await clientRequest<unknown>(base(organizationId), {
          cache: "no-store",
        }),
      );
      return body.record;
    } catch (error) {
      if (
        error instanceof ClientRequestError &&
        (error.status === 401 || error.status === 403 || error.status === 404)
      ) {
        return null;
      }
      throw error;
    }
  },
  async act(organizationId: string, command: TeamOnPageCommand) {
    return resultSchema.parse(
      await clientRequest<unknown>(base(organizationId), {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(command),
      }),
    );
  },
};
