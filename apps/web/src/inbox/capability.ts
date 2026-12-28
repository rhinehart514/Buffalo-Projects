import { z } from "zod";

import { isFindsEnabled } from "./config";
import { FIND_KINDS, MAX_FIND_NOTE_CHARS } from "./contracts";
import { FIND_STATUSES, shareFind as share } from "./finds";
import { publicFinds, type PublicFinds } from "./findsRuntime";

import { CannotCall, defineCapability } from "@/kernel/contract";

const shareFindInputSchema = z
  .object({
    url: z
      .string()
      .min(1)
      .max(2_000)
      .describe(
        "The organizer's own public https page, one anyone can open without signing in",
      ),
    kind: z
      .enum(FIND_KINDS)
      .describe(
        "What the page is about: an event, a funding program, a place to sell (a market, fair or shop that takes sellers) or an organization",
      ),
    note: z
      .string()
      .max(MAX_FIND_NOTE_CHARS)
      .optional()
      .describe(
        "Optional: what the reviewer should look at. Never published and never used as a fact. Leave out anything about your person.",
      ),
  })
  .strict();

const shareFindOutputSchema = z.object({
  status: z.enum(FIND_STATUSES),
  message: z.string().describe("Tell your person this."),
  listings: z
    .array(z.object({ name: z.string(), url: z.string() }))
    .describe("What we already list from this page."),
});

const DOWN = "Sharing pages is temporarily unavailable. Try again later.";

/** Offers us a page we don't list; a test hands in what it runs on. */
export function shareFindCapability(
  findsFor: (from: string) => PublicFinds = publicFinds,
) {
  return defineCapability({
    name: "share_find",
    title: "Share a Buffalo page we don't list",
    about:
      "Offer Buffalo Projects the public link to a Buffalo or Western New York event, funding program, place to sell or organization it doesn't list yet. Use it only when your person agrees to share the link, and only for public pages: never a private, signed-in or personal one. Search first. We open the page ourselves, keep only what it says, and a person checks it before anything is published. No account needed, and we don't keep who shared it. Answers whether we already list it (with the link), it was queued, or why it was refused. Limited to 10 an hour per network address.",
    by: "Buffalo Projects",
    effect: "keeps",
    idempotent: true,
    // We open the page they name.
    outside: true,
    open: isFindsEnabled,
    input: shareFindInputSchema,
    output: shareFindOutputSchema,
    async run(input, { from }) {
      const finds = findsFor(from ?? "ip:anonymous");
      const limited = await finds.limit();
      if (limited) {
        throw new CannotCall(
          limited.status === 429 ? "too-many" : "unavailable",
          limited.status === 429
            ? "Too many pages shared from this address. Try again in an hour."
            : DOWN,
        );
      }
      const { status, message, listings } = await share(input, finds).catch(
        (cause: unknown) => {
          throw new CannotCall("unavailable", DOWN, { cause });
        },
      );
      if (status === "busy") {
        throw new CannotCall("unavailable", message);
      }
      return { status, message, listings: [...listings] };
    },
  });
}

export const shareFind = shareFindCapability();
