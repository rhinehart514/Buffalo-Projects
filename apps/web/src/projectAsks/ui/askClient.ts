import { z } from "zod";

import { askRecordSchema, type AskCommand } from "../contracts";

import { authorizedRequest } from "@/lib/http/clientRequest";

const listSchema = z.object({ asks: z.array(askRecordSchema) });
const oneSchema = z.object({ ask: askRecordSchema });

/** Every ask on one of the signed-in builder's Projects. */
export async function listProjectAsks(projectId: string) {
  const response = await authorizedRequest(
    `/api/building/asks?projectId=${encodeURIComponent(projectId)}`,
    { cache: "no-store" },
    "Couldn’t load your asks. Try again.",
  );
  return listSchema.parse(await response.json()).asks;
}

export async function runAsk(command: AskCommand, fallback: string) {
  const response = await authorizedRequest(
    "/api/building/asks",
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(command),
    },
    fallback,
  );
  return oneSchema.parse(await response.json()).ask;
}
