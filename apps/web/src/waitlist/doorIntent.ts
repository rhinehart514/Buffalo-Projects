import "server-only";

import { z } from "zod";

import { BETA_CODE_MAX, joinSourceSchema } from "./contracts";
import { matchBetaCode } from "./rules";
import {
  accountCreatedAt,
  admitWithCode,
  joinWaitlist,
  waitlistCodes,
} from "./store";

import { profilesBetaOpen } from "@/domain/profilesBeta";
import type {
  DoorIntentContext,
  DoorIntentHandler,
} from "@/emailDoor/contracts";

/**
 * `{ kind: "waitlist", payload: { source, code? } }` from the public waitlist
 * page. `code` is the room code they typed before asking for the link.
 */
export const waitlistDoorPayloadSchema = z
  .object({
    source: joinSourceSchema.default("direct"),
    code: z.string().trim().max(BETA_CODE_MAX).optional(),
  })
  .strict();

export interface WaitlistDoorDependencies {
  readonly join: typeof joinWaitlist;
  readonly admit: typeof admitWithCode;
  readonly createdAt: typeof accountCreatedAt;
  readonly codes: () => readonly string[];
  /** Whether the beta is open to everyone, so there is no line to join. */
  readonly open: () => boolean;
}

const live: WaitlistDoorDependencies = {
  join: joinWaitlist,
  admit: admitWithCode,
  createdAt: accountCreatedAt,
  codes: waitlistCodes,
  open: profilesBetaOpen,
};

/**
 * Finish after the person opened their sign-in link: a working room code
 * lets them in, anything else puts them in the line. Opening the link twice
 * joins once and says nothing the second time. Once the beta is open there is
 * no line: a link sent before it opened just signs them in.
 */
export async function finishWaitlistDoor(
  payload: z.output<typeof waitlistDoorPayloadSchema>,
  { uid, email }: DoorIntentContext,
  deps: WaitlistDoorDependencies = live,
): Promise<{ said: string } | undefined> {
  if (deps.open()) {
    return { said: "You're in." };
  }
  const account = {
    uid,
    email,
    source: payload.source,
    createdAt: await deps.createdAt(uid),
  };
  const code = payload.code ? matchBetaCode(payload.code, deps.codes()) : null;
  if (code) {
    await deps.admit(account, code);
    return { said: "You're in." };
  }
  const { joined } = await deps.join(account);
  if (payload.code) {
    return {
      said: "That code didn't work, so you're on the waitlist instead.",
    };
  }
  return joined ? { said: "You're on the waitlist." } : undefined;
}

/** The registered handler: validates the payload from the link, then finishes. */
export const waitlistDoor: DoorIntentHandler = (payload, context) =>
  waitlistDoorPayloadSchema
    .parseAsync(payload ?? {})
    .then((valid) => finishWaitlistDoor(valid, context));
