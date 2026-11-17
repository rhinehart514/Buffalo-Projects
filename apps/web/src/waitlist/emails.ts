// The two emails a person on the waitlist gets: a confirmation when they join,
// and "you're in" when the owner lets them in. Pure: fixed copy, the links,
// and nothing about the person but which next step fits. The place in line is
// never in an email, because it changes.

import { escapeHtml } from "@/services/emailHtml";
import { EMAIL_THEME as EMAIL } from "@/tokens/email";

export const JOINED_SUBJECT = "You're on the Buffalo Projects list";
export const ADMITTED_SUBJECT = "You're in: Buffalo Projects profiles";

export interface WaitlistEmail {
  readonly subject: string;
  readonly text: string;
  readonly html: string;
}

/** Where things are, as full addresses with no trailing slash. */
function at(site: string, path: string): string {
  return `${site.replace(/\/+$/u, "")}${path}`;
}

type Part =
  | { readonly kind: "line"; readonly text: string }
  | {
      readonly kind: "link";
      /** The sentence before the link, ending in a colon in plain text. */
      readonly text: string;
      readonly label: string;
      readonly href: string;
    }
  | { readonly kind: "button"; readonly label: string; readonly href: string }
  | { readonly kind: "foot"; readonly text: string; readonly link?: string };

function plain(parts: readonly Part[]): string {
  const lines = ["Buffalo Projects", ""];
  for (const part of parts) {
    if (part.kind === "line") {
      lines.push(part.text, "");
    } else if (part.kind === "link") {
      lines.push(`${part.text}: ${part.href}`, "");
    } else if (part.kind === "button") {
      lines.push(`${part.label}: ${part.href}`, "");
    } else {
      lines.push("--", part.link ? `${part.text} ${part.link}` : part.text);
    }
  }
  return lines.join("\n").trimEnd();
}

const PARAGRAPH = "margin:0 0 20px";
const LINK = `color:${EMAIL.text.primary};text-decoration:underline`;

function rich(subject: string, parts: readonly Part[]): string {
  const body = parts
    .map((part) => {
      if (part.kind === "line") {
        return `<p style="${PARAGRAPH}">${escapeHtml(part.text)}</p>`;
      }
      if (part.kind === "link") {
        return `<p style="${PARAGRAPH}">${escapeHtml(part.text)}. <a href="${escapeHtml(part.href)}" style="${LINK}">${escapeHtml(part.label)}</a></p>`;
      }
      if (part.kind === "button") {
        return `<p style="margin:8px 0 32px"><a href="${escapeHtml(part.href)}" style="display:inline-block;background:${EMAIL.primary};color:${EMAIL.text.onPrimary};font-weight:600;text-decoration:none;padding:12px 22px;border-radius:999px">${escapeHtml(part.label)}</a></p>`;
      }
      const link = part.link
        ? ` <a href="${escapeHtml(part.link)}" style="color:${EMAIL.text.secondary};text-decoration:underline">${escapeHtml(part.link)}</a>`
        : "";
      return `<p style="margin:12px 0 0;color:${EMAIL.text.secondary};font-size:14px;line-height:20px">${escapeHtml(part.text)}${link}</p>`;
    })
    .join("\n");
  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><meta name="color-scheme" content="light"><title>${escapeHtml(subject)}</title></head>
<body style="margin:0;padding:0;background:${EMAIL.background};color:${EMAIL.text.primary};font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:24px">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td align="center" style="padding:40px 24px">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:480px"><tr><td>
<p style="margin:0 0 28px;font-weight:600">Buffalo Projects</p>
${body}
</td></tr></table>
</td></tr></table>
</body>
</html>`;
}

function render(subject: string, parts: readonly Part[]): WaitlistEmail {
  return { subject, text: plain(parts), html: rich(subject, parts) };
}

/** Sent once when a person joins the line, or comes back after leaving it. */
export function renderJoinedEmail(input: {
  /** The site, e.g. https://buffaloprojects.com */
  readonly site: string;
  /** The full signed leave link (emailsLeave.ts). */
  readonly leaveUrl: string;
}): WaitlistEmail {
  return render(JOINED_SUBJECT, [
    {
      kind: "line",
      text: "You're on the list for Buffalo Projects profiles.",
    },
    {
      kind: "line",
      text: "We let people in by hand, a few at a time, and people who signed up earlier go first. We'll email you when you're in.",
    },
    {
      kind: "link",
      text: "Tell us what you're making, or that you want to start",
      label: "Say what you're making",
      href: at(input.site, "/beta"),
    },
    {
      kind: "link",
      text: "While you wait, you can see your profile and put projects on it",
      label: "See your profile",
      href: at(input.site, "/app"),
    },
    { kind: "line", text: "It's free and in beta." },
    {
      kind: "foot",
      text: "You got this email because this address joined the Buffalo Projects list. To take yourself off the list, open this link:",
      link: input.leaveUrl,
    },
  ]);
}

/** Sent at most once, when the owner lets a person in. */
export function renderAdmittedEmail(input: {
  readonly site: string;
  /** True when the person already put a project on their waiting profile. */
  readonly hasProject: boolean;
}): WaitlistEmail {
  return render(ADMITTED_SUBJECT, [
    {
      kind: "line",
      text: "You're in. Your Buffalo Projects profile is yours to use now.",
    },
    {
      kind: "line",
      text: input.hasProject
        ? "Your next step is to publish the project on your profile, so people can find it."
        : "Your next step is to put a project on your profile. It can be something you made, something you're making, or something you want to start.",
    },
    {
      kind: "button",
      label: "Open your profile",
      href: at(input.site, "/app"),
    },
    {
      kind: "foot",
      text: "You got this email because you joined the Buffalo Projects list and were let in.",
    },
  ]);
}
