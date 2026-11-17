import "server-only";

import { z } from "zod";

import { joinSourceSchema } from "./contracts";
import { accountCreatedAt, joinWaitlist } from "./store";

import type {
  DoorIntentContext,
  DoorIntentHandler,
} from "@/emailDoor/contracts";

/** `{ kind: "waitlist", payload: { source } }` from the public waitlist page. */
export const waitlistDoorPayloadSchema = z
  .object({ source: joinSourceSchema.default("direct") })
  .strict();

/**
 * Finish joining after the person opened their sign-in link. Opening the link
 * twice joins once and says nothing the second time.
 */
export async function finishWaitlistDoor(
  payload: z.output<typeof waitlistDoorPayloadSchema>,
  { uid, email }: DoorIntentContext,
  join: typeof joinWaitlist = joinWaitlist,
  createdAt: typeof accountCreatedAt = accountCreatedAt,
): Promise<{ said: string } | undefined> {
  const { joined } = await join({
    uid,
    email,
    source: payload.source,
    createdAt: await createdAt(uid),
  });
  return joined ? { said: "You're on the waitlist." } : undefined;
}

/** The registered handler: validates the payload from the link, then finishes. */
export const waitlistDoor: DoorIntentHandler = (payload, context) =>
  waitlistDoorPayloadSchema
    .parseAsync(payload ?? {})
    .then((valid) => finishWaitlistDoor(valid, context));
