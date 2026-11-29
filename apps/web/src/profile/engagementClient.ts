import { z } from "zod";

import { clientRequest } from "@/lib/http/clientRequest";
import type {
  builderEngagementCommandSchema,
  organizationEngagementCommandSchema,
} from "@/projectEngagements/contracts";
import {
  engagementViewSchema,
  type EngagementCommand,
  type EngagementView,
} from "@/projectEngagements/contracts";

/** What a side sends on an engagement it can already see. */
export type EngagementMove = Exclude<EngagementCommand, { action: "propose" }>;

const listSchema = z.object({ engagements: z.array(engagementViewSchema) });

/** Everything still moving or signed: the ones that ended or were turned down leave. */
const isOpen = (view: EngagementView) =>
  view.state === "proposed" ||
  view.state === "active" ||
  view.state === "delivered" ||
  view.state === "accepted";

export async function readEngagements(url: string): Promise<EngagementView[]> {
  const body = listSchema.parse(
    await clientRequest<unknown>(url, { cache: "no-store" }),
  );
  return body.engagements.filter(isOpen);
}

export async function sendEngagement(
  url: string,
  command:
    | EngagementMove
    | z.input<typeof builderEngagementCommandSchema>
    | z.input<typeof organizationEngagementCommandSchema>,
  fallback = "That didn’t go through. Nothing changed.",
): Promise<void> {
  await clientRequest<unknown>(
    url,
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(command),
    },
    fallback,
  );
}

/** As a Project's owner or co-owner, or as a person named as the party. */
export const BUILDER_ENGAGEMENTS = "/api/building/engagements";
export const PARTY_ENGAGEMENTS = "/api/building/engagements?as=party";

export const organizationEngagements = (organizationId: string) =>
  `/api/organizations/${encodeURIComponent(organizationId)}/engagements`;
