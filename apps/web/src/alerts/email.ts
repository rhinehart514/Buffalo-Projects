import type { Digest, DigestEntry } from "./digest";

import type { SavedEventAlert, SavedEventAlertKind } from "@/changes/alerts";
import type { InterestMatch } from "@/interest/contracts";
import { escapeHtml } from "@/services/emailHtml";
import { EMAIL_THEME as EMAIL } from "@/tokens/email";

// Every sentence in an alert email is fixed copy. Titles, names, dates, and
// places are published record fields, escaped and never rewritten.

export interface RenderedEmail {
  subject: string;
  text: string;
  html: string;
}

export interface DigestLinks {
  site: string;
  /** Absolute one-click unsubscribe URL for this recipient. */
  unsubscribe: string;
  /** Absolute URL where this recipient changes what they get. */
  manage: string;
}

function subjectFor(
  hasMatches: boolean,
  hasAlerts: boolean,
  hasAsked: boolean,
): string {
  if (hasAsked && !hasMatches && !hasAlerts) {
    return "Something you asked to hear about is listed";
  }
  if (hasMatches && hasAlerts) {
    return "New matches and an update on an event you saved";
  }
  return hasAlerts
    ? "An event you saved has changed"
    : "New matches for your saved searches";
}

function change(alert: SavedEventAlert, kind: SavedEventAlertKind): string {
  const before = alert.before;
  const after = alert.after;
  switch (kind) {
    case "moved":
      return `Moved from ${before?.dateOrCadence || "its earlier date"} to ${after?.dateOrCadence || "a new date"}.`;
    case "venue-changed":
      return `Venue changed from ${before?.venue || "the earlier venue"} to ${after?.venue || "a new venue"}.`;
    case "cancelled":
      return "Cancelled by its host.";
    case "withdrawn":
      return "Removed by its source before the date. Check with the host before you go.";
  }
}

function alertPath(alert: SavedEventAlert): string {
  return alert.currentEventId
    ? `/events/${encodeURIComponent(alert.currentEventId)}`
    : alert.sourceUrl;
}

// Our own pages carry campaign tags so analytics can tell digest visits apart;
// a host's source link is left exactly as the host published it.
function absolute(site: string, path: string): string {
  if (/^https?:\/\//.test(path)) {
    return path;
  }
  const url = new URL(`${site}${path}`);
  url.searchParams.set("utm_source", "alerts");
  url.searchParams.set("utm_medium", "email");
  url.searchParams.set("utm_campaign", "digest");
  return url.href;
}

function askedText(site: string, match: InterestMatch): string {
  return [
    `- ${match.title} · ${match.organization}`,
    `  ${match.because}`,
    ...(match.details.length ? [`  ${match.details.join(" · ")}`] : []),
    `  ${absolute(site, match.path)}`,
  ].join("\n");
}

function askedHtml(site: string, match: InterestMatch): string {
  const details = match.details.length
    ? ` · ${escapeHtml(match.details.join(" · "))}`
    : "";
  return `<li style="margin:0 0 12px"><a href="${escapeHtml(absolute(site, match.path))}" style="color:${EMAIL.text.primary};font-weight:600">${escapeHtml(match.title)}</a> · ${escapeHtml(match.organization)}<br><span style="color:${EMAIL.text.secondary};font-size:14px">${escapeHtml(match.because)}${details}</span></li>`;
}

function entryText(site: string, entry: DigestEntry): string {
  return [
    `- ${entry.title} · ${entry.organization}`,
    ...(entry.details.length ? [`  ${entry.details.join(" · ")}`] : []),
    `  ${absolute(site, entry.path)}`,
  ].join("\n");
}

function entryHtml(site: string, entry: DigestEntry): string {
  const details = entry.details.length
    ? `<br><span style="color:${EMAIL.text.secondary};font-size:14px">${escapeHtml(entry.details.join(" · "))}</span>`
    : "";
  return `<li style="margin:0 0 12px"><a href="${escapeHtml(absolute(site, entry.path))}" style="color:${EMAIL.text.primary};font-weight:600">${escapeHtml(entry.title)}</a> · ${escapeHtml(entry.organization)}${details}</li>`;
}

export function renderDigestEmail(
  digest: Digest,
  links: DigestLinks,
): RenderedEmail {
  const searches = digest.searches.filter((search) => search.entries.length);
  const alerts = digest.eventAlerts;
  const asked = digest.interestMatches;
  const reason =
    asked.length > 0 && searches.length === 0 && alerts.length === 0
      ? "You get this email because you asked Buffalo Projects to tell you when something was listed."
      : "You get this email because you turned on alerts at Buffalo Projects.";
  const manage = links.manage;

  const text = [
    "Buffalo Projects",
    "",
    ...searches.flatMap((search) => [
      `New for “${search.query}”`,
      ...search.entries.map((entry) => entryText(links.site, entry)),
      "",
    ]),
    ...(asked.length
      ? [
          "You asked to hear about these",
          ...asked.map((match) => askedText(links.site, match)),
          "",
        ]
      : []),
    ...(alerts.length
      ? [
          "Events you saved",
          ...alerts.map((alert) =>
            [
              `- ${alert.name}`,
              ...alert.kinds.map((kind) => `  ${change(alert, kind)}`),
              `  ${absolute(links.site, alertPath(alert))}`,
            ].join("\n"),
          ),
          "",
        ]
      : []),
    reason,
    `Change what you get: ${manage}`,
    `Unsubscribe from all alerts: ${links.unsubscribe}`,
  ].join("\n");

  const sections = [
    ...searches.map(
      (search) =>
        `<h2 style="margin:0 0 12px;font-size:17px">New for “${escapeHtml(search.query)}”</h2><ul style="margin:0 0 28px;padding-left:20px">${search.entries.map((entry) => entryHtml(links.site, entry)).join("")}</ul>`,
    ),
    ...(asked.length
      ? [
          `<h2 style="margin:0 0 12px;font-size:17px">You asked to hear about these</h2><ul style="margin:0 0 28px;padding-left:20px">${asked.map((match) => askedHtml(links.site, match)).join("")}</ul>`,
        ]
      : []),
    ...(alerts.length
      ? [
          `<h2 style="margin:0 0 12px;font-size:17px">Events you saved</h2><ul style="margin:0 0 28px;padding-left:20px">${alerts
            .map(
              (alert) =>
                `<li style="margin:0 0 12px"><a href="${escapeHtml(absolute(links.site, alertPath(alert)))}" style="color:${EMAIL.text.primary};font-weight:600">${escapeHtml(alert.name)}</a>${alert.kinds.map((kind) => `<br><span style="font-size:14px">${escapeHtml(change(alert, kind))}</span>`).join("")}</li>`,
            )
            .join("")}</ul>`,
        ]
      : []),
  ].join("");

  const html = `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><meta name="color-scheme" content="light"><title>Buffalo Projects alerts</title></head>
<body style="margin:0;padding:0;background:${EMAIL.background};color:${EMAIL.text.primary};font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:24px">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td align="center" style="padding:40px 24px">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px"><tr><td>
<p style="margin:0 0 28px;font-weight:600;border-bottom:1px solid ${EMAIL.border};padding-bottom:16px">Buffalo Projects</p>
${sections}
<p style="margin:0;padding-top:16px;border-top:1px solid ${EMAIL.border};color:${EMAIL.text.secondary};font-size:14px;line-height:20px">${escapeHtml(reason)} <a href="${escapeHtml(manage)}" style="color:${EMAIL.text.secondary}">Change what you get</a> or <a href="${escapeHtml(links.unsubscribe)}" style="color:${EMAIL.text.secondary}">unsubscribe from all alerts</a>.</p>
</td></tr></table>
</td></tr></table>
</body>
</html>`;

  return {
    subject: subjectFor(
      searches.length > 0,
      alerts.length > 0,
      asked.length > 0,
    ),
    text,
    html,
  };
}
