import { z } from "zod";

import {
  projectIncomingSchema,
  responseViewSchema,
  type ResponseCommand,
} from "../projectContracts";

import { authorizedRequest } from "@/lib/http/clientRequest";

const oneSchema = z.object({ response: responseViewSchema });
const mineSchema = z.object({ response: responseViewSchema.nullable() });

/** The signed-in person's own response to one ask, if they sent one. */
export async function readMyResponse(askId: string) {
  const response = await authorizedRequest(
    `/api/building/responses?askId=${encodeURIComponent(askId)}`,
    { cache: "no-store" },
    "Couldn’t load your response. Try again.",
  );
  return mineSchema.parse(await response.json()).response;
}

/** What came in on a Project the signed-in person owns or co-owns, and its pending invites. */
export async function readIncoming(projectId: string, ownerId?: string) {
  const owner = ownerId ? `&ownerId=${encodeURIComponent(ownerId)}` : "";
  const response = await authorizedRequest(
    `/api/building/responses?projectId=${encodeURIComponent(projectId)}${owner}`,
    { cache: "no-store" },
    "Couldn’t load what came in. Try again.",
  );
  return projectIncomingSchema.parse(await response.json());
}

export async function runResponse(command: ResponseCommand, fallback: string) {
  const response = await authorizedRequest(
    "/api/building/responses",
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(command),
    },
    fallback,
  );
  return oneSchema.parse(await response.json()).response;
}
