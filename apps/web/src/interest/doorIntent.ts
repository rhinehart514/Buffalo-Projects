import "server-only";

import type { Firestore } from "firebase-admin/firestore";
import { z } from "zod";

import {
  expressInterestInputSchema,
  interestTargetSchema,
  levelFits,
  targetKey,
  type Interest,
} from "./contracts";
import { interestRole, roleOfJob } from "./role";
import { expressInterest, interestsFor } from "./store";

import { defineDoor, type DoorIntentContext } from "@/emailDoor/contracts";
import { readJobsSnapshot } from "@/jobs/jobsSnapshot";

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

function said(interest: Interest): string {
  const { target, level } = interest;
  switch (level) {
    case "notify":
      return target.kind === "job"
        ? `Noted. We’ll let you know when ${interestRole(interest)?.employer ?? "this employer"} posts it again.`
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
  const role =
    payload.target.kind === "job"
      ? roleOfJob(
          payload.target.id,
          await readJobsSnapshot(),
          options.now ?? new Date(),
        )
      : null;
  const interest = await expressInterest(
    uid,
    {
      target: payload.target,
      level: payload.level,
      shared: false,
      note: "",
      label: payload.label,
      role,
      href: payload.href,
    },
    options,
  );
  return { said: said(interest) };
}

export const interestDoor = defineDoor({
  kind: "interest",
  phrase: "keep this on your list",
  payload: interestDoorPayloadSchema,
  finish: (payload, context) => finishInterestDoor(payload, context),
});
