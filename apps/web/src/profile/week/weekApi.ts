import { clientRequest } from "@/lib/http/clientRequest";
import { ensureOwnBuilder } from "@/profile/ensureBuilder";
import { sourceOf } from "@/profile/ownerReads";
import {
  weekLookSchema,
  weekViewSchema,
  type WeekMutation,
  type WeekView,
} from "@/week/contracts";

/** What Your week asks of the server. Tests hand it a fake. */
export interface WeekApi {
  read(): Promise<WeekView>;
  /** Records this look and answers the one it compares against. */
  look(): Promise<string | null>;
  change(mutation: Exclude<WeekMutation, { action: "look" }>): Promise<void>;
  /** Saves a map item, the same Saved the map keeps. */
  save(itemId: string): Promise<void>;
  unsave(itemId: string): Promise<void>;
}

/** Where Your week is held in the shared signed-in cache. */
export function weekKey(api: WeekApi): string {
  return `week:${sourceOf(api)}`;
}

const put = (
  body: WeekMutation | { action: "save" | "remove"; id: string },
) => ({
  method: "PUT",
  headers: { "content-type": "application/json" },
  body: JSON.stringify(body),
});

const readWeek = async () =>
  weekViewSchema.parse(
    await clientRequest<unknown>(
      "/api/week",
      { cache: "no-store" },
      "Your week didn’t load.",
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

export const weekApi: WeekApi = {
  read: () => asAccount(readWeek),
  look: () => asAccount(lookNow),
  async change(mutation) {
    await clientRequest<unknown>(
      "/api/week",
      put(mutation),
      "That didn’t save. Try again.",
    );
  },
  async save(itemId) {
    await clientRequest<unknown>(
      "/api/builder/next-steps",
      put({ action: "save", id: itemId }),
      "That didn’t save. Try again.",
    );
  },
  async unsave(itemId) {
    await clientRequest<unknown>(
      "/api/builder/next-steps",
      put({ action: "remove", id: itemId }),
      "That didn’t save. Try again.",
    );
  },
};
