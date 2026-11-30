// Waitlist calls for pages. Client-safe: contracts and the request helper only.

import {
  adminActionResponseSchema,
  adminWaitlistResponseSchema,
  myWaitlistResponseSchema,
  priorSeedPreviewSchema,
  priorSeedResultSchema,
  publicCountResponseSchema,
  type AdminWaitlistResponse,
  type JoinSource,
  type MakingInput,
  type MyWaitlistView,
  type PriorSeedPreview,
  type PriorSeedResult,
} from "./contracts";

import { clientRequest } from "@/lib/http/clientRequest";

const JSON_HEADERS = { "content-type": "application/json" };

export const waitlistClient = {
  /** My entry and place, or null when I'm not in the line. */
  async mine(): Promise<MyWaitlistView | null> {
    return myWaitlistResponseSchema.parse(
      await clientRequest<unknown>("/api/waitlist", { cache: "no-store" }),
    ).entry;
  },

  /** Join the line as the signed-in account. Joining again changes nothing. */
  async join(source: JoinSource = "direct"): Promise<MyWaitlistView | null> {
    return myWaitlistResponseSchema.parse(
      await clientRequest<unknown>("/api/waitlist", {
        method: "POST",
        headers: JSON_HEADERS,
        body: JSON.stringify({ source }),
      }),
    ).entry;
  },

  /** Get in now with a room code. Throws with what to say when it doesn't work. */
  async redeem(
    code: string,
    source: JoinSource = "direct",
  ): Promise<MyWaitlistView | null> {
    return myWaitlistResponseSchema.parse(
      await clientRequest<unknown>("/api/waitlist/code", {
        method: "POST",
        headers: JSON_HEADERS,
        body: JSON.stringify({ code, source }),
      }),
    ).entry;
  },

  /** Replace what I said I'm making, that I haven't started, and my organization. */
  async saveMaking(input: MakingInput): Promise<MyWaitlistView | null> {
    return myWaitlistResponseSchema.parse(
      await clientRequest<unknown>("/api/waitlist", {
        method: "PATCH",
        headers: JSON_HEADERS,
        body: JSON.stringify(input),
      }),
    ).entry;
  },

  /** Take myself out of the line. */
  async leave(): Promise<void> {
    await clientRequest("/api/waitlist", { method: "DELETE" });
  },

  /** The public count of people waiting, or null below 25. Needs no sign-in. */
  async count(): Promise<number | null> {
    const response = await fetch("/api/waitlist/count");
    if (!response.ok) {
      return null;
    }
    const parsed = publicCountResponseSchema.safeParse(await response.json());
    return parsed.success ? parsed.data.count : null;
  },

  admin: {
    async list(): Promise<AdminWaitlistResponse> {
      return adminWaitlistResponseSchema.parse(
        await clientRequest<unknown>("/api/admin/waitlist", {
          cache: "no-store",
        }),
      );
    },

    /** Let these entries in, or (`undo`) take the admissions back. */
    async act(
      action: "admit" | "undo",
      ids: readonly string[],
    ): Promise<{ changed: string[]; skipped: string[] }> {
      return adminActionResponseSchema.parse(
        await clientRequest<unknown>("/api/admin/waitlist", {
          method: "POST",
          headers: JSON_HEADERS,
          body: JSON.stringify({ action, ids }),
        }),
      );
    },

    /**
     * Count the people who were here before the waitlist opened and are not on
     * the line yet. Writes nothing.
     */
    async previewPrior(): Promise<PriorSeedPreview> {
      return priorSeedPreviewSchema.parse(
        await clientRequest<unknown>("/api/admin/waitlist/prior", {
          method: "POST",
          headers: JSON_HEADERS,
          body: JSON.stringify({ confirm: false }),
        }),
      );
    },

    /** Put them at the front of the line. Sends nothing to anyone. */
    async seedPrior(): Promise<PriorSeedResult> {
      return priorSeedResultSchema.parse(
        await clientRequest<unknown>("/api/admin/waitlist/prior", {
          method: "POST",
          headers: JSON_HEADERS,
          body: JSON.stringify({ confirm: true }),
        }),
      );
    },
  },
};
