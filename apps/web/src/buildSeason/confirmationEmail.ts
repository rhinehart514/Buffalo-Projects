import {
  BUILD_SEASON_PIECE_TITLES,
  type BuildSeasonNotifyWhen,
  type BuildSeasonPieceId,
} from "./pieces";

import type { Mailer, OutgoingEmail } from "@/services/mailer";
import { oneClickUnsubscribeHeaders } from "@/services/mailer";

export interface BuildSeasonConfirmation {
  to: string;
  /** Set for a "notify me" on one piece; absent for the general list. */
  notify?:
    | { piece: BuildSeasonPieceId; when: BuildSeasonNotifyWhen }
    | undefined;
  unsubscribeUrl: string;
  pageUrl: string;
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

/** The one email a sign-up gets now: what they asked for, and the way out. */
export function renderBuildSeasonConfirmation({
  to,
  notify,
  unsubscribeUrl,
  pageUrl,
}: BuildSeasonConfirmation): OutgoingEmail {
  const title = notify ? BUILD_SEASON_PIECE_TITLES[notify.piece] : null;
  const stage = notify?.when === "live" ? "live" : "in testing";
  const subject = title
    ? `You're on the list: ${title}`
    : "You're on the Build Season list";
  const promise = title
    ? `We'll email you when ${title} is ${stage}. That's the next email you'll get from us about it.`
    : "We'll email you when the next piece of Buffalo Projects ships.";
  const text = [
    "You're on the list.",
    "",
    promise,
    "",
    `See everything we're building: ${pageUrl}`,
    "",
    "Jacob, Buffalo Projects",
    "",
    `Unsubscribe: ${unsubscribeUrl}`,
  ].join("\n");
  const html = `<div style="font-family:system-ui,sans-serif;font-size:16px;line-height:1.5;color:#0e0e0c;max-width:520px">
<p style="font-size:20px;font-weight:600;margin:0 0 12px">You&rsquo;re on the list.</p>
<p style="margin:0 0 12px">${escapeHtml(promise)}</p>
<p style="margin:0 0 24px"><a href="${escapeHtml(pageUrl)}">See everything we&rsquo;re building</a></p>
<p style="margin:0 0 24px">Jacob, Buffalo Projects</p>
<p style="font-size:13px;color:#6b6963;margin:0"><a href="${escapeHtml(unsubscribeUrl)}" style="color:#6b6963">Unsubscribe</a></p>
</div>`;
  return {
    to,
    subject,
    text,
    html,
    headers: oneClickUnsubscribeHeaders(unsubscribeUrl),
  };
}

export async function sendBuildSeasonConfirmation(
  mailer: Mailer,
  confirmation: BuildSeasonConfirmation,
): Promise<void> {
  await mailer.send(renderBuildSeasonConfirmation(confirmation));
}
