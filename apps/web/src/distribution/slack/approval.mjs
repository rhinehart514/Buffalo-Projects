const { fetch } = globalThis;
import { createHash } from "node:crypto";
import { PrivateSlack } from "./slack.mjs";
import { SOURCE } from "../../events/wnyPulse/read.mjs";

/**
 * Standalone posts (This Week, feeds, polls) are drafts a person reviews. A
 * draft is sent only with the SHA-256 of its exact content, within an hour of
 * being built, to the private pilot channel. The hash binds content; it is not
 * itself authorization.
 */
export const CHANNEL = "C0CG7D4HQEM";
export const TEAM = "TL8MSA6FM";
export const fingerprint = (draft) =>
  createHash("sha256")
    .update(
      JSON.stringify({
        channel: draft.channel,
        text: draft.text,
        ...(draft.thread_ts ? { thread_ts: draft.thread_ts } : {}),
        ...(draft.blocks ? { blocks: draft.blocks } : {}),
      }),
    )
    .digest("hex");

export async function deliver(draft, approvedHash, token, fetcher = fetch) {
  if (
    !approvedHash ||
    approvedHash !== fingerprint(draft) ||
    draft.sha256 !== approvedHash ||
    draft.channel !== CHANNEL ||
    draft.source !== SOURCE
  )
    throw new Error("Exact draft approval required");
  const age = Date.now() - Date.parse(draft.checkedAt);
  if (!Number.isFinite(age) || age < 0 || age > 3600000)
    throw new Error("Draft expired: regenerate and review");
  return new PrivateSlack(token, fetcher).post(draft);
}
