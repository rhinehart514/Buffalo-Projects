import type { RenderedEmail } from "@/alerts/email";
import { escapeHtml } from "@/services/emailHtml";
import { EMAIL_THEME as EMAIL } from "@/tokens/email";

/**
 * The one email the door sends. Fixed copy: the only variable parts are the
 * link and an optional phrase chosen by the intent's owning module.
 */
export function renderDoorEmail(input: {
  link: string;
  /** Finishes "to ...", e.g. "ask about a role". From intents.ts, never visitors. */
  phrase: string | null;
}): RenderedEmail {
  const subject = input.phrase
    ? `Your link to ${input.phrase}`
    : "Your Buffalo Projects link";
  const lead = input.phrase
    ? `Open this link to sign in and ${input.phrase}.`
    : "Open this link to sign in to Buffalo Projects.";
  const ignore =
    "If you did not ask for this, ignore this email. Nothing happens unless the link is opened. It works for one hour.";
  const text = ["Buffalo Projects", "", lead, "", input.link, "", ignore].join(
    "\n",
  );
  const html = `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><meta name="color-scheme" content="light"><title>${escapeHtml(subject)}</title></head>
<body style="margin:0;padding:0;background:${EMAIL.background};color:${EMAIL.text.primary};font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:24px">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td align="center" style="padding:40px 24px">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:480px"><tr><td>
<p style="margin:0 0 28px;font-weight:600">Buffalo Projects</p>
<p style="margin:0 0 24px">${escapeHtml(lead)}</p>
<p style="margin:0 0 32px"><a href="${escapeHtml(input.link)}" style="display:inline-block;background:${EMAIL.primary};color:${EMAIL.text.onPrimary};font-weight:600;text-decoration:none;padding:12px 22px;border-radius:999px">Sign in</a></p>
<p style="margin:0;color:${EMAIL.text.secondary};font-size:14px;line-height:20px">${escapeHtml(ignore)}</p>
</td></tr></table>
</td></tr></table>
</body>
</html>`;
  return { subject, text, html };
}
