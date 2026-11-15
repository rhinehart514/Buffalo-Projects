import "server-only";

import { z } from "zod";

import {
  BUILD_SEASON_NOTIFY_WHEN,
  BUILD_SEASON_PIECE_IDS,
  BUILD_SEASON_PIECE_TITLES,
} from "./pieces";
import { saveBuildSeasonSignup, type BuildSeasonSignup } from "./signup";

import type { DoorIntentContext, DoorIntentHandler } from "@/emailDoor/intents";

/** What someone asked for on /vision: the list, or one piece when it is ready. */
export const buildSeasonDoorPayloadSchema = z
  .object({
    role: z.enum(["builder", "organization"]),
    notify: z
      .object({
        piece: z.enum(BUILD_SEASON_PIECE_IDS),
        when: z.enum(BUILD_SEASON_NOTIFY_WHEN),
      })
      .strict()
      .optional(),
  })
  .strict();
export type BuildSeasonDoorPayload = z.input<
  typeof buildSeasonDoorPayloadSchema
>;

/**
 * Finish a /vision sign-up after the person opened their link. Opening it is
 * the consent the form used to ask for with a tick, and it writes the same
 * `buildSeasonInterest` record the form's own endpoint writes. Once per
 * address (and piece): a repeat leaves the first record alone.
 */
export async function finishBuildSeasonDoor(
  payload: z.output<typeof buildSeasonDoorPayloadSchema>,
  { email }: DoorIntentContext,
  save: (
    signup: BuildSeasonSignup,
  ) => Promise<{ created: boolean }> = saveBuildSeasonSignup,
): Promise<{ said: string }> {
  const address = email.trim().toLowerCase();
  const signup: BuildSeasonSignup = payload.notify
    ? { email: address, role: payload.role, notify: payload.notify }
    : { email: address, role: payload.role };
  await save(signup);
  if (payload.notify) {
    const title = BUILD_SEASON_PIECE_TITLES[payload.notify.piece];
    return {
      said: `You're on the list for ${title}. We'll email when it's ${payload.notify.when === "live" ? "live" : "in testing"}.`,
    };
  }
  return { said: "You're on the list. We'll email when something ships." };
}

/** The registered handler: validates the payload from the link, then finishes. */
export const buildSeasonDoor: DoorIntentHandler = (payload, context) =>
  buildSeasonDoorPayloadSchema
    .parseAsync(payload)
    .then((valid) => finishBuildSeasonDoor(valid, context));
