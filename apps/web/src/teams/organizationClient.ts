// The calls an Organization's team makes to work on its record. Client-safe:
// contracts and the request helper only.

import { z } from "zod";

import { clientRequest } from "@/lib/http/clientRequest";
import {
  adjustmentSchema,
  type AdjustmentCommand,
  type OrganizationAdjustment,
} from "@/organizations/adjustmentContracts";
import {
  offeringSchema,
  type OrganizationOffering,
  type offeringCommandSchema,
} from "@/organizations/offeringContracts";

const JSON_HEADERS = { "content-type": "application/json" };

const workSchema = z.object({
  offerings: z.array(offeringSchema),
  canEdit: z.boolean(),
  adjustments: z.array(adjustmentSchema),
});
export type OrganizationWork = z.infer<typeof workSchema>;

const offeringResultSchema = z.object({ offering: offeringSchema });
const adjustmentResultSchema = z.object({
  adjustment: adjustmentSchema.nullable(),
});

const base = (teamId: string) =>
  `/api/teams/${encodeURIComponent(teamId)}/organization`;

export const organizationWorkClient = {
  async read(teamId: string): Promise<OrganizationWork> {
    return workSchema.parse(
      await clientRequest<unknown>(base(teamId), { cache: "no-store" }),
    );
  },
  async offering(
    teamId: string,
    command: z.infer<typeof offeringCommandSchema>,
  ): Promise<OrganizationOffering> {
    return offeringResultSchema.parse(
      await clientRequest<unknown>(`${base(teamId)}/offerings`, {
        method: "POST",
        headers: JSON_HEADERS,
        body: JSON.stringify(command),
      }),
    ).offering;
  },
  async adjust(
    teamId: string,
    command: AdjustmentCommand,
  ): Promise<OrganizationAdjustment | null> {
    return adjustmentResultSchema.parse(
      await clientRequest<unknown>(`${base(teamId)}/adjustments`, {
        method: "PUT",
        headers: JSON_HEADERS,
        body: JSON.stringify(command),
      }),
    ).adjustment;
  },
};
