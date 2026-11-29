import "server-only";

import { z } from "zod";

import { openExchangeAndAsk, type AskAboutRoleResult } from "./askAboutRole";

import type {
  DoorIntentContext,
  DoorIntentHandler,
} from "@/emailDoor/contracts";
import { counterpartySchema, openExchangeSchema } from "@/exchanges/contracts";
import { listExchanges } from "@/exchanges/store";

/**
 * "Is this still open?" asked from a role's page by someone who was not
 * signed in. The page names the role and the employer, exactly as the
 * signed-in button does. With the employer's page here the ask joins the
 * role's pool and reaches them; without one it is saved for the person, who
 * gets a link to send the employer themselves.
 */
export const jobAskDoorPayloadSchema = z.object({
  jobId: z.string().trim().min(1).max(200),
  title: z.string().trim().min(1).max(200),
  employer: counterpartySchema.shape.name,
  organizationSlug: counterpartySchema.shape.organizationSlug,
});

/**
 * Open the same ask the signed-in button opens (an ask exchange, joined to
 * the role's pool, with the employer's reply link made on the first ask).
 * Asking twice about one role leaves the first ask standing.
 */
export async function finishJobAskDoor(
  payload: z.output<typeof jobAskDoorPayloadSchema>,
  { uid }: DoorIntentContext,
  open: (
    uid: string,
    input: ReturnType<typeof openExchangeSchema.parse>,
  ) => Promise<AskAboutRoleResult> = openExchangeAndAsk,
  list: typeof listExchanges = listExchanges,
): Promise<{ said: string }> {
  const { jobId, title, employer, organizationSlug } = payload;
  const earlier = (await list(uid)).find(
    (exchange) =>
      exchange.kind === "question" && exchange.about?.jobId === jobId,
  );
  if (earlier) {
    return { said: `You already asked ${employer}. It's on your profile.` };
  }
  const result = await open(
    uid,
    openExchangeSchema.parse({
      kind: "question",
      subject: `Is ${title} still open?`,
      with: { kind: "organization", name: employer, organizationSlug },
      about: { jobId },
      sent: true,
    }),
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

/** The registered handler: validates the payload from the link, then finishes. */
export const jobAskDoor: DoorIntentHandler = (payload, context) =>
  jobAskDoorPayloadSchema
    .parseAsync(payload)
    .then((valid) => finishJobAskDoor(valid, context));
