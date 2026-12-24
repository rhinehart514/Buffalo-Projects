import { z } from "zod";

import { ensureOwnBuilder } from "@/builders/ensureBuilder";
import { type Want, wantsOf } from "@/builders/wants";
import { clientRequest } from "@/services/http/clientRequest";
import { sourceOf } from "@/stores/ownerReads";
import {
  weekLookSchema,
  weekViewSchema,
  type WeekMutation,
  type WeekView,
} from "@/week/contracts";

/** What Saved, and Projects for what they want, ask of the server. Tests hand it a fake. */
export interface WeekApi {
  read(): Promise<WeekView>;
  /** Just what they want from Buffalo. */
  wants(): Promise<Want[]>;
  /** Records this look and answers the one it compares against. */
  look(): Promise<string | null>;
  change(mutation: Exclude<WeekMutation, { action: "look" }>): Promise<void>;
}

/** Where the week is held in the shared signed-in cache. */
export function weekKey(api: WeekApi): string {
  return `week:${sourceOf(api)}`;
}

const put = (body: WeekMutation) => ({
  method: "PUT",
  headers: { "content-type": "application/json" },
  body: JSON.stringify(body),
});

const readWeek = async () =>
  weekViewSchema.parse(
    await clientRequest<unknown>(
      "/api/week",
      { cache: "no-store" },
      "What’s new for you didn’t load.",
    ),
  );

const lookNow = async () =>
  weekLookSchema.parse(
    await clientRequest<unknown>("/api/week", put({ action: "look" })),
  ).since;

/** A new account gets its record made on the way, as Projects does. */
async function asAccount<T>(run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (error) {
    if (await ensureOwnBuilder().catch(() => false)) {
      return run();
    }
    throw error;
  }
}

const readWantsNow = async () =>
  wantsOf(
    wantsAnswer.parse(
      await clientRequest<unknown>(
        "/api/week?only=wants",
        { cache: "no-store" },
        "What you want didn’t load.",
      ),
    ).wants,
  );

const wantsAnswer = z.object({ wants: z.array(z.string()) });

export const weekApi: WeekApi = {
  read: () => asAccount(readWeek),
  wants: () => asAccount(readWantsNow),
  look: () => asAccount(lookNow),
  async change(mutation) {
    await clientRequest<unknown>(
      "/api/week",
      put(mutation),
      "That didn’t save. Try again.",
    );
  },
};
