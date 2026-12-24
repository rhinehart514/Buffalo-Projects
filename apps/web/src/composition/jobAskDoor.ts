import "server-only";

import type { z } from "zod";

import { openExchangeAndAsk, type AskAboutRoleResult } from "./askAboutRole";

import { defineDoor, type DoorIntentContext } from "@/emailDoor/contracts";
import { openExchangeSchema } from "@/exchanges/contracts";
import {
  aboutRole,
  JOB_ASK_DOOR,
  questionAbout,
} from "@/exchanges/roleQuestion";
import { listExchanges } from "@/exchanges/store";

/**
 * "Is this still open?", asked by someone who was not signed in: open the
 * same ask the signed-in button opens (an ask exchange, joined to the role's
 * pool, with the employer's reply link made on the first ask). Without a page
 * for the employer it is saved for the person, who gets a link to send.
 * Asking twice about one role leaves the first ask standing.
 */
export async function finishJobAskDoor(
  payload: z.output<typeof JOB_ASK_DOOR.payload>,
  { uid }: DoorIntentContext,
  open: (
    uid: string,
    input: ReturnType<typeof openExchangeSchema.parse>,
  ) => Promise<AskAboutRoleResult> = openExchangeAndAsk,
  list: typeof listExchanges = listExchanges,
): Promise<{ said: string }> {
  const { jobId, employer } = payload;
  if (questionAbout(await list(uid), jobId)) {
    return { said: `You already asked ${employer}. It's on your profile.` };
  }
  const result = await open(
    uid,
    openExchangeSchema.parse(aboutRole("question", payload)),
  );
  if (result.kind === "closed") {
    return {
      said: `${employer} no longer lists this role, so there was nothing to ask. It has closed.`,
    };
  }
  if (result.kind !== "asked") {
    // Only a question about a project can come back unplaced; this one names none.
    return {
      said: "That question couldn't be saved. Try again from the role.",
    };
  }
  return {
    said: result.pooled
      ? `Asked ${employer}, along with everyone else who wondered. Their answer lands on your profile.`
      : `Saved your question to ${employer}. Open the role to get a link you can send them.`,
  };
}

export const jobAskDoor = defineDoor({
  ...JOB_ASK_DOOR,
  finish: (payload, context) => finishJobAskDoor(payload, context),
});
