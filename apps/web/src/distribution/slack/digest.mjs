const { fetch } = globalThis;
import { createHash } from "node:crypto";
import { PrivateSlack } from "./slack.mjs";
import { SOURCE } from "../../events/wnyPulse/read.mjs";

export const CHANNEL = "C0CG7D4HQEM";
export const TEAM = "TL8MSA6FM";
const escape = (value) =>
  String(value ?? "")
    .replace(/[\r\n]+/g, " ")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replace(/[*_~`]/g, "");
const date = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/New_York",
  weekday: "short",
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
  timeZoneName: "short",
});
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

export function makeDraft(events, checkedAt, from, to) {
  const lines = ["*This week in WNY — events from WNY Pulse*", ""];
  for (const event of events)
    lines.push(
      `• <${event.url}|${escape(event.title)}>`,
      `  ${date.format(new Date(event.start))} · ${escape(event.virtual ? "Online" : event.location || "Location not listed")}${event.organizer ? ` · ${escape(event.organizer)}` : ""}`,
      "",
    );
  if (!events.length)
    lines.push("No upcoming events listed for this period.", "");
  lines.push(
    `<${SOURCE}|View the WNY Pulse calendar> · Confirm event details before attending.`,
  );
  const blocks = [
    {
      type: "header",
      text: { type: "plain_text", text: "This week in WNY", emoji: false },
    },
    {
      type: "context",
      elements: [
        {
          type: "mrkdwn",
          text: "Events from <https://www.wnypulse.com/calendar|WNY Pulse>",
        },
      ],
    },
  ];
  const featured = events.find((event) => event.image);
  for (const event of events) {
    blocks.push(
      { type: "divider" },
      {
        type: "section",
        text: {
          type: "mrkdwn",
          text: `*<${event.url}|${escape(event.title)}>*\n${date.format(new Date(event.start))}\n${escape(event.virtual ? "Online" : event.location || "Location not listed")}${event.organizer ? ` · ${escape(event.organizer)}` : ""}`,
          verbatim: true,
        },
      },
    );
    if (event === featured)
      blocks.push({
        type: "image",
        image_url: event.image,
        alt_text: `Event image: ${event.title}`.slice(0, 2000),
      });
  }
  if (!events.length)
    blocks.push({
      type: "section",
      text: {
        type: "plain_text",
        text: "No upcoming events listed for this period.",
      },
    });
  blocks.push(
    { type: "divider" },
    {
      type: "context",
      elements: [
        {
          type: "mrkdwn",
          text: `<${SOURCE}|View the full calendar> · Confirm details before attending.`,
        },
      ],
    },
  );
  if (
    blocks.length > 50 ||
    blocks.some(
      (block) =>
        block.text?.text.length > (block.type === "header" ? 150 : 3000),
    )
  )
    throw new Error("Visual digest too long: narrow the date window");
  const draft = {
    channel: CHANNEL,
    blocks,
    text: lines.join("\n"),
    checkedAt,
    from: from.toISOString(),
    to: to.toISOString(),
    source: SOURCE,
    eventCount: events.length,
  };
  if (draft.text.length > 35000)
    throw new Error("Digest too long: narrow the date window");
  return { ...draft, sha256: fingerprint(draft) };
}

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
