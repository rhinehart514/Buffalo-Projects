import "server-only";

import type { Firestore } from "firebase-admin/firestore";
import { z } from "zod";

import {
  expressInterestInputSchema,
  interestTargetSchema,
  levelFits,
  targetKey,
} from "./contracts";
import { titleFromLabel } from "./matches";
import { expressInterest, interestsFor } from "./store";

import type { DoorIntentContext, DoorIntentHandler } from "@/emailDoor/intents";

/**
 * What a signed-out visitor asked for through the email door on a role or
 * event page: the same thing the button writes when signed in, minus the
 * note and sharing, which only a signed-in person can add.
 */
export const interestDoorPayloadSchema = z
  .object({
    target: interestTargetSchema,
    level: expressInterestInputSchema.shape.level,
    label: z.string().trim().max(160).default(""),
    href: expressInterestInputSchema.shape.href,
  })
  .refine((input) => levelFits(input.target.kind, input.level), {
    message: "That isn't available for this kind of thing.",
    path: ["level"],
  });
export type InterestDoorPayload = z.input<typeof interestDoorPayloadSchema>;

function said(payload: z.output<typeof interestDoorPayloadSchema>): string {
  switch (payload.level) {
    case "notify":
      return payload.target.kind === "job"
        ? `Noted. We’ll let you know when ${titleFromLabel(payload.label)?.employer ?? "this employer"} posts it again.`
        : "Noted. We’ll let you know when the next one is listed.";
    case "interested":
      return "Noted. You're interested.";
    case "follow":
      return "Following.";
  }
}

/**
 * Finish an interest after the person opened their link. Saying it twice
 * leaves the first in place, so opening the link again never restarts the
 * ninety days or overwrites a note added since.
 */
export async function finishInterestDoor(
  payload: z.output<typeof interestDoorPayloadSchema>,
  { uid }: DoorIntentContext,
  options: { db?: Firestore; now?: Date } = {},
): Promise<{ said: string }> {
  const found = await interestsFor(uid, [payload.target], options);
  if (found[targetKey(payload.target)]) {
    return { said: "You already said so. It's on your list." };
  }
  await expressInterest(
    uid,
    {
      target: payload.target,
      level: payload.level,
      shared: false,
      note: "",
      label: payload.label,
      href: payload.href,
    },
    options,
  );
  return { said: said(payload) };
}

/** The registered handler: validates the payload from the link, then finishes. */
export const interestDoor: DoorIntentHandler = (payload, context) =>
  interestDoorPayloadSchema
    .parseAsync(payload)
    .then((valid) => finishInterestDoor(valid, context));
